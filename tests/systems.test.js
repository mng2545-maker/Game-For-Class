// Settings, saving, pause menu, captions, sounds, compass, HUD layout, highlight,
// controller, graphics reset recovery, quality presets and the no-WebGL fallback.
const { launch, openGame, suite, sleep } = require("./lib");

(async () => {
  const T = suite("systems");
  const browser = await launch();
  const { page, errors } = await openGame(browser);
  const ev = (fn, arg) => page.evaluate(fn, arg);
  // wait (up to 10 s) for something to become true in the page
  const until = (fn, arg) => page.waitForFunction(fn, arg, { timeout: 10000 }).catch(() => {});
  const panel = () => ev(() => { const p = document.querySelector("#panel"); return p.hidden ? null : p.dataset.kind || "panel"; });

  // ---------------------------------------------------------------- settings and saving
  T.check("title screen has a Settings button", await ev(() => !!document.querySelector('#screen [data-act="settings"]')));
  await ev(() => document.querySelector('#screen [data-act="settings"]').click());
  T.check("settings screen opens from the title", await ev(() => !!document.querySelector("#screen .settings-card")));
  await ev(() => {
    const fire = (id, v, type) => { const el = document.querySelector(id); if (el.type === "checkbox") el.checked = v; else el.value = v; el.dispatchEvent(new Event(type, { bubbles: true })); };
    fire("#set-sensitivity", "1.6", "input");
    fire("#set-textSize", "large", "change");
    fire("#set-invertY", true, "change");
    fire("#set-fov", "80", "input");
  });
  T.check("slider shows its value", (await ev(() => document.querySelector("#out-sensitivity").textContent)) === "1.6×");
  T.check("text size applies right away", (await ev(() => getComputedStyle(document.documentElement).fontSize)) === "23px");
  await page.reload();
  await page.waitForFunction(() => window.AI && AI.engine);
  const kept = await ev(() => ({ s: AI.settings.sensitivity, t: AI.settings.textSize, inv: AI.settings.invertY, fov: AI.engine.camera.fov, fs: getComputedStyle(document.documentElement).fontSize }));
  T.check("settings are saved across a reload", kept.s === 1.6 && kept.t === "large" && kept.inv === true && kept.fov === 80 && kept.fs === "23px", kept);
  await ev(() => AI.resetSettings());
  T.check("reset restores defaults", await ev(() => AI.settings.sensitivity === 1 && AI.settings.fov === 70 && AI.engine.camera.fov === 70));
  // keys saved by the older version (Q/E turned, Space used things) move to the new layout
  await ev(() => localStorage.setItem("accessInspector.settings.v1", JSON.stringify({ keys: { forward: "KeyW", back: "KeyS", left: "KeyA", right: "KeyD", turnLeft: "KeyQ", turnRight: "KeyE", lookUp: "KeyR", lookDown: "KeyF", run: "ShiftLeft", checklist: "KeyC", help: "KeyH", describe: "KeyP" } })));
  await page.reload();
  await page.waitForFunction(() => window.AI && AI.engine);
  const mig = await ev(() => ({ ...AI.settings.keys }));
  const vals = Object.values(mig).filter(Boolean);
  T.check("old saved keys move to the new layout without clashes", mig.turnLeft === "KeyZ" && mig.turnRight === "KeyX" && mig.use === "KeyE" && mig.jump === "Space" && mig.describe === "KeyP" && mig.skip === null && new Set(vals).size === vals.length, mig);
  await ev(() => AI.resetSettings());

  // ---------------------------------------------------------------- phase 1 HUD
  await page.mouse.click(5, 5); // a user gesture, so audio can start
  await ev(() => AI.debug.startP1("museum"));
  await sleep(1500);
  T.check("audio starts after a click", await ev(() => AI.audio.ready));
  const comp = await ev(() => ({ hidden: document.querySelector("#compass").hidden, beacons: AI.engine.beacons.children.length }));
  T.check("a real inspection has no guide arrows", comp.hidden && comp.beacons === 0, comp);
  const bill = await ev(() => {
    const D = AI.debug, S = D.S, before = document.querySelector("#bill").textContent;
    const spot = S.loc.spots.find((x) => x.barrier && x.fixes.some((f) => f.cost > 0));
    const fix = spot.fixes.filter((f) => f.cost > 0).sort((a, b) => b.cost - a.cost)[0];
    S.insp[spot.id] = { tool: spot.tool, answer: "no", correct: true, tried: [spot.tool] };
    D.inspectPanel(spot);
    document.querySelector(`#panel [data-act="fix"][data-arg="${fix.id}"]`).click();
    const pop = (document.querySelector("#bill .bill-pop") || {}).textContent;
    const after = document.querySelector("#bill").textContent;
    const noLimit = [...document.querySelectorAll('#panel [data-act="fix"]')].every((b) => b.getAttribute("aria-disabled") !== "true");
    document.querySelector('#panel [data-act="fix"][data-arg="none"]').click();
    const back = document.querySelector("#bill").textContent;
    D.ACTS.closePanel();
    delete S.insp[spot.id];
    return { before, after, pop, cost: fix.cost, noLimit, back };
  });
  T.check("the HUD keeps a running repair bill", /Repair bill \$0/.test(bill.before) && bill.after.includes(bill.cost.toLocaleString("en-US")) && /^\+\$/.test(bill.pop || ""), bill);
  T.check("there's no budget limit, and undoing a fix takes it off the bill", bill.noLimit && /Repair bill \$0/.test(bill.back), bill);
  for (const [w, h, ts] of [[1280, 720, "normal"], [900, 600, "normal"], [1100, 680, "larger"]]) {
    await page.setViewportSize({ width: w, height: h });
    await ev((ts) => { AI.setSetting("textSize", ts); AI.debug.toast("A test message that is long enough to wrap onto a second line, just to be sure.", "info"); }, ts);
    await sleep(400);
    const ov = await ev(() => {
      const r = (s) => document.querySelector(s).getBoundingClientRect();
      const hit = (a, b) => !(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top);
      const boxes = { info: r("#hud-info"), mode: r("#hud-mode"), compass: r("#compass"), toasts: r("#toasts") };
      const names = Object.keys(boxes), bad = [];
      for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) if (boxes[names[i]].width && boxes[names[j]].width && hit(boxes[names[i]], boxes[names[j]])) bad.push(names[i] + "/" + names[j]);
      return bad;
    });
    T.check(`HUD boxes don't overlap at ${w}×${h}, ${ts} text`, ov.length === 0, ov.join(", ") || undefined);
  }
  await ev(() => AI.setSetting("textSize", "normal"));
  await page.setViewportSize({ width: 1100, height: 680 });

  // hover highlight on a plain door (one with no inspection marker on it)
  await ev(() => { AI.debug.startP1("zoo"); const E = AI.engine; E.place(-24.9, -38.5, Math.PI / 2); E.player.pitch = -0.05; });
  await until(() => AI.engine.hl.visible);
  const hov = await ev(() => ({ id: AI.engine.hover && AI.engine.hover.id, type: AI.engine.hover && AI.engine.hover.type, vis: AI.engine.hl.visible }));
  T.check("hovering a door outlines it", hov.vis && hov.type === "door", hov);
  await ev(() => AI.debug.startP1("museum"));
  await sleep(300);

  // ---------------------------------------------------------------- pause menu
  await ev(() => AI.debug.ACTS.pause());
  await sleep(250);
  const items = await ev(() => [...document.querySelectorAll("#panel button")].map((b) => b.textContent.trim()));
  T.check("pause menu has resume, settings, controls, unstuck, restart, quit", ["Resume", "Settings", "Controls", "Stuck? Go back to the start point", "Restart this inspection", "Quit to the title screen"].every((x) => items.includes(x)), items);
  T.check("game is paused under the menu", await ev(() => AI.engine.paused));
  await ev(() => document.querySelector('#panel [data-act="settings"]').click());
  await sleep(200);
  T.check("settings open from the pause menu", (await panel()) === "settings");
  await page.keyboard.press("Escape");
  await sleep(450);
  T.check("Esc goes back from settings to the pause menu", (await panel()) === "pause");
  await page.keyboard.press("Escape");
  await sleep(450);
  T.check("Esc again resumes", (await panel()) === null);

  // unstuck and restart
  const st = await ev(() => { const s = AI.debug.S.loc.start.inspector; AI.engine.place(s.x + 6, s.z - 6, 1); AI.debug.ACTS.pause(); document.querySelector('#panel [data-act="unstuck"]').click(); return s; });
  await until((s) => Math.hypot(AI.engine.player.x - s.x, AI.engine.player.z - s.z) < 0.5, st);
  const back = await ev(() => ({ x: AI.engine.player.x, z: AI.engine.player.z }));
  T.check("'Stuck?' puts you back at the start", Math.hypot(back.x - st.x, back.z - st.z) < 0.5, back);
  await ev(() => { AI.debug.S.insp.msGlare = { tool: true, tried: [], answer: "no", correct: true }; AI.debug.ACTS.pause(); document.querySelector('#panel [data-act="restart"]').click(); });
  await sleep(200);
  T.check("restart asks first", (await panel()) === "confirm");
  await ev(() => document.querySelector('#panel [data-act="restartYes"]').click());
  await sleep(600);
  const rs = await ev(() => ({ panel: !document.querySelector("#panel").hidden, insp: Object.keys(AI.debug.S.insp).length, phase: AI.debug.S.phase }));
  T.check("restart clears progress and closes the menu", !rs.panel && rs.insp === 0 && rs.phase === "p1", rs);

  // ---------------------------------------------------------------- captions and sounds
  await ev(() => AI.audio.chime());
  await sleep(100);
  T.check("sounds show captions", (await ev(() => document.querySelector("#captions").textContent)) === "[Elevator chimes]");
  await ev(() => { AI.setSetting("captions", false); document.querySelector("#captions").hidden = true; AI.audio.door(true, null); });
  await sleep(100);
  T.check("captions can be turned off", await ev(() => document.querySelector("#captions").hidden));
  await ev(() => AI.setSetting("captions", true));
  await ev(() => { const D = AI.debug; D.S.fixes = { msCross: "aps" }; AI.engine.load(D.S.loc, { fixes: D.S.fixes }); const E = AI.engine; E.place(0, 30, Math.PI); E.keys = { KeyW: true }; E.simulate(1.5); E.keys = {}; });
  await sleep(200);
  T.check("crossing signal chirps at the museum crosswalk", /Crossing signal/.test(await ev(() => document.querySelector("#captions").textContent)));
  await ev(() => AI.debug.startP1("zoo"));
  await ev(() => { const E = AI.engine; E.place(-13, -35, Math.PI / 2); });
  await until(() => AI.audio._pendingAmb === "tunnel");
  T.check("the underpass sounds like a tunnel", (await ev(() => AI.audio._pendingAmb)) === "tunnel");
  await ev(() => { const E = AI.engine; E.place(0, 10, 0); });
  await until(() => AI.audio._pendingAmb === "outdoor");
  T.check("outside sounds like outdoors", (await ev(() => AI.audio._pendingAmb)) === "outdoor");

  // ---------------------------------------------------------------- comfort and quality
  await ev(() => AI.setSetting("reduceMotion", true));
  T.check("reduce motion sets a page class", await ev(() => document.body.classList.contains("reduce-motion")));
  await ev(() => AI.setSetting("reduceMotion", false));
  for (const q of ["low", "medium", "high", "auto"]) {
    const r = await ev((q) => { AI.setSetting("quality", q); const R = AI.engine.renderer; return { pr: R.getPixelRatio(), sh: R.shadowMap.enabled }; }, q);
    T.check(`quality "${q}" applies`, q === "low" ? !r.sh && r.pr <= 0.75 : r.sh, r);
  }

  // ---------------------------------------------------------------- controller
  const pad = await ev(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const gp = { connected: true, id: "test pad", index: 0, mapping: "standard", axes: [0, -1, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    navigator.getGamepads = () => [gp];
    const frames = (n) => new Promise((r) => { const f = () => (--n <= 0 ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); });
    const press = async (i) => { gp.buttons[i].pressed = true; await frames(3); gp.buttons[i].pressed = false; await frames(3); };
    const E = AI.engine, x0 = E.player.x, z0 = E.player.z;
    await frames(12);
    gp.axes = [0, 0, 0, 0];
    const moved = Math.hypot(E.player.x - x0, E.player.z - z0);
    await press(9);
    const paused = document.querySelector("#panel").dataset.kind;
    await press(13);
    const focus = document.activeElement && document.activeElement.textContent.trim();
    await press(1);
    const closed = document.querySelector("#panel").hidden;
    navigator.getGamepads = () => [];
    return { moved, paused, focus, closed };
  });
  T.check("left stick moves", pad.moved > 0.2, pad.moved.toFixed(2) + " m");
  T.check("Start opens the pause menu", pad.paused === "pause");
  T.check("D-pad moves focus in menus", !!pad.focus, pad.focus);
  T.check("B closes the menu", pad.closed);

  const swap = await ev(async () => {
    const frames = (n) => new Promise((r) => { const f = () => (--n <= 0 ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); });
    const gp = { connected: true, id: "test pad", index: 0, mapping: "standard", axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    navigator.getGamepads = () => [gp];
    const press = async (i) => { gp.buttons[i].pressed = true; await frames(3); gp.buttons[i].pressed = false; await frames(3); };
    AI.setSetting("padLayout", "both");
    await frames(2);
    await press(9);
    const opened = document.querySelector("#panel").dataset.kind;
    await press(0); // physical A is now "back"
    const closed = document.querySelector("#panel").hidden;
    const yaw0 = AI.engine.player.yaw;
    gp.axes = [1, 0, 0, 0]; // left stick now looks
    await frames(8);
    gp.axes = [0, 0, 0, 0];
    const turned = Math.abs(AI.engine.player.yaw - yaw0);
    navigator.getGamepads = () => [];
    AI.setSetting("padLayout", "standard");
    return { opened, closed, turned };
  });
  T.check("controller layout: swapped A/B and sticks work", swap.opened === "pause" && swap.closed && swap.turned > 0.05, swap);

  // each controller action can move to any button
  const remap = await ev(async () => {
    const frames = (n) => new Promise((r) => { const f = () => (--n <= 0 ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); });
    const gp = { connected: true, id: "test pad", index: 0, mapping: "standard", axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    navigator.getGamepads = () => [gp];
    const press = async (i) => { gp.buttons[i].pressed = true; await frames(3); gp.buttons[i].pressed = false; await frames(3); };
    const btn = (a) => document.querySelector(`[data-act="rebindPad"][data-arg="${a}"]`);
    const msg = () => document.querySelector("#pad-msg").textContent;
    const out = {};
    AI.debug.ACTS.pause();
    document.querySelector('#panel [data-act="settings"]').click();
    btn("describe").click();
    out.waiting = btn("describe").classList.contains("listening");
    await press(7);
    out.bound = AI.settings.padButtons.describe === 7 && document.getElementById("padval-describe").textContent === "RT";
    out.saved = JSON.parse(localStorage.getItem("accessInspector.settings.v1")).padButtons.describe === 7;
    btn("checklist").click();
    await press(2); // X belongs to "Show the controls", so the two swap
    out.swapped = AI.settings.padButtons.checklist === 2 && AI.settings.padButtons.help === 3;
    out.swapMsg = msg();
    btn("use").click();
    await press(13); // D-pad down: refused, because Use works in menus
    out.dpadRefused = AI.settings.padButtons.use === 0 && /D-pad/.test(msg());
    btn("back").click();
    await press(9); // Start cancels
    out.startCancels = AI.settings.padButtons.back === 1 && msg() === "No change." && document.querySelector("#panel").dataset.kind === "settings";
    btn("back").click();
    document.dispatchEvent(new KeyboardEvent("keydown", { code: "Escape", key: "Escape", bubbles: true }));
    out.escCancels = AI.engine.padCapture === null && msg() === "No change." && document.querySelector("#panel").dataset.kind === "settings";
    btn("back").click();
    AI.debug.ACTS.pause(); // leaving Settings ends the wait
    out.leaveEnds = AI.engine.padCapture === null;
    AI.debug.ACTS.closePanel();
    await frames(3);
    document.querySelector("#toasts").innerHTML = "";
    await press(7);
    out.worksInGame = /Inspected \d+ of/.test(document.querySelector("#toasts").textContent);
    AI.debug.ACTS.help && AI.debug.ACTS.help();
    out.helpText = /RT<\/strong> says what's around you/.test(document.querySelector("#panel").innerHTML) && /X<\/strong> checklist/.test(document.querySelector("#panel").innerHTML);
    AI.debug.ACTS.closePanel();
    AI.bindPad("describe", 12);
    AI.bindPad("checklist", 3);
    navigator.getGamepads = () => [];
    out.reset = AI.settings.padButtons.describe === 12 && AI.settings.padButtons.checklist === 3 && AI.settings.padButtons.help === 2;
    return out;
  });
  T.check("controller buttons: press a button to give it to an action, and it saves", remap.waiting && remap.bound && remap.saved, remap);
  T.check("controller buttons: taking another action's button swaps them, and says so", remap.swapped && /moved to Y/.test(remap.swapMsg), remap.swapMsg);
  T.check("controller buttons: Use can't go on the D-pad (it moves through menus)", remap.dpadRefused);
  T.check("controller buttons: Start or Esc cancels, and leaving Settings ends the wait", remap.startCancels && remap.escCancels && remap.leaveEnds);
  T.check("controller buttons: the new button works in the game, and the help text shows it", remap.worksInGame && remap.helpText);
  T.check("controller buttons: put back", remap.reset);

  // ---------------------------------------------------------------- graphics card reset
  const cl = await ev(async () => {
    const ext = AI.engine.renderer.getContext().getExtension("WEBGL_lose_context");
    if (!ext) return { skip: true };
    ext.loseContext();
    await new Promise((r) => setTimeout(r, 500));
    const msg = document.querySelector("#loading").hidden ? "" : document.querySelector("#loading").textContent;
    ext.restoreContext();
    await new Promise((r) => setTimeout(r, 1500));
    return { lostMsg: msg, recovered: !AI.engine.contextLost, phase: AI.debug.S.phase };
  });
  T.check("graphics reset shows a message and recovers", cl.skip || (cl.lostMsg && cl.recovered && cl.phase === "p1"), cl);

  // ---------------------------------------------------------------- switching tabs pauses
  await ev(() => { Object.defineProperty(document, "hidden", { configurable: true, get: () => true }); document.dispatchEvent(new Event("visibilitychange")); });
  await sleep(200);
  T.check("switching tabs pauses the game", (await panel()) === "pause");
  await ev(() => { delete document.hidden; document.dispatchEvent(new Event("visibilitychange")); AI.debug.ACTS.closePanel(); });

  // ---------------------------------------------------------------- saved results
  const best = await ev(() => { AI.recordResult("zoo", 7, 10); return JSON.parse(localStorage.getItem("accessInspector.progress.v1")); });
  T.check("best results are saved", best && best.best && best.best.zoo && best.best.zoo.points === 7, best);
  await ev(() => localStorage.clear());

  // ---------------------------------------------------------------- key remapping
  await ev(() => { AI.debug.startP1("zoo"); AI.debug.ACTS.pause(); document.querySelector('#panel [data-act="settings"]').click(); });
  await sleep(200);
  await ev(() => document.querySelector('[data-act="rebind"][data-arg="forward"]').click());
  T.check("key button waits for a key", (await ev(() => document.querySelector("#keyval-forward").textContent)) === "Press a key…");
  await page.keyboard.press("KeyI");
  await sleep(150);
  const kb = await ev(() => ({ forward: AI.settings.keys.forward, label: document.querySelector("#keyval-forward").textContent, msg: document.querySelector("#key-msg").textContent, panel: document.querySelector("#panel").dataset.kind }));
  T.check("pressing a key rebinds it, and the menu stays open", kb.forward === "KeyI" && kb.label === "I" && kb.panel === "settings", kb);
  await ev(() => document.querySelector('[data-act="rebind"][data-arg="back"]').click());
  await page.keyboard.press("KeyI");
  await sleep(150);
  const sw = await ev(() => ({ back: AI.settings.keys.back, forward: AI.settings.keys.forward, msg: document.querySelector("#key-msg").textContent }));
  T.check("taking another action's key swaps the two", sw.back === "KeyI" && sw.forward === "KeyS" && /moved to S/.test(sw.msg), sw);
  await ev(() => document.querySelector('[data-act="rebind"][data-arg="turnLeft"]').click());
  await page.keyboard.press("Escape");
  await sleep(150);
  T.check("Esc cancels without closing settings", (await ev(() => AI.settings.keys.turnLeft === "KeyZ" && document.querySelector("#panel").dataset.kind === "settings")));
  await ev(() => document.querySelector('[data-act="rebind"][data-arg="turnLeft"]').click());
  await page.keyboard.press("Digit2");
  await sleep(150);
  T.check("keys the game needs can't be taken", (await ev(() => AI.settings.keys.turnLeft === "KeyZ" && /already used/.test(document.querySelector("#key-msg").textContent))));
  const mv = await ev(() => { AI.debug.ACTS.closePanel(); const E = AI.engine; E.place(0, 10, 0); const z0 = E.player.z; E.keys = { KeyS: true }; E.simulate(0.5); E.keys = {}; E.simulate(1); const zS = E.player.z; E.keys = { KeyW: true }; E.simulate(0.5); const zW = E.player.z; E.keys = {}; return { forwardWithS: z0 - zS, withW: zW - zS }; });
  T.check("the new key moves you, the old one doesn't", mv.forwardWithS > 0.3 && Math.abs(mv.withW) < 0.01, mv);
  await ev(() => AI.debug.ACTS.help());
  T.check("help shows your keys", /\bS\b/.test(await ev(() => document.querySelector("#panel .controls li:nth-child(2)").textContent)));
  // jumping: Space by default, about half a meter, never in a wheelchair
  await ev(() => { AI.debug.ACTS.closePanel(); });
  const jump = await ev(() => {
    const E = AI.engine, P = E.player;
    E.setMode("walk"); E.place(0, 10, 0); E.simulate(0.5);
    const y0 = P.y; let top = y0;
    E.wantJump = true;
    for (let i = 0; i < 90; i++) { E.simulate(1 / 60); top = Math.max(top, P.y); }
    const back = Math.abs(P.y - y0) < 0.001 && P.vy === 0;
    E.setMode("chair"); E.place(0, 10, 0); E.simulate(0.5);
    const c0 = P.y; let ctop = c0;
    E.wantJump = true;
    for (let i = 0; i < 60; i++) { E.simulate(1 / 60); ctop = Math.max(ctop, P.y); }
    E.setMode("walk");
    return { height: +(top - y0).toFixed(3), back, chair: +(ctop - c0).toFixed(3) };
  });
  T.check("a jump goes about half a meter up and lands again", jump.height > 0.35 && jump.height < 0.6 && jump.back, jump);
  T.check("you can't jump in a wheelchair", jump.chair === 0, jump);
  const spaceJump = await ev(() => {
    const E = AI.engine; E.place(0, 10, 0); E.simulate(0.5);
    document.body.dispatchEvent(new KeyboardEvent("keydown", { code: "Space", bubbles: true }));
    document.body.dispatchEvent(new KeyboardEvent("keyup", { code: "Space", bubbles: true }));
    const y0 = E.player.y; E.simulate(0.15); return E.player.y - y0;
  });
  T.check("Space jumps", spaceJump > 0.2, spaceJump);
  const speeds = await ev(() => {
    const E = AI.engine, P = E.player;
    const run = (m) => { AI.setSetting("moveSpeed", m); E.place(0, 10, 0); E.simulate(0.4); const z0 = P.z; E.keys = { [AI.settings.keys.forward]: true }; E.simulate(1); E.keys = {}; const d = Math.abs(P.z - z0); E.simulate(0.5); return d; };
    const normal = run(1), fast = run(1.5), slow = run(0.6);
    AI.setSetting("moveSpeed", 1);
    return { normal: +normal.toFixed(2), fast: +fast.toFixed(2), slow: +slow.toFixed(2) };
  });
  T.check("walking is quicker than before (over 3.5 m in a second)", speeds.normal > 3.5, speeds);
  T.check("the walking speed setting changes your pace", speeds.fast > speeds.normal * 1.3 && speeds.slow < speeds.normal * 0.75, speeds);
  await ev(() => { AI.resetSettings(); AI.debug.ACTS.closePanel(); });
  T.check("reset restores the default keys", await ev(() => AI.settings.keys.forward === "KeyW" && AI.settings.keys.back === "KeyS"));

  // ---------------------------------------------------------------- quitting asks first
  await ev(() => { AI.debug.ACTS.pause(); document.querySelector('#panel [data-act="quit"]').click(); });
  await sleep(150);
  T.check("quitting mid-inspection asks first", (await panel()) === "confirm" && (await ev(() => AI.debug.S.phase)) === "p1");
  await ev(() => document.querySelector('#panel [data-act="pause"]').click());
  T.check("cancel goes back to the pause menu", (await panel()) === "pause");
  await ev(() => AI.debug.ACTS.closePanel());

  // ---------------------------------------------------------------- say what's around you (screen readers)
  await ev(() => AI.debug.ACTS.practice());
  await until(() => AI.debug.S.phase === "practice" && document.querySelector("#panel").hidden);
  // in the room, facing the wall between it and the dark back hallway: the hallway is out of sight
  const behindWall = await ev(() => { const E = AI.engine; E.place(0, 4, 0); E.player.vx = E.player.vz = 0; return AI.debug.describeAround(); });
  T.check("describe: names your practice step", /^Practice: Look around/.test(behindWall), behindWall.slice(0, 90));
  T.check("describe: lists things you can see, with distance and direction", /You can see: .*\d+ feet (straight ahead|ahead on your (left|right)|to your (left|right))/.test(behindWall));
  T.check("describe: leaves out things behind a wall", !/Back hallway lighting/.test(behindWall));
  const inHall = await ev(() => { const E = AI.engine; E.place(2.5, -6.8, Math.PI / 4); return AI.debug.describeAround(); });
  T.check("describe: lists them once you can see them", /Back hallway lighting \(not inspected yet\), \d+ feet/.test(inHall), inHall.slice(-120));
  const wallNear = await ev(() => { const E = AI.engine; E.place(0, 5.4, Math.PI); return AI.debug.describeAround(); });
  T.check("describe: warns about a wall right in front of you", /Something solid is (right in front of you|\d+ feet? straight ahead)/.test(wallNear));
  const keyed = await ev(async () => {
    document.querySelector("#toasts").innerHTML = "";
    document.dispatchEvent(new KeyboardEvent("keydown", { code: AI.settings.keys.describe, bubbles: true }));
    document.dispatchEvent(new KeyboardEvent("keyup", { code: AI.settings.keys.describe, bubbles: true }));
    await new Promise((r) => setTimeout(r, 50));
    const viaKey = document.querySelector("#toasts").textContent;
    document.querySelector("#toasts").innerHTML = "";
    AI.engine.emit("pad", "describe");
    return { viaKey, viaPad: document.querySelector("#toasts").textContent, live: document.querySelector("#toasts").getAttribute("aria-live") };
  });
  T.check(`describe: the ${await ev(() => AI.keyName(AI.settings.keys.describe))} key and D-pad up both read it out, in a live region`, /Practice: /.test(keyed.viaKey) && /Practice: /.test(keyed.viaPad) && keyed.live === "polite", keyed);
  await ev(() => { const S = AI.debug.S; S.practice.look = 5; });
  await until(() => AI.debug.S.practice.step > 0);
  const target = await ev(() => AI.debug.describeAround());
  T.check("describe: says which way your practice target is", /Your target is \d+ feet/.test(target), target.slice(0, 120));
  const goal = await ev(async () => { AI.debug.startP1("zoo"); AI.debug.startP2("maya"); await new Promise((r) => setTimeout(r, 1500)); AI.debug.ACTS.closePanel(); return AI.debug.describeAround(); });
  T.check("describe: in a visit, says where the goal is", /^Goal: .+, \d+ feet/.test(goal), goal.slice(0, 80));
  // Go home has a key: the button shows it, one press only asks, a second press within 3 seconds goes home
  const home = await ev(() => {
    const D = AI.debug, S = D.S, press = () => document.dispatchEvent(new KeyboardEvent("keydown", { code: AI.settings.keys.giveup, bubbles: true }));
    const label = [...document.querySelectorAll("#hud button")].map((b) => b.textContent).find((t) => /Go home/.test(t)) || "";
    const before = !S.run.done;
    press();
    const afterOne = !S.run.done, asked = /again to go home/.test(document.querySelector("#toasts").textContent);
    press();
    return { label, before, afterOne, asked, afterTwo: S.run.done || S.phase !== "p2", key: AI.settings.keys.giveup };
  });
  T.check("go home: the button shows its key, one press asks, two presses go home", /Go home \(G\)/.test(home.label) && home.before && home.afterOne && home.asked && home.afterTwo, home);

  // ---------------------------------------------------------------- touch screens
  const tc = await ev(async () => {
    const c = document.querySelector("#view"), E = AI.engine;
    const frames = (n) => new Promise((r) => { const f = () => (--n <= 0 ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); });
    const mk = (id, x, y) => new Touch({ identifier: id, target: c, clientX: x, clientY: y });
    const fire = (type, t) => c.dispatchEvent(new TouchEvent(type, { changedTouches: [t], touches: type === "touchend" ? [] : [t], cancelable: true, bubbles: true }));
    AI.debug.startP1("zoo");
    E.place(0, 10, 0);
    await frames(3);
    const z0 = E.player.z;
    fire("touchstart", mk(1, 120, 420));
    fire("touchmove", mk(1, 120, 360));
    await frames(15);
    const stick = !document.querySelector("#stick").hidden;
    fire("touchend", mk(1, 120, 360));
    const moved = z0 - E.player.z;
    const yaw0 = E.player.yaw;
    fire("touchstart", mk(2, 800, 300));
    fire("touchmove", mk(2, 700, 300));
    fire("touchend", mk(2, 700, 300));
    const turned = Math.abs(E.player.yaw - yaw0);
    // tap the locked men's room door
    E.place(-24.9, -38.5, Math.PI / 2);
    E.player.pitch = -0.05;
    document.querySelector("#toasts").innerHTML = "";
    await frames(3);
    const r = c.getBoundingClientRect();
    fire("touchstart", mk(3, r.left + r.width / 2, r.top + r.height / 2));
    fire("touchend", mk(3, r.left + r.width / 2, r.top + r.height / 2));
    await frames(2);
    return { moved, stick, turned, tapped: document.querySelector("#toasts").textContent, touchUI: document.body.classList.contains("touch") };
  });
  T.check("touch: the left side is a stick that moves you", tc.moved > 0.2 && tc.stick, tc);
  T.check("touch: dragging on the right looks around", tc.turned > 0.05);
  T.check("touch: tapping a door uses it", tc.tapped.length > 0, tc.tapped);
  T.check("Menu button in the HUD opens the pause menu", await ev(() => { const b = [...document.querySelectorAll("#hud-buttons button")].find((x) => /Menu/.test(x.textContent)); if (!b) return false; b.click(); return document.querySelector("#panel").dataset.kind === "pause"; }));
  await ev(() => AI.debug.ACTS.closePanel());
  T.check("mode chips can be clicked", await ev(() => { document.querySelector('#hud-mode [data-arg="chair"]').click(); return AI.engine.player.mode === "chair"; }));

  // ---------------------------------------------------------------- continue where you left off
  await ev(() => {
    const D = AI.debug;
    D.startP1("museum");
    D.S.insp.msGlare = { tool: true, tried: [], answer: "no", correct: true };
    D.S.insp.msDesk = { tool: true, tried: [], answer: "no", correct: true };
    D.S.fixes.msDesk = "shelf";
    AI.engine.place(10, 5, 1);
    D.ACTS.pause();
    document.querySelector('#panel [data-act="quit"]').click();
    document.querySelector('#panel [data-act="title"]').click();
  });
  await page.reload();
  await page.waitForFunction(() => window.AI && AI.engine);
  const cont = await ev(() => { const b = document.querySelector('#screen [data-act="continue"]'); return b ? b.textContent : null; });
  T.check("the title screen offers to continue", /Continue: Hillcrest Art Museum, inspection/.test(cont || ""), cont);
  await ev(() => document.querySelector('#screen [data-act="continue"]').click());
  await sleep(600);
  const back2 = await ev(() => ({ phase: AI.debug.S.phase, insp: Object.keys(AI.debug.S.insp).length, fix: AI.debug.S.fixes.msDesk, x: +AI.engine.player.x.toFixed(1), z: +AI.engine.player.z.toFixed(1) }));
  T.check("continuing brings back your notes, fixes and place", back2.phase === "p1" && back2.insp === 2 && back2.fix === "shelf" && Math.hypot(back2.x - 10, back2.z - 5) < 0.6, back2);
  await ev(() => AI.debug.ACTS.report());
  await page.reload();
  await page.waitForFunction(() => window.AI && AI.engine);
  await ev(() => document.querySelector('#screen [data-act="continue"]').click());
  await sleep(300);
  T.check("after the inspection, continuing goes to the report", await ev(() => AI.debug.S.phase === "report" && !!document.querySelector('#screen [data-act="p2intro"]')));
  await ev(() => AI.debug.ACTS.end("0"));
  await page.reload();
  await page.waitForFunction(() => window.AI && AI.engine);
  T.check("finishing a place clears the saved run", await ev(() => !document.querySelector('#screen [data-act="continue"]')));
  await ev(() => localStorage.clear());

  // ---------------------------------------------------------------- speed test ("Test this computer")
  await ev(() => { AI.debug.ACTS.title(); AI.debug.ACTS.settings(); });
  const sp = await ev(async () => {
    const btn = document.querySelector('#screen [data-act="speedTest"]');
    if (!btn) return { btn: false };
    AI.debug.speedTest({ perView: 0.08, warm: 0.1 });
    const during = { running: AI.debug.speedRunning(), banner: !document.querySelector("#speedtest").hidden, live: document.querySelector("#speedtest-msg").getAttribute("aria-live"), focus: document.activeElement && document.activeElement.dataset.act };
    const t0 = performance.now();
    while (AI.debug.speedRunning() && performance.now() - t0 < 60000) await new Promise((r) => setTimeout(r, 100));
    const r = AI.debug.speedResult();
    return { btn: true, during, done: !AI.debug.speedRunning(), rows: r && r.rows.length, frames: r && r.rows.map((x) => x.frames), h1: document.querySelector("#screen h1").textContent, text: (document.querySelector("#speed-text") || {}).value || "", bannerGone: document.querySelector("#speedtest").hidden };
  });
  T.check("speed test: Settings offers it, and it tours all three places with a Stop button", sp.btn && sp.during.running && sp.during.banner && sp.during.live === "polite" && sp.during.focus === "stopSpeedTest" && sp.done && sp.rows === 3 && sp.frames.every((n) => n > 0) && sp.bannerGone, sp);
  T.check("speed test: gives a plain verdict and a result to copy", /^(Smooth|Mostly smooth|Choppy)$/.test(sp.h1) && /speed test, \d{4}-\d\d-\d\d: (Smooth|Mostly smooth|Choppy)\..*Graphics chip: .* fps/.test(sp.text), sp.text.slice(0, 140));
  const stops = await ev(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const backInSettings = () => !AI.debug.speedRunning() && !!document.querySelector("#screen .settings-card") && document.querySelector("#speedtest").hidden;
    const out = {};
    AI.debug.ACTS.speedBack();
    AI.debug.speedTest(); await wait(300);
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true }));
    await wait(100);
    out.esc = backInSettings() && /stopped/.test(document.querySelector("#speed-msg").textContent);
    AI.debug.speedTest(); await wait(300);
    document.querySelector("#speedtest button").click();
    await wait(100);
    out.stopButton = backInSettings();
    AI.debug.speedTest(); await wait(300);
    AI.engine.emit("pad", "b");
    await wait(100);
    out.padB = backInSettings();
    AI.debug.speedTest(); await wait(300);
    Object.defineProperty(document, "hidden", { value: true, configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
    delete document.hidden;
    await wait(100);
    out.tabHidden = backInSettings() && /tab was hidden/.test(document.querySelector("#speed-msg").textContent);
    // not offered mid-game, where it would replace the place you're in
    AI.debug.ACTS.practice(); await wait(300);
    AI.debug.ACTS.pause(); AI.debug.ACTS.settings();
    out.notInPause = document.querySelector("#panel").dataset.kind === "settings" && !document.querySelector('#panel [data-act="speedTest"]');
    AI.debug.ACTS.title(); await wait(200);
    out.titleBack = !!document.querySelector("#screen .title-block") && !!AI.engine.attract && !AI.engine.speedTest;
    return out;
  });
  T.check("speed test: Esc, the Stop button, controller B and hiding the tab all stop it", stops.esc && stops.stopButton && stops.padB && stops.tabHidden, stops);
  T.check("speed test: not offered from the pause menu, and the title screen comes back after", stops.notInPause && stops.titleBack, stops);

  // ---------------------------------------------------------------- Automatic graphics remembers where it settled
  // Feed the frame watcher slow frames, then fast ones, the way a slower laptop would.
  const feed = (ms, seconds) => ev(([ms, seconds]) => {
    const E = AI.engine, was = E.paused;
    E.paused = false; // only for these synchronous calls, so no game frame runs in between
    for (let t = 0; t < seconds; t += ms / 1000) E.watchFrameTime(ms / 1000);
    E.paused = was;
    return { scale: +E.scale.toFixed(3), saved: AI.settings.autoScale, stored: JSON.parse(localStorage.getItem("accessInspector.settings.v1") || "{}").autoScale };
  }, [ms, seconds]);
  await ev(() => { AI.setSetting("quality", "auto"); AI.setSetting("autoScale", 1); AI.engine.scale = 1; AI.engine.frameAvg = 1 / 60; AI.engine.qualityT = 0; });
  const slow = await feed(40, 8);
  await page.reload();
  await page.waitForFunction(() => window.AI && AI.engine);
  const after = await ev(() => ({ scale: +AI.engine.scale.toFixed(3), ratio: AI.engine.renderer.getPixelRatio() }));
  const qSwap = await ev(() => {
    AI.setSetting("quality", "high");
    const high = AI.engine.scale;
    AI.setSetting("quality", "auto");
    return { high, auto: +AI.engine.scale.toFixed(3) };
  });
  const fast = await feed(8, 40);
  T.check("Automatic graphics lowers the resolution on a slow computer and starts there next time", slow.scale < 1 && slow.saved === slow.scale && slow.stored === slow.scale && after.scale === slow.scale && qSwap.high === 1 && qSwap.auto === slow.scale, { slow, after, qSwap });
  T.check("Automatic graphics raises the resolution again when there's room, and remembers that too", fast.scale > slow.scale && fast.saved === fast.scale, { slow, fast });
  await ev(() => { AI.setSetting("autoScale", 1); localStorage.clear(); });

  // ---------------------------------------------------------------- no WebGL at all
  const ctx2 = await browser.newContext();
  const p2 = await ctx2.newPage();
  await p2.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...a) { return /webgl/i.test(type) ? null : orig.call(this, type, ...a); };
  });
  await p2.goto(require("./lib").GAME_URL);
  await sleep(1500);
  T.check("without WebGL, a clear help screen shows", await p2.evaluate(() => /3D graphics couldn't start/.test(document.querySelector("#screen").textContent)));
  await ctx2.close();

  // ---------------------------------------------------------------- storage blocked (private mode, school lockdowns)
  const ctx3 = await browser.newContext();
  const p3 = await ctx3.newPage();
  const errs3 = [];
  p3.on("pageerror", (e) => errs3.push(e.message));
  await p3.addInitScript(() => Object.defineProperty(window, "localStorage", { get() { throw new Error("storage blocked"); } }));
  await p3.goto(require("./lib").GAME_URL);
  await p3.waitForFunction(() => window.AI && AI.engine, null, { timeout: 20000 }).catch(() => {});
  const okBlocked = await p3.evaluate(() => { AI.setSetting("fov", 90); AI.recordResult("zoo", 5, 10); AI.debug.startP1("zoo"); return AI.engine.camera.fov === 90 && AI.debug.S.phase === "p1"; }).catch((e) => "error: " + e.message);
  T.check("works when the browser blocks saving", okBlocked === true && errs3.length === 0, errs3.join("; ") || String(okBlocked));
  await ctx3.close();

  await browser.close();
  T.done(errors);
})();
