// Runs every test file one after another (headless browsers crash when too many run at once).
// node run.js            -> all tests
// node run.js physics a11y -> only those
const { spawnSync } = require("child_process");
const path = require("path");
const ALL = ["smoke", "physics", "elevator", "systems", "a11y", "practice", "intro", "play", "perf", "browsers", "visitors"];
const pick = process.argv.slice(2);
const list = pick.length ? ALL.filter((t) => pick.includes(t)) : ALL;
const summary = [];
const t0 = Date.now();
for (const t of list) {
  console.log(`\n=== ${t} ===`);
  const s = Date.now();
  const r = spawnSync(process.execPath, [path.join(__dirname, `${t}.test.js`)], { stdio: "inherit" });
  summary.push([t, r.status === 0, ((Date.now() - s) / 1000).toFixed(0) + "s"]);
}
console.log("\n=== summary ===");
for (const [t, ok, secs] of summary) console.log(`${ok ? "PASS" : "FAIL"}  ${t.padEnd(9)} ${secs}`);
console.log(`total ${((Date.now() - t0) / 1000).toFixed(0)}s`);
process.exitCode = summary.every((s) => s[1]) ? 0 : 1;
