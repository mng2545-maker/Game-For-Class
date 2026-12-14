// Phase 2 autopilot: steers Maya (wheelchair) and Rosa (low vision) along a route through each place,
// clicks doors and buttons, answers every barrier encounter, and checks the visit ends.
//   node visitors.test.js                 -> every place, both visitors, with no fixes and with fixes
//   node visitors.test.js zoo maya all    -> one run
const { launch, openGame, suite, sleep } = require("./lib");
const DX = 300, UX = 420; // Maple Court Apartments: 3rd floor and apartment are built off to the side

const ROUTES = {
  university: {
    maya: [[-22, -4], [-24, 6], [-24, 12.1], [-19, 12.3], [-11, 12.3], [-1, 12.3], [0, 11], [0, 2], [0, -4.6], ["click", 0, -6], [0, -9], [3.1, -14], [3.1, -23.2], ["click", 3.95, -23.8], [3.1, -25.0], ["click", 3.76, -25.05, "3rd floor"], ["ride"], [DX + 3.1, -22.8], [DX + 3.1, -20.2], [DX + 12, -20.2], ["click", DX + 12, -21.2], [UX + 1.5, -2.2], [UX + 3.0, -3.3], [UX + 5.8, -3.3], [UX + 5.8, -4.7], [UX + 5.6, -6.1], [UX + 7.0, -6.0]],
    rosa: [[-30, 12.5], [-22.4, 12.5], [-22.4, 13.35], [-19, 13.35], [-11, 12.5], [-1, 12.5], [0, 11], [0, 2], [0, -4.6], ["click", 0, -6], [0, -9], [3.1, -14], [3.82, -17.3], [3.82, -19.6], [3.1, -21], [3.1, -23.2], ["click", 3.95, -23.8], [3.1, -25.0], ["click", 3.76, -25.05, "3rd floor"], ["ride"], [DX + 3.1, -22.8], [DX + 3.1, -20.2], [DX - 3, -20.2], ["click", DX - 3, -21.2], [UX + 1.5, -2.2], [UX + 2.2, -3.3], [UX + 2.2, -4.6], [UX + 2.8, -5.2]],
  },
  zoo: {
    maya: [[0, 16], [0, 8], [0, -15.9], [0, -28], [2.5, -31.5], [-1, -36], [-1, -41.2], [8.6, -41.2], [10.5, -38], [8.6, -41.2], [-1, -41.2], [-3, -35], [-17.2, -35], [-25, -35], [-28.9, -34.3]],
    mayaFixed: [[0, 16], [0, 8], [5.5, -4], [5.5, -27], [2.5, -31.5], [-1, -36], [-1, -41.2], [8.6, -41.2], [10.5, -38], [8.6, -41.2], [-1, -41.2], [-3, -35], [-17.2, -35], [-25, -35], [-28.9, -34.3]],
    rosa: [[-1, 19], [0, 8], [5.5, 4], [5.5, 2.6], [0.5, 0], [0.5, -12], [0, -28], [2.5, -31.5], [4.5, -36.75], [8.6, -36.75], [10.5, -38], [8.6, -36.75], [4.5, -36.75], [-3, -35], [-17.2, -35], [-25.2, -35]],
  },
  museum: {
    maya: [[0, 18], [0, -2.5], [10, 5], [25.5, 8], [25.5, -12.2], [25.9, -14], [21, -14], [12.5, -14], [0, -13.2], [-11, -14.2], [-21, -14.2], [-25.5, -16], [-21, -14.2], [-11, -14.2], [-3, -12.6], [10, -12.6], [17.3, -14], [17.3, -17.5], [16.4, -19.4]],
    rosa: [[0.5, 32], [0.5, 20], [0.5, -2.5], [0.5, -9.5], [0, -11], [0, -13.2], [-11, -13.8], [-21, -13.8], [-24, -14], [-32.3, -16]],
  },
};
ROUTES.penthouse = {
  maya: [[0, 4.6], [0, 1.6], ["click", 0, 0.2], [0, -1.6], [-3.2, -3.6], [-7.5, -3.8], [-3, -3.6], [0, -6.5], [0, -11.5], [3.9, -12], [5, -12.7], ["click", 5, -13.9], [5, -14.8], [5, -16.5], [5, -14.8], [5, -12.7], [9.5, -10.5], [10.5, -4.5], [13.2, -4.5], [14, -3.5], [17, -3.5], [17.6, -2.2], [18.4, -0.7]],
  rosa: [[0, 4.6], [-1.3, 1.5], [0, 1.6], ["click", 0, 0.2], [0, -1.6], [0, -6.5], [0, -11.5], [4, -12], [5, -12.4], ["click", 5, -13.9], [5, -14.8], [5, -16.5], [5, -12.5], [9.5, -10.5], [10.5, -4.5], [13.5, -4.5], [14, -3.5], [17, -3.5], [17.6, -2.2], [17.6, -1.2]],
};
const ALL_FIXES = {
  penthouse: { phPanel: "buttons", phPlaque: "large", phDoor: "hinges", phIsland: "lower", phGlass: "decal", phSill: "bevel", phHall: "led", phPath: "move", phVanity: "wallsink" },
  // the cheapest working fix for each barrier ($3,175 here)
  university: { curb: "movebox", sidewalk: "patch", heavydoor: "closer", glassdoor: "decal", table: "movetable", elevdoors: "timer", rearexit: "bevel", lighting: "led", cabinet: "planter", signs: "newsigns", bathdoor: "hinges", grabbars: "bars" },
  zoo: { zoosign: "newsign", zoopole: "band", zooslope: "path", zoostairs: "strips", zoodark: "lights", zoogravel: "stabilize", zoograb: "bar" },
  museum: { msCross: "aps", msStepsSign: "sign", msRails: "extend", msGlare: "shades", msDesk: "shelf", msHall: "light", msCase: "move", msLabels: "reprint", msRrDoor: "closer" },
};

