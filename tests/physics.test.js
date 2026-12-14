// Movement and collision: does each barrier block a wheelchair, and does each fix let it through?
const { launch, openGame, suite } = require("./lib");
const PI = Math.PI;

(async () => {
  const T = suite("physics");
  const browser = await launch();
  const { page, errors } = await openGame(browser, { width: 800, height: 500 });

  // Put the player somewhere, hold W for a while (simulated time), return where they ended up.
  const drive = async (loc, mode, x, z, yaw, ms, fixes) => {
    await page.evaluate(([loc, mode, x, z, yaw, fixes]) => {
      const D = AI.debug, S = D.S, E = AI.engine;
      if (loc === "practice") {
        if (S.phase !== "practice") D.ACTS.practice();
      } else if (S.phase !== "p1" || S.loc.id !== loc || JSON.stringify(S.fixes) !== JSON.stringify(fixes || {})) {
        D.startP1(loc);
        if (fixes) { S.fixes = fixes; E.load(S.loc, { fixes }); }
      }
      E.paused = false;
      if (loc !== "practice") for (const d of Object.values(E.world.doors)) if (!d.slider && d.set && !(d.o && d.o.locked)) d.set(true, true);
      E.setMode(mode);
      E.place(x, z, yaw);
      E.keys = { KeyW: true };
    }, [loc, mode, x, z, yaw, fixes]);
    await page.evaluate((ms) => AI.engine.simulate(ms / 1000), ms);
    return page.evaluate(() => { const E = AI.engine; E.keys = {}; const P = E.player; return { x: +P.x.toFixed(2), y: +P.y.toFixed(3), z: +P.z.toFixed(2) }; });
  };
  const t = async (name, args, ok) => { const p = await drive(...args); T.check(name, ok(p), p); };

  // practice room
  await t("practice: chair blocked by 30-inch door", ["practice", "chair", -2.5, -3.5, 0, 3000], (p) => p.z > -5.9);
  await t("practice: chair fits through the 32-inch-clear door", ["practice", "chair", 2.5, -3.5, 0, 3000], (p) => p.z < -7);
  await t("practice: walking fits through 30-inch door", ["practice", "walk", -2.5, -3.5, 0, 2500], (p) => p.z < -7);
  await t("practice: chair climbs 1:12 ramp", ["practice", "chair", 5.9, 5.3, 0, 4500], (p) => p.y > 0.25);
  await t("practice: chair can't climb 1:8 ramp", ["practice", "chair", 4.25, 4.0, 0, 4000], (p) => p.y < 0.1);
  // Maple Court Apartments
  await t("university: chair blocked by sidewalk heave", ["university", "chair", -15, 12.5, -PI / 2, 4000], (p) => p.x < -11.2);
  await t("university: walking steps over heave", ["university", "walk", -15, 12.5, -PI / 2, 3000], (p) => p.x > -9);
  await t("university: chair blocked by news box on curb ramp", ["university", "chair", -24, 12.5, -PI / 2, 3500], (p) => p.x < -21.3);
  await t("university: chair blocked by lobby table gap", ["university", "chair", 3.8, -16.5, 0, 3500], (p) => p.z > -18.4);
  await t("university: chair blocked by bathroom door", ["university", "chair", 425.8, -2.0, 0, 3500], (p) => p.z > -3.9);
  await t("university: chair blocked by rear exit sill", ["university", "chair", -4, -29.5, 0, 3500], (p) => p.z > -31.9);
  await t("university fix: news box moved", ["university", "chair", -24, 12.5, -PI / 2, 4000, { curb: "movebox" }], (p) => p.x > -19.5);
  await t("university fix: heave patched", ["university", "chair", -15, 12.5, -PI / 2, 4000, { sidewalk: "patch" }], (p) => p.x > -9);
  await t("university fix: table moved", ["university", "chair", 3.1, -16.5, 0, 3500, { table: "movetable" }], (p) => p.z < -20);
  await t("university fix: offset hinges", ["university", "chair", 425.8, -2.0, 0, 3500, { bathdoor: "hinges" }], (p) => p.z < -4.6);
  await t("university fix: sill beveled", ["university", "chair", -4, -29.5, 0, 4500, { rearexit: "bevel" }], (p) => p.z < -32.6);
  // Riverbend Zoo
  await t("zoo: chair up the curb ramp", ["zoo", "chair", 0, 23, 0, 4000], (p) => p.z < 16.5);
  await t("zoo: chair can't climb steep hill", ["zoo", "chair", 0, -13, 0, 5000], (p) => p.z > -17.5 && p.y < 0.2);
  await t("zoo: walking climbs steep hill", ["zoo", "walk", 0, -13, 0, 5000], (p) => p.y > 0.9);
  await t("zoo fix: chair up the gentle path", ["zoo", "chair", 5.5, -4, 0, 13000, { zooslope: "path" }], (p) => p.y > 0.95);
  await t("zoo: chair up the overlook ramp", ["zoo", "chair", -1, -41.2, -PI / 2, 6000], (p) => p.y > 1.55);
  await t("zoo: chair blocked by overlook stairs", ["zoo", "chair", 5, -36.75, -PI / 2, 3000], (p) => p.x < 6.9 && p.y < 1.1);
  await t("zoo: walking climbs overlook stairs", ["zoo", "walk", 5, -36.75, -PI / 2, 3000], (p) => p.y > 1.55);
  await t("zoo: chair through the underpass", ["zoo", "chair", -8, -35, PI / 2, 5000], (p) => p.x < -17);
  await t("zoo: chair into family restroom", ["zoo", "chair", -24.9, -35, PI / 2, 3000], (p) => p.x < -27);
  await t("zoo: locked men's room door blocks", ["zoo", "walk", -24.9, -38.5, PI / 2, 2500], (p) => p.x > -26.3);
  // Hillcrest Art Museum
  await t("museum: chair crosses the street", ["museum", "chair", 0, 34.6, 0, 9000], (p) => p.z < 18.5);
  await t("museum: chair blocked by front stairs", ["museum", "chair", 0, -1, 0, 3000], (p) => p.z > -4.2 && p.y < 0.1);
  await t("museum: walking climbs front stairs", ["museum", "walk", 0.5, -1, 0, 5000], (p) => p.y > 0.85 && p.z < -8.6);
  await t("museum: chair up the side walkway", ["museum", "chair", 25.5, 8, 0, 14000], (p) => p.y > 0.85);
  await t("museum: chair through east door", ["museum", "chair", 25.9, -14, PI / 2, 3000], (p) => p.x < 22.5);
  await t("museum: chair blocked by display case", ["museum", "chair", -14, -14.2, PI / 2, 4000], (p) => p.x > -16.9);
  await t("museum: walking passes display case", ["museum", "walk", -14, -13.8, PI / 2, 4000], (p) => p.x < -20);
  await t("museum fix: case moved", ["museum", "chair", -14, -14.2, PI / 2, 5000, { msCase: "move" }], (p) => p.x < -20.5);
  await t("museum: walking reaches the front doors up the middle", ["museum", "walk", 0, -1, 0, 5000], (p) => p.y > 0.85 && p.z < -8.6);
  // the ramp rail is a continuous wall: no squeezing between posts, no hopping over it
  await t("museum: ramp rail keeps a walker on the ramp", ["museum", "walk", 25.5, -3, -PI / 2, 3000], (p) => p.x < 26.9);
  await t("museum: ramp rail keeps a wheelchair on the ramp", ["museum", "chair", 25.5, -3, -PI / 2, 3000], (p) => p.x < 26.9);
  {
    const p = await page.evaluate(() => {
      const E = AI.engine; E.setMode("walk"); E.place(25.6, -3.3, -Math.PI / 2); E.keys = { KeyW: true };
      for (let i = 0; i < 10; i++) { E.wantJump = true; E.simulate(0.35); }
      E.keys = {}; const P = E.player; return { x: +P.x.toFixed(2), y: +P.y.toFixed(3), z: +P.z.toFixed(2) };
    });
    T.check("museum: jumping at the ramp rail does not clear it", p.x < 26.9 && p.y > 0.4, p);
  }
  // A "?" you can see is the thing you click: not the click box of an open door in front of it, and not
  // blocked by a pane of glass you can see it through. The door itself can still be clicked beside the "?".
  {
    const r = await page.evaluate(() => {
      const D = AI.debug, E = AI.engine, out = {};
      const aim = (spotId, dx, dy) => {
        E.simulate(0.2); for (let i = 0; i < 4; i++) E.tick(1 / 60);
        const m = E.markers.children.find((c) => c.userData.id === spotId), v = m.position.clone().project(E.camera);
        const p = E.pickRay([v.x + dx, v.y + dy]);
        return p ? p.type + ":" + p.id : "none";
      };
      D.startP1("museum"); E.setMode("walk");
      E.place(0.2, -6.8, 0);
      out.frontMarker = aim("msGlare", 0, 0);
      out.frontMarkerEdge = aim("msGlare", 0.015, -0.02);
      out.frontDoor = aim("msGlare", 0.3, 0);
      D.startP1("penthouse"); E.setMode("walk");
      E.world.doors.phTerrace.set(true, true);
      E.place(5, -16.8, Math.PI);
      out.terraceSill = aim("phSill", 0, 0);
      out.terraceGlass = aim("phGlass", 0, 0);
      return out;
    });
    T.check("a visible ? in an open doorway is clicked, not the door", r.frontMarker === "spot:msGlare" && r.frontMarkerEdge === "spot:msGlare", r);
    T.check("the open door itself can still be clicked beside the ?", /^door:front/.test(r.frontDoor), r);
    T.check("a ? seen through the open terrace door and the glass wall can be clicked", r.terraceSill === "spot:phSill" && r.terraceGlass === "spot:phGlass", r);
  }
  await t("museum: chair into restroom", ["museum", "chair", 17.3, -13.5, 0, 3000], (p) => p.z < -17.5);

  // penthouse (every doorway is judged by its clear opening with the door open)
  await t("penthouse: chair blocked by the 30-inch front door", ["penthouse", "chair", 0, 2, 0, 3000], (p) => p.z > -0.1);
  await t("penthouse fix: offset hinges (32 in clear)", ["penthouse", "chair", 0, 2, 0, 3500, { phDoor: "hinges" }], (p) => p.z < -2);
  await t("penthouse fix: new door (32 in clear)", ["penthouse", "chair", 0, 2, 0, 3500, { phDoor: "widen" }], (p) => p.z < -2);
  await t("penthouse: chair blocked by the hallway bench", ["penthouse", "chair", 13.3, -3.5, -PI / 2, 3000], (p) => p.x < 14.4);
  await t("penthouse: walking passes the hallway bench", ["penthouse", "walk", 13.3, -3.5, -PI / 2, 3000], (p) => p.x > 18);
  await t("penthouse fix: bench moved", ["penthouse", "chair", 13.3, -3.5, -PI / 2, 3500, { phPath: "move" }], (p) => p.x > 18);
  await t("penthouse: chair blocked by the terrace sill", ["penthouse", "chair", 5, -12, 0, 3000], (p) => p.z > -13.8);
  await t("penthouse: walking steps over the sill", ["penthouse", "walk", 5, -12, 0, 3000], (p) => p.z < -15);
  await t("penthouse fix: ramps on the sill", ["penthouse", "chair", 5, -12, 0, 4000, { phSill: "bevel" }], (p) => p.z < -15);
  await t("penthouse fix: flat sill", ["penthouse", "chair", 5, -12, 0, 3500, { phSill: "flat" }], (p) => p.z < -15);
  await t("penthouse: terrace rail keeps you on the terrace", ["penthouse", "walk", 0, -17, 0, 4000], (p) => p.z > -19.95);

  // Falling out of the world puts you back on solid ground.
  // (This uses the real game loop, which records a safe point every half second.)
  await page.evaluate(() => { const D = AI.debug; D.startP1("zoo"); AI.engine.place(0, 10, 0); });
  await page.waitForFunction(() => !!AI.engine.safe, null, { timeout: 30000 }).catch(() => {});
  await page.evaluate(() => { AI.engine.player.y = -20; });
  await page.waitForFunction(() => AI.engine.player.y > -1, null, { timeout: 15000 }).catch(() => {});
  const fell = await page.evaluate(() => { const P = AI.engine.player; return { x: +P.x.toFixed(2), y: +P.y.toFixed(2), z: +P.z.toFixed(2) }; });
  T.check("fall-through rescue returns you to solid ground", fell.y > -1, fell);
  // Frame cost of the physics step.
  const cost = await page.evaluate(() => { const t0 = performance.now(); AI.engine.keys = { KeyW: true }; AI.engine.simulate(10); AI.engine.keys = {}; return (performance.now() - t0) / 600; });
  T.check("physics step under 0.5 ms a frame", cost < 0.5, cost.toFixed(3) + " ms");

  await browser.close();
  T.done(errors);
})();
