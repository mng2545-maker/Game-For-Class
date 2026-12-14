// Every place, both phases, both visitors, with and without fixes, all wrap-up screens: no errors.
// Also checks load time and that loading places over and over doesn't leak GPU memory.
const { launch, openGame, suite } = require("./lib");

(async () => {
  const T = suite("smoke");
  const browser = await launch();
  const { page, errors } = await openGame(browser, { width: 900, height: 560 });

  for (const loc of ["university", "zoo", "museum"]) {
    const r = await page.evaluate((loc) => {
      const D = AI.debug, L = AI.LOCATIONS[loc];
      const all = {};
      for (const s of L.spots) { const f = s.fixes.find((f) => f.works) || s.fixes[0]; all[s.id] = f.id; }
      const t0 = performance.now();
      D.startP1(loc);
      const loadMs = performance.now() - t0;
      const p1 = D.S.phase === "p1" && !document.querySelector("#hud").hidden;
      AI.engine.load(D.S.loc, { fixes: all });
      D.S.fixes = all;
      for (const who of ["maya", "rosa"]) { D.ACTS.p2intro(who); D.ACTS.startP2(who); AI.engine.simulate(0.5); D.ACTS.giveup(); }
      D.S.fixes = {};
      for (const who of ["maya", "rosa"]) { D.ACTS.p2intro(who); D.ACTS.startP2(who); AI.engine.simulate(0.5); D.ACTS.giveup(); }
      const screens = [];
      for (let i = 0; i < 5; i++) { D.ACTS.end(String(i)); screens.push(!!document.querySelector("#screen h1, #screen h2")); }
      D.ACTS.sources();
      return { spots: L.spots.length, loadMs: Math.round(loadMs), p1, screens: screens.every(Boolean), sources: !!document.querySelector("#screen h1, #screen h2") };
    }, loc);
    T.check(`${loc}: phase 1 starts`, r.p1);
    T.check(`${loc}: loads in under 1.5 s`, r.loadMs < 1500, r.loadMs + " ms");
    T.check(`${loc}: both visitors, with and without fixes, and all 5 wrap-up screens`, r.screens && r.sources, r);
  }
  // People: every kind builds, stays within the triangle budget, draws from the shared palette
  // (so the ones who stand still merge into the scenery), and gets a little life.
  const ppl = await page.evaluate(() => {
    const out = { bad: [], maxTris: 0, kinds: 0, heavy: [] };
    for (const kind of AI.people.KINDS) {
      for (const seed of ["a", "b", "c"]) {
        try {
          const g = AI.buildPerson({ kind, seed: kind + seed });
          out.kinds++;
          g.traverse((m) => {
            if (!m.isMesh) return;
            const r = m.geometry.boundingSphere.radius;
            if (!(r > 0 && isFinite(r))) out.bad.push(kind + seed + " bounds");
            if (m.material !== AI.people.palette().mat) out.bad.push(kind + seed + " material");
          });
          out.maxTris = Math.max(out.maxTris, g.userData.tris);
          if (g.userData.tris > 2400) out.heavy.push(kind + seed + ":" + g.userData.tris);
        } catch (e) {
          out.bad.push(kind + seed + " " + e.message);
        }
      }
    }
    for (const aid of ["cane", "rollator", "bag"]) AI.buildPerson({ kind: "elder", aid, seed: "aid" + aid });
    out.rows = AI.people.stats();
    return out;
  });
  T.check(`people: ${ppl.kinds} looks build with no errors (most triangles in one person: ${ppl.maxTris})`, ppl.bad.length === 0 && ppl.kinds === 3 * (await page.evaluate(() => AI.people.KINDS.length)), ppl.bad);
  T.check("people: every person is under 2,400 triangles", ppl.heavy.length === 0, ppl.heavy);
  T.check("people: the shared palette has room to spare", ppl.rows.colours < ppl.rows.capacity * 0.6, ppl.rows);
  for (const loc of ["university", "zoo", "museum"]) {
    const r = await page.evaluate((loc) => {
      AI.debug.startP1(loc);
      const W = AI.engine.world, mat = AI.people.palette().mat;
      let merged = 0, own = 0, tris = 0;
      W.root.traverse((o) => {
        if (!o.isMesh || o.material !== mat) return;
        const t = o.geometry.index.count / 3;
        if (o.matrixAutoUpdate === false) { merged++; tris += t; } else own++;
      });
      const named = W.named.friend3D;
      return { merged, own, heroes: (W._idlers || []).length, tris, hiddenFriend: loc === "university" ? !!named && named.visible === false : true };
    }, loc);
    T.check(`${loc}: people use at most 2 merged meshes plus 3 per moving person`, r.merged <= 2 && r.own <= 3 * r.heroes && r.heroes <= 5 && r.hiddenFriend, r);
  }
  const idle = await page.evaluate(() => {
    AI.debug.startP1("museum");
    const E = AI.engine, st = E.world._idlers[0];
    let moved = false;
    for (let i = 0; i < 60 * 12; i++) { E.simulate(1 / 60); if (Math.abs(st.u.pivot.rotation.y) > 0.05) moved = true; }
    AI.setSetting("reduceMotion", true);
    E.simulate(0.5);
    const still = st.u.pivot.rotation.y === 0 && st.u.rig.rotation.z === 0 && st.u.eyes.scale.y === 1;
    AI.setSetting("reduceMotion", false);
    return { moved, still };
  });
  T.check("people: they turn their heads now and then, and hold still with Reduce motion on", idle.moved && idle.still, idle);

  // Every online source has an exact https link and the date the links were checked.
  const src = await page.evaluate(() => {
    AI.debug.ACTS.sources();
    const online = AI.SOURCES.find((g) => g.group === "Online");
    const links = [...document.querySelectorAll("#screen .sources a")];
    return {
      items: online.items.length,
      allHaveUrl: online.items.every((it) => typeof it === "object" && /^https:\/\/[^\s]+$/.test(it.url)),
      shown: links.length,
      safe: links.every((a) => a.target === "_blank" && /noopener/.test(a.rel)),
      dated: /checked [A-Z][a-z]+ \d{1,2}, \d{4}/.test(online.note || "") && document.querySelector("#screen").textContent.includes(online.note),
    };
  });
  T.check("every online source has an exact link and a checked date", src.allHaveUrl && src.shown === src.items && src.safe && src.dated, src);

  // The CHEC 101 intro: every scene shows, then Skip leads to the slides and the slides to the practice room.
  const intro = await page.evaluate(() => {
    const D = AI.debug;
    D.ACTS.intro();
    const first = AI.Intro.state();
    const seen = [];
    for (let i = 0; i < first.scenes; i++) {
      AI.Intro.go(i);
      seen.push(!!document.querySelector("#screen .intro svg[role=img]") && document.querySelector(".intro-caption").textContent.length > 10);
    }
    D.ACTS.introSkip();
    const slides = !!document.querySelector("#screen .slide") && !!document.querySelector('#screen [data-act="intro"]');
    return { scenes: first.scenes, seen: seen.every(Boolean), slides, intro: AI.Intro.active() };
  });
  T.check("intro: all scenes draw, and Skip goes to the slides", intro.scenes >= 5 && intro.seen && intro.slides && !intro.intro, intro);

  await page.evaluate(() => AI.debug.ACTS.practice());
  await page.waitForTimeout(500);
  T.check("practice room starts", await page.evaluate(() => AI.debug.S.phase === "practice"));

  // Leak check: load every place 3 times; GPU geometry/texture counts must not grow.
  const counts = await page.evaluate(async () => {
    const out = [];
    for (let round = 0; round < 3; round++) {
      const row = {};
      for (const loc of ["university", "zoo", "museum"]) {
        AI.debug.startP1(loc);
        await new Promise((r) => setTimeout(r, 200));
        const m = AI.engine.renderer.info.memory;
        row[loc] = m.geometries + m.textures;
      }
      out.push(row);
    }
    return out;
  });
  const grew = ["university", "zoo", "museum"].some((l) => counts[2][l] > counts[1][l] + 2);
  T.check("no GPU memory growth across reloads", !grew, counts);

  // The title screen, after all that, still works.
  await page.evaluate(() => AI.debug.ACTS.title && AI.debug.ACTS.title());
  await page.waitForTimeout(300);
  T.check("back to the title screen", await page.evaluate(() => !!document.querySelector('#screen [data-act="intro"], #screen [data-act="select"]')));

  await browser.close();
  T.done(errors);
})();
