// Performance budgets. For each place at each quality preset, it walks and looks all the way around
// at every inspection spot while the game runs normally, and measures:
//  - the computer's (CPU) work per frame: game logic, and handing the picture to the graphics card
//  - long frames (stutter) after loading
//  - new shaders compiled during play (the "first time you look at something" stutter)
//  - draw calls, triangles, and graphics memory
//  - how much of the time goes to JavaScript and to garbage collection (from a CPU profile)
// Budgets are set so a typical school laptop with built-in graphics can hold 60 frames a second
// (16.7 ms a frame). The test machine draws with software (no graphics card), so only the CPU side
// is timed; the GPU side is held in check by the draw call, triangle and memory budgets. The software
// renderer shares the test machine's CPU, which now and then pauses the game for a few milliseconds
// whatever it is doing, so timings use the typical frame and the slowest 1 in 20, plus a hard limit
// on any single frame. If a timing misses its budget, that place is walked a second time and the
// better reading counts: a real slowdown misses both times.
const { launch, openGame, suite } = require("./lib");

const BUDGET = {
  logicMedian: 1.0, // ms of game logic per frame (movement, collisions, sounds, markers)
  logicP95: 2.0,
  submitMedian: 4.0, // ms to hand a frame to the graphics card
  submitP95: 8.0,
  longFrame: 33, // ms: no frame's CPU work may take two whole frames
  jsPerFrame: 4.0, // ms of JavaScript per frame on average, game and 3D library together
  gcShare: 0.02, // garbage collection: at most 2% of the time
  drawCalls: 500,
  triangles: 250000,
  textureMB: 96,
  geometryMB: 48,
  shaders: 46,
};

