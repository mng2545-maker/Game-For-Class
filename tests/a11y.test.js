// axe-core accessibility checks (WCAG 2.1 A/AA + best practices) on every screen and panel.
const fs = require("fs");
const { launch, openGame, suite, sleep } = require("./lib");
const axeSrc = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");

(async () => {
  const T = suite("a11y");
  const browser = await launch();
  const { page, errors } = await openGame(browser, { width: 1280, height: 800 });
  await page.addScriptTag({ content: axeSrc });
  const check = async (name) => {
    await sleep(250);
    // Screens and panels fade in. On a slow test machine the fade can still be halfway,
    // which would make the text look faint to the checker, so let it finish first.
    await page.waitForFunction(() => document.getAnimations().every((a) => a.effect.getComputedTiming().iterations === Infinity || a.playState !== "running"), null, { timeout: 15000 }).catch(() => {});
    const v = await page.evaluate(async () => {
      const res = await axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"] }, resultTypes: ["violations"], preload: false });
      return res.violations.map((v) => `${v.impact} ${v.id} (${v.nodes.length}): ${v.help} -> ${v.nodes.slice(0, 2).map((n) => n.target.join(" ")).join(", ")}`);
    });
    T.check(name, v.length === 0, v.length ? v.join(" | ") : undefined);
  };
  const act = (name, arg) => page.evaluate(([n, a]) => AI.debug.ACTS[n](a), [name, arg]);

  await check("title");
  await act("settings"); await check("settings screen");
  await act("settingsBack");
  // The CHEC 101 intro: every scene at its first and last caption, then after the things to do in it.
  await act("intro");
  await page.evaluate(() => AI.Intro.pause());
  const nScenes = await page.evaluate(() => AI.Intro.state().scenes);
  for (let i = 0; i < nScenes; i++) {
    if (i) await act("introNext");
    const id = await page.evaluate(() => AI.Intro.state().id);
    await check(`intro scene ${i + 1} (${id}): first caption`);
    await page.evaluate(() => AI.Intro.beat(99));
    await check(`intro scene ${i + 1} (${id}): last caption`);
    if (id === "barriers") {
      for (const h of ["door", "ledge", "ramp", "hall"]) await page.click(`.intro [data-hot="${h}"]`);
      await check("intro: all four barriers found");
    } else if (id === "measure") {
      await page.focus("#intro-width");
      for (let k = 0; k < 4; k++) await page.keyboard.press("ArrowRight");
      await check("intro: doorway widened so the wheelchair fits");
    } else if (id === "social") {
      await page.click(".intro .act-btn");
      await check("intro: the building fixed");
    }
  }
  await act("intro");
  await check("intro: welcome-back banner for a returning player");
  await page.evaluate(() => AI.Intro.pause());
  await page.emulateMedia({ reducedMotion: "reduce" });
  await act("intro");
  await check("intro: reduced motion (still pictures)");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await act("slides");
  const nSlides = await page.evaluate(() => AI.SLIDES.length);
  for (let i = 0; i < nSlides; i++) { await check("slide " + (i + 1)); if (i < nSlides - 1) await act("slideNext"); }
  await act("select"); await check("place select");
  for (const id of ["university", "zoo", "museum", "penthouse"]) { await act("brief", id); await check("brief: " + id); }
  await act("startP1", "museum");
  await sleep(800);
  await check("phase 1 HUD");
  await page.evaluate(() => AI.debug.inspectPanel(AI.debug.S.loc.spots[3]));
  await check("inspect: pick a tool");
  await page.evaluate(() => AI.debug.chooseTool("force"));
  await check("inspect: wrong tool");
  await page.evaluate(() => { const s = AI.debug.S.loc.spots[3]; AI.debug.chooseTool(s.tool); });
  await sleep(200);
  await check("inspect: measuring in the room");
  await page.evaluate(() => AI.debug.measure.auto(true));
  await check("inspect: reading");
  await page.evaluate(() => AI.debug.answer("no"));
  await check("inspect: fixes");
  await act("closePanel");
  await act("checklist"); await check("checklist");
  await act("help"); await check("help");
  await act("pause"); await check("pause menu");
  await page.evaluate(() => document.querySelector('#panel [data-act="settings"]').click()); await check("settings in the pause menu");
  await act("pause");
  await page.evaluate(() => document.querySelector('#panel [data-act="restart"]').click()); await check("restart confirm");
  await act("closePanel");
  await page.evaluate(() => { const D = AI.debug; for (const s of D.S.loc.spots) D.S.insp[s.id] = { tool: true, tried: [], answer: s.barrier ? "no" : "yes", correct: true }; D.S.fixes = { msRails: "extend", msCase: "move", msDesk: "shelf" }; });
  await act("report"); await check("audit report");
  await act("adopt"); await check("adopt a pet");
  await act("adoptCancel");
  await act("rewards"); await check("rewards");
  await act("closePanel");
  await act("p2intro", "maya"); await check("phase 2 intro");
  await act("startP2", "maya");
  await sleep(1200);
  await check("phase 2 HUD");
  await page.evaluate(() => AI.debug.meet(AI.debug.spotById("msStepsSign")));
  await check("encounter");
  await page.evaluate(() => AI.debug.ACTS.choose("0"));
  await sleep(900);
  await act("giveup"); await check("visit result");
  await act("p2intro", "rosa"); await act("startP2", "rosa");
  await sleep(800);
  await act("giveup");
  for (let i = 0; i < 5; i++) { await act("end", String(i)); await check("wrap-up " + (i + 1)); }
  await act("end", "3");
  await page.evaluate(() => document.querySelector('[data-act="who"]').click());
  await check("wrap-up 4, answered");
  await act("sources"); await check("sources");

  await browser.close();
  T.done(errors);
})();