async function visit(loc, who, fixes, verbose) {
  const log = (s) => verbose && console.log("    " + s);
  const route = ROUTES[loc][Object.keys(fixes).length && ROUTES[loc][who + "Fixed"] ? who + "Fixed" : who];
  const browser = await launch();
  // small and low quality: this test is about movement and game logic, not looks, and it runs faster
  const { page, errors } = await openGame(browser, { width: 640, height: 400 });
  await page.evaluate(() => AI.setSetting("quality", "low"));
  await page.evaluate(([loc, fixes, who]) => { const D = AI.debug; D.startP1(loc); D.S.fixes = fixes; D.ACTS.p2intro(who); D.ACTS.startP2(who); }, [loc, fixes, who]);
  await sleep(1200);
  const state = () => page.evaluate(() => {
    const R = AI.debug.S.run, P = AI.engine.player, panel = document.querySelector("#panel");
    return { x: +P.x.toFixed(2), z: +P.z.toFixed(2), y: +P.y.toFixed(2), obj: R.obj, energy: R.energy, done: R.done, status: R.status, help: R.help.length, smooth: R.smooth.length,
      panel: panel.hidden ? null : (panel.querySelector("h2") || {}).textContent, opts: panel.hidden ? [] : [...panel.querySelectorAll('[data-act="choose"]')].map((b) => b.textContent) };
  });
  // wait for any teleport fade to finish (timers run late when the machine is busy)
  const settle = async () => {
    await sleep(300);
    await page.waitForFunction(() => !document.querySelector("#fade").classList.contains("on"), null, { timeout: 15000 }).catch(() => {});
    await sleep(300);
  };
  const clickNear = (x, z, only) => page.evaluate(([x, z, only]) => {
    const E = AI.engine; let best = null, bd = 3.2;
    for (const p of E.world.picks) {
      if (p.type !== "door" && p.type !== "button") continue;
      if (only && !(p.prompt || "").includes(only)) continue; // e.g. one button of the elevator panel
      if (p.enabled && !p.enabled()) continue;
      const d = Math.hypot((p.x0 + p.x1) / 2 - x, (p.z0 + p.z1) / 2 - z);
      if (d < bd) { bd = d; best = p; }
    }
    if (!best) return null;
    if (best.type === "door") { const dr = E.world.doors[best.id]; if (dr && dr.isOpen && !dr.o.act) return "already open"; }
    AI.debug.onClick(best);
    return best.type + ":" + (best.id || best.prompt);
  }, [x, z, only]);
  const answer = async (s) => {
    // pick the cheapest option that keeps the visit going, like a sensible player would
    const cost = (t) => (/Ends the visit|Leave without|Skip it and leave/.test(t) ? 99 : +((t.match(/−(\d+)/) || [0, 0])[1]));
    let i = 0;
    s.opts.forEach((t, k) => { if (cost(t) < cost(s.opts[i])) i = k; });
    log(`encounter "${s.panel}" at (${s.x}, ${s.z}) -> ${s.opts[i]}`);
    await page.evaluate((i) => AI.debug.ACTS.choose(String(i)), i);
    await settle();
  };
  let stuckOut = null;
  outer: for (let wi = 0; wi < route.length; wi++) {
    const wp = route[wi];
    if (wp[0] === "ride") {
      // the elevator runs on game time, which the test fast-forwards (the game itself runs slowly here)
      await page.evaluate(() => { const E = AI.engine; for (let i = 0; i < 300 && AI.elevator.mode !== "idle"; i++) E.simulate(0.1); E.simulate(0.2); });
      log(`rode the elevator: ${JSON.stringify(await page.evaluate(() => ({ floor: AI.elevator.floor, x: +AI.engine.player.x.toFixed(1) })))}`);
      continue;
    }
    if (wp[0] === "click") {
      let s = await state();
      if (s.done) break;
      while (s.panel && s.opts.length) { await answer(s); s = await state(); }
      const r = await clickNear(wp[1], wp[2], wp[3]);
      log(`click near (${wp[1]}, ${wp[2]}) -> ${r}`);
      await settle();
      await sleep(600);
      continue;
    }
    const [tx, tz] = wp;
    let last = null, stuck = 0, tries = 0;
    for (let iter = 0; iter < 400; iter++) {
      const s = await state();
      if (s.done) break outer;
      if (s.panel) {
        if (!s.opts.length) break outer;
        await answer(s);
        const s2 = await state();
        if (Math.hypot(s2.x - s.x, s2.z - s.z) > 2) { log(`  moved to (${s2.x}, ${s2.z})`); break; }
        continue;
      }
      if (Math.hypot(s.x - tx, s.z - tz) < 0.35) break;
      if (last && Math.hypot(s.x - last.x, s.z - last.z) < 0.02) stuck++; else stuck = 0;
      last = s;
      if (stuck > 3) {
        const r = await clickNear(s.x, s.z);
        if (r && r !== "already open" && ++tries < 4) { log(`  stuck, clicked ${r}`); await sleep(600); stuck = 0; continue; }
        stuckOut = `stuck at (${s.x}, ${s.y}, ${s.z}) heading to waypoint ${wi} (${tx}, ${tz})`;
        break outer;
      }
      await page.evaluate(([tx, tz]) => {
        const E = AI.engine, P = E.player;
        P.yaw = Math.atan2(-(tx - P.x), -(tz - P.z)); P.pitch = 0;
        E.keys = { KeyW: true }; E.simulate(0.25); E.keys = {};
      }, [tx, tz]);
    }
    if (verbose) { const s = await state(); log(`wp${wi} (${tx}, ${tz}) -> (${s.x}, ${s.z}) objective ${s.obj} energy ${s.energy}`); }
  }
  await sleep(1800);
  const s = await state();
  await browser.close();
  return { ...s, stuckOut, errors };
}

