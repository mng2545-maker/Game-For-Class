// Plays the game in the Firefox and WebKit (Safari's engine) browser engines, not just Chromium.
// It uses WebDriver, the standard way to control a browser, so it works with stock browsers.
//
// Needs: selenium-webdriver (npm), and for each browser you want to test:
//   Firefox: firefox and geckodriver on the PATH, or FIREFOX_BIN and GECKODRIVER set to their paths.
//   WebKit:  WebKitWebDriver and MiniBrowser (on Ubuntu: apt install webkit2gtk-driver).
// Both run in a normal window so WebGL works on computers without a graphics card (through Mesa's
// software renderer). With no screen, the test starts a virtual one with Xvfb if it's installed.
// A browser that isn't installed is skipped, and the summary says so.
const fs = require("fs");
const path = require("path");
const { spawn, spawnSync } = require("child_process");
const { suite, sleep, GAME_URL } = require("./lib");

const which = (cmd) => {
  const r = spawnSync("sh", ["-c", `command -v ${cmd}`], { encoding: "utf8" });
  return r.status === 0 ? r.stdout.trim() : null;
};
const exists = (p) => p && fs.existsSync(p);

const BROWSERS = {
  firefox: {
    driver: process.env.GECKODRIVER || which("geckodriver"),
    binary: process.env.FIREFOX_BIN || which("firefox"),
  },
  webkit: {
    driver: process.env.WEBKIT_DRIVER || which("WebKitWebDriver"),
    binary: process.env.MINIBROWSER || ["/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser", "/usr/lib/aarch64-linux-gnu/webkit2gtk-4.1/MiniBrowser", "/usr/libexec/webkit2gtk-4.1/MiniBrowser"].find(exists),
  },
};

// A screen to open windows on: the real one, or a virtual one.
let xvfb = null;
async function screenEnv() {
  const env = { ...process.env };
  if (env.DISPLAY || !which("Xvfb")) return env;
  if (!xvfb) {
    const n = 90 + Math.floor(Math.random() * 9);
    xvfb = { proc: spawn("Xvfb", [`:${n}`, "-screen", "0", "1280x800x24", "-nolisten", "tcp"], { stdio: "ignore" }), display: `:${n}` };
    await sleep(800);
  }
  env.DISPLAY = xvfb.display;
  return env;
}

async function startFirefox(cfg) {
  const { Builder } = require("selenium-webdriver");
  const firefox = require("selenium-webdriver/firefox");
  const env = await screenEnv();
  const opts = new firefox.Options().setBinary(cfg.binary);
  if (!env.DISPLAY) opts.addArguments("-headless");
  opts.setPreference("webgl.force-enabled", true);
  // no background update and safety checks over the network during the test
  for (const k of ["app.update.auto", "browser.safebrowsing.malware.enabled", "browser.safebrowsing.phishing.enabled", "extensions.blocklist.enabled", "network.connectivity-service.enabled", "browser.newtabpage.enabled"]) opts.setPreference(k, false);
  opts.setPreference("services.settings.server", "http://127.0.0.1:9/v1");
  opts.windowSize({ width: 1100, height: 680 });
  return new Builder().forBrowser("firefox").setFirefoxOptions(opts).setFirefoxService(new firefox.ServiceBuilder(cfg.driver).setEnvironment(env)).build();
}

async function startWebKit(cfg) {
  const { Builder } = require("selenium-webdriver");
  const env = await screenEnv();
  // WebKit's newer GPU buffer path draws nothing on a virtual screen without a graphics card
  env.WEBKIT_DISABLE_DMABUF_RENDERER = "1";
  const extra = [];
  const port = 4600 + Math.floor(Math.random() * 300);
  const drv = spawn(cfg.driver, [`--port=${port}`], { env, stdio: "ignore" });
  extra.push(drv);
  await sleep(800);
  const caps = { browserName: "MiniBrowser", "webkitgtk:browserOptions": { binary: cfg.binary, args: ["--automation"] } };
  const driver = await new Builder().usingServer(`http://127.0.0.1:${port}`).withCapabilities(caps).build();
  driver._extra = extra;
  return driver;
}

