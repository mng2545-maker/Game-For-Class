// Every place, both phases, both visitors, with and without fixes, all wrap-up screens: no errors.
// Also checks load time and that loading places over and over doesn't leak GPU memory.
const { launch, openGame, suite } = require("./lib");

(async () => {
  const T = suite("smoke");
  const browser = await launch();
  const { page, errors } = await openGame(browser, { width: 900, height: 560 });

  for (const loc of ["university", "zoo", "museum", "penthouse"]) {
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
  // Nothing pops in: everything in a place is built while it loads. Walk to every spot and check that
  // the set of drawn objects is exactly what it was at the start (nothing added, removed or shown late).
  for (const loc of ["university", "zoo", "museum", "penthouse"]) {
    const r = await page.evaluate((loc) => {
      const E = AI.engine, D = AI.debug, L = AI.LOCATIONS[loc];
      D.startP1(loc);
      const skip = new Set([E.markers, E.measureGroup, E.beacons, E.hl].filter(Boolean));
      const sig = () => {
        const ids = [];
        const walk = (o) => {
          if (skip.has(o) || !o.visible) return;
          if (o.isMesh || o.isSprite || o.isLine || o.isPoints) ids.push(o.uuid);
          for (const c of o.children) walk(c);
        };
        walk(E.scene);
        return ids;
      };
      const first = sig();
      const firstSet = new Set(first);
      const views = L.spots.map((s) => (s.goto ? [s.goto[0], s.goto[1], s.goto[2] || 0] : [s.pos[0], s.pos[2] + 2, 0]));
      const changes = [];
      for (const [x, z, yaw] of views) {
        E.place(x, z, yaw);
        E.simulate(0.3);
        for (let i = 0; i < 4; i++) E.tick(1 / 60);
        const now = sig(), nowSet = new Set(now);
        const added = now.filter((id) => !firstSet.has(id)).length, gone = first.filter((id) => !nowSet.has(id)).length;
        if (added || gone) changes.push({ x, z, added, gone });
      }
      return { objects: first.length, views: views.length, changes: changes.slice(0, 5) };
    }, loc);
    T.check(`${loc}: no objects appear or vanish after the place loads, at any of ${r.views} spots`, r.objects > 100 && r.changes.length === 0, r);
  }
  // Walls that meet other walls must end back to back with them (or inside them), never flush with the
  // face of another wall: two surfaces in the same plane facing the same way flicker as dotted lines.
  const seams = await page.evaluate(() => {
    const proto = AI.engine.world.constructor.prototype, origP = proto.wallPiece, origW = proto.wall;
    let rec = null, id = 0, cur = 0;
    proto.wall = function () { cur = ++id; return origW.apply(this, arguments); };
    proto.wallPiece = function (axis, c, a0, a1, b0, b1, t) {
      if (rec) { const h = t / 2; rec.push(axis === "x" ? { id: cur, x0: a0, x1: a1, z0: c - h, z1: c + h, y0: b0, y1: b1 } : { id: cur, x0: c - h, x1: c + h, z0: a0, z1: a1, y0: b0, y1: b1 }); }
      return origP.apply(this, arguments);
    };
    const out = {};
    try {
      for (const loc of ["university", "zoo", "museum", "penthouse"]) {
        rec = []; AI.debug.startP1(loc); const L = rec; rec = null;
        const hits = [], ov = (a0, a1, b0, b1) => Math.max(0, Math.min(a1, b1) - Math.max(a0, b0));
        for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
          const a = L[i], c = L[j];
          if (a.id === c.id) continue;
          for (const k of ["x0", "x1"]) if (Math.abs(a[k] - c[k]) < 0.004 && ov(a.y0, a.y1, c.y0, c.y1) * ov(a.z0, a.z1, c.z0, c.z1) > 0.02) hits.push(`${k}=${a[k].toFixed(2)} z ${Math.max(a.z0, c.z0).toFixed(2)}..${Math.min(a.z1, c.z1).toFixed(2)}`);
          for (const k of ["z0", "z1"]) if (Math.abs(a[k] - c[k]) < 0.004 && ov(a.y0, a.y1, c.y0, c.y1) * ov(a.x0, a.x1, c.x0, c.x1) > 0.02) hits.push(`${k}=${a[k].toFixed(2)} x ${Math.max(a.x0, c.x0).toFixed(2)}..${Math.min(a.x1, c.x1).toFixed(2)}`);
        }
        out[loc] = hits.slice(0, 5);
      }
    } finally { proto.wall = origW; proto.wallPiece = origP; }
    return out;
  });
  for (const loc of ["university", "zoo", "museum", "penthouse"]) T.check(`${loc}: no wall ends flush with another wall's face (it would show dotted lines)`, seams[loc].length === 0, seams[loc]);
  // The sun's shadow follows you in whole texels along the light's own axes, so shadows don't crawl.
  const snap = await page.evaluate(() => {
    const E = AI.engine;
    AI.debug.startP1("zoo");
    const sh = E.sun.shadow, texel = (sh.camera.right - sh.camera.left) / sh.mapSize.x;
    const f = E.sunOffset.clone().normalize(), r = new THREE.Vector3(0, 1, 0).cross(f).normalize(), u = f.clone().cross(r).normalize();
    let worst = 0, steps = 0, moved = 0, last = null;
    for (let i = 0; i < 80; i++) {
      E.player.x = 0.013 * i; E.player.z = -4 + 0.007 * i; E.player.y = i > 40 ? 0.01 + 0.02 * (i - 40) : 0.01;
      E.updateLights(0.016);
      const c = E.sun.target.position;
      const a = c.dot(r) / texel, b = c.dot(u) / texel;
      worst = Math.max(worst, Math.abs(a - Math.round(a)), Math.abs(b - Math.round(b)));
      // never more than one texel away from where you are
      const P = E.player, pa = (P.x * r.x + P.y * r.y + P.z * r.z) / texel, pb = (P.x * u.x + P.y * u.y + P.z * u.z) / texel;
      steps = Math.max(steps, Math.abs(a - pa), Math.abs(b - pb));
      if (last && Math.abs(c.x - last.x) + Math.abs(c.z - last.z) > 1e-6) moved++;
      last = c.clone();
    }
    return { texel, worst, steps, moved };
  });
  T.check("the sun shadow snaps to whole texels in light space and stays within a texel of you", snap.worst < 1e-3 && snap.steps <= 0.51 && snap.moved > 3, snap);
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
  for (const loc of ["university", "zoo", "museum", "penthouse"]) {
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

  // Two surfaces at the same height that overlap flicker (they fight for the same pixels). Floors, ceilings and
  // roofs of different materials must be at least 4 mm apart wherever they overlap by a square meter or more.
  const fights = await page.evaluate(() => {
    const proto = AI.engine.world.constructor.prototype;
    const orig = proto.box;
    let rec = null;
    proto.box = function (x0, y0, z0, x1, y1, z1, mat) {
      if (rec) rec.push({ x0: Math.min(x0, x1), x1: Math.max(x0, x1), y0: Math.min(y0, y1), y1: Math.max(y0, y1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), mat: typeof mat === "string" ? mat : (mat && (mat.name || mat.uuid)) || "?" });
      return orig.apply(this, arguments);
    };
    const out = {};
    try {
      for (const loc of ["university", "zoo", "museum", "penthouse"]) {
        rec = [];
        AI.debug.startP1(loc);
        const L = rec; rec = null;
        const hits = [];
        for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
          const a = L[i], c = L[j];
          if (a.mat === c.mat) continue;
          const area = Math.max(0, Math.min(a.x1, c.x1) - Math.max(a.x0, c.x0)) * Math.max(0, Math.min(a.z1, c.z1) - Math.max(a.z0, c.z0));
          if (area < 1) continue;
          for (const k of ["y0", "y1"]) if (Math.abs(a[k] - c[k]) < 0.004) hits.push(`${a.mat} and ${c.mat} (${k === "y1" ? "tops" : "undersides"} at ${a[k].toFixed(3)}, ${area.toFixed(1)} m2)`);
        }
        out[loc] = hits.slice(0, 5);
      }
    } finally { proto.box = orig; }
    return out;
  });
  for (const loc of ["university", "zoo", "museum", "penthouse"]) T.check(`${loc}: no two floors, ceilings or roofs share a height (they would flicker)`, fights[loc].length === 0, fights[loc]);

  // Leak check: load every place 3 times; GPU geometry/texture counts must not grow.
  const counts = await page.evaluate(async () => {
    const out = [];
    for (let round = 0; round < 3; round++) {
      const row = {};
      for (const loc of ["university", "zoo", "museum", "penthouse"]) {
        AI.debug.startP1(loc);
        await new Promise((r) => setTimeout(r, 200));
        const m = AI.engine.renderer.info.memory;
        row[loc] = m.geometries + m.textures;
      }
      out.push(row);
    }
    return out;
  });
  const grew = ["university", "zoo", "museum", "penthouse"].some((l) => counts[2][l] > counts[1][l] + 2);
  T.check("no GPU memory growth across reloads", !grew, counts);

  // The title screen, after all that, still works.
  await page.evaluate(() => AI.debug.ACTS.title && AI.debug.ACTS.title());
  await page.waitForTimeout(300);
  T.check("back to the title screen", await page.evaluate(() => !!document.querySelector('#screen [data-act="intro"], #screen [data-act="select"]')));

  await browser.close();
  T.done(errors);
})();
