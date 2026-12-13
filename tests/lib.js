// Shared helpers for the test scripts. Each test opens the real game in headless Chromium.
const path = require("path");
const { pathToFileURL } = require("url");
const { chromium } = require("playwright");

const GAME_URL = pathToFileURL(path.resolve(__dirname, "..", "index.html")).href;
// Software WebGL, so the tests run on machines and CI runners without a GPU.
const ARGS = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"];

async function launch() {
  return chromium.launch({ args: ARGS });
}

// Open the game and collect page errors. Returns { page, errors }.
async function openGame(browser, viewport = { width: 1100, height: 680 }) {
  const page = await browser.newPage({ viewport });
  const errors = [];
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  page.on("console", (m) => {
    if (m.type() === "error" && !/ReadPixels|GPU stall/.test(m.text())) errors.push("console: " + m.text());
  });
  await page.goto(GAME_URL);
  await page.waitForFunction(() => window.AI && AI.debug && AI.engine, null, { timeout: 20000 });
  await page.waitForTimeout(500);
  return { page, errors };
}

// A tiny pass/fail log. Call done() at the end: it prints a summary and sets the exit code.
function suite(name) {
  const results = [];
  return {
    check(label, ok, detail) {
      results.push({ label, ok: !!ok });
      console.log(`${ok ? "  ok  " : "  FAIL"} ${label}${detail !== undefined ? "  " + (typeof detail === "string" ? detail : JSON.stringify(detail)) : ""}`);
      return !!ok;
    },
    done(errors = []) {
      if (errors.length) {
        results.push({ label: "no page errors", ok: false });
        console.log("  FAIL page errors:\n    " + errors.join("\n    "));
      }
      const failed = results.filter((r) => !r.ok).length;
      console.log(`${name}: ${results.length - failed} of ${results.length} passed`);
      process.exitCode = failed ? 1 : 0;
      return failed;
    },
  };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

module.exports = { launch, openGame, suite, sleep, GAME_URL };
