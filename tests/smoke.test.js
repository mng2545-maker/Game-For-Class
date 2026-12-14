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