async function play(name, driver, T) {
  const js = (fn, ...args) => driver.executeScript(`return (${fn}).apply(null, arguments)`, ...args);
  const until = async (fn, ms = 20000) => {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) {
      if (await js(fn).catch(() => false)) return true;
      await sleep(150);
    }
    return false;
  };
  const errors = () => js(() => [...(window.__errors || []), ...(window.AI && AI.engine && AI.engine.loopErrors ? ["game loop errors: " + AI.engine.loopErrors] : [])]);
  await driver.manage().window().setRect({ width: 1100, height: 680 }).catch(() => {});
  await driver.get(GAME_URL);
  const loaded = await until(() => window.AI && AI.debug && AI.engine && AI.engine.renderer);
  T.check(`${name}: the game loads and 3D graphics start`, loaded && !(await js(() => /3D graphics couldn't start/.test(document.body.textContent))));
  if (!loaded) return;
  T.check(`${name}: the title screen shows`, await js(() => !document.querySelector("#screen").hidden && /Access Inspector/.test(document.querySelector("#screen").textContent)));
  await js(() => AI.setSetting("quality", "low"));

  for (const loc of ["university", "zoo", "museum", "penthouse"]) {
    await js((l) => AI.debug.startP1(l), loc);
    const ready = await until(() => AI.debug.S.phase === "p1" && document.querySelector("#panel").hidden && !document.querySelector("#hud").hidden);
    await sleep(600);
    // draw a frame and sample the picture: a working 3D view isn't one flat color
    const pic = await js(() => {
      const E = AI.engine, r = E.renderer, gl = r.getContext();
      r.render(E.scene, E.camera);
      const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, seen = new Set();
      for (let i = 1; i < 6; i++)
        for (let j = 1; j < 6; j++) {
          const px = new Uint8Array(4);
          gl.readPixels(Math.floor((w * i) / 6), Math.floor((h * j) / 6), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
          seen.add(px.slice(0, 3).join(","));
        }
      return { colors: seen.size, calls: r.info.render.calls, tris: r.info.render.triangles };
    });
    T.check(`${name}: ${loc} draws the 3D world`, ready && pic.colors >= 4 && pic.calls > 10, pic);
    if (loc === "university") {
      // what a player would see; a blank or black picture compresses to almost nothing
      const png = Buffer.from(await driver.takeScreenshot(), "base64");
      fs.writeFileSync(path.join(process.env.SHOT_DIR || require("os").tmpdir(), `browser-${name}-${loc}.png`), png);
      T.check(`${name}: a screenshot shows the game, not a blank window`, png.length > 40000, { bytes: png.length });
    }
  }

  // keyboard: walk forward with the real key
  const body = await driver.findElement(require("selenium-webdriver").By.css("body"));
  const z0 = await js(() => { const E = AI.engine; E.place(0, 10, 0); E.player.vx = E.player.vz = 0; return E.player.z; });
  await driver.actions().keyDown("w").pause(700).keyUp("w").perform();
  await sleep(300);
  const z1 = await js(() => AI.engine.player.z);
  T.check(`${name}: the W key walks forward`, z0 - z1 > 0.3, { moved: +(z0 - z1).toFixed(2) });

  // the "say what's around you" key
  await js(() => (document.querySelector("#toasts").innerHTML = ""));
  await driver.actions().keyDown("t").keyUp("t").perform();
  await sleep(200);
  T.check(`${name}: the T key reads out what's around you`, await js(() => /Inspected \d+ of \d+ spots/.test(document.querySelector("#toasts").textContent)));

  // clicking: aim at a spot marker and click through the real pick ray
  const picked = await js(() => {
    const E = AI.engine, s = AI.debug.S.loc.spots[0];
    const cx = (s.hit[0] + s.hit[3]) / 2, cz = (s.hit[2] + s.hit[5]) / 2, cy = (s.hit[1] + s.hit[4]) / 2;
    E.place(cx, cz + 2.2, 0);
    E.player.pitch = Math.atan2(cy - (E.player.y + 1.62), 2.2);
    E.tick(0.016);
    const t = E.pickRay();
    return t && t.type === "spot" ? t.id : null;
  });
  T.check(`${name}: pointing at a spot finds it`, !!picked, picked);

  // pause menu, settings, and Esc going back
  await driver.actions().keyDown("").keyUp("").perform(); // Escape
  await sleep(300);
  let kind = await js(() => (document.querySelector("#panel").hidden ? null : document.querySelector("#panel").dataset.kind));
  if (kind !== "pause") {
    await js(() => AI.debug.ACTS.pause());
    kind = await js(() => document.querySelector("#panel").dataset.kind);
  }
  T.check(`${name}: the pause menu opens`, kind === "pause");
  await js(() => document.querySelector('#panel [data-act="settings"]').click());
  await sleep(200);
  const st = await js(() => {
    const el = document.querySelector("#set-fov");
    el.value = 80;
    el.dispatchEvent(new Event("input", { bubbles: true }));
    return { kind: document.querySelector("#panel").dataset.kind, fov: AI.engine.camera.fov, saved: JSON.parse(localStorage.getItem("accessInspector.settings.v1") || "{}").fov };
  });
  T.check(`${name}: settings change the game and save`, st.kind === "settings" && st.fov === 80 && st.saved === 80, st);
  await js(() => AI.setSetting("fov", 75));
  await driver.actions().keyDown("").keyUp("").perform();
  await sleep(300);
  T.check(`${name}: Esc goes back from settings to the pause menu`, (await js(() => document.querySelector("#panel").dataset.kind)) === "pause");
  await js(() => AI.debug.ACTS.closePanel());

  // a visit, the wrap-up report, and sound
  await js(() => AI.debug.startP2("maya"));
  const visit = await until(() => AI.debug.S.phase === "p2" && !document.querySelector("#hud").hidden);
  await sleep(800);
  T.check(`${name}: a visit starts`, visit);
  await js(() => AI.debug.showReport());
  await sleep(300);
  T.check(`${name}: the wrap-up report shows`, await js(() => !document.querySelector("#screen").hidden && document.querySelector("#screen").textContent.length > 200));

  // the built-in speed test, which is how real computers get checked
  await js(() => { AI.debug.ACTS.title(); AI.debug.ACTS.settings(); AI.debug.speedTest({ perView: 0.08, warm: 0.1 }); });
  const sped = await until(() => !AI.debug.speedRunning() && !!AI.debug.speedResult(), 60000);
  const sr = await js(() => { const r = AI.debug.speedResult(); return r && { rows: r.rows.length, verdict: r.verdict, browser: r.browser, gpu: r.gpu, shown: /^(Smooth|Mostly smooth|Choppy)$/.test(document.querySelector("#screen h1").textContent) }; });
  T.check(`${name}: the speed test runs and reports`, sped && sr && sr.rows === 3 && sr.shown, sr);
  T.check(`${name}: sound can start`, await js(() => typeof (window.AudioContext || window.webkitAudioContext) === "function" && !!AI.audio));

  const errs = await errors();
  T.check(`${name}: no script errors`, errs.length === 0, errs.length ? errs.slice(0, 3) : undefined);
}

(async () => {
  const T = suite("browsers");
  let skipped = [];
  try {
    require.resolve("selenium-webdriver");
  } catch (e) {
    console.log("  skip  selenium-webdriver isn't installed (npm install in tests/).");
    T.done();
    return;
  }
  for (const [name, cfg] of Object.entries(BROWSERS)) {
    if (!exists(cfg.driver) || !exists(cfg.binary)) {
      skipped.push(name);
      console.log(`  skip  ${name}: not installed`);
      continue;
    }
    let driver = null;
    try {
      driver = name === "firefox" ? await startFirefox(cfg) : await startWebKit(cfg);
      const caps = await driver.getCapabilities();
      console.log(`  --    ${name}: ${caps.get("browserName")} ${caps.get("browserVersion") || ""}`);
      await play(name, driver, T);
    } catch (e) {
      T.check(`${name}: runs without crashing`, false, String(e && e.message).slice(0, 300));
    } finally {
      if (driver) await driver.quit().catch(() => {});
      if (driver && driver._extra) driver._extra.forEach((p) => p.kill());
    }
  }
  if (xvfb) xvfb.proc.kill();
  if (skipped.length) console.log(`  (skipped: ${skipped.join(", ")})`);
  T.done();
})();
