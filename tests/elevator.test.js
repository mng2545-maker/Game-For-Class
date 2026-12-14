// The apartment elevator: call button, doors, riding between floors, and the door timer barrier.
// The elevator runs on game time, so this test fast-forwards with AI.engine.simulate().
const { launch, openGame, suite } = require("./lib");
const DX = 300;

(async () => {
  const T = suite("elevator");
  const browser = await launch();
  const { page, errors } = await openGame(browser, { width: 800, height: 500 });
  const ev = (fn, arg) => page.evaluate(fn, arg);

  // Start a fresh inspection of the apartment building, with the given fixes.
  const fresh = (fixes = {}, mode = "walk") =>
    ev(([fixes, mode]) => {
      const D = AI.debug, E = AI.engine;
      D.startP1("university");
      D.S.fixes = fixes;
      E.load(D.S.loc, { fixes, app: null });
      E.paused = false;
      E.setMode(mode);
      document.querySelector("#panel").hidden = true;
    }, [fixes, mode]);
  const place = (x, z, yaw = 0) => ev(([x, z, yaw]) => AI.engine.place(x, z, yaw), [x, z, yaw]);
  const sim = (s) => ev((s) => AI.engine.simulate(s), s);
  // Click a button by what its hover prompt says (nearest to a spot, so the right shaft is used).
  const press = (text, nearX) =>
    ev(([text, nearX]) => {
      const p = AI.engine.world.picks.find((p) => p.type === "button" && (p.prompt || "").includes(text) && Math.abs(p.x0 - nearX) < 5);
      if (!p) return false;
      AI.debug.onClick(p);
      return true;
    }, [text, nearX]);
  const car = () => ev(() => ({ floor: AI.elevator.floor, mode: AI.elevator.mode, shown: AI.elevator.shown, dir: AI.elevator.dir, pos: +AI.elevator.pos.toFixed(2), lit: [1, 2, 3].map((k) => AI.elevator.lit[k] > 0), call: [AI.elevator.call[1] > 0, AI.elevator.call[3] > 0] }));
  const doors = () => ev(() => ({ g: AI.engine.world.doors.elev1.isOpen, f3: AI.engine.world.doors.elev3.isOpen }));
  const me = () => ev(() => { const P = AI.engine.player; return { x: +P.x.toFixed(2), z: +P.z.toFixed(2) }; });
  const toasts = () => ev(() => [...document.querySelectorAll("#toasts .toast")].map((t) => t.textContent));

  // ---- the call button
  await fresh();
  await place(3.1, -21.5);
  let c = await car();
  let d = await doors();
  T.check("the car waits on the ground floor with its doors shut", c.floor === 1 && c.mode === "idle" && !d.g && !d.f3, [c, d]);
  T.check("the call button is there", await press("call the elevator", 3));
  c = await car();
  d = await doors();
  T.check("pressing it lights the button and opens the doors", c.call[0] && d.g, [c, d]);
  T.check("a message says what the elevator is doing", (await toasts()).some((t) => /Doors opening/.test(t)), await toasts());
  await sim(3);
  T.check("the doors are still open after 3 seconds", (await doors()).g);
  await sim(1.5);
  T.check("they close after about 4 seconds without the fix", !(await doors()).g);
  await sim(2);
  T.check("the button light goes out", !(await car()).call[0]);

  // ---- riding up
  await place(3.1, -21.5);
  await press("call the elevator", 3);
  await sim(1);
  // walk into the car and stand at its back
  await ev(() => { AI.elevator.hold[1] = 20; AI.engine.keys = { KeyW: true }; });
  await sim(1.3);
  await ev(() => { AI.engine.keys = {}; });
  let p = await me();
  T.check("you can walk into the car", p.z < -24.3 && Math.abs(p.x - 3.1) < 0.5, p);
  T.check("the floor 2 button gives a message and no ride", (await press("2 button", 3)) && (await car()).mode === "idle" && (await toasts()).some((t) => /2nd floor is closed off/.test(t)), await toasts());
  await sim(1);
  T.check("pressing 3 lights it and closes the doors", (await press("3 button", 3)) && (await car()).lit[2], await car());
  // read the message right away and again a moment later: on a slow machine a message can fade between the two
  const early = await toasts();
  await sim(0.6);
  const later = await toasts();
  T.check("a message says the doors are closing", early.concat(later).some((t) => /Doors closing/.test(t)), early.concat(later));
  // let it close and set off; watch the display count through the floors
  const shown = [];
  let startedAt = null, leftCar = false;
  for (let i = 0; i < 120; i++) {
    await sim(0.1);
    c = await car();
    p = await me();
    if (c.mode === "moving") {
      if (startedAt == null) startedAt = p;
      if (!shown.length || shown[shown.length - 1] !== c.shown) shown.push(c.shown);
      // the doors are shut and solid: holding forward can't take you out of the car
      await ev(() => { AI.engine.keys = { KeyW: true }; AI.engine.player.yaw = Math.PI; });
      if (p.z > -24.05 || Math.abs(p.x - (DX + 3.1)) > 0.9) leftCar = true;
    }
    if (c.mode === "idle" && startedAt != null) break;
  }
  await ev(() => { AI.engine.keys = {}; });
  p = await me();
  c = await car();
  d = await doors();
  T.check("the player is carried into the 3rd floor car, with no teleport fade", startedAt && Math.abs(startedAt.x - (DX + 3.1)) < 0.5 && startedAt.z < -24, startedAt);
  T.check("the floor display counts G, 2, 3", shown.join(",") === "G,2,3", shown);
  T.check("you can't walk out while the car moves", !leftCar);
  T.check("the car arrives at floor 3 and the doors open there", c.floor === 3 && d.f3 && !d.g, [c, d]);
  T.check("the lit button goes out on arrival", !c.lit[2]);
  T.check("the arrival message names the floor", (await toasts()).some((t) => /3rd floor/.test(t)), await toasts());
  await ev(() => { AI.engine.keys = { KeyW: true }; AI.engine.player.yaw = Math.PI; });
  await sim(1.6);
  await ev(() => { AI.engine.keys = {}; });
  p = await me();
  T.check("you can walk out on the 3rd floor", p.z > -23.5 && Math.abs(p.x - (DX + 3.1)) < 0.6, p);

  // ---- calling the car to another floor and waiting
  await sim(6);
  T.check("the doors close behind you", !(await doors()).f3);
  await place(3.1, -21.5);
  const before = await me();
  T.check("calling from the ground floor while the car is upstairs", (await press("call the elevator", 3)) && (await car()).call[0]);
  let seenMoving = false, minShown = "3";
  for (let i = 0; i < 150; i++) {
    await sim(0.1);
    c = await car();
    if (c.mode === "moving") { seenMoving = true; minShown = c.shown; }
    if (seenMoving && c.mode === "idle") break;
  }
  p = await me();
  d = await doors();
  T.check("the car comes down, the doors open, and you were not moved", seenMoving && c.floor === 1 && d.g && p.x === before.x && p.z === before.z, [c, d, p]);

  // ---- the open button
  await ev(() => { AI.engine.keys = { KeyW: true }; });
  await sim(1.2);
  await ev(() => { AI.engine.keys = {}; });
  await sim(6);
  T.check("the doors timed out with you inside", !(await doors()).g);
  T.check("the open-door button opens them again", (await press("open-door", 3)) && (await doors()).g);

  // ---- a wheelchair fits through the doors and the car
  await fresh({}, "chair");
  await place(3.1, -21.5);
  await press("call the elevator", 3);
  await ev(() => { AI.elevator.hold[1] = 20; AI.engine.keys = { KeyW: true }; });
  await sim(2.5);
  await ev(() => { AI.engine.keys = {}; });
  p = await me();
  T.check("a wheelchair rolls into the car", p.z < -24.3, p);
  T.check("the car buttons are in reach (36 to 48 inches up)", await ev(() => AI.engine.world.picks.filter((p) => p.type === "button" && p.x0 < 10 && /button/.test(p.prompt || "")).every((p) => p.y0 >= 0.8 && p.y1 <= 1.25)));

  // ---- the door timer fix
  await fresh({ elevdoors: "timer" });
  await place(3.1, -21.5);
  await press("call the elevator", 3);
  await sim(8);
  T.check("with the fix the doors are still open after 8 seconds", (await doors()).g);
  await sim(5);
  T.check("and close after about 12", !(await doors()).g);
  await press("call the elevator", 3);
  await place(3.1, -23.9);
  await sim(14);
  T.check("with the fix the doors wait while someone stands in them", (await doors()).g);
  await fresh({});
  await press("call the elevator", 3);
  await place(3.1, -23.9);
  await sim(5);
  T.check("without the fix they close on someone in the doorway", !(await doors()).g);

  await browser.close();
  T.done(errors);
})();