(async () => {
  const T = suite("visitors");
  const args = process.argv.slice(2);
  const runs = [];
  if (args.length) runs.push([args[0], args[1], args[2] === "all" ? ALL_FIXES[args[0]] : JSON.parse(args[2] || "{}")]);
  else for (const loc of ["university", "zoo", "museum", "penthouse"]) for (const who of ["maya", "rosa"]) for (const fx of [{}, ALL_FIXES[loc]]) runs.push([loc, who, fx]);
  let allErrors = [];
  for (const [loc, who, fixes] of runs) {
    const tag = `${loc} ${who} ${Object.keys(fixes).length ? "with fixes" : "no fixes"}`;
    let r;
    try {
      r = await visit(loc, who, fixes, !!args.length);
    } catch (err) {
      r = { done: false, stuckOut: "test crashed: " + err.message.split("\n")[0], errors: [] };
    }
    allErrors = allErrors.concat(r.errors.map((e) => tag + ": " + e));
    const fixed = Object.keys(fixes).length > 0;
    const detail = `${r.status || "unfinished"}, energy ${r.energy}, help ${r.help}, fixes helped ${r.smooth}${r.stuckOut ? ", " + r.stuckOut : ""}`;
    if (fixed) T.check(`${tag}: reaches the goal on her own`, r.done && r.status === "success" && r.help === 0, detail);
    else T.check(`${tag}: the visit plays through to its end`, r.done && !r.stuckOut, detail);
  }
  T.done(allErrors);
})();
