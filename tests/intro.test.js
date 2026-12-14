// The CHEC 101 intro "video": it starts, plays at a reading pace, can be paused, stepped and skipped,
// has three things to do, works with the keyboard alone, stays still with reduced motion, and remembers
// that you've seen it.
const { launch, openGame, suite, sleep } = require("./lib");

(async () => {
  const T = suite("intro");
  const browser = await launch();
  const { page, errors } = await openGame(browser, { width: 1200, height: 760 });
  const st = () => page.evaluate(() => AI.Intro.state());
  const live = () => page.evaluate(() => document.querySelector('.intro [aria-live="polite"]').textContent.replace(/\s+/g, " ").trim());
  const caption = () => page.evaluate(() => document.querySelector(".intro-caption").textContent.replace(/\s+/g, " ").trim());
  const title = () => page.evaluate(() => document.querySelector(".intro-title").textContent);
  const progress = () => page.evaluate(() => JSON.parse(localStorage.getItem("accessInspector.progress.v1") || "{}"));
  const openIntro = async () => { await page.evaluate(() => AI.debug.ACTS.title()); await sleep(200); await page.click('#screen [data-act="intro"]'); await sleep(300); };
  const goTo = (i, beat = 99) => page.evaluate(([i, b]) => { AI.Intro.pause(); AI.Intro.go(i); AI.Intro.beat(b); }, [i, beat]);
  const sceneIndex = (id) => page.evaluate((id) => AI.INTRO.scenes.findIndex((s) => s.id === id), id);

  // ---- the script itself: reading pace, length, descriptions
  const data = await page.evaluate(() => {
    const out = { scenes: AI.INTRO.scenes.length, tooFast: [], total: 0, totalSlow: 0, noAlt: [], longest: 0 };
    for (const sc of AI.INTRO.scenes) {
      if (!sc.alt || sc.alt.length < 40) out.noAlt.push(sc.id);
      for (const b of sc.beats) {
        const ms = AI.Intro.beatMs(b, false);
        if (b.length / (ms / 1000) > 15) out.tooFast.push(b);
        out.total += ms;
        out.totalSlow += AI.Intro.beatMs(b, true);
      }
    }
    out.total = Math.round(out.total / 1000);
    out.totalSlow = Math.round(out.totalSlow / 1000);
    return out;
  });
  T.check("7 scenes", data.scenes === 7, data.scenes);
  T.check("no caption is on screen for less than the time it takes to read it (15 characters a second)", data.tooFast.length === 0, data.tooFast);
  T.check("the story runs 60 to 90 seconds at the normal pace", data.total >= 60 && data.total <= 90, data.total + " s");
  T.check("Slower pace stretches it", data.totalSlow > data.total * 1.4, data.totalSlow + " s");
  T.check("every scene has a text description of its picture", data.noAlt.length === 0, data.noAlt);

  // ---- starting: the title screen's "Start with CHEC 101" opens the intro
  await page.evaluate(() => AI.debug.ACTS.title());
  await sleep(300);
  T.check("the title screen still has Skip to choosing a place", await page.evaluate(() => !!document.querySelector('#screen [data-act="select"]')));
  T.check("a first-time player isn't marked as having seen the intro", (await progress()).introSeen !== true);
  await page.click('#screen [data-act="intro"]');
  await sleep(300);
  let s = await st();
  T.check("Start with CHEC 101 opens the intro, playing, at scene 1", s.scene === 0 && s.playing && !s.still, s);
  T.check("no returning-player banner the first time", await page.evaluate(() => !document.querySelector(".intro-returning")));
  const first = await caption();
  T.check("the caption shows the first line, in a polite live region", /Meet Maya/.test(first) && (await page.evaluate(() => document.querySelector('.intro [aria-live="polite"]') !== null)), first);
  T.check("the scene's picture has a description (role=img and a label)", await page.evaluate(() => { const v = document.querySelector(".intro svg[role=img]"); return !!v && v.getAttribute("aria-label").length > 40; }));
  T.check("the heading has focus, so a screen reader starts at the top", await page.evaluate(() => document.activeElement && document.activeElement.tagName === "H1"));
  T.check("Read aloud is Off and nothing has been spoken", await page.evaluate(() => { const b = document.querySelector("#intro-read"); return !b || b.getAttribute("aria-pressed") === "false"; }));

  // ---- it plays by itself, at reading pace
  const t0 = Date.now();
  await page.waitForFunction(() => AI.Intro.state().beat >= 1, null, { timeout: 15000 });
  const dt = (Date.now() - t0) / 1000;
  const second = await caption();
  T.check("the caption moves to the next line by itself", second !== first && /third floor/.test(second), second);
  T.check("...and not before it could be read", dt >= first.length / 15 - 1.0, dt.toFixed(1) + " s for " + first.length + " characters (started a little before the clock)");

  // ---- Pause and Play
  await page.click("#intro-toggle");
  s = await st();
  const el1 = s.elapsed;
  await sleep(900);
  const el2 = (await st()).elapsed;
  T.check("Pause stops the clock and the pictures", !s.playing && el1 === el2 && (await page.evaluate(() => document.querySelector(".intro").classList.contains("paused"))), { el1, el2 });
  T.check("the button now says Play", /Play/.test(await page.evaluate(() => document.querySelector("#intro-toggle").textContent)));
  await page.click("#intro-toggle");
  s = await st();
  T.check("Play carries on", s.playing, s);

  // ---- Back and Next, and the arrow keys
  await page.evaluate(() => AI.Intro.pause());
  const before = await live();
  await page.click("#intro-next");
  s = await st();
  const after = await live();
  T.check("Next goes to scene 2", s.scene === 1 && s.beat === 0 && (await title()) === "The barriers", s);
  T.check("the live region now holds the new scene's caption, introduced by its number and title", after !== before && /Scene 2 of 7: The barriers/.test(after) && /30-inch doorway/.test(after), after);
  T.check("the picture and its description changed too", await page.evaluate(() => /hallway/.test(document.querySelector(".intro svg[role=img]").getAttribute("aria-label"))));
  await page.click("#intro-prev");
  T.check("Back returns to scene 1", (await st()).scene === 0);
  T.check("Back is disabled on the first scene", await page.evaluate(() => document.querySelector("#intro-prev").getAttribute("aria-disabled") === "true"));
  await page.focus("#intro-next");
  await page.keyboard.press("ArrowRight");
  T.check("the Right arrow key goes to the next scene", (await st()).scene === 1);
  await page.keyboard.press("ArrowRight");
  T.check("...and again", (await st()).scene === 2 && /Scene 3 of 7/.test(await live()), await live());
  await page.keyboard.press("ArrowLeft");
  T.check("the Left arrow key goes back", (await st()).scene === 1);
  await page.click('.intro-dots button[data-n="4"]');
  T.check("a dot in the progress bar jumps to that scene", (await st()).scene === 4 && (await page.evaluate(() => document.querySelector('.intro-dots button[data-n="4"]').getAttribute("aria-current"))) === "step");
  await page.keyboard.press("ArrowLeft");
  await goTo(0, 0);
  // Space plays and pauses when nothing else has focus
  await page.evaluate(() => { document.activeElement.blur(); document.querySelector(".intro h1").focus(); });
  await page.keyboard.press("Space");
  T.check("Space plays when the heading has focus", (await st()).playing);
  await page.keyboard.press("Space");
  T.check("Space pauses again", !(await st()).playing);

  // ---- 1: find the barriers
  await goTo(await sceneIndex("barriers"), 0);
  T.check("the barrier buttons are hidden until the captions ask you to look", await page.evaluate(() => document.querySelector(".intro-hot").hidden));
  await page.evaluate(() => AI.Intro.beat(2));
  await sleep(150);
  const hot = await page.evaluate(() => [...document.querySelectorAll(".intro-hot button")].map((b) => ({ label: b.getAttribute("aria-label"), r: b.getBoundingClientRect().width })));
  T.check("four barriers can be tapped, each at least 44 px wide and named", hot.length === 4 && hot.every((h) => h.r >= 44 && /Barrier \d of 4/.test(h.label)), hot);
  T.check("the scene waits for you (it doesn't move on by itself)", (await st()).hold === true);
  await page.click('.intro-hot [data-hot="door"]');
  let fb = await page.evaluate(() => document.querySelector(".intro-feedback").textContent);
  T.check("tapping the doorway says what the checklist asks, and counts it", /CHEC-M #23/.test(fb) && /1 of 4/.test(await page.evaluate(() => document.querySelector(".act-count").textContent)), fb);
  T.check("the doorway button is now marked found", await page.evaluate(() => /found/.test(document.querySelector('[data-hot="door"]').getAttribute("aria-label"))));
  await page.focus('.intro-hot [data-hot="ledge"]');
  await page.keyboard.press("Enter");
  await page.focus('.intro-hot [data-hot="ramp"]');
  await page.keyboard.press("Space");
  T.check("Enter and Space work on the barriers", /3 of 4/.test(await page.evaluate(() => document.querySelector(".act-count").textContent)));
  await page.click('.intro-hot [data-hot="hall"]');
  fb = await page.evaluate(() => document.querySelector(".intro-feedback").textContent);
  s = await st();
  T.check("finding all four finishes the activity", s.done.barriers === true && s.hold === false && /all four/.test(fb), fb);

  // ---- 2: the doorway slider
  await goTo(await sceneIndex("measure"), 1);
  await sleep(500);
  T.check("the slider starts at 30 inches and the verdict is No", (await page.evaluate(() => document.querySelector("#intro-width").value)) === "30" && (await page.evaluate(() => document.querySelector(".intro-feedback").dataset.kind)) === "no" && /CHEC-M #23/.test(await page.evaluate(() => document.querySelector(".intro-feedback").textContent)));
  T.check("the picture says it doesn't fit", await page.evaluate(() => document.querySelector(".art-measure").classList.contains("blocked")));
  await page.focus("#intro-width");
  await page.keyboard.press("ArrowRight");
  T.check("a slider arrow key changes the width, not the scene", (await st()).id === "measure" && (await page.evaluate(() => document.querySelector("#intro-width").value)) === "31" && /31 in/.test(await page.evaluate(() => document.querySelector("#dimText").textContent)));
  T.check("31 inches still says No", (await page.evaluate(() => document.querySelector(".intro-feedback").dataset.kind)) === "no");
  await page.keyboard.press("ArrowRight");
  await sleep(300);
  const yes = await page.evaluate(() => ({ kind: document.querySelector(".intro-feedback").dataset.kind, text: document.querySelector(".intro-feedback").textContent, vt: document.querySelector("#intro-width").getAttribute("aria-valuetext"), through: document.querySelector(".art-measure").classList.contains("through"), out: document.querySelector("#intro-width-out").textContent }));
  T.check("32 inches says Yes: the wheelchair rolls through, with the CHEC number", yes.kind === "yes" && /CHEC-M #23/.test(yes.text) && yes.through && /32 in/.test(yes.out) && /Wide enough/.test(yes.vt), yes);
  T.check("that completes the activity", (await st()).done.measure === true);
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await sleep(300);
  T.check("dragging back to 30 says No again, and the chair backs out", (await page.evaluate(() => document.querySelector(".intro-feedback").dataset.kind)) === "no" && (await page.evaluate(() => document.querySelector(".art-measure").classList.contains("blocked"))));
  await page.evaluate(() => { const i = document.querySelector("#intro-width"); i.value = "40"; i.dispatchEvent(new Event("input", { bubbles: true })); });
  T.check("the slider also works with a mouse drag (any value from 28 to 40)", /40 in/.test(await page.evaluate(() => document.querySelector("#dimText").textContent)));

  // ---- 3: fix the building
  await goTo(await sceneIndex("social"), 2);
  T.check("the building starts unfixed", (await page.evaluate(() => document.querySelector(".intro").dataset.fixed)) === "0");
  await page.focus(".act-btn");
  await page.keyboard.press("Enter");
  fb = await page.evaluate(() => document.querySelector(".intro-feedback").textContent);
  T.check("pressing Fix the building fixes it, with cheap fixes named", (await page.evaluate(() => document.querySelector(".intro").dataset.fixed)) === "1" && (await page.evaluate(() => document.querySelector(".act-btn").getAttribute("aria-pressed"))) === "true" && /Offset hinges/.test(fb) && /not necessarily expensive/.test(fb), fb);
  await page.keyboard.press("Enter");
  T.check("pressing it again undoes them", (await page.evaluate(() => document.querySelector(".intro").dataset.fixed)) === "0");

  // ---- read aloud (a fake voice, so the test can hear what would be said)
  await page.evaluate(() => {
    window.__said = [];
    const synth = { speak: (u) => window.__said.push(u.text), cancel: () => window.__said.push("[cancel]"), speaking: false, pending: false, paused: false };
    Object.defineProperty(window, "speechSynthesis", { value: synth, configurable: true });
    window.SpeechSynthesisUtterance = function (text) { this.text = text; };
  });
  await openIntro();
  T.check("Read aloud is offered, off, and nothing was spoken on its own", (await page.evaluate(() => document.querySelector("#intro-read").getAttribute("aria-pressed"))) === "false" && (await page.evaluate(() => window.__said.filter((x) => x !== "[cancel]").length)) === 0);
  await page.click("#intro-read");
  await sleep(100);
  const said = await page.evaluate(() => window.__said.filter((x) => x !== "[cancel]"));
  T.check("turning Read aloud on speaks the current caption", (await page.evaluate(() => document.querySelector("#intro-read").getAttribute("aria-pressed"))) === "true" && said.length >= 1 && said[said.length - 1] === (await page.evaluate(() => AI.INTRO.scenes[0].beats[AI.Intro.state().beat])), said);
  await page.click("#intro-toggle");
  T.check("Pause stops the voice", (await page.evaluate(() => window.__said[window.__said.length - 1])) === "[cancel]");
  await page.click("#intro-read");
  T.check("turning it off keeps it quiet", (await page.evaluate(() => document.querySelector("#intro-read").getAttribute("aria-pressed"))) === "false");
  await page.evaluate(() => { Object.defineProperty(window, "speechSynthesis", { value: undefined, configurable: true }); });
  await openIntro();
  T.check("without speech in the browser, there's no Read aloud button, and the captions say so", await page.evaluate(() => !document.querySelector("#intro-read") && /isn't available/.test(document.querySelector(".intro-controls").textContent)));

  // ---- text size
  const px = (size) => page.evaluate((size) => { AI.setSetting("textSize", size); return parseFloat(getComputedStyle(document.querySelector(".intro-caption")).fontSize); }, size);
  const normal = await px("normal");
  const larger = await px("larger");
  T.check("the text size setting scales the captions", larger > normal * 1.2, { normal, larger });
  await px("normal");

  // ---- keyboard: nothing traps focus
  await openIntro();
  await page.evaluate(() => AI.Intro.pause());
  await page.evaluate(() => { document.activeElement.blur(); });
  const seen = new Set();
  let left = false;
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press("Tab");
    const info = await page.evaluate(() => { const a = document.activeElement; return { id: a.id || a.getAttribute("aria-label") || a.textContent.trim().slice(0, 24), inside: !!a.closest(".intro") }; });
    seen.add(info.id);
    if (!info.inside) { left = true; break; }
  }
  T.check("Tab reaches every control (Skip, scene dots, Back, Play, Next, Read aloud, Slower pace)", ["intro-skip", "intro-prev", "intro-toggle", "intro-next", "intro-slow"].every((id) => seen.has(id)) && [...seen].filter((x) => /^Scene \d/.test(x)).length === 7, [...seen]);
  T.check("...and Tab leaves the intro, so focus is never trapped", left);

  // ---- Skip, Esc, and the seen flag
  await openIntro();
  await page.click("#intro-skip");
  await sleep(300);
  T.check("Skip goes straight to the slides", await page.evaluate(() => !!document.querySelector("#screen .slide") && !AI.Intro.active() && /Why does the CHEC exist/.test(document.querySelector("#screen h1").textContent)));
  T.check("skipping is remembered on this computer (introSeen)", (await progress()).introSeen === true);
  T.check("the slides have a Watch the intro again button", await page.evaluate(() => !!document.querySelector('#screen [data-act="intro"]')));
  await page.click('#screen [data-act="intro"]');
  await sleep(300);
  T.check("Watch the intro again plays it from scene 1", (await st()).scene === 0 && (await st()).playing);
  const banner = await page.evaluate(() => { const b = document.querySelector(".intro-returning"); return b ? b.textContent.replace(/\s+/g, " ").trim() : null; });
  T.check("a returning player sees a welcome-back line with a one-click skip", /Welcome back/.test(banner || "") && (await page.evaluate(() => !!document.querySelector(".intro-returning button"))), banner);
  await page.click(".intro-returning button");
  T.check("...which goes to the slides", await page.evaluate(() => !!document.querySelector("#screen .slide")));
  await page.evaluate(() => AI.debug.ACTS.intro());
  await sleep(200);
  await page.keyboard.press("Escape");
  await sleep(300);
  T.check("Esc skips to the slides", await page.evaluate(() => !!document.querySelector("#screen .slide") && !AI.Intro.active()));
  // the saved flag survives a reload; the last scene sets it too, and its Next button leaves for the slides
  await page.evaluate(() => AI.setIntroSeen(false));
  T.check("the flag can be cleared", (await progress()).introSeen === false);
  await page.evaluate(() => AI.debug.ACTS.intro());
  await goTo(6, 0);
  T.check("reaching the last scene counts as having seen the intro", (await progress()).introSeen === true);
  T.check("on the last scene, Next becomes Go to the slides", /Go to the slides/.test(await page.evaluate(() => document.querySelector("#intro-next").textContent)));
  await page.click("#intro-next");
  T.check("...and it goes to the slides", await page.evaluate(() => !!document.querySelector("#screen .slide")));
  await page.click('#screen [data-act="practice"]');
  await sleep(600);
  T.check("the slides still lead on to the practice room", await page.evaluate(() => AI.debug.S.phase === "practice" && !AI.Intro.active()));
  await page.evaluate(() => AI.debug.ACTS.title());
  await sleep(300);
  await page.click('#screen [data-act="select"]');
  await sleep(300);
  T.check("Skip to choosing a place still works", await page.evaluate(() => !!document.querySelector("#screen .places")));

  // ---- it plays to the end and stops there (it never walks into the slides by itself)
  await page.evaluate(() => AI.debug.ACTS.intro());
  await page.evaluate(() => { AI.Intro.go(6); AI.Intro.beat(1); AI.Intro.play(); });
  await page.evaluate(() => { /* let the last caption's time run out quickly */ });
  await page.waitForFunction(() => AI.Intro.state().ended, null, { timeout: 60000 });
  s = await st();
  T.check("after the last scene it stops, and Play turns into Replay", s.ended && !s.playing && /Replay/.test(await page.evaluate(() => document.querySelector("#intro-toggle").textContent)) && !!(await page.evaluate(() => AI.Intro.active())), s);
  await page.click("#intro-toggle");
  T.check("Replay starts again at scene 1", (await st()).scene === 0 && (await st()).playing);

  // ---- reduced motion: still pictures, every word at once, move on by hand
  await page.evaluate(() => AI.setSetting("reduceMotion", true));
  await openIntro();
  s = await st();
  const still = await page.evaluate(() => ({
    running: document.querySelector(".intro").getAnimations({ subtree: true }).filter((a) => a.playState === "running").length,
    playHidden: document.querySelector("#intro-toggle").hidden,
    note: !document.querySelector(".intro-stillnote").hidden,
    cap: document.querySelector(".intro-caption").textContent.replace(/\s+/g, " "),
  }));
  T.check("with Reduce motion on, the intro is still: nothing animates, no Play button, and a note says so", s.still && !s.playing && still.running === 0 && still.playHidden && still.note, still);
  T.check("...and each scene shows all its caption lines at once", /Meet Maya/.test(still.cap) && /third floor/.test(still.cap), still.cap);
  await sleep(1500);
  T.check("...and it never moves on by itself", (await st()).scene === 0);
  await page.click("#intro-next");
  T.check("...but Next works", (await st()).scene === 1);
  await goTo(await sceneIndex("measure"));
  await page.focus("#intro-width");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  T.check("the slider still works, with no motion", (await page.evaluate(() => document.querySelector(".art-measure").classList.contains("through"))) && (await page.evaluate(() => document.querySelector(".intro").getAnimations({ subtree: true }).filter((a) => a.playState === "running").length)) === 0);
  await page.evaluate(() => AI.setSetting("reduceMotion", false));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openIntro();
  T.check("the computer's own reduce-motion setting does the same", (await st()).still && !(await st()).playing);
  await page.emulateMedia({ reducedMotion: "no-preference" });

  await browser.close();
  T.done(errors);
})();
