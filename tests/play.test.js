// Gameplay features: rewards for good inspection scores, and the pet you can earn.
const { launch, openGame, suite, sleep } = require("./lib");
const T = suite("play");

(async () => {
  const browser = await launch();
  const { page, errors } = await openGame(browser);
  const ev = (fn, arg) => page.evaluate(fn, arg);
  await ev(() => localStorage.clear());
  await page.reload();
  await page.waitForFunction(() => window.AI && AI.debug && AI.engine);

  // ---------------------------------------------------------------- reward levels
  const tiers = await ev(() => {
    const got = (pct) => { const fresh = AI.grantRewards(pct); return { fresh, all: { ...AI.progress.rewards } }; };
    return { at49: got(49), at50: got(50), at50again: got(50), at80: got(80), at100: got(100) };
  });
  T.check("below 50% earns nothing", tiers.at49.fresh.length === 0, tiers.at49);
  T.check("50% earns the pet", tiers.at50.fresh.join() === "pet", tiers.at50);
  T.check("a reward is only new once", tiers.at50again.fresh.length === 0);
  T.check("80% earns the pro kit", tiers.at80.fresh.join() === "kit", tiers.at80);
  T.check("100% earns the penthouse", tiers.at100.fresh.join() === "luxury", tiers.at100);
  await ev(() => { AI.progress.rewards = {}; AI.saveProgress(); });

  // a real inspection scored from the report: every spot right, every barrier fixed with a fix that works
  const rep = await ev(() => {
    const D = AI.debug, S = D.S;
    D.startP1("university");
    for (const s of S.loc.spots) {
      S.insp[s.id] = { tool: s.tool, answer: s.barrier ? "no" : "yes", correct: true, tried: [s.tool] };
      if (s.barrier) { const f = s.fixes.filter((x) => x.works).sort((a, b) => a.cost - b.cost)[0]; if (f) S.fixes[s.id] = f.id; }
    }
    D.showReport();
    const card = document.querySelector(".card.rewards");
    return { pct: D.scorePct(), title: card && card.querySelector("h2").textContent, newTags: card ? card.querySelectorAll(".tag.new").length : 0, adopt: !!document.querySelector('[data-act="adopt"]'), badge: !!document.querySelector("h1 .pro-badge"), rewards: { ...AI.progress.rewards } };
  });
  T.check("the report shows the inspection score", rep.pct === 100 && /Inspection score: 100%/.test(rep.title || ""), rep);
  T.check("a perfect score unlocks all three rewards, marked new", rep.newTags === 3 && rep.rewards.pet && rep.rewards.kit && rep.rewards.luxury, rep);
  T.check("the report offers to adopt a pet, and shows the pro badge", rep.adopt && rep.badge, rep);

  // ---------------------------------------------------------------- adopting
  await ev(() => document.querySelector('[data-act="adopt"]').click());
  await sleep(200);
  T.check("adopting opens a panel with dog, cat, coats and a name", await ev(() => document.querySelector("#panel").dataset.kind === "adopt" && document.querySelectorAll('#panel [data-act="petKind"]').length === 2 && document.querySelectorAll('#panel [data-act="petCoat"]').length === 3 && !!document.querySelector("#pet-name")));
  await ev(() => document.querySelector('#panel [data-act="petKind"][data-arg="cat"]').click());
  await page.fill("#pet-name", "Pixel");
  await ev(() => document.querySelector('#panel [data-act="petCoat"][data-arg="gray"]').click());
  T.check("switching to cat keeps the name you typed", (await ev(() => document.querySelector("#pet-name").value)) === "Pixel");
  await page.keyboard.press("Tab");
  await ev(() => document.querySelector('#panel [data-act="adoptYes"]').click());
  await sleep(200);
  const pet = await ev(() => ({ ...AI.progress.pet }));
  T.check("adopting saves the pet", pet.kind === "cat" && pet.coat === "gray" && pet.name === "Pixel", pet);
  await page.reload();
  await page.waitForFunction(() => window.AI && AI.debug && AI.engine);
  T.check("the pet and rewards are kept after a reload", await ev(() => AI.progress.pet && AI.progress.pet.name === "Pixel" && AI.progress.rewards.luxury === true));
  T.check("the title screen has a Rewards button with your pet's name", /Rewards · Pixel/.test(await ev(() => [...document.querySelectorAll("#screen button")].map((b) => b.textContent).join("|"))));

  // ---------------------------------------------------------------- the pet in the world
  const follow = await ev(() => {
    const D = AI.debug, E = AI.engine, S = D.S;
    D.startP1("university");
    D.ACTS.closePanel();
    const st = S.loc.start.inspector;
    E.place(st.x, st.z, st.yaw);
    E.simulate(1);
    const P = E.player, pet = S.pet;
    const inScene = !!(pet && pet.parts.root.parent);
    const picks = E.world.picks.filter((p) => p.type === "pet").length;
    const near0 = Math.hypot(pet.p.x - P.x, pet.p.z - P.z);
    // walk forward three seconds; the pet keeps up
    E.keys = { [AI.settings.keys.forward]: true };
    E.simulate(3);
    E.keys = {};
    E.simulate(5);
    const near1 = Math.hypot(pet.p.x - P.x, pet.p.z - P.z);
    const sat = pet.sit > 0.5;
    // a teleport: the pet is right there with you
    E.place(st.x + 1, st.z + 1, st.yaw);
    E.simulate(0.2);
    const near2 = Math.hypot(pet.p.x - P.x, pet.p.z - P.z);
    return { inScene, picks, kind: pet.kind, near0: +near0.toFixed(2), near1: +near1.toFixed(2), near2: +near2.toFixed(2), sat, vest: pet.info.vest };
  });
  T.check("your pet comes with you on an inspection", follow.inScene && follow.picks === 1 && follow.kind === "cat", follow);
  T.check("the pet follows you and sits when you stop", follow.near0 < 2.6 && follow.near1 < 2.6 && follow.sat, follow);
  T.check("the pet keeps up when you jump to another spot", follow.near2 < 2.6, follow);
  T.check("with the pro kit the pet wears a safety vest", follow.vest === true, follow);
  const pat = await ev(() => {
    const D = AI.debug, E = AI.engine, S = D.S, pet = S.pet;
    document.querySelector("#toasts").innerHTML = "";
    D.onClick(E.world.picks.find((p) => p.type === "pet"));
    return { toast: document.querySelector("#toasts").textContent, happy: pet.happy > 0 };
  });
  T.check("clicking the pet says hello", /Pixel/.test(pat.toast) && pat.happy, pat);
  T.check("the pet stays home when you play as a visitor", await ev(() => { const D = AI.debug; D.ACTS.p2intro("maya"); D.ACTS.startP2("maya"); return !AI.engine.world.picks.some((p) => p.type === "pet"); }));

  // ---------------------------------------------------------------- the penthouse card
  const card = await ev(() => { AI.debug.ACTS.select(); const c = document.querySelector(".place.reward"); return c ? { unlocked: c.classList.contains("unlocked"), button: c.tagName === "BUTTON", text: c.textContent.replace(/\s+/g, " ").trim() } : null; });
  T.check("the place list shows the unlocked penthouse as a button", card && card.unlocked && card.button && /penthouse/i.test(card.text), card);
  await ev(() => { AI.progress.rewards = {}; AI.saveProgress(); AI.debug.ACTS.select(); });
  T.check("before 100% the penthouse says how to earn it, and you can still open it", /Score 100%/.test(await ev(() => document.querySelector(".place.reward").textContent)) && await ev(() => document.querySelector(".place.reward").tagName === "BUTTON"));
  T.check("clicking the penthouse card opens its briefing", await ev(() => { document.querySelector(".place.reward").click(); return /Aurora Penthouse/.test(document.querySelector("#screen h1").textContent); }));
  T.check("the penthouse can be inspected from its briefing", await ev(() => { AI.debug.ACTS.startP1("penthouse"); return AI.debug.S.phase === "p1" && AI.debug.S.loc.id === "penthouse" && AI.debug.S.loc.spots.length > 5; }));

  // ---------------------------------------------------------------- measuring in the room
  await ev(() => { localStorage.clear(); AI.progress.rewards = {}; AI.progress.pet = undefined; AI.saveProgress(); AI.setSetting("autoMeasure", false); });
  // stand in front of a spot, open it and pick the right tool
  const ready = (loc, id) => ev(([loc, id]) => {
    const D = AI.debug, E = AI.engine, S = D.S;
    if (!S.loc || S.loc.id !== loc || S.phase !== "p1") D.startP1(loc);
    D.ACTS.closePanel();
    const s = D.spotById(id);
    delete S.insp[s.id];
    E.place(s.goto[0], s.goto[1], s.goto[2]);
    E.player.pitch = s.goto[3] || 0;
    E.camera.updateMatrixWorld(true);
    D.inspectPanel(s);
    return { tool: s.tool, reading: s.reading };
  }, [loc, id]);
  const frame = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  // This test machine draws at about 2 frames a second, so let the reveal animation play out by hand.
  const settle = () => ev(() => { for (let i = 0; i < 8; i++) AI.debug.measure.update(0.4); });

  const lightSpot = await ev(() => AI.LOCATIONS.museum.spots.find((s) => s.tool === "light" && s.goto).id);
  const ls = await ready("museum", lightSpot);
  await ev((t) => AI.debug.chooseTool(t), ls.tool);
  await frame();
  const m0 = await ev(() => ({ active: !!AI.debug.measure.active, panel: document.querySelector("#panel").hidden, hud: document.querySelector("#hud-goals").textContent, buttons: [...document.querySelectorAll("#hud-buttons button")].map((b) => b.textContent) }));
  T.check("the right tool closes the panel and asks you to use it", m0.active && m0.panel && /Light meter/.test(m0.hud) && m0.buttons.includes("Measure for me") && m0.buttons.includes("Cancel"), m0);
  // look straight up, away from the spot: the click misses
  await ev(() => { const E = AI.engine; E.player.pitch = 1.4; E.camera.rotation.set(1.4, 0, 0); E.camera.updateMatrixWorld(true); document.querySelector("#toasts").innerHTML = ""; E.click(); });
  T.check("clicking away from the spot says where to point", /Point at/.test(await ev(() => document.querySelector("#toasts").textContent)));
  await ev((id) => { const E = AI.engine, s = AI.debug.spotById(id); E.player.pitch = s.goto[3] || 0; }, lightSpot);
  await frame(); await frame();
  await ev(() => AI.engine.click());
  await sleep(500);
  const counting = await ev(() => { const A = AI.debug.measure.active; return A ? A.labelText : null; });
  await settle();
  const after = await ev(() => ({ reading: ((document.querySelector("#panel .reading") || {}).textContent || "").replace(/\s+/g, " ").trim(), focus: document.activeElement && document.activeElement.dataset.act }));
  T.check("the light meter counts up to its reading", counting != null && /^\d/.test(counting), counting);
  T.check("then the panel shows the reading, ready for your answer", after.reading.includes(ls.reading) && after.focus === "answer", after);

  // Cancel goes back to the tools; Measure for me measures without aiming
  const tapeSpot = await ev(() => AI.LOCATIONS.university.spots.find((s) => s.tool === "tape" && s.measure && s.goto).id);
  const ts = await ready("university", tapeSpot);
  await ev((t) => AI.debug.chooseTool(t), ts.tool);
  await ev(() => AI.debug.ACTS.measureCancel());
  T.check("Cancel puts the tape away and reopens the tools", await ev(() => !AI.debug.measure.active && !!document.querySelector('#panel [data-act="tool"]')));
  await ev((t) => AI.debug.chooseTool(t), ts.tool);
  await ev(() => document.querySelector('#hud-buttons [data-act="measureAuto"]').click());
  await settle();
  T.check("Measure for me takes the reading without aiming", await ev((r) => ((document.querySelector("#panel .reading") || {}).textContent || "").includes(r), ts.reading));
  T.check("the measured line stays drawn on the spot", await ev(() => AI.engine.measureGroup.children.length > 0));

  // the pro kit's laser: one click
  await ev(() => { AI.progress.rewards = { pet: true, kit: true }; AI.saveProgress(); });
  await ready("university", tapeSpot);
  await ev((t) => AI.debug.chooseTool(t), ts.tool);
  const laser = await ev(() => { const A = AI.debug.measure.active; return { kind: A && A.kind, hud: document.querySelector("#hud-goals").textContent }; });
  T.check("with the pro kit the tape is a laser measure", laser.kind === "laser" && /Laser/.test(laser.hud), laser);
  await ev(() => AI.debug.measure.auto());
  await settle();
  T.check("the laser reads in one go", await ev(() => !document.querySelector("#panel").hidden && !!document.querySelector('#panel [data-act="answer"]')));

  // the setting that skips aiming
  await ev(() => AI.setSetting("autoMeasure", true));
  await ready("university", tapeSpot);
  await ev((t) => AI.debug.chooseTool(t), ts.tool);
  T.check("with Measure for me turned on, the reading comes straight away", await ev(() => !AI.debug.measure.active && !!document.querySelector('#panel [data-act="answer"]')));
  await ev(() => AI.setSetting("autoMeasure", false));

  await ev(() => localStorage.clear());
  await browser.close();
  T.done(errors);
})();