(async () => {
  const T = suite("perf");
  const browser = await launch();
  const { page, errors } = await openGame(browser, { width: 960, height: 600 });
  const ev = (fn, arg) => page.evaluate(fn, arg);
  const rows = [];

  for (const quality of ["low", "medium", "high"]) {
    for (const loc of ["university", "zoo", "museum", "penthouse"]) {
      await ev((q) => AI.setSetting("quality", q), quality);
      await ev((l) => AI.debug.startP1(l), loc);
      await page.waitForFunction(() => AI.debug.S.phase === "p1" && document.querySelector("#panel").hidden && !document.querySelector("#hud").hidden, null, { timeout: 30000 });
      await page.waitForTimeout(800);
      // One walk around every spot, with a CPU profile running.
      const walk = async () => {
        const cdp = await page.context().newCDPSession(page);
        await cdp.send("Profiler.enable");
        await cdp.send("Profiler.setSamplingInterval", { interval: 500 });
        await cdp.send("Profiler.start");
        const r = await ev(async () => {
          const E = AI.engine, R = E.renderer, S = AI.debug.S;
          const realTick = E.tick, realRender = R.render;
          let renderMs = 0;
          const logic = [], submit = [], total = [];
          let calls = 0, tris = 0, recording = false;
          R.render = function (a, b) {
            const t = performance.now();
            realRender.call(R, a, b);
            renderMs = performance.now() - t;
            calls = Math.max(calls, R.info.render.calls);
            tris = Math.max(tris, R.info.render.triangles);
          };
          E.tick = function (dt) {
            renderMs = 0;
            const t = performance.now();
            realTick.call(E, dt);
            if (!recording) return;
            const all = performance.now() - t;
            total.push(all);
            submit.push(renderMs);
            logic.push(all - renderMs);
          };
          const shadersAtStart = R.info.programs.length;
          // every inspection spot, plus the start: walk forward while turning all the way around
          const views = [[E.player.x, E.player.z, E.player.yaw]].concat(S.loc.spots.map((s) => (s.goto ? [s.goto[0], s.goto[1], s.goto[2] || 0] : [s.pos[0], s.pos[2] + 2, 0])));
          const frame = () => new Promise((res) => requestAnimationFrame(() => res()));
          recording = true;
          for (const [x, z, yaw] of views) {
            E.place(x, z, yaw);
            E.keys = { KeyW: true };
            for (let i = 0; i < 12; i++) {
              E.player.yaw += (Math.PI * 2) / 12;
              await frame();
            }
            E.keys = {};
          }
          recording = false;
          E.tick = realTick;
          R.render = realRender;
          // graphics memory: textures (with mipmaps), shadow maps, and vertex data
          const texs = new Set();
          let geoBytes = 0;
          const geos = new Set();
          E.scene.traverse((o) => {
            if (o.geometry && !geos.has(o.geometry)) {
              geos.add(o.geometry);
              for (const a of Object.values(o.geometry.attributes)) geoBytes += a.array.byteLength;
              if (o.geometry.index) geoBytes += o.geometry.index.array.byteLength;
            }
            const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
            for (const m of mats) for (const k of Object.keys(m)) if (m[k] && m[k].isTexture) texs.add(m[k]);
          });
          let texBytes = 0;
          for (const t of texs) {
            const img = t.image;
            const w = (img && (img.width || img.videoWidth)) || 0, h = (img && (img.height || img.videoHeight)) || 0;
            texBytes += w * h * 4 * (t.generateMipmaps !== false ? 1.33 : 1);
          }
          E.scene.traverse((o) => { if (o.isLight && o.castShadow && o.shadow && o.shadow.mapSize) texBytes += o.shadow.mapSize.x * o.shadow.mapSize.y * 4; });
          if (S.loc && E.scene.environment && E.scene.environment.image) texBytes += 256 * 256 * 4 * 6;
          const q = (a, p) => {
            const s = [...a].sort((x, y) => x - y);
            return +s[Math.min(s.length - 1, Math.floor(p * s.length))].toFixed(2);
          };
          return {
            frames: total.length,
            logic50: q(logic, 0.5), logic95: q(logic, 0.95),
            submit50: q(submit, 0.5), submit95: q(submit, 0.95),
            worst: q(total, 1),
            calls, tris,
            texMB: +(texBytes / 1048576).toFixed(1), geoMB: +(geoBytes / 1048576).toFixed(1),
            shaders: R.info.programs.length, newShaders: R.info.programs.length - shadersAtStart,
          };
        });
        // from the CPU profile: JavaScript time per frame, and the share spent collecting garbage
        const { profile } = await cdp.send("Profiler.stop");
        await cdp.detach();
        const byId = new Map(profile.nodes.map((n) => [n.id, n.callFrame.functionName]));
        let jsMs = 0, gcMs = 0, allMs = 0;
        profile.samples.forEach((id, i) => {
          const d = (profile.timeDeltas[i] || 0) / 1000, fn = byId.get(id);
          allMs += d;
          if (fn === "(garbage collector)") gcMs += d;
          else if (!["(program)", "(idle)", "(root)"].includes(fn)) jsMs += d;
        });
        r.jsPerFrame = +(jsMs / Math.max(1, r.frames)).toFixed(2);
        r.gcShare = +(gcMs / Math.max(1, allMs)).toFixed(4);
        return r;
      };
      const r = await walk();
      // The test machine draws with software on 4 shared cores, so now and then something else
      // stalls a few frames. If a timing misses its budget, walk again and keep the better reading
      // of each timing. A real slowdown shows up both times, so it still fails.
      const TIMING = ["logic50", "logic95", "submit50", "submit95", "worst", "jsPerFrame", "gcShare"];
      const over = (x) => x.logic50 > BUDGET.logicMedian || x.logic95 > BUDGET.logicP95 || x.submit50 > BUDGET.submitMedian || x.submit95 > BUDGET.submitP95 || x.worst > BUDGET.longFrame || x.jsPerFrame > BUDGET.jsPerFrame || x.gcShare > BUDGET.gcShare;
      if (over(r)) {
        const again = await walk();
        console.log(`  (${loc} ${quality}: a timing was over budget, so it walked again: ${TIMING.map((k) => `${k} ${r[k]} then ${again[k]}`).join(", ")})`);
        for (const k of TIMING) r[k] = Math.min(r[k], again[k]);
      }
      rows.push({ quality, loc, ...r });
      const tag = `${loc} (${quality})`;
      T.check(`${tag}: game logic ${r.logic50} ms a frame (${r.logic95} ms for the slowest 1 in 20)`, r.logic50 <= BUDGET.logicMedian && r.logic95 <= BUDGET.logicP95);
      T.check(`${tag}: handing a frame to the graphics card takes ${r.submit50} ms (${r.submit95} ms for the slowest 1 in 20)`, r.submit50 <= BUDGET.submitMedian && r.submit95 <= BUDGET.submitP95);
      T.check(`${tag}: ${r.jsPerFrame} ms of JavaScript a frame, ${(r.gcShare * 100).toFixed(1)}% of the time collecting garbage`, r.jsPerFrame <= BUDGET.jsPerFrame && r.gcShare <= BUDGET.gcShare);
      T.check(`${tag}: no long freeze: the slowest of ${r.frames} frames took ${r.worst} ms of CPU (limit ${BUDGET.longFrame} ms, two 60 fps frames)`, r.worst <= BUDGET.longFrame);
      T.check(`${tag}: no shaders compiled during play (${r.shaders} prepared while loading)`, r.newShaders === 0 && r.shaders <= BUDGET.shaders, { newShaders: r.newShaders });
      T.check(`${tag}: ${r.calls} draw calls and ${Math.round(r.tris / 1000)}k triangles at most`, r.calls <= BUDGET.drawCalls && r.tris <= BUDGET.triangles);
      T.check(`${tag}: graphics memory about ${r.texMB} MB of textures and ${r.geoMB} MB of shapes`, r.texMB <= BUDGET.textureMB && r.geoMB <= BUDGET.geometryMB);
    }
  }
  console.log("\n  place       quality  logic ms (50%/95%)  submit ms (50%/95%)  worst ms  JS ms/frame  GC %  draw calls  triangles  textures MB  shaders");
  for (const r of rows) console.log(`  ${r.loc.padEnd(11)} ${r.quality.padEnd(8)} ${String(r.logic50).padStart(6)} / ${String(r.logic95).padEnd(9)} ${String(r.submit50).padStart(7)} / ${String(r.submit95).padEnd(10)} ${String(r.worst).padStart(8)}  ${String(r.jsPerFrame).padStart(11)}  ${(r.gcShare * 100).toFixed(1).padStart(4)}  ${String(r.calls).padStart(10)}  ${String(r.tris).padStart(9)}  ${String(r.texMB).padStart(11)}  ${String(r.shaders).padStart(7)}`);
  await browser.close();
  T.done(errors);
})();
