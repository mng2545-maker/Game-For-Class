// The practice room, played with the keyboard only (no mouse): Space/Enter to inspect,
// Tab/Enter in panels, Esc to close, number keys to switch modes.
const { launch, openGame, suite, sleep } = require("./lib");

(async () => {
  const T = suite("practice");
  const browser = await launch();
  const { page, errors } = await openGame(browser, { width: 1000, height: 640 });
  const step = () => page.evaluate(() => { const S = AI.debug.S; return S.practice ? S.loc.steps[S.practice.step].id : null; });
  const focused = () => page.evaluate(() => (document.activeElement && document.activeElement.textContent || "").trim().slice(0, 40));
  const tabTo = async (re) => { for (let i = 0; i < 10; i++) { if (re.test(await focused())) return true; await page.keyboard.press("Tab"); } return re.test(await focused()); };
  const drive = (x, z, yaw, secs) => page.evaluate(([x, z, yaw, secs]) => { const E = AI.engine; E.place(x, z, yaw); E.keys = { KeyW: true }; E.simulate(secs); E.keys = {}; }, [x, z, yaw, secs]);

  await page.evaluate(() => AI.debug.ACTS.practice());
  await sleep(800);
  const first = await step();
  T.check("practice starts on the look-around step", !!first, first);
  await page.keyboard.down("KeyZ"); await sleep(1200); await page.keyboard.up("KeyZ");
  await page.evaluate(() => { const S = AI.debug.S; if (S.practice.step === 0) S.practice.look = 5; });
  await sleep(400);
  await page.waitForFunction(() => AI.debug.S.practice.step >= 1, null, { timeout: 5000 }).catch(() => {});
  await sleep(300);
  const guide = await page.evaluate(() => ({ compass: !document.querySelector("#compass").hidden, text: document.querySelector("#compass").textContent.trim(), beacons: AI.engine.beacons.children.length }));
  T.check("the practice room shows guide arrows", guide.compass && /\d+ ft/.test(guide.text) && guide.beacons > 0, guide);
  await page.evaluate(() => { const E = AI.engine; E.place(-2.5, -3.3, 0); E.keys = { KeyW: true }; E.simulate(0.3); E.keys = {}; E.player.yaw = 0; E.player.pitch = -0.1; });
  await sleep(700);
  T.check("crosshair finds the 30-inch doorway", (await page.evaluate(() => { const t = AI.engine.pickRay(); return t && t.id; })) === "p_door30");
  await page.keyboard.press("KeyE");
  await sleep(400);
  T.check("E opens the inspection panel", await page.evaluate(() => !document.querySelector("#panel").hidden));
  T.check("Tab reaches the tape measure", await tabTo(/Tape measure/));
  await page.keyboard.press("Enter");
  await sleep(300);
  const mm = await page.evaluate(() => ({ closed: document.querySelector("#panel").hidden, active: !!(AI.debug.measure && AI.debug.measure.active), hint: document.querySelector("#hud-goals").textContent }));
  T.check("picking the tape measure puts it in your hand", mm.closed && mm.active && /one end/.test(mm.hint), mm);
  // aim at the left side of the doorway, press E, then the right side
  await page.evaluate(() => { const P = AI.engine.player; P.yaw = 0.12; P.pitch = -0.1; });
  await sleep(250);
  await page.keyboard.press("KeyE");
  await sleep(250);
  T.check("the first click hooks the tape on one side", (await page.evaluate(() => AI.debug.measure.active && AI.debug.measure.active.points.length)) === 1);
  await page.evaluate(() => { AI.engine.player.yaw = -0.12; });
  await sleep(400);
  const live = await page.evaluate(() => AI.debug.measure.active && AI.debug.measure.active.labelText);
  T.check("the tape reads out as you stretch it", /^\d+(\.\d+)? in$/.test(live || ""), live);
  await page.keyboard.press("KeyE");
  await page.evaluate(() => { for (let i = 0; i < 8; i++) AI.debug.measure.update(0.4); });
  const rd = await page.evaluate(() => ((document.querySelector("#panel .reading") || {}).textContent || "").replace(/\s+/g, " "));
  T.check("the second click reads the width and brings the panel back", /30 in/.test(rd), rd);
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await sleep(300);
  T.check("answering shows feedback", !!(await page.evaluate(() => (document.querySelector("#panel .feedback") || {}).textContent)));
  await page.keyboard.press("Escape");
  await sleep(400);
  T.check("Esc closes the panel", await page.evaluate(() => document.querySelector("#panel").hidden));
  await page.keyboard.press("Digit2");
  await sleep(1300);
  await drive(-2.5, -4.5, 0, 2.5); await sleep(1300);
  await drive(2.5, -4.5, 0, 3); await sleep(1300);
  T.check("wheelchair fits the 32-inch-clear door", (await page.evaluate(() => AI.engine.player.z)) < -7);
  await page.keyboard.press("Digit3"); await sleep(1300);
  T.check("key 3 switches to low vision", (await page.evaluate(() => AI.engine.player.mode)) === "lowvision");
  const g = await page.evaluate(() => AI.debug.S.loc.spots.find((s) => s.id === "p_light").goto);
  await page.evaluate((g) => { const E = AI.engine; E.place(g[0], g[1], g[2]); E.player.pitch = g[3]; }, g);
  await sleep(800);
  await page.keyboard.press("Enter");
  await sleep(400);
  T.check("Enter opens the light inspection", await page.evaluate(() => !document.querySelector("#panel").hidden));
  T.check("Tab reaches the light meter", await tabTo(/Light meter/));
  await page.keyboard.press("Enter"); await sleep(300);
  await page.keyboard.press("KeyE");
  await page.evaluate(() => { for (let i = 0; i < 8; i++) AI.debug.measure.update(0.4); });
  T.check("one click with the light meter takes the reading", await page.evaluate(() => !!document.querySelector('#panel [data-act="answer"]')));
  await page.keyboard.press("Tab"); await page.keyboard.press("Enter"); await sleep(300);
  await page.keyboard.press("Escape"); await sleep(1300);
  await page.keyboard.press("Digit2"); await sleep(300);
  await drive(5.9, 5.3, 0, 5); await sleep(2700);
  const end = await page.evaluate(() => { const p = document.querySelector("#panel"); return p.hidden ? "" : p.querySelector("h2").textContent; });
  T.check("finishing every step shows \"You're ready\"", end === "You're ready", end);

  // P skips the practice room, even with the mouse locked to the view
  await page.evaluate(() => AI.debug.ACTS.practice());
  await sleep(800);
  const hud = await page.evaluate(() => [...document.querySelectorAll("#hud-buttons button")].map((b) => b.textContent).join(" | "));
  T.check("the Skip practice button shows its key", /Skip practice \(P\)/.test(hud), hud);
  await page.keyboard.press("KeyP");
  await sleep(600);
  const after = await page.evaluate(() => ({ phase: AI.debug.S.phase, h1: (document.querySelector("#screen h1") || {}).textContent }));
  T.check("P skips the practice room", after.phase === null && /Where will you inspect/.test(after.h1 || ""), after);
  await page.evaluate(() => AI.debug.ACTS.practice());
  await sleep(800);
  await page.keyboard.press("Escape");
  await sleep(300);
  T.check("the pause menu has Skip practice", await page.evaluate(() => !!document.querySelector('#panel [data-act="select"]')));

  await browser.close();
  T.done(errors);
})();
