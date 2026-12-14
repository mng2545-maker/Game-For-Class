"use strict";
/*
  Game flow: title, CHEC 101, practice, choosing a place, the inspection
  (Phase 1), the visitors (Phase 2) and the wrap-up screens.
*/
(function () {
  const AI = window.AI;
  const T = AI.TEXT;
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const money = (n) => "$" + Math.round(n).toLocaleString("en-US");
  const LOC_ORDER = ["university", "zoo", "museum"];

  let E;
  let M = null; // measuring with the tools in the world (js/measure.js)
  const S = {
    screen: "title",
    phase: null, // practice | p1 | p2
    loc: null,
    fixes: {},
    insp: {},
    visitor: null,
    run: null,
    results: {},
    who: {},
    practice: null,
    finished: {},
    slide: 0,
    end: 0,
  };
  AI.state = S;

  // ================================================================ helpers
  const spotsOf = () => (S.loc ? S.loc.spots : []);
  const spotById = (id) => spotsOf().find((s) => s.id === id);
  const fixOf = (spot) => spot.fixes.find((f) => f.id === S.fixes[spot.id]) || null;
  const isFixed = (id) => {
    const s = spotById(id);
    const f = s && fixOf(s);
    return !!(f && f.works);
  };
  const spent = () => spotsOf().reduce((t, s) => t + ((fixOf(s) || {}).cost || 0), 0);
  const inspected = (s) => S.insp[s.id] && S.insp[s.id].answer;
  const rightCall = (s) => {
    const f = fixOf(s);
    if (s.barrier) return !!(f && (f.works || (f.id === "report" && s.who === "city")));
    return !f || f.cost === 0;
  };
  const points = () =>
    spotsOf().reduce((t, s) => {
      const st = S.insp[s.id];
      if (!st || !st.answer) return t;
      return t + (st.correct ? 10 : 0) + (rightCall(s) ? 10 : 0);
    }, 0);
  const ownerName = () => (S.loc ? S.loc.owner : "the owner");
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  function toast(text, kind = "good", ms = 5200, quiet = false) {
    const box = $("#toasts");
    const t = document.createElement("div");
    t.className = "toast " + kind;
    t.textContent = text;
    box.appendChild(t);
    while (box.children.length > 3) box.firstChild.remove();
    placeToasts();
    // long messages stay up long enough to read
    setTimeout(() => t.remove(), Math.max(ms, 2200 + text.length * 55));
    if (!quiet && AI.audio) AI.audio.ui(kind === "good" ? "good" : kind === "warn" ? "warn" : "info");
  }
  const sfx = (k) => AI.audio && AI.audio.ui(k);
  // The player's key for an action (they can rebind keys in Settings).
  const keyOf = (a) => AI.keyName(AI.settings.keys[a]);
  const kbd = (...acts) => acts.map((a) => `<kbd>${esc(keyOf(a))}</kbd>`).join(" ");
  // controller names, following the layout chosen in Settings
  // A controller button's name, by its standard number, after the A/B swap in Settings; and the button for an action.
  const padName = (i) => AI.PAD_NAMES[/swapAB|both/.test(AI.settings.padLayout) && (i === 0 || i === 1) ? 1 - i : i] || `Button ${i}`;
  const padOf = (a) => padName(AI.settings.padButtons[a]);
  // Ends a wait for a controller button in Settings (see rebindPad).
  let padCaptureEnd = null;
  const cancelPadCapture = () => padCaptureEnd && padCaptureEnd();
  const padSticks = () => (/swapSticks|both/.test(AI.settings.padLayout) ? "right stick moves, left stick looks" : "left stick moves, right stick looks");
  const skipLabel = () => (AI.settings.keys.skip ? `Skip practice (${esc(keyOf("skip"))})` : "Skip practice");
  const withKeys = (text) => text.replace(/\{(\w+)\}/g, (m, a) => (a in AI.settings.keys ? keyOf(a) : m));
  const in3D = () => !!E && !$("#hud").hidden && (S.phase === "practice" || S.phase === "p1" || S.phase === "p2");

  // ================================================================ screens
  function showScreen(html, o = {}) {
    if (AI.Intro) AI.Intro.stop();
    closePanel(true);
    stopMeasuring();
    $("#toasts").innerHTML = ""; // messages from the 3D view don't carry over
    $("#toasts").style.top = "";
    $("#captions").hidden = true;
    $("#compass").hidden = true;
    const sc = $("#screen");
    sc.className = o.solid ? "solid" : "";
    sc.innerHTML = `<div class="wrap">${html}</div>`;
    sc.hidden = false;
    sc.scrollTop = 0;
    $("#hud").hidden = true;
    E.paused = true;
    E.releaseLock();
    const h = sc.querySelector("h1, h2");
    if (h) {
      h.tabIndex = -1;
      h.focus({ preventScroll: true });
    }
  }

  function enter3D() {
    if (AI.Intro) AI.Intro.stop();
    const fade = $("#fade");
    fade.classList.add("on", "instant");
    requestAnimationFrame(() => requestAnimationFrame(() => fade.classList.remove("on", "instant")));
    closePanel(true);
    $("#screen").hidden = true;
    $("#hud").hidden = false;
    E.attract = null;
    E.paused = false;
    E.keys = {};
    updateHUD();
    E.requestLock();
    $("#view").focus && $("#view").focus();
  }

  function openPanel(html, cls = "", kind = "") {
    cancelPadCapture();
    const p = $("#panel");
    p.className = cls;
    p.dataset.kind = kind;
    p.innerHTML = html;
    p.hidden = false;
    E.paused = true;
    E.keys = {};
    E.releaseLock();
    $("#prompt").textContent = "";
    const h = p.querySelector("h2");
    if (h) {
      h.tabIndex = -1;
      h.focus({ preventScroll: true });
    }
  }

  function closePanel(silent) {
    cancelPadCapture();
    const p = $("#panel");
    if (p.hidden) return;
    p.hidden = true;
    p.innerHTML = "";
    if (silent) return;
    E.paused = false;
    E.requestLock();
    updateHUD();
  }

  // ================================================================ title
  function backdrop(id) {
    const loc = AI.LOCATIONS[id];
    E.load(loc, { fixes: {} });
    const a = loc.attract;
    E.place(a.cx, a.cz, 0);
    E.setMode("walk");
    E.setMarkers([]);
    E.setBeacon(null);
    E.attract = { ...a, t: 0 };
  }

  function showTitle() {
    saveRun(true);
    S.phase = null;
    const saved = AI.loadRun();
    backdrop("university");
    showScreen(`
      <div class="title-block">
        <p class="kicker">A CHEC accessibility game</p>
        <h1>${esc(T.title)}</h1>
        <p class="tagline">${esc(T.tagline)}</p>
        <div class="row">
          ${saved ? `<button class="primary" data-act="continue">Continue: ${esc(AI.LOCATIONS[saved.loc].name)}, ${saved.stage === "p1" ? "inspection" : "visits"}</button>` : ""}
          <button class="${saved ? "" : "primary"}" data-act="intro">Start with CHEC 101</button>
          <button data-act="select">${saved ? "Choose a place" : "Skip to choosing a place"}</button>
          <button data-act="settings">Settings</button>
          <button data-act="rewards">Rewards${AI.progress && AI.progress.pet ? ` · ${esc(AI.progress.pet.name)}` : ""}</button>
        </div>
      </div>
      <div class="card" style="margin-top:2.5rem">
        <h2 style="font-size:1.1rem">How to play</h2>
        <ul class="controls">
          <li><strong>Look:</strong> move the mouse (click the view first). No mouse: ${kbd("turnLeft", "turnRight")} turn, ${kbd("lookUp", "lookDown")} look up and down.</li>
          <li><strong>Move:</strong> ${kbd("forward", "left", "back", "right")} or the arrow keys. Hold ${kbd("run")} to go faster. ${kbd("jump")} jumps.</li>
          <li><strong>Inspect or open:</strong> point at it and click, or press ${kbd("use")}.</li>
          <li><strong>Try it yourself:</strong> <kbd>1</kbd> walk, <kbd>2</kbd> wheelchair, <kbd>3</kbd> low vision.</li>
          <li><strong>Checklist:</strong> ${kbd("checklist")} shows every spot. You can jump to each one from there.</li>
          <li><strong>Hear what's around you:</strong> ${kbd("describe")}. Handy with a screen reader.</li>
          <li><strong>Pause and settings:</strong> <kbd>Esc</kbd>.</li>
          <li><strong>Controller:</strong> sticks move and look, <strong>${padOf("use")}</strong> uses things, <strong>${padOf("jump")}</strong> jumps, <strong>${padOf("describe")}</strong> says what's around you, <strong>Start</strong> pauses.</li>
        </ul>
      </div>
      <p class="small">${esc(T.costNote)}</p>
      <p class="small"><button data-act="sources" style="min-height:40px;font-size:0.85rem">Sources</button></p>
    `);
  }

  // ================================================================ CHEC 101
  const ART = {
    people: `<svg viewBox="0 0 200 160" aria-hidden="true"><rect width="200" height="160" rx="14" fill="#1d2633"/>${[0, 1, 2, 3, 4].map((i) => `<circle cx="${30 + i * 35}" cy="62" r="12" fill="${i === 2 ? "#ffd54a" : "#8fc1ff"}"/><rect x="${20 + i * 35}" y="78" width="20" height="40" rx="8" fill="${i === 2 ? "#ffd54a" : "#8fc1ff"}"/>`).join("")}<text x="100" y="145" fill="#fff" font-size="15" text-anchor="middle" font-family="Arial" font-weight="700">19 million</text></svg>`,
    law: `<svg viewBox="0 0 200 160" aria-hidden="true"><rect width="200" height="160" rx="14" fill="#1d2633"/><rect x="55" y="25" width="90" height="115" rx="6" fill="#f6f4ef"/>${[0, 1, 2, 3, 4, 5, 6].map((i) => `<rect x="67" y="${40 + i * 13}" width="${i % 3 ? 66 : 50}" height="5" fill="#9aa3ad"/>`).join("")}<text x="100" y="20" fill="#ffd54a" font-size="15" text-anchor="middle" font-family="Arial" font-weight="700">ADA 1990</text></svg>`,
    door: `<svg viewBox="0 0 200 160" aria-hidden="true"><rect width="200" height="160" rx="14" fill="#1d2633"/><rect x="40" y="25" width="70" height="120" fill="#6b4a30"/><rect x="48" y="25" width="54" height="120" fill="#0f1114"/><line x1="48" y1="86" x2="102" y2="86" stroke="#ffd54a" stroke-width="4"/><text x="75" y="80" fill="#ffd54a" font-size="16" text-anchor="middle" font-family="Arial" font-weight="700">32 in</text><circle cx="152" cy="70" r="14" fill="#8fc1ff"/><circle cx="152" cy="118" r="22" fill="none" stroke="#8fc1ff" stroke-width="6"/><rect x="140" y="86" width="22" height="26" fill="#8fc1ff"/></svg>`,
    check: `<svg viewBox="0 0 200 160" aria-hidden="true"><rect width="200" height="160" rx="14" fill="#1d2633"/><rect x="50" y="20" width="100" height="125" rx="8" fill="#f6f4ef"/>${[0, 1, 2, 3].map((i) => `<rect x="62" y="${36 + i * 26}" width="16" height="16" rx="3" fill="none" stroke="#111" stroke-width="3"/>${i !== 2 ? `<path d="M64 ${44 + i * 26} l5 5 l9 -11" stroke="#2e7d32" stroke-width="4" fill="none"/>` : `<path d="M64 ${38 + i * 26} l12 12 M76 ${38 + i * 26} l-12 12" stroke="#c62828" stroke-width="4"/>`}<rect x="86" y="${41 + i * 26}" width="52" height="6" fill="#9aa3ad"/>`).join("")}</svg>`,
    two: `<svg viewBox="0 0 200 160" aria-hidden="true"><rect width="200" height="160" rx="14" fill="#1d2633"/><rect x="18" y="28" width="76" height="104" rx="8" fill="#3a6ea5"/><text x="56" y="90" fill="#fff" font-size="22" text-anchor="middle" font-family="Arial" font-weight="700">M</text><text x="56" y="114" fill="#fff" font-size="12" text-anchor="middle" font-family="Arial">46 items</text><rect x="106" y="28" width="76" height="104" rx="8" fill="#7a3fa0"/><text x="144" y="90" fill="#fff" font-size="22" text-anchor="middle" font-family="Arial" font-weight="700">LV</text><text x="144" y="114" fill="#fff" font-size="12" text-anchor="middle" font-family="Arial">31 items</text></svg>`,
    tools: `<svg viewBox="0 0 200 160" aria-hidden="true"><rect width="200" height="160" rx="14" fill="#1d2633"/>${toolIcon("tape").replace("<svg", '<svg x="20" y="20" width="60" height="60"')}${toolIcon("force").replace("<svg", '<svg x="120" y="20" width="60" height="60"')}${toolIcon("light").replace("<svg", '<svg x="20" y="85" width="60" height="60"')}${toolIcon("angle").replace("<svg", '<svg x="120" y="85" width="60" height="60"')}</svg>`,
    steps: `<svg viewBox="0 0 200 160" aria-hidden="true"><rect width="200" height="160" rx="14" fill="#1d2633"/><path d="M30 120 C 60 40, 120 140, 170 50" stroke="#ffd54a" stroke-width="5" fill="none" stroke-dasharray="10 8"/><circle cx="30" cy="120" r="10" fill="#8fc1ff"/><circle cx="170" cy="50" r="10" fill="#7bd88f"/></svg>`,
  };

  function toolIcon(t) {
    const s = 'stroke="#ffd54a" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"';
    const icons = {
      tape: `<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="8" y="14" width="34" height="34" rx="8" ${s}/><circle cx="25" cy="31" r="7" ${s}/><path d="M42 40 H58 V48 H42" ${s}/></svg>`,
      force: `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 6 V14" ${s}/><rect x="20" y="14" width="24" height="28" rx="6" ${s}/><path d="M32 22 V34" ${s}/><path d="M32 42 V48 a7 7 0 1 1 -7 7" ${s}/></svg>`,
      light: `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="11" ${s}/>${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const a = (i * Math.PI) / 4; return `<path d="M${32 + Math.cos(a) * 18} ${32 + Math.sin(a) * 18} L${32 + Math.cos(a) * 26} ${32 + Math.sin(a) * 26}" ${s}/>`; }).join("")}</svg>`,
      angle: `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M8 54 H56 L8 22 Z" ${s}/><path d="M22 54 a14 14 0 0 0 -3 -10" ${s}/></svg>`,
      timer: `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="36" r="20" ${s}/><path d="M32 36 V24 M26 8 H38 M32 8 V16" ${s}/></svg>`,
      look: `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M6 32 C 16 16, 48 16, 58 32 C 48 48, 16 48, 6 32 Z" ${s}/><circle cx="32" cy="32" r="8" ${s}/></svg>`,
    };
    return icons[t];
  }

  // The CHEC 101 intro "video" (js/intro.js). Skipping it, or finishing it, goes to the slides.
  function showIntro() {
    if (!AI.Intro) return ACTS.slides();
    S.phase = null;
    const returning = !!(AI.progress && AI.progress.introSeen);
    showScreen(`<div id="intro-host"></div>`, { solid: true });
    AI.Intro.mount($("#intro-host"), {
      returning,
      onSeen: () => AI.setIntroSeen && AI.setIntroSeen(true),
      onExit: () => ACTS.slides(),
    });
  }

  function showSlide() {
    const n = AI.SLIDES.length, sl = AI.SLIDES[S.slide];
    showScreen(`
      <p class="kicker">CHEC 101 · ${S.slide + 1} of ${n}</p>
      <div class="card">
        <div class="slide">
          <div>
            <h1 style="font-size:2rem">${esc(sl.title)}</h1>
            <ul>${sl.body.map((b) => `<li>${esc(b)}</li>`).join("")}</ul>
          </div>
          ${ART[sl.art] || ""}
        </div>
      </div>
      <div class="endnav">
        <div class="row">
          <button data-act="slideBack">${S.slide ? "Back" : "Title screen"}</button>
          <div class="dots" aria-hidden="true">${AI.SLIDES.map((_, i) => `<span class="${i === S.slide ? "on" : ""}"></span>`).join("")}</div>
        </div>
        <div class="row">
          <button data-act="practice">Skip to practice</button>
          <button class="primary" data-act="slideNext">${S.slide < n - 1 ? "Next" : "Start the practice room"}</button>
        </div>
      </div>
      <p class="small"><button data-act="intro" style="min-height:40px;font-size:0.85rem">Watch the intro again</button></p>
    `, { solid: true });
  }

  // ================================================================ load a place
  function loadLoc(id, phase) {
    stopMeasuring();
    S.loc = AI.LOCATIONS[id];
    S.phase = phase;
    rebuild(false);
  }

  function rebuild(keepDoors) {
    const loc = S.loc;
    E.guides = S.phase === "practice";
    const measures = loc.spots.filter((s) => S.insp[s.id] && S.insp[s.id].tool && s.measure && S.phase !== "p2").map((s) => s.measure);
    const W = E.load(loc, { fixes: S.fixes, keepDoors, phase: S.phase, visitor: S.visitor, app: API, showMeasures: measures });
    // inspection targets
    for (const s of loc.spots) {
      W.pick(s.hit, {
        type: "spot", id: s.id,
        enabled: () => S.phase === "p1" || S.phase === "practice",
        bias: () => (inspected(s) ? -0.8 : 0.3),
      });
      // visitor triggers
      if (s.zone) {
        const zs = Array.isArray(s.zone) ? { maya: s.zone, rosa: s.zone } : s.zone;
        for (const who of ["maya", "rosa"]) if (zs[who]) W.zone(...zs[who], "spot:" + s.id, { spot: s.id, who });
      }
    }
    if (loc.visitors)
      for (const who of ["maya", "rosa"])
        (loc.visitors[who].objectives || []).forEach((o, i) => {
          if (o.zone) W.zone(...o.zone, "obj:" + who + i, { obj: o.id, who, y: o.y });
        });
    refreshMarkers();
    addPet(W);
    return W;
  }

  // ================================================================ rewards and the pet
  const REWARDS = T.rewards;
  const hasReward = (id) => !!(AI.progress && AI.progress.rewards && AI.progress.rewards[id]);
  const scorePct = () => Math.round((points() / Math.max(1, spotsOf().length * 20)) * 100);
  function addPet(W) {
    const info = AI.progress && AI.progress.pet;
    if (!info || !AI.Pet || (S.phase !== "practice" && S.phase !== "p1")) return;
    const full = { ...info, vest: hasReward("kit") };
    const key = JSON.stringify(full);
    if (!S.pet || S.pet.key !== key) {
      S.pet = new AI.Pet(full);
      S.pet.key = key;
    }
    S.pet.attach(E, W);
  }
  const PET_LINES = {
    dog: ["{n} wags happily.", "{n} leans into your hand.", "{n} flops over for a belly rub.", "{n} sniffs your tape measure, just to check."],
    cat: ["{n} purrs.", "{n} bumps their head against your hand.", "{n} blinks slowly at you. That's cat for \"I like you.\"", "{n} pretends not to care, then follows you anyway."],
  };
  function petPet() {
    if (!S.pet) return;
    S.pet.petted();
    const lines = PET_LINES[S.pet.kind];
    S.petLine = ((S.petLine ?? -1) + 1) % lines.length;
    toast(lines[S.petLine].replace("{n}", S.pet.info.name), "good", 2500, true);
    sfx("success");
  }

  // The score meter with the three reward levels, and what each one gives.
  function rewardsHTML(pct, fresh = []) {
    const tiers = REWARDS.map((t) => {
      const got = hasReward(t.id), isNew = fresh.includes(t.id);
      return `<li class="tier ${got ? "got" : ""} ${isNew ? "new" : ""}">
        <span class="pct">${t.pct}%</span>
        <span class="what"><strong>${esc(t.name)}</strong>${isNew ? ' <span class="tag new">New!</span>' : got ? ' <span class="tag">Unlocked</span>' : ""}<small>${esc(t.desc)}</small></span>
      </li>`;
    }).join("");
    const pet = AI.progress.pet;
    return `${pct == null ? "" : `<div class="meter" role="img" aria-label="Inspection score ${pct}%. Rewards at 50, 75 and 100 percent."><span style="width:${Math.min(100, pct)}%"></span>${REWARDS.map((t) => `<i style="left:${t.pct}%"></i>`).join("")}</div>`}
      <ol class="tiers">${tiers}</ol>
      ${hasReward("pet") ? `<p>${pet ? `Your ${pet.kind}: <strong>${esc(pet.name)}</strong>. ` : ""}<button type="button" class="${pet ? "" : "primary"}" data-act="adopt">${pet ? "Change your pet" : "Adopt your pet"}</button></p>` : ""}`;
  }

  function rewardsPanel() {
    const best = Object.values(AI.progress.best || {}).reduce((m, b) => Math.max(m, Math.round((b.points / Math.max(1, b.max)) * 100)), 0);
    openPanel(`<h2 id="panel-title">Rewards</h2>
      <p>Score well on an inspection to earn rewards. Your score is your inspector points: finding each barrier and picking a fix that works.</p>
      <p>Your best score so far: <strong>${best}%</strong></p>
      ${rewardsHTML(best)}
      <div class="panel-foot"><button class="primary" data-act="closePanel">Close</button></div>`, "center", "rewards");
  }

  function adoptPanel() {
    const cur = AI.progress.pet;
    const A = (S.adopt = S.adopt || { kind: cur ? cur.kind : "dog", coat: cur ? cur.coat : "", name: cur ? cur.name : "" });
    const coats = AI.PET_COATS[A.kind];
    if (!coats.some((c) => c.id === A.coat)) A.coat = coats[0].id;
    const typed = $("#pet-name");
    if (typed) A.name = typed.value;
    const suggest = AI.PET_NAMES[A.kind][0];
    openPanel(`<h2 id="panel-title">${cur ? "Change your pet" : "Adopt a pet"}</h2>
      <p>Your pet follows you in the practice room and while you inspect. Point at them and click to say hello.</p>
      <h3 id="pet-kind-lbl">Dog or cat?</h3>
      <div class="row" role="group" aria-labelledby="pet-kind-lbl">${["dog", "cat"].map((k) => `<button type="button" data-act="petKind" data-arg="${k}" aria-pressed="${A.kind === k}">${k === "dog" ? "Dog" : "Cat"}</button>`).join("")}</div>
      <h3 id="pet-coat-lbl">Coat</h3>
      <div class="row" role="group" aria-labelledby="pet-coat-lbl">${coats.map((c) => `<button type="button" class="coat" data-act="petCoat" data-arg="${c.id}" aria-pressed="${A.coat === c.id}"><span class="swatch" style="background:linear-gradient(135deg, ${c.body} 55%, ${c.light} 55%)" aria-hidden="true"></span>${esc(c.label)}</button>`).join("")}</div>
      <h3><label for="pet-name">Name</label></h3>
      <input id="pet-name" type="text" maxlength="16" autocomplete="off" value="${esc(A.name || "")}" placeholder="${esc(suggest)}">
      <p class="small">Ideas: ${AI.PET_NAMES[A.kind].map(esc).join(", ")}.</p>
      <div class="panel-foot"><button data-act="adoptCancel">Not now</button><button class="primary" data-act="adoptYes">${cur ? "Save" : "Adopt"}</button></div>`, "center", "adopt");
  }

  function adoptYes() {
    const A = S.adopt;
    const name = (($("#pet-name") || {}).value || "").replace(/[<>]/g, "").trim().slice(0, 16) || AI.PET_NAMES[A.kind][0];
    AI.setPet({ kind: A.kind, coat: A.coat, name });
    S.adopt = null;
    S.pet = null;
    sfx("success");
    closePanel();
    afterRewardsChange();
    toast(`${name} will join you in the practice room and on your next inspection.`, "good", 4500);
  }
  function afterRewardsChange() {
    if (S.phase === "report") showReport();
    else if (S.phase === null && $("#screen h1") && /Where will you inspect/.test($("#screen h1").textContent)) showSelect();
    else if (!in3D() && $("#screen .title-block")) showTitle();
  }

  function refreshMarkers() {
    if (S.phase !== "p1" && S.phase !== "practice") return E.setMarkers([]);
    E.setMarkers(
      spotsOf().map((s) => ({
        id: s.id, x: s.pos[0], y: s.pos[1], z: s.pos[2],
        state: !inspected(s) ? "new" : S.insp[s.id].answer === "no" ? "barrier" : "done",
      }))
    );
  }

  // The API location files can call from their click targets and zones.
  const API = {
    toast,
    isFixed,
    get phase() { return S.phase; },
    get visitor() { return S.visitor; },
    resolved: (id) => !!(S.run && S.run.resolved[id]),
    meet: (id) => meet(spotById(id)),
    objDone: (id) => objDone(id),
    get E() { return E; },
  };

  // ================================================================ practice
  function startPractice() {
    S.fixes = {};
    S.insp = {};
    loadLoc("practice", "practice");
    const st = S.loc.start.inspector;
    S.practice = { step: 0, look: 0 };
    E.place(st.x, st.z, st.yaw);
    E.setMode("walk");
    practiceStep();
    enter3D();
  }

  // Steps can be done out of order: if this one is already done, move on.
  function practiceAlreadyDone(id) {
    const inZone = (zid) => [...E.zoneInside].some((z) => z.id === zid);
    const answered = (sid) => !!(S.insp[sid] && S.insp[sid].answer);
    switch (id) {
      case "walk": return inZone("p_circle") ? ["zone", "p_circle"] : null;
      case "inspect": return answered("p_door30") ? ["inspected", "p_door30"] : null;
      case "chair": return E.player.mode === "chair" ? ["mode", "chair"] : null;
      case "lowvision": return E.player.mode === "lowvision" ? ["mode", "lowvision"] : null;
      case "light": return answered("p_light") ? ["inspected", "p_light"] : null;
    }
    return null;
  }

  function practiceStep() {
    const P = S.practice, steps = S.loc.steps;
    const step = steps[P.step];
    E.setBeacon(step.beacon || null);
    updateHUD();
    const done = practiceAlreadyDone(step.id);
    if (done) {
      const at = P.step;
      setTimeout(() => { if (S.practice === P && P.step === at) practiceCheck(...done); }, 900);
      return;
    }
    if (step.id === "done") {
      toast("Practice done! You measured, scored and tried the space yourself.", "good", 5200, true);
      sfx("success");
      setTimeout(() => {
        if (S.phase === "practice")
          openPanel(`
            <h2 id="panel-title">You're ready</h2>
            <p>You measured a doorway, scored it against the CHEC, and found out for yourself why 2 inches matter.</p>
            <p>Next, choose a place to inspect. Every fix you pick adds to a running repair bill, so you'll see what accessibility costs the people who run the building. Then you'll go through the place as Maya and as Rosa.</p>
            <div class="panel-foot"><button data-act="keepPracticing">Keep practicing</button><button class="primary" data-act="select">Choose a place</button></div>`, "center");
      }, 900);
    }
  }

  function practiceCheck(ev, data) {
    if (S.phase !== "practice" || !S.practice) return;
    const P = S.practice, step = S.loc.steps[P.step];
    if (!step) return;
    let done = false;
    switch (step.id) {
      case "look": done = ev === "look"; break;
      case "walk": done = ev === "zone" && data === "p_circle"; break;
      case "inspect": done = ev === "inspected" && data === "p_door30"; break;
      case "chair": done = ev === "mode" && data === "chair"; break;
      case "try30": done = (ev === "message" && data === "narrow") || (ev === "zone" && data === "p_through30"); break;
      case "go36": done = ev === "zone" && data === "p_through36" && E.player.mode === "chair"; break;
      case "lowvision": done = ev === "mode" && data === "lowvision"; break;
      case "light": done = ev === "inspected" && data === "p_light"; break;
      case "ramps": done = ev === "zone" && data === "p_platform"; break;
    }
    if (done) {
      if (step.id === "try30") toast(isFixed("p_door30") ? "With the fix, the clear opening is 32 inches. You roll through." : "30 inches clear is too narrow for a wheelchair. That's why the CHEC asks for at least 32.", "info");
      if (step.id === "go36") toast("32 inches clear: just enough room. You roll right through.", "good");
      if (step.id === "lowvision") toast("Low vision is different for everyone. Here it's blurry, with weak contrast, and dim light makes it worse.", "info", 7000);
      if (step.id === "ramps") toast("The 1:12 ramp works. The 1:8 ramp is too steep to push up.", "good");
      P.step++;
      practiceStep();
    }
  }

  // ================================================================ choose a place
  const PICS = {
    penthouse: `<svg class="pic" viewBox="0 0 300 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="pg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d2b4a"/><stop offset="1" stop-color="#e3a36b"/></linearGradient></defs><rect width="300" height="150" fill="url(#pg)"/>${[[20, 70, 30], [60, 40, 26], [95, 85, 22], [200, 55, 34], [245, 30, 28], [278, 75, 20]].map(([x, y, w]) => `<rect x="${x}" y="${y}" width="${w}" height="${150 - y}" fill="#2a3550"/>`).join("")}<rect x="120" y="18" width="62" height="132" fill="#e9e2d4"/><rect x="114" y="14" width="74" height="8" fill="#c9a24a"/>${[0, 1, 2, 3, 4, 5, 6].map((r) => [0, 1, 2].map((c) => `<rect x="${128 + c * 17}" y="${30 + r * 16}" width="11" height="10" fill="${r === 0 ? "#ffd98a" : "#9fb4c8"}"/>`).join("")).join("")}</svg>`,
    university: `<svg class="pic" viewBox="0 0 300 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="300" height="150" fill="#8fbbe3"/><rect x="40" y="30" width="220" height="100" fill="#9c4a32"/>${[0, 1, 2].map((r) => [0, 1, 2, 3, 4, 5].map((c) => `<rect x="${55 + c * 35}" y="${40 + r * 26}" width="18" height="16" fill="#2a3644"/>`).join("")).join("")}<rect x="125" y="100" width="50" height="30" fill="#cfe6ee"/><rect x="0" y="130" width="300" height="20" fill="#bdb9b0"/></svg>`,
    zoo: `<svg class="pic" viewBox="0 0 300 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="300" height="150" fill="#9ccbe8"/><rect y="95" width="300" height="55" fill="#4f7a35"/><path d="M0 120 Q150 80 300 120 V150 H0Z" fill="#c8b79a"/>${[30, 80, 220, 270].map((x) => `<rect x="${x - 3}" y="60" width="6" height="40" fill="#5b4636"/><circle cx="${x}" cy="55" r="22" fill="#3f6b2f"/>`).join("")}<rect x="120" y="55" width="60" height="45" fill="#7d6a52"/><rect x="128" y="45" width="44" height="12" fill="#f6f4ef"/></svg>`,
    museum: `<svg class="pic" viewBox="0 0 300 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="300" height="150" fill="#a9c7e3"/><rect x="50" y="40" width="200" height="75" fill="#d9cfbd"/><path d="M40 40 L150 12 L260 40Z" fill="#cbbfa9"/>${[0, 1, 2, 3, 4, 5].map((i) => `<rect x="${78 + i * 29}" y="48" width="10" height="60" fill="#efe8da"/>`).join("")}${[0, 1, 2, 3].map((i) => `<rect x="${60 - i * 6}" y="${115 + i * 9}" width="${180 + i * 12}" height="9" fill="#bfb6a6"/>`).join("")}</svg>`,
  };

  function showSelect() {
    S.phase = null;
    if (!E.world || !E.attract) backdrop("university");
    showScreen(`
      <p class="kicker">Choose a place</p>
      <h1>Where will you inspect?</h1>
      <p>Each place has its own barriers, a running repair bill, and the same two visitors: Maya and Rosa.</p>
      <div class="places">
        ${LOC_ORDER.filter((id) => AI.LOCATIONS[id]).map((id) => {
          const L = AI.LOCATIONS[id];
          return `<button class="place" data-act="brief" data-arg="${id}">
            ${PICS[id]}
            <span class="txt">
              <span class="name">${esc(L.name)}</span>
              <span class="where">${esc(L.where)}</span>
              <span class="blurb">${esc(L.blurb)}</span>
              <span class="meta">${L.spots.length} spots · ${esc(L.lists)}${S.finished[id] ? ' · <span class="done">Done ✓</span>' : ""}${AI.progress && AI.progress.best[id] ? ` · Best: ${AI.progress.best[id].points} of ${AI.progress.best[id].max}` : ""}</span>
            </span>
          </button>`;
        }).join("")}
        ${AI.LOCATIONS.penthouse ? (() => {
          const L = AI.LOCATIONS.penthouse, got = hasReward("luxury");
          return `<button class="place reward ${got ? "unlocked" : ""}" data-act="brief" data-arg="penthouse">
            ${PICS.penthouse}
            <span class="txt">
              <span class="name">${esc(L.name)} ${got ? '<span class="tag new">Unlocked</span>' : '<span class="tag">Reward · sneak peek</span>'}</span>
              <span class="where">${esc(L.where)}</span>
              <span class="blurb">${esc(L.blurb)}${got ? "" : " Score 100% on any inspection to earn it for good. You can look around now."}</span>
              <span class="meta">${L.spots.length} spots · ${esc(L.lists)}${S.finished.penthouse ? ' · <span class="done">Done ✓</span>' : ""}${AI.progress && AI.progress.best.penthouse ? ` · Best: ${AI.progress.best.penthouse.points} of ${AI.progress.best.penthouse.max}` : ""}</span>
            </span>
          </button>`;
        })() : ""}
      </div>
      <p class="note">${esc(T.disclaimer)}</p>
      <div class="endnav"><button data-act="title">Title screen</button><button data-act="practice">Practice room</button></div>
    `);
  }

  function showBrief(id) {
    const L = AI.LOCATIONS[id];
    showScreen(`
      <p class="kicker">Phase 1 · You are the inspector</p>
      <h1>${esc(L.name)}</h1>
      <div class="card">
        <p>${esc(L.brief)}</p>
        <ul>
          <li>Find all <strong>${L.spots.length}</strong> yellow <strong>?</strong> markers. Point at each one and click to inspect it.</li>
          <li>Pick the right tool, then score the spot against its CHEC item: does it pass, or is it a barrier?</li>
          <li>Decide what to fix. Each fix adds to the repair bill at the top of the screen, so you can see what it costs the building's management. Some fixes cost nothing.</li>
          <li>Press <kbd>2</kbd> to try any spot in a wheelchair, or <kbd>3</kbd> to see it with low vision.</li>
          <li>Press ${kbd("checklist")} for your checklist. When every spot is done, finish the inspection there.</li>
        </ul>
        <p class="small">${esc(T.costNote)}</p>
      </div>
      <p class="note">${esc(T.disclaimer)}</p>
      <div class="endnav"><button data-act="select">Back</button><button class="primary" data-act="startP1" data-arg="${id}">Start inspecting</button></div>
    `);
  }

  // ================================================================ Phase 1
  // ---------------------------------------------------------------- saving an unfinished run
  let saveT = 0;
  function saveRun(now) {
    if (!S.loc || !["p1", "p2", "report"].includes(S.phase)) return;
    if (!now && performance.now() - saveT < 2000) return;
    saveT = performance.now();
    const P = E.player;
    AI.saveRun({
      v: 1, loc: S.loc.id, stage: S.phase === "p1" ? "p1" : "visits", at: Date.now(),
      insp: S.insp, fixes: S.fixes, who: S.who,
      results: Object.fromEntries(Object.entries(S.results || {}).filter(([, r]) => r && r.done)),
      pos: S.phase === "p1" ? { x: P.x, z: P.z, yaw: P.yaw, mode: P.mode } : null,
    });
  }

  function continueRun() {
    const sv = AI.loadRun();
    if (!sv) return showTitle();
    if (sv.stage === "p1") {
      startP1(sv.loc);
      S.insp = sv.insp || {};
      S.fixes = sv.fixes || {};
      rebuild(false);
      if (sv.pos) {
        E.place(sv.pos.x, sv.pos.z, sv.pos.yaw);
        E.unstick();
        if (AI.MODES[sv.pos.mode]) E.setMode(sv.pos.mode);
      }
      updateHUD();
      $("#toasts").innerHTML = "";
      toast(`Welcome back to ${S.loc.name}. You've inspected ${spotsOf().filter(inspected).length} of ${spotsOf().length} spots.`, "info");
    } else {
      S.loc = AI.LOCATIONS[sv.loc];
      S.insp = sv.insp || {};
      S.fixes = sv.fixes || {};
      S.who = sv.who || {};
      S.results = sv.results || {};
      S.visitor = null;
      S.phase = "report";
      showReport();
    }
  }

  function startP1(id) {
    S.freshRewards = [];
    S.fixes = {};
    S.insp = {};
    S.who = {};
    S.results = {};
    S.visitor = null;
    loadLoc(id, "p1");
    const st = S.loc.start.inspector;
    E.place(st.x, st.z, st.yaw);
    E.setMode("walk");
    E.setBeacon(null);
    enter3D();
    toast(`Welcome to ${S.loc.name}. Look for the yellow ? markers.`, "info");
  }

  function inspectPanel(spot) {
    const st = S.insp[spot.id] || (S.insp[spot.id] = { tool: false, tried: [], answer: null, correct: null });
    const chosen = S.fixes[spot.id] || null;
    let h = `<h2 id="panel-title">${esc(spot.name)}</h2>
      <p class="sub">${esc(spot.group)}${spot.audit ? ' · <span class="tag">From my real audit</span>' : ""}</p>
      <p>${esc(spot.see)}</p>
      <h3>1. Measure it</h3>`;
    if (!st.tool) {
      h += `<p>Which tool do you need?</p><div class="tools">${AI.TOOL_ORDER.map((t) => {
        const tried = st.tried.includes(t);
        return `<button data-act="tool" data-arg="${t}" class="${tried ? "tried" : ""}" ${tried ? 'aria-disabled="true"' : ""}>${toolIcon(t)}<span>${esc(AI.TOOLS[t].name)}</span><small>${esc(AI.TOOLS[t].does)}</small></button>`;
      }).join("")}</div>`;
      if (st.wrong) h += `<p class="feedback wrong" role="status">${esc(st.wrong)}</p>`;
    } else {
      h += `<div class="reading"><span class="tool">${esc(AI.TOOLS[spot.tool].name)}</span><strong>${esc(spot.reading)}</strong><p>${esc(spot.readingText)}</p></div>`;
      if (spot.tryIt) h += `<p class="try">Try it yourself: ${esc(spot.tryIt)}</p>`;
      h += `<h3>2. Check it against the CHEC</h3>${spot.checklist.map((c) => `<blockquote><strong>${esc(c.id)}</strong>${esc(c.text)}</blockquote>`).join("")}`;
      if (!st.answer) {
        h += `<p>Does it pass?</p><div class="row"><button data-act="answer" data-arg="yes">Yes, it passes</button><button data-act="answer" data-arg="no">No, it's a barrier</button></div>`;
      } else {
        const why = spot.why || (spot.barrier ? `The reading, ${spot.reading}, doesn't meet this item.` : `The reading, ${spot.reading}, meets this item.`);
        h += `<p class="feedback ${st.correct ? "" : "wrong"}" role="status"><strong>${st.correct ? "Right." : "Not quite."}</strong> ${spot.barrier ? "It's a barrier." : "It passes."} ${esc(why)}</p>`;
        h += `<h3>3. ${spot.barrier ? "Fix it?" : "Change anything?"}</h3>
          <p>Repair bill so far: <strong>${money(spent())}</strong></p>
          <div class="fixes">${spot.fixes.map((f) => {
            const pressed = chosen === f.id || (!chosen && f.id === "none");
            return `<button data-act="fix" data-arg="${f.id}" aria-pressed="${pressed}">
              <span class="lbl">${esc(f.label)}${f.note ? `<small>${esc(f.note)}</small>` : ""}</span>
              <span class="cost">${f.cost ? money(f.cost) : "$0"}</span></button>`;
          }).join("")}</div>`;
        if (spot.affects && spot.barrier) h += `<p class="small">Affects ${spot.affects.map((w) => AI.VISITORS[w].name).join(" and ")} in Phase 2.</p>`;
      }
    }
    h += `<div class="panel-foot"><button class="primary" data-act="closePanel">${st.answer ? "Done" : "Close"}</button></div>`;
    const scroll = $("#panel").hidden ? 0 : $("#panel").scrollTop;
    openPanel(h);
    $("#panel").dataset.spot = spot.id;
    if (scroll) $("#panel").scrollTop = scroll;
  }

  function chooseTool(t) {
    const spot = spotById($("#panel").dataset.spot);
    const st = S.insp[spot.id];
    if (st.tried.includes(t)) return;
    if (t === spot.tool) {
      st.wrong = null;
      if (M && !AI.settings.autoMeasure && (S.phase === "p1" || S.phase === "practice")) return startMeasure(spot);
      st.tool = true;
      if (spot.measure) rebuildKeep();
    } else {
      st.tried.push(t);
      st.wrong = `The ${AI.TOOLS[t].name.toLowerCase()} tells you ${AI.TOOLS[t].does.toLowerCase().replace(/^how/, "how")}. That won't answer this one. Try another tool.`;
      if (t === "look") st.wrong = "Looking alone won't give you a number for this item. Try a measuring tool.";
    }
    inspectPanel(spot);
    const focusTarget = st.tool ? $('#panel [data-act="answer"]') : $(`#panel [data-act="tool"]:not([aria-disabled])`);
    if (focusTarget) focusTarget.focus();
  }

  // Close the panel and use the tool on the spot itself. The reading comes in when you've measured.
  function startMeasure(spot) {
    const st = S.insp[spot.id];
    closePanel();
    S.measuring = spot.id;
    M.start(spot, spot.tool, {
      laser: spot.tool === "tape" && hasReward("kit"),
      onStep: (hint) => {
        S.measureHint = hint;
        updateHUD();
        if (hint) toast(hint, "info", 2600, true);
      },
      done: () => {
        S.measuring = null;
        S.measureHint = "";
        st.tool = true;
        if (spot.measure) rebuildKeep();
        sfx("correct");
        inspectPanel(spot);
        const f = $('#panel [data-act="answer"]');
        if (f) f.focus();
      },
    });
  }
  function stopMeasuring() {
    if (M) M.clear();
    S.measuring = null;
    S.measureHint = "";
  }

  function answer(a) {
    const spot = spotById($("#panel").dataset.spot);
    const st = S.insp[spot.id];
    if (st.answer) return;
    st.answer = a;
    st.correct = (a === "no") === spot.barrier;
    sfx(st.correct ? "correct" : "wrong");
    inspectPanel(spot);
    refreshMarkers();
    updateHUD();
    practiceCheck("inspected", spot.id);
    const fb = $("#panel .feedback");
    if (fb) fb.scrollIntoView({ block: "nearest" });
  }

  function chooseFix(id) {
    const spot = spotById($("#panel").dataset.spot);
    const f = spot.fixes.find((x) => x.id === id);
    const before = spent();
    if (id === "none") delete S.fixes[spot.id];
    else S.fixes[spot.id] = id;
    rebuildKeep();
    inspectPanel(spot);
    if (f.works) toast(`${f.label}: done.`, "good", 3000, true);
    sfx(f.cost ? "money" : "click");
    billChange(spent() - before);
    const btn = $(`#panel [data-act="fix"][data-arg="${id}"]`);
    if (btn) btn.focus();
  }

  // The repair bill in the corner pops up by the amount a fix added (or saved).
  function billChange(d) {
    if (!d) return;
    updateHUD();
    const el = $("#bill");
    if (!el) return;
    const pop = document.createElement("span");
    pop.className = "bill-pop " + (d > 0 ? "up" : "down");
    pop.textContent = (d > 0 ? "+" : "−") + money(Math.abs(d));
    pop.setAttribute("aria-hidden", "true");
    el.appendChild(pop);
    el.classList.remove("bump");
    void el.offsetWidth;
    el.classList.add("bump");
    setTimeout(() => pop.remove(), 1600);
  }

  function rebuildKeep() {
    const P = E.player;
    const keep = { x: P.x, y: P.y, z: P.z, yaw: P.yaw, pitch: P.pitch };
    rebuild(true);
    Object.assign(P, keep);
    E.unstick();
  }

  function checklistPanel() {
    const groups = [];
    for (const s of spotsOf()) {
      let g = groups.find((x) => x.name === s.group);
      if (!g) groups.push((g = { name: s.group, spots: [] }));
      g.spots.push(s);
    }
    const all = spotsOf().every(inspected);
    const n = spotsOf().filter(inspected).length;
    let h = `<h2 id="panel-title">Checklist: ${esc(S.loc.name)}</h2>
      <p class="sub">${n} of ${spotsOf().length} inspected · Repair bill ${money(spent())}</p>`;
    for (const g of groups) {
      h += `<h3>${esc(g.name)}</h3>`;
      for (const s of g.spots) {
        const st = S.insp[s.id];
        const cls = !inspected(s) ? "new" : st.answer === "no" ? "bar" : "ok";
        const sym = { new: "?", bar: "!", ok: "✓" }[cls];
        const f = fixOf(s);
        const sub = !inspected(s) ? "Not inspected yet" : `You said: ${st.answer === "no" ? "barrier" : "passes"}${f ? " · " + f.label + " (" + money(f.cost) + ")" : ""}`;
        h += `<div class="check-row"><span class="st ${cls}" aria-hidden="true">${sym}</span>
          <span>${esc(s.name)}<small>${esc(sub)}</small></span>
          <span class="row">${inspected(s) ? `<button data-act="reopen" data-arg="${s.id}">Notes</button>` : ""}<button data-act="goto" data-arg="${s.id}">Go there</button></span></div>`;
      }
    }
    if (S.phase === "p1")
      h += `<div class="panel-foot"><button data-act="closePanel">Keep inspecting</button>
        <button class="primary" data-act="finishP1" ${all ? "" : 'aria-disabled="true"'}>Finish inspection</button></div>
        ${all ? "" : '<p class="small" style="text-align:right">Inspect every spot to finish.</p>'}`;
    else h += `<div class="panel-foot"><button class="primary" data-act="closePanel">Close</button></div>`;
    openPanel(h);
  }

  function gotoSpot(id) {
    const s = spotById(id);
    closePanel(true);
    const g = s.goto || [s.pos[0], s.pos[2] + 2.5, 0, 0];
    E.teleport(g[0], g[1], g[2], () => {
      E.player.pitch = g[3] || 0;
    });
    E.paused = false;
    E.requestLock();
    updateHUD();
  }

  // ================================================================ Phase 1 report
  function checScores() {
    const lists = { M: { before: 0, after: 0, total: 0 }, LV: { before: 0, after: 0, total: 0 } };
    for (const s of spotsOf())
      for (const c of s.checklist) {
        const k = c.id.includes("-LV") ? "LV" : "M";
        lists[k].total++;
        if (!s.barrier) lists[k].before++;
        if (!s.barrier || isFixed(s.id)) lists[k].after++;
      }
    return lists;
  }

  function showReport() {
    S.phase = "report";
    saveRun(true);
    const L = S.loc;
    const sc = checScores();
    const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
    const block = (k, label) => {
      const x = sc[k];
      if (!x.total) return "";
      return `<div><span class="small">${label}, items in this game</span>
        <strong>${pct(x.before, x.total)} → ${pct(x.after, x.total)}</strong>
        <span class="small">Before fixes: ${x.before} of ${x.total} Yes. After: ${x.after} of ${x.total}.</span>
        <div class="bar before"><span style="width:${pct(x.before, x.total)}%"></span></div>
        <div class="bar"><span style="width:${pct(x.after, x.total)}%"></span></div></div>`;
    };
    const pos = spotsOf().filter((s) => !s.barrier);
    const bars = spotsOf().filter((s) => s.barrier);
    const right = spotsOf().filter((s) => S.insp[s.id] && S.insp[s.id].correct).length;
    const score = scorePct();
    const fresh = AI.grantRewards(score);
    if (fresh.length) {
      S.freshRewards = [...new Set([...(S.freshRewards || []), ...fresh])];
      setTimeout(() => { sfx("success"); toast(`New reward${fresh.length > 1 ? "s" : ""}: ${fresh.map((id) => REWARDS.find((t) => t.id === id).name).join(", ")}!`, "good", 5000, true); }, 400);
    }
    showScreen(`
      <p class="kicker noprint">Phase 1 complete</p>
      <h1>Audit report: ${esc(L.name)}${hasReward("kit") ? ' <span class="pro-badge">Pro Inspector</span>' : ""}</h1>
      <p class="small">${esc(L.where)} · Inspector points: <strong>${points()}</strong> of ${spotsOf().length * 20} · You scored ${right} of ${spotsOf().length} spots correctly · Repair bill ${money(spent())}</p>
      <div class="card"><h2>CHEC score</h2>
        <p>The CHEC scores each item Yes (1 point) or No (0 points), then turns the total into a score out of 100.</p>
        <div class="score">${block("M", "CHEC-M (mobility)")}${block("LV", "CHEC-LV (low vision)")}</div>
      </div>
      <div class="card noprint rewards"><h2>Inspection score: ${score}%</h2>${rewardsHTML(score, S.freshRewards || [])}</div>
      <div class="card"><h2>Positives</h2><ul>${pos.map((s) => `<li><strong>${esc(s.name)}:</strong> ${esc(s.reading)}. ${esc(s.checklist.map((c) => c.id).join(", "))} <span class="yes">Yes</span></li>`).join("")}</ul></div>
      <div class="card"><h2>Barriers</h2>
        <table><thead><tr><th>Barrier</th><th>Measured</th><th>CHEC item</th><th>Your fix</th></tr></thead><tbody>
        ${bars.map((s) => { const f = fixOf(s); return `<tr><td>${esc(s.name)}${s.audit ? ' <span class="tag">Real audit</span>' : ""}</td><td>${esc(s.reading)}</td><td>${esc(s.checklist.map((c) => c.id).join(", "))}</td><td>${f ? `${esc(f.label)} (${money(f.cost)})${f.works ? "" : ' <span class="no">does not remove the barrier</span>'}` : '<span class="no">Not fixed</span>'}</td></tr>`; }).join("")}
        </tbody></table>
        ${spotsOf().some((s) => S.insp[s.id] && !S.insp[s.id].correct) ? `<p class="small">You scored some spots wrong: ${spotsOf().filter((s) => S.insp[s.id] && !S.insp[s.id].correct).map((s) => esc(s.name)).join(", ")}.</p>` : ""}
      </div>
      <div class="card"><h2>Suggestions</h2><ul>
        ${bars.filter((s) => !isFixed(s.id)).map((s) => { const c = s.fixes.filter((f) => f.works).sort((a, b) => a.cost - b.cost)[0]; return c ? `<li><strong>${esc(s.name)}:</strong> ${esc(c.label)} (${money(c.cost)})</li>` : ""; }).join("") || "<li>You fixed every barrier you could.</li>"}
      </ul></div>
      <div class="card noprint"><h2>Your insight</h2><label for="insight">What surprised you? Write a sentence or two for your own audit.</label><textarea id="insight"></textarea></div>
      <div class="endnav noprint"><button data-act="print">Print this report</button><button class="primary" data-act="p2intro" data-arg="maya">Next: meet the visitors</button></div>
    `, { solid: true });
  }

  // ================================================================ Phase 2
  const AVATAR = {
    maya: `<svg viewBox="0 0 150 150" aria-hidden="true"><rect width="150" height="150" rx="16" fill="#203247"/><circle cx="72" cy="40" r="17" fill="#c68a5e"/><path d="M55 36 q17 -26 34 0 q-4 -14 -17 -15 q-13 1 -17 15z" fill="#2b1d14"/><rect x="58" y="57" width="28" height="36" rx="10" fill="#e05d5d"/><rect x="60" y="88" width="40" height="12" rx="5" fill="#2f3e57"/><rect x="92" y="96" width="12" height="28" rx="5" fill="#2f3e57"/><circle cx="66" cy="112" r="28" fill="none" stroke="#c9ced3" stroke-width="6"/><circle cx="66" cy="112" r="4" fill="#c9ced3"/><circle cx="110" cy="132" r="6" fill="#1f2124"/></svg>`,
    rosa: `<svg viewBox="0 0 150 150" aria-hidden="true"><rect width="150" height="150" rx="16" fill="#2f2440"/><circle cx="70" cy="38" r="17" fill="#e0b48f"/><path d="M52 38 q18 -32 36 0 q0 -16 -18 -18 q-18 2 -18 18z" fill="#d9d4cc"/><rect x="58" y="44" width="10" height="5" rx="2" fill="#333"/><rect x="73" y="44" width="10" height="5" rx="2" fill="#333"/><rect x="54" y="56" width="32" height="50" rx="10" fill="#6a8caf"/><rect x="58" y="104" width="10" height="34" fill="#3d3d4f"/><rect x="72" y="104" width="10" height="34" fill="#3d3d4f"/><path d="M90 80 L118 140" stroke="#f4f4f4" stroke-width="5"/><path d="M114 132 L118 140" stroke="#c62828" stroke-width="5"/></svg>`,
  };

  function showP2Intro(who) {
    S.visitor = who;
    const V = AI.VISITORS[who], L = S.loc.visitors[who];
    showScreen(`
      <p class="kicker">Phase 2 · ${who === "maya" ? "Visitor 1 of 2" : "Visitor 2 of 2"}</p>
      <h1>Play as ${esc(V.name)}</h1>
      <div class="card"><div class="visitor">${AVATAR[who]}<div>
        <p><strong>${esc(V.name)}, ${V.age},</strong> ${esc(V.about)}.</p>
        <p>${esc(L.intro)}</p>
        <p><strong>Goal:</strong> ${esc(L.goal)}</p>
        <ol class="goals">${L.objectives.map((o) => `<li>${esc(o.text)}</li>`).join("")}</ol>
        <p><strong>Energy:</strong> ${T.startEnergy}. Every barrier costs energy. If it runs out, ${esc(V.name)} goes home.</p>
        <p class="small">${who === "maya" ? "You'll move as a wheelchair user: narrow gaps, ledges, steep slopes and heavy doors will stop you." : "You'll see with low vision: blurry, low contrast, and worse in dim light. Small signs won't be readable."}</p>
      </div></div></div>
      <div class="endnav"><button data-act="report">Back to the report</button><button class="primary" data-act="startP2" data-arg="${who}">Start as ${esc(V.name)}</button></div>
    `);
  }

  function startP2(who) {
    S.visitor = who;
    S.phase = "p2";
    S.run = { energy: T.startEnergy, obj: 0, met: [], smooth: [], help: [], resolved: {}, done: false, fail: null, queue: [], pendingObj: [] };
    rebuild(false);
    const st = S.loc.start[who];
    E.place(st.x, st.z, st.yaw);
    E.setMode(AI.VISITORS[who].mode);
    setObjBeacon();
    enter3D();
    const L = S.loc.visitors[who];
    if (L.opening) setTimeout(() => toast(L.opening, "info", 7000), 400);
    if (L.onStart) setTimeout(() => L.onStart(API), 900);
  }

  function setObjBeacon() {
    const o = S.loc.visitors[S.visitor].objectives[S.run.obj];
    E.setBeacon(o && o.at ? o.at : null);
  }

  // A visitor reaches a spot.
  function meet(spot) {
    const R = S.run, who = S.visitor;
    if (!R || R.done || !spot || R.resolved[spot.id]) return false;
    if (!$("#panel").hidden) {
      // another encounter is on screen: this one waits its turn
      if (!R.queue.includes(spot.id)) R.queue.push(spot.id);
      return true;
    }
    if (!spot.barrier) {
      R.resolved[spot.id] = true;
      if (spot.normal && spot.normal[who]) toast(spot.normal[who], "good");
      return false;
    }
    if (!spot.affects || !spot.affects.includes(who)) return false;
    const f = fixOf(spot);
    if (f && f.works) {
      R.resolved[spot.id] = true;
      const text = (f.smooth && f.smooth[who]) || `${spot.name}: the fix works.`;
      R.smooth.push({ spot: spot.id, text });
      toast(text, "good", 6000);
      if (f.after) f.after(API);
      return false;
    }
    const enc = spot.encounter && spot.encounter[who];
    if (!enc) return false;
    R.resolved[spot.id] = true;
    const V = AI.VISITORS[who];
    let h = `<div class="encounter"><div class="who">${AVATAR[who]}<div><p class="kicker" style="margin:0">${esc(V.name)} · ${esc(spot.name)}</p>
      <h2 id="panel-title" style="margin:0">${esc(enc.title || "A barrier")}</h2></div></div>
      <p>${esc(enc.text)}</p>
      <p class="small">Energy: ${R.energy} <span class="pips" aria-hidden="true">${pips(R.energy)}</span></p>
      <div class="opts">${enc.options.map((o, i) => `<button data-act="choose" data-arg="${i}"><span>${esc(o.label)}</span><span class="cost-e">${o.leave ? "Ends the visit" : "−" + o.cost + " energy"}</span></button>`).join("")}</div></div>`;
    openPanel(h, "center", "encounter");
    $("#panel").dataset.spot = spot.id;
    sfx("encounter");
    return true;
  }

  function pips(n) {
    return Array.from({ length: T.startEnergy }, (_, i) => `<i class="${i < n ? "full" : ""}"></i>`).join("");
  }

  function chooseOption(i) {
    const spot = spotById($("#panel").dataset.spot);
    const enc = spot.encounter[S.visitor];
    const o = enc.options[i];
    const R = S.run;
    closePanel();
    if (o.leave) {
      R.met.push({ spot: spot.id, label: o.label, cost: 0 });
      return endRun("fail", o.leave);
    }
    R.energy = Math.max(0, R.energy - o.cost);
    R.met.push({ spot: spot.id, label: o.label, cost: o.cost });
    if (o.help) R.help.push(o.help);
    const fn = o.do || enc.after;
    if (fn) fn(API);
    updateHUD();
    if (R.energy <= 0) {
      const V = AI.VISITORS[S.visitor];
      setTimeout(() => endRun("fail", `${V.name} ran out of energy and went home ${S.loc.visitors[S.visitor].missSuffix}.`), 600);
      return;
    }
    setTimeout(drain, 700);
  }

  // Handle encounters and goals that waited while a panel was open.
  function drain() {
    const R = S.run;
    if (!R || R.done || !$("#panel").hidden) return;
    if (R.queue.length) return meet(spotById(R.queue.shift()));
    if (R.pendingObj.length) R.pendingObj.splice(0).forEach(objDone);
  }

  function objDone(id) {
    const R = S.run;
    if (!R || R.done || S.phase !== "p2") return;
    if (!$("#panel").hidden) {
      if (!R.pendingObj.includes(id)) R.pendingObj.push(id);
      return;
    }
    const L = S.loc.visitors[S.visitor];
    const o = L.objectives[R.obj];
    if (!o || o.id !== id) return;
    if (o.need && !o.need(API)) return;
    R.obj++;
    sfx("objective");
    if (o.done) toast(o.done, "info", 6000);
    updateHUD();
    setObjBeacon();
    if (R.obj >= L.objectives.length) setTimeout(() => endRun(R.help.length ? "help" : "success"), 1200);
  }

  function endRun(status, reason) {
    const R = S.run;
    if (R.done) return;
    R.done = true;
    R.status = status;
    R.reason = reason || null;
    S.results[S.visitor] = R;
    saveRun(true);
    sfx(status === "fail" ? "fail" : "success");
    const V = AI.VISITORS[S.visitor], L = S.loc.visitors[S.visitor];
    const text = status === "success" ? L.success : status === "help" ? `${L.successHelp}: ${[...new Set(R.help)].join(", ")}.` : reason;
    const next = S.visitor === "maya" ? `<button class="primary" data-act="p2intro" data-arg="rosa">Next: play as Rosa</button>` : `<button class="primary" data-act="end" data-arg="0">See the wrap-up</button>`;
    openPanel(`
      <div class="encounter"><div class="who">${AVATAR[S.visitor]}<div><p class="kicker" style="margin:0">${esc(V.name)}'s visit</p>
      <h2 id="panel-title" style="margin:0">${status === "success" ? "Goal reached" : status === "help" ? "Goal reached, with help" : "Goal not reached"}</h2></div></div>
      <p>${esc(text)}</p>
      <p>Energy left: <strong>${R.energy}</strong> of ${T.startEnergy} <span class="pips" aria-hidden="true">${pips(R.energy)}</span></p>
      ${R.met.length ? `<p>Barriers ${esc(V.name)} ran into:</p><ul>${R.met.map((m) => `<li>${esc(spotById(m.spot).name)}: ${esc(m.label)}${m.cost ? ` (−${m.cost})` : ""}</li>`).join("")}</ul>` : `<p>${esc(V.name)} didn't run into a single barrier.</p>`}
      ${R.smooth.length ? `<p>Your fixes helped ${R.smooth.length} time${R.smooth.length > 1 ? "s" : ""}.</p>` : ""}
      <div class="panel-foot">${next}</div></div>`, "center");
  }

  // ================================================================ wrap-up
  const END_TITLES = ["Results", "Two views", "Insights", "Who's responsible?", "Discussion"];

  function endNav(i) {
    return `<ol class="steps-nav" aria-label="Wrap-up steps">${END_TITLES.map((t, k) => `<li class="${k === i ? "on" : ""}" ${k === i ? 'aria-current="step"' : ""}>${k + 1}. ${t}</li>`).join("")}</ol>`;
  }

  function showEnd(i) {
    S.end = i;
    S.phase = "wrap";
    AI.clearRun();
    S.finished[S.loc.id] = true;
    if (i === 0 && AI.recordResult) AI.recordResult(S.loc.id, points(), spotsOf().length * 20);
    const L = S.loc, R = S.results;
    const bars = spotsOf().filter((s) => s.barrier);
    let body = "";
    const vCell = (who, s) => {
      const r = R[who];
      if (!s.affects || !s.affects.includes(who)) return "<td>—</td>";
      if (!r) return "<td>—</td>";
      const m = r.met.find((x) => x.spot === s.id);
      if (m) return `<td class="no">Hit it: ${esc(m.label)}</td>`;
      if (r.smooth.find((x) => x.spot === s.id)) return `<td class="yes">Fixed. Easy.</td>`;
      return `<td>Didn't go this way</td>`;
    };
    if (i === 0) {
      body = `<div class="card"><h2>How the visits went</h2>
        <table><thead><tr><th>Visitor</th><th>Goal</th><th>Energy left</th><th>Barriers hit</th></tr></thead><tbody>
        ${["maya", "rosa"].map((w) => { const r = R[w] || {}; const V = AI.VISITORS[w]; return `<tr><th>${V.name}</th><td class="${r.status === "fail" ? "no" : "yes"}">${r.status === "success" ? "Reached it on her own" : r.status === "help" ? "Reached it, with help" : "Didn't reach it"}</td><td>${r.energy ?? "—"} of ${T.startEnergy}</td><td>${(r.met || []).length}</td></tr>`; }).join("")}
        </tbody></table>
        <p>Inspector points: <strong>${points()}</strong> of ${spotsOf().length * 20}. Your repair bill: <strong>${money(spent())}</strong>.</p></div>`;
    } else if (i === 1) {
      body = `<div class="card"><h2>What you saw vs. what they lived</h2>
        <table><thead><tr><th>Barrier</th><th>You, the inspector</th><th>Maya</th><th>Rosa</th></tr></thead><tbody>
        ${bars.map((s) => { const st = S.insp[s.id] || {}; return `<tr><td>${esc(s.name)}</td><td class="${st.correct ? "yes" : "no"}">${st.correct ? "Found it" : "Missed it"}${isFixed(s.id) ? ", fixed" : ""}</td>${vCell("maya", s)}${vCell("rosa", s)}</tr>`; }).join("")}
        </tbody></table>
        <p>${esc(AI.WRAP.twoViews.point)}</p>
        <p class="quote">"${esc(AI.WRAP.twoViews.quote)}"</p><p class="small">${esc(AI.WRAP.twoViews.cite)}</p></div>`;
    } else if (i === 2) {
      const works = (s) => s.fixes.filter((f) => f.works);
      const cheapest = bars.reduce((t, s) => t + (works(s).length ? Math.min(...works(s).map((f) => f.cost)) : 0), 0);
      const priciest = bars.reduce((t, s) => t + (works(s).length ? Math.max(...works(s).map((f) => f.cost)) : 0), 0);
      const free = bars.flatMap((s) => works(s).filter((f) => f.cost <= 100).map((f) => ({ s, f })));
      body = `<div class="card"><h2>The building changed, not the people</h2><p>${esc(AI.WRAP.social)}</p></div>
        <div class="card"><h2>What it costs</h2>
        <div class="score">
          <div><span class="small">The most expensive fixes</span><strong>${money(priciest)}</strong></div>
          <div><span class="small">Your repair bill</span><strong>${money(spent())}</strong></div>
          <div><span class="small">The cheapest fixes that still work</span><strong>${money(cheapest)}</strong></div>
        </div>
        <p>${spent() > cheapest ? `Fixes that work for every barrier could have cost ${money(cheapest)}. Your bill was ${money(spent() - cheapest)} more. Sometimes the pricier fix is better, and sometimes it's money that could have fixed something else.` : `You fixed what you fixed for the least money that still works. Managers have to make that call for every barrier: which ones get fixed now, and which ones wait.`}</p>
        <p>Fixes that cost $100 or less:</p><ul>${free.map(({ s, f }) => `<li>${esc(s.name)}: ${esc(f.label)} (${f.cost ? money(f.cost) : "free"})</li>`).join("")}</ul>
        <p>${esc(AI.WRAP.tradeoff)}</p>
        <p class="quote">"${esc(AI.WRAP.cheap)}"</p><p class="small">My instructor's feedback on my real audit.</p></div>`;
    } else if (i === 3) {
      body = `<div class="card"><h2>Who should fix each barrier?</h2>
        <p>For each barrier, choose who is responsible for fixing it.</p>
        ${bars.map((s) => {
          const a = S.who[s.id];
          const btn = (val, label) => `<button data-act="who" data-arg="${s.id}|${val}" aria-pressed="${a === val}">${esc(label)}</button>`;
          let fb = "";
          if (a === "law") fb = `<p class="feedback" role="status">${esc(L.law.lawButton)}</p>`;
          else if (a) fb = `<p class="feedback ${a === s.who ? "" : "wrong"}" role="status"><strong>${a === s.who ? "Yes." : "Not quite."}</strong> ${esc(s.whoWhy || "")}</p>`;
          return `<div style="margin:0 0 1rem"><h3 style="font-size:1rem;margin:0.4rem 0">${esc(s.name)}</h3><div class="choices">${btn("owner", cap(L.owner))}${btn("city", "The city")}${btn("law", "The law")}</div>${fb}</div>`;
        }).join("")}
        <div class="note"><p><strong>The law:</strong> ${esc(L.law.prompt)}</p><p class="small">${esc(L.law.hint)}</p></div></div>`;
    } else {
      body = `<div class="card"><h2>Talk about it</h2><ol>${AI.WRAP.discussion.map((q) => `<li>${esc(q)}</li>`).join("")}</ol></div>
        <div class="card"><h2>Try another place</h2><p>Each place has different barriers. A zoo path and a museum gallery test different parts of the CHEC.</p>
        <div class="row"><button class="primary" data-act="select">Choose another place</button><button data-act="sources">Sources</button></div></div>`;
    }
    showScreen(`<p class="kicker">Wrap-up · ${esc(L.name)}</p>${endNav(i)}<h1>${END_TITLES[i]}</h1>${body}
      <div class="endnav">${i ? `<button data-act="end" data-arg="${i - 1}">Back</button>` : "<span></span>"}${i < 4 ? `<button class="primary" data-act="end" data-arg="${i + 1}">Next: ${END_TITLES[i + 1]}</button>` : ""}</div>`, { solid: true });
  }

  // A source is plain text, or { text, url } for an online source with a link.
  function sourceItem(it) {
    if (typeof it === "string") return `<li>${esc(it)}</li>`;
    return `<li>${esc(it.text)} <a href="${esc(it.url)}" target="_blank" rel="noopener noreferrer">${esc(it.url)}</a></li>`;
  }

  function showSources() {
    const back = S.phase === "wrap" ? `<button class="primary" data-act="end" data-arg="4">Back</button>` : `<button class="primary" data-act="title">Back</button>`;
    showScreen(`<h1>Sources</h1>
      ${AI.SOURCES.map((g) => `<div class="card"><h2>${esc(g.group)}</h2>${g.note ? `<p class="small">${esc(g.note)}</p>` : ""}<ul class="sources">${g.items.map(sourceItem).join("")}</ul></div>`).join("")}
      <div class="card"><h2>About this game</h2><p>${esc(T.disclaimer)}</p><p>${esc(T.costNote)}</p><p class="small">3D graphics use three.js (MIT License).</p></div>
      <div class="endnav"><span></span>${back}</div>`, { solid: true });
  }

  // ================================================================ HUD
  function updateHUD() {
    if ($("#hud").hidden) return;
    const P = E.player;
    let info = "", goals = "", buttons = "";
    if (S.phase === "practice") {
      const step = S.loc.steps[S.practice.step];
      info = `<div class="loc">CHEC 101: Practice room</div><div>Step ${Math.min(S.practice.step + 1, S.loc.steps.length - 1)} of ${S.loc.steps.length - 1}</div>`;
      goals = `<strong>${esc(withKeys(step.text))}</strong>`;
      buttons = `<button data-act="checklist">Checklist (${esc(keyOf("checklist"))})</button><button data-act="select">${skipLabel()}</button>`;
    } else if (S.phase === "p1") {
      const n = spotsOf().filter(inspected).length;
      info = `<div class="loc">${esc(S.loc.name)}</div><div>Phase 1: Inspection</div><div class="money" id="bill">Repair bill <strong>${money(spent())}</strong></div><div>Inspected ${n} of ${spotsOf().length}</div>`;
      buttons = `<button data-act="checklist" class="${n === spotsOf().length ? "primary" : ""}">${n === spotsOf().length ? "Finish" : "Checklist"} (${esc(keyOf("checklist"))})</button><button data-act="help">Help (${esc(keyOf("help"))})</button>`;
    } else if (S.phase === "p2") {
      const V = AI.VISITORS[S.visitor], R = S.run;
      info = `<div class="loc">${esc(S.loc.name)}</div><div>Playing as ${esc(V.name)}</div><div>Energy <span class="pips">${pips(R.energy)}</span> ${R.energy}</div>`;
      const objs = S.loc.visitors[S.visitor].objectives;
      goals = `<strong>Goal</strong><ol>${objs.map((o, i) => `<li class="${i < R.obj ? "done" : i === R.obj ? "now" : "later"}">${esc(o.text)}</li>`).join("")}</ol>`;
      buttons = `<button data-act="help">Help (${esc(keyOf("help"))})</button><button data-act="giveup">Go home (${esc(keyOf("giveup"))})</button>`;
    }
    if (S.measuring && M && M.active) {
      goals = `<strong class="measuring">${esc(S.measureHint || "Measuring…")}</strong>`;
      buttons = `<button data-act="measureAuto">Measure for me</button><button data-act="measureCancel">Cancel</button>`;
    }
    $("#hud-info").innerHTML = info;
    $("#hud-goals").innerHTML = goals;
    $("#hud-buttons").innerHTML = buttons + `<button data-act="pause">Menu (Esc)</button>`;
    // In practice and Phase 1 the mode chips are buttons too (for mouse and touch).
    const modes = S.phase === "p2" ? [P.mode] : ["walk", "chair", "lowvision"];
    $("#hud-mode").innerHTML = S.phase === "p2"
      ? `<div class="chips"><span class="chip on">${AI.MODES[P.mode].label}</span></div>`
      : `<div class="chips" role="group" aria-label="Mode">${modes.map((m, i) => `<button type="button" class="chip ${P.mode === m ? "on" : ""}" data-act="mode" data-arg="${m}" aria-pressed="${P.mode === m}">${i + 1} ${AI.MODES[m].label}</button>`).join("")}</div>`;
    $("#hint").textContent = E.locked || E.paused || E.lastInput === "pad" ? "" : E.lastInput === "touch" ? "Left side: drag to move. Right side: drag to look. Tap things to use them." : E.lockAvailable === false ? "Drag in the view to look around." : "Click the view to look around. Esc pauses.";
    placeCompass();
    saveRun();
  }

  function helpPanel() {
    openPanel(`<h2 id="panel-title">Controls</h2>
      <ul class="controls">
        <li><strong>Look:</strong> mouse. Or ${kbd("turnLeft", "turnRight")} to turn and ${kbd("lookUp", "lookDown")} to look up and down.</li>
        <li><strong>Move:</strong> ${kbd("forward", "left", "back", "right")} or arrow keys. ${kbd("run")} goes faster. ${kbd("jump")} jumps (not in a wheelchair). Walking speed is in Settings.</li>
        <li><strong>Inspect, open doors, press buttons:</strong> point the crosshair at it and click, or press ${kbd("use")} or <kbd>Enter</kbd>.</li>
        ${S.phase === "practice" ? `<li><strong>Skip the practice room:</strong> ${kbd("skip")}.</li>` : ""}
        ${S.phase === "p2" ? `<li><strong>Go home and end the visit:</strong> ${kbd("giveup")}, pressed twice. Or use the Go home button.</li>` : ""}
        ${S.phase === "p2" ? "" : `<li><strong>Modes:</strong> <kbd>1</kbd> walk, <kbd>2</kbd> wheelchair, <kbd>3</kbd> low vision.</li><li><strong>Checklist:</strong> ${kbd("checklist")}. Use "Go there" to jump to any spot.</li>`}
        <li><strong>Hear what's around you:</strong> ${kbd("describe")} says where your goal is and what you can use nearby, with how far and which way.</li>
        <li><strong>Pause, settings, free the mouse:</strong> <kbd>Esc</kbd>.</li>
        <li><strong>Controller:</strong> ${padSticks()}, <strong>${padOf("use")}</strong> uses things, <strong>${padOf("jump")}</strong> jumps, <strong>${padOf("back")}</strong> goes back, <strong>Start</strong> pauses, <strong>${padOf("describe")}</strong> says what's around you${S.phase === "p2" ? "" : `, <strong>${padOf("checklist")}</strong> checklist, <strong>${padOf("modePrev")}</strong> / <strong>${padOf("modeNext")}</strong> change mode`}.</li>
      </ul>
      <p class="small">${esc(T.disclaimer)}</p>
      <div class="panel-foot"><button data-act="pause">Back</button><button class="primary" data-act="closePanel">Back to the game</button></div>`, "center", "help");
  }


  // ================================================================ pause menu
  function pauseMenu() {
    if (!in3D()) return;
    const phaseName = { practice: "the practice room", p1: "this inspection", p2: `${AI.VISITORS[S.visitor] ? AI.VISITORS[S.visitor].name + "'s visit" : "this visit"}` }[S.phase];
    S.pauseAt = performance.now();
    openPanel(`<h2 id="panel-title">Paused</h2>
      <div class="menu">
        <button class="primary" data-act="closePanel">Resume</button>
        ${S.phase !== "p2" ? '<button data-act="checklist">Checklist</button>' : ""}
        ${S.phase === "practice" ? `<button data-act="select">${skipLabel()}</button>` : ""}
        <button data-act="settings">Settings</button>
        <button data-act="help">Controls</button>
        <button data-act="unstuck">Stuck? Go back to the start point</button>
        <button data-act="restart">Restart ${esc(phaseName)}</button>
        <button data-act="quit">Quit to the title screen</button>
      </div>
      <p class="small">${S.phase === "practice" ? "The practice room isn't saved." : "Your progress saves on this computer as you play."}</p>`, "center", "pause");
    sfx("open");
  }

  function confirmRestart() {
    openPanel(`<h2 id="panel-title">Start over?</h2>
      <p>${S.phase === "p1" ? "Your inspection notes and fixes for this place will be cleared." : S.phase === "p2" ? "This visit starts again from the beginning, with full energy." : "The practice room starts again from step 1."}</p>
      <div class="panel-foot"><button data-act="pause">Cancel</button><button class="primary" data-act="restartYes">Start over</button></div>`, "center", "confirm");
  }

  function confirmQuit() {
    const lose = S.phase === "practice" ? "You can come back to the practice room any time." : S.phase === "p1" ? "Your inspection so far is saved on this computer. Choose Continue on the title screen to pick up where you left off." : "Your inspection and the visits you finished are saved. A visit you're in the middle of starts over.";
    openPanel(`<h2 id="panel-title">Quit to the title screen?</h2>
      <p>${lose}</p>
      <div class="panel-foot"><button data-act="pause">Cancel</button><button class="primary" data-act="title">Quit</button></div>`, "center", "confirm");
  }

  function restartPhase() {
    if (S.phase === "practice") startPractice();
    else if (S.phase === "p1") startP1(S.loc.id);
    else if (S.phase === "p2") startP2(S.visitor);
  }

  function goToStart() {
    const st = S.phase === "p2" ? S.loc.start[S.visitor] : S.loc.start.inspector;
    closePanel(true);
    E.teleport(st.x, st.z, st.yaw, () => E.unstick());
    E.paused = false;
    E.requestLock();
    updateHUD();
    toast("Back at the start point.", "info", 3000);
  }

  // ================================================================ settings
  const QUALITY_LABEL = { auto: "Automatic (keeps it smooth)", low: "Low (fastest)", medium: "Medium", high: "High (best looking)" };
  function settingsHTML(fromPause) {
    const st = AI.settings;
    const range = (k, label, min, max, step, fmt) => `<div class="set-row"><label for="set-${k}">${label}</label>
      <input type="range" id="set-${k}" data-setting="${k}" min="${min}" max="${max}" step="${step}" value="${st[k]}" aria-valuetext="${fmt(st[k])}">
      <output for="set-${k}" id="out-${k}">${fmt(st[k])}</output></div>`;
    const check = (k, label, hint) => `<div class="set-row check"><input type="checkbox" id="set-${k}" data-setting="${k}" ${st[k] ? "checked" : ""}>
      <label for="set-${k}">${label}${hint ? `<small>${hint}</small>` : ""}</label></div>`;
    const select = (k, label, opts) => `<div class="set-row"><label for="set-${k}">${label}</label>
      <select id="set-${k}" data-setting="${k}">${Object.entries(opts).map(([v, l]) => `<option value="${v}" ${st[k] === v ? "selected" : ""}>${l}</option>`).join("")}</select></div>`;
    const pct = (v) => Math.round(v * 100) + "%";
    return `<h2 id="panel-title">Settings</h2>
      <p class="sub">Changes save automatically on this computer.</p>
      <h3>Controls</h3>
      ${range("moveSpeed", "Walking speed", 0.6, 1.6, 0.1, (v) => (+v).toFixed(1) + "×")}
      ${range("sensitivity", "Look speed", 0.3, 2.5, 0.1, (v) => (+v).toFixed(1) + "×")}
      ${check("invertY", "Invert looking up and down")}
      ${check("autoMeasure", "Measure for me", "Skips aiming the tools: the reading comes straight away. Handy with a screen reader or switch controls.")}
      ${select("padLayout", "Controller layout", { standard: "Standard", swapAB: "Swap A and B", swapSticks: "Swap the sticks (left-handed)", both: "Swap A and B, and the sticks" })}
      <h3>Display</h3>
      ${select("quality", "Graphics quality", QUALITY_LABEL)}
      ${fromPause ? "" : `<div class="set-row"><span id="speed-lbl">Speed test</span><button type="button" data-act="speedTest" aria-describedby="speed-hint">Test this computer</button></div>
      <p class="small" id="speed-hint">Tours all three places for about 20 seconds at your graphics setting, then tells you whether the game runs smoothly on this computer.</p>
      <p class="small" id="speed-msg" role="status" aria-live="polite"></p>`}
      ${range("fov", "Field of view", 55, 100, 5, (v) => v + "°")}
      ${select("textSize", "Text size", { normal: "Normal", large: "Large", larger: "Larger" })}
      ${check("showFps", "Show frame rate")}
      <h3>Motion</h3>
      ${check("headBob", "Head bob while moving")}
      ${check("reduceMotion", "Reduce motion", "Turns off bobbing, pulsing markers and long fades.")}
      <h3>Sound</h3>
      ${range("master", "Main volume", 0, 1, 0.05, pct)}
      ${range("sfx", "Effects", 0, 1, 0.05, pct)}
      ${range("ambience", "Background sound", 0, 1, 0.05, pct)}
      ${check("captions", "Captions for sounds", "Shows what you hear, like [Door opens].")}
      <h3>Keys</h3>
      <p class="small">Choose a button, then press the key you want. <kbd>Esc</kbd> cancels. The arrow keys always move too.</p>
      <div class="keys-grid">${AI.KEY_ACTIONS.map(([a, label]) => `<div class="set-row key"><span id="keylbl-${a}">${esc(label)}</span><button type="button" class="keybtn" data-act="rebind" data-arg="${a}" aria-labelledby="keylbl-${a} keyval-${a}"><span id="keyval-${a}">${esc(AI.keyName(st.keys[a]))}</span></button></div>`).join("")}</div>
      <p class="small" id="key-msg" role="status" aria-live="polite"></p>
      <h3>Controller buttons</h3>
      <p class="small">Choose an action, then press the controller button you want for it. <strong>Start</strong> or <kbd>Esc</kbd> cancels. Start always pauses, and the D-pad and left stick move through menus.</p>
      <div class="keys-grid">${AI.PAD_ACTIONS.map(([a, label]) => `<div class="set-row key"><span id="padlbl-${a}">${esc(label)}</span><button type="button" class="keybtn" data-act="rebindPad" data-arg="${a}" aria-labelledby="padlbl-${a} padval-${a}"><span id="padval-${a}">${esc(padOf(a))}</span></button></div>`).join("")}</div>
      <p class="small" id="pad-msg" role="status" aria-live="polite"></p>
      <div class="panel-foot"><button data-act="resetSettings">Reset to defaults</button><button class="primary" data-act="${fromPause ? "pause" : "settingsBack"}">${fromPause ? "Back" : "Done"}</button></div>`;
  }

  // Wait for the next key press and give it to an action.
  function rebind(action) {
    const btn = document.querySelector(`[data-act="rebind"][data-arg="${action}"]`);
    const msg = $("#key-msg");
    if (!btn) return;
    cancelPadCapture();
    document.querySelectorAll(".keybtn.listening").forEach((b) => b.classList.remove("listening"));
    btn.classList.add("listening");
    btn.querySelector("span").textContent = "Press a key…";
    S.rebinding = action;
    const label = (a) => (AI.KEY_ACTIONS.find((x) => x[0] === a) || [a, a])[1];
    const done = (text) => {
      removeEventListener("keydown", onKeyCapture, true);
      S.rebinding = null;
      btn.classList.remove("listening");
      for (const [a] of AI.KEY_ACTIONS) { const el = document.getElementById("keyval-" + a); if (el) el.textContent = AI.keyName(AI.settings.keys[a]); }
      if (msg && text) msg.textContent = text;
      btn.focus();
    };
    function onKeyCapture(e) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.code === "Escape") return done("No change.");
      if (AI.RESERVED_KEYS.includes(e.code)) return done(`${AI.keyName(e.code)} is already used by the game. Pick another key.`);
      const r = AI.bindKey(action, e.code);
      if (!r) return done("That key can't be used. Pick another key.");
      done(typeof r === "string" ? `${label(action)} is now ${AI.keyName(e.code)}. ${label(r)} moved to ${AI.keyName(AI.settings.keys[r])}.` : `${label(action)} is now ${AI.keyName(e.code)}.`);
      updateHUD();
    }
    addEventListener("keydown", onKeyCapture, true);
  }

  // Wait for the next controller button and give it to an action.
  const refreshPadLabels = () => {
    for (const [a] of AI.PAD_ACTIONS) {
      const el = document.getElementById("padval-" + a);
      if (el) el.textContent = padOf(a);
    }
  };
  function rebindPad(action) {
    const btn = document.querySelector(`[data-act="rebindPad"][data-arg="${action}"]`);
    const msg = $("#pad-msg");
    if (!btn) return;
    const label = (a) => (AI.PAD_ACTIONS.find((x) => x[0] === a) || [a, a])[1];
    const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter((p) => p && p.connected) : [];
    if (!pads.length) {
      if (msg) msg.textContent = "No controller found. Connect one, press any button on it, then try again.";
      return;
    }
    cancelPadCapture();
    btn.classList.add("listening");
    btn.querySelector("span").textContent = "Press a button…";
    if (msg) msg.textContent = `Press the controller button for ${label(action)}.`;
    let timer = null;
    const done = (text) => {
      E.padCapture = null;
      padCaptureEnd = null;
      clearTimeout(timer);
      removeEventListener("keydown", onEsc, true);
      btn.classList.remove("listening");
      refreshPadLabels();
      if (text && msg && msg.isConnected) msg.textContent = text;
      if (text && btn.isConnected) btn.focus();
    };
    function onEsc(e) {
      if (e.code !== "Escape") return;
      e.preventDefault();
      e.stopImmediatePropagation();
      done("No change.");
    }
    padCaptureEnd = () => done("");
    addEventListener("keydown", onEsc, true);
    timer = setTimeout(() => done("No change. No button was pressed."), 8000);
    E.padCapture = (i) => {
      if (i === 8 || i === 9) return done("No change.");
      const r = AI.bindPad(action, i), nm = padName(i);
      if (!r.ok) {
        const why = {
          reserved: `${nm} is for pausing. Pick another button.`,
          dpad: `${label(action)} works in menus too, where the D-pad moves around. Pick a button that isn't on the D-pad.`,
          swapToDpad: `${nm} is ${label(r.other || "")}, which can't move to the D-pad. Pick another button, or move ${label(r.other || "")} first.`,
        }[r.why];
        return done(why || "That button can't be used. Pick another one.");
      }
      sfx("click");
      done(r.other ? `${label(action)} is now ${padOf(action)}. ${label(r.other)} moved to ${padOf(r.other)}.` : `${label(action)} is now ${padOf(action)}.`);
    };
  }

  function showSettings() {
    if (in3D()) {
      openPanel(settingsHTML(true), "center", "settings");
    } else {
      S.settingsReturn = S.settingsReturn || "title";
      showScreen(`<div class="card settings-card">${settingsHTML(false)}</div>`, { solid: true });
    }
  }

  function applyPageSettings() {
    const st = AI.settings;
    document.documentElement.style.fontSize = { normal: "20px", large: "23px", larger: "26px" }[st.textSize] || "20px";
    document.body.classList.toggle("reduce-motion", !!st.reduceMotion);
    placeCompass();
  }

  document.addEventListener("input", onSettingInput);
  document.addEventListener("change", onSettingInput);
  function onSettingInput(e) {
    const el = e.target.closest && e.target.closest("[data-setting]");
    if (!el) return;
    const k = el.dataset.setting, def = AI.SETTINGS_DEFAULTS[k];
    const v = el.type === "checkbox" ? el.checked : typeof def === "number" ? +el.value : el.value;
    if (AI.settings[k] === v) return;
    AI.setSetting(k, v);
    if (k === "padLayout") refreshPadLabels();
    // the reduce-motion switch also turns head bob off, as most people expect
    if (k === "reduceMotion" && v && AI.settings.headBob) {
      AI.setSetting("headBob", false);
      const hb = $("#set-headBob");
      if (hb) hb.checked = false;
    }
    const out = $("#out-" + k);
    if (out) {
      const txt = k === "sensitivity" ? v.toFixed(1) + "×" : k === "fov" ? v + "°" : Math.round(v * 100) + "%";
      out.textContent = txt;
      el.setAttribute("aria-valuetext", txt);
    }
    if (k === "sfx" || k === "master") sfx("click");
  }

  // ================================================================ say what's around you
  // One key reads out where you're headed and what you can use nearby, so you can play without seeing the screen.
  // Distances in feet: whole feet up close, steps of 5 farther away. The compass uses the same numbers.
  const ftOf = (m) => {
    const f = m * 3.281;
    return f < 30 ? Math.max(1, Math.round(f)) : Math.round(f / 5) * 5;
  };
  const feet = (m) => {
    const f = ftOf(m);
    return f === 1 ? "1 foot" : `${f} feet`;
  };
  function whereIs(x, z) {
    const P = E.player, dx = x - P.x, dz = z - P.z;
    const fwd = -Math.sin(P.yaw) * dx - Math.cos(P.yaw) * dz;
    const right = Math.cos(P.yaw) * dx - Math.sin(P.yaw) * dz;
    const a = (Math.atan2(right, fwd) * 180) / Math.PI, A = Math.abs(a), side = a > 0 ? "right" : "left";
    const dir = A <= 20 ? "straight ahead" : A <= 60 ? `ahead on your ${side}` : A <= 120 ? `to your ${side}` : A <= 160 ? `behind you on your ${side}` : "behind you";
    return `${feet(Math.hypot(dx, dz))} ${dir}`;
  }
  function pickName(p) {
    if (p.type === "spot") {
      const s = spotById(p.id);
      return s ? `${s.name}${inspected(s) ? " (inspected)" : " (not inspected yet)"}` : "";
    }
    const m = /^Click (the |to )?(.*)$/i.exec(p.prompt || "");
    if (p.type === "door") {
      const d = E.world.doors[p.id];
      return m && m[1] === "to " ? `A door to ${m[2]}` : `A door, ${d && d.isOpen ? "open" : "closed"}`;
    }
    if (p.type === "button") return !m ? "A button" : m[1] === "to " ? `A button to ${m[2]}` : `A ${m[2]}`;
    return p.prompt || "";
  }
  function describeAround() {
    if (!in3D() || E.paused || !$("#panel").hidden) return "";
    const P = E.player, W = E.world, parts = [];
    let named = null; // a spot already named above, so it isn't said twice
    // where you're headed
    if (S.phase === "p2" && S.run) {
      const o = S.loc.visitors[S.visitor].objectives[S.run.obj];
      if (o) parts.push(`Goal: ${o.text}${E.beaconPos ? `, ${whereIs(E.beaconPos[0], E.beaconPos[1])}` : ""}.`);
    } else if (S.phase === "p1") {
      const all = spotsOf(), left = all.filter((s) => !inspected(s));
      let near = null, best = Infinity;
      for (const s of left) {
        const d = Math.hypot(s.pos[0] - P.x, s.pos[2] - P.z);
        if (d < best) [best, near] = [d, s];
      }
      parts.push(`Inspected ${all.length - left.length} of ${all.length} spots.` + (near ? ` Nearest one left: ${near.name}, ${whereIs(near.pos[0], near.pos[2])}.` : ""));
      named = near && near.id;
    } else if (S.phase === "practice" && S.practice) {
      const step = S.loc.steps[S.practice.step];
      if (step) parts.push(`Practice: ${withKeys(step.text)}`.replace(/\s*$/, "").replace(/([^.!?)])$/, "$1."));
      if (E.beaconPos) parts.push(`Your target is ${whereIs(E.beaconPos[0], E.beaconPos[1])}.`);
    }
    // what's in front of you
    const ahead = E.clearAhead(12);
    parts.push(ahead >= 11 ? "The way ahead is clear for at least 35 feet." : ahead < 0.35 ? "Something solid is right in front of you." : `Something solid is ${feet(ahead)} straight ahead.`);
    // things you can see and use, nearest first
    const seen = [];
    for (const p of W.picks) {
      if (p.enabled && !p.enabled()) continue;
      if (p.type === "spot" && p.id === named) continue;
      const cx = (p.x0 + p.x1) / 2, cz = (p.z0 + p.z1) / 2, d = Math.hypot(cx - P.x, cz - P.z);
      if (d > 12 || Math.abs((p.y0 + p.y1) / 2 - P.y) > 3 || !E.canSee(p)) continue;
      const name = pickName(p);
      if (name) seen.push({ d, x: cx, z: cz, type: p.type, text: `${name}, ${whereIs(cx, cz)}` });
    }
    // a door that is also a spot to inspect is named once, as the spot
    const spotsAt = seen.filter((t) => t.type === "spot");
    if (named) spotsAt.push({ x: spotById(named).pos[0], z: spotById(named).pos[2] });
    const list = seen.filter((t) => t.type !== "door" || !spotsAt.some((q) => Math.hypot(q.x - t.x, q.z - t.z) < 1.3));
    list.sort((a, b) => a.d - b.d);
    parts.push(list.length ? `You can see: ${list.slice(0, 5).map((t) => t.text).join("; ")}.` : named ? "Nothing else you can use is in sight." : "Nothing you can use is in sight.");
    const text = parts.join(" ");
    toast(text, "info", 9000);
    return text;
  }

  // ================================================================ captions and the goal compass
  const capSeen = {};
  let capTimer = null;
  function showCaption(text, key) {
    if (!AI.settings.captions || !in3D()) return;
    const now = performance.now();
    if (capSeen[key] && now - capSeen[key] < 2500 && $("#captions").textContent === text) return;
    capSeen[key] = now;
    const el = $("#captions");
    el.textContent = text;
    el.hidden = false;
    clearTimeout(capTimer);
    capTimer = setTimeout(() => (el.hidden = true), 3000);
  }

  let lastCompass = "", lastCompassLabel = null;
  // Guide arrows are for learning: only the practice room shows them. In a real
  // inspection you find your own way (the describe key still tells you where things are).
  function updateCompass() {
    const el = $("#compass");
    if (S.phase !== "practice") {
      if (!el.hidden) el.hidden = true;
      return;
    }
    let b = E.beaconPos, label = "";
    if (!b && S.phase === "p1") {
      // Phase 1: point at the nearest place not yet inspected.
      let best = Infinity;
      for (const s of spotsOf()) {
        if (inspected(s)) continue;
        const d = Math.hypot(s.pos[0] - E.player.x, s.pos[2] - E.player.z);
        if (d < best) { best = d; b = [s.pos[0], s.pos[2]]; }
      }
      label = "Nearest ? ";
    }
    if (!b || !in3D() || E.paused) {
      if (!el.hidden) el.hidden = true;
      return;
    }
    const P = E.player;
    const dx = b[0] - P.x, dz = b[1] - P.z;
    const d = Math.hypot(dx, dz);
    if (d < 1.2) {
      if (!el.hidden) el.hidden = true;
      return;
    }
    const fwd = -Math.sin(P.yaw) * dx - Math.cos(P.yaw) * dz;
    const right = Math.cos(P.yaw) * dx - Math.sin(P.yaw) * dz;
    const ang = Math.round((Math.atan2(right, fwd) * 180) / Math.PI / 3) * 3;
    const ft = ftOf(d);
    const key = ang + "|" + ft + label;
    if (el.hidden) {
      el.hidden = false;
      lastCompass = "";
      lastCompassLabel = null;
    }
    if (key === lastCompass) return;
    lastCompass = key;
    el.querySelector(".arrow").style.transform = `rotate(${ang}deg)`;
    el.querySelector(".dist").textContent = `${label}${ft} ft`;
    if (label !== lastCompassLabel) {
      lastCompassLabel = label;
      placeCompass();
    }
  }

  // Sit in the gap between the two top boxes; if it doesn't fit, tuck it under the right one.
  function placeCompass() {
    const el = $("#compass");
    if (el.hidden) return placeToasts();
    const a = $("#hud-info").getBoundingClientRect(), b = $("#hud-mode").getBoundingClientRect();
    const w = Math.max(el.offsetWidth, 220), mid = innerWidth / 2;
    el.classList.toggle("tucked", !(mid - w / 2 > a.right + 12 && mid + w / 2 < b.left - 12));
    el.style.top = el.classList.contains("tucked") ? Math.round(b.bottom + 10) + "px" : "";
    placeToasts();
  }
  // Messages go just under the top row of the HUD, so they never cover it.
  function placeToasts() {
    const t = $("#toasts");
    if ($("#hud").hidden) {
      t.style.top = "";
      return;
    }
    let y = Math.max($("#hud-info").getBoundingClientRect().bottom, $("#hud-mode").getBoundingClientRect().bottom);
    const c = $("#compass");
    if (!c.hidden) y = Math.max(y, c.getBoundingClientRect().bottom);
    t.style.top = Math.round(y + 10) + "px";
  }
  addEventListener("resize", placeCompass);

  // ================================================================ controller in menus
  function padMenu(btn) {
    document.body.classList.add("pad-nav");
    if (speedRun) {
      if (btn === "b" || btn === "start") cancelSpeedTest();
      return;
    }
    const panelOpen = !$("#panel").hidden;
    const box = panelOpen ? $("#panel") : !$("#screen").hidden ? $("#screen") : null;
    if (btn === "start") {
      if (panelOpen && ["pause", "settings", "help"].includes($("#panel").dataset.kind)) return closePanel();
      if (!panelOpen && in3D()) return pauseMenu();
      return;
    }
    if (!box) {
      if (in3D() && !panelOpen) {
        if (btn === "y") onKey({ code: AI.settings.keys.checklist });
        if (btn === "x") onKey({ code: AI.settings.keys.help });
        if (btn === "describe") describeAround();
        if (btn === "lb" || btn === "rb") {
          const order = ["walk", "chair", "lowvision"];
          const i = order.indexOf(E.player.mode);
          const n = order[(i + (btn === "rb" ? 1 : 2)) % 3];
          onKey({ code: "Digit" + (order.indexOf(n) + 1) });
        }
      }
      return;
    }
    const items = [...box.querySelectorAll("button, input, select, textarea, a[href]")].filter((el) => el.offsetParent !== null && el.getAttribute("aria-disabled") !== "true" && !el.disabled);
    const cur = document.activeElement;
    const i = items.indexOf(cur);
    if ((btn === "left" || btn === "right") && cur && cur.type === "range") {
      const step = +cur.step || 0.1;
      cur.value = Math.min(+cur.max, Math.max(+cur.min, +cur.value + (btn === "right" ? step : -step)));
      cur.dispatchEvent(new Event("input", { bubbles: true }));
      return;
    }
    if (btn === "prev" || btn === "next" || btn === "left" || btn === "right") {
      if (!items.length) return;
      const dir = btn === "prev" || btn === "left" ? -1 : 1;
      const n = items[(i < 0 ? (dir > 0 ? 0 : items.length - 1) : (i + dir + items.length) % items.length)];
      n.focus();
      n.scrollIntoView({ block: "nearest" });
      return;
    }
    if (btn === "a") {
      if (cur && box.contains(cur) && cur !== box) cur.click();
      else if (items[0]) items[0].focus();
      return;
    }
    if (btn === "b") goBack();
  }

  // Esc / B: one step back, never past a choice the game needs.
  function goBack() {
    if (speedRun) return cancelSpeedTest();
    const p = $("#panel");
    if (!p.hidden) {
      const kind = p.dataset.kind;
      if (kind === "settings" || kind === "help" || kind === "confirm") return in3D() ? pauseMenu() : closePanel();
      if (p.querySelector('[data-act="choose"]') || p.querySelector('[data-act="p2intro"],[data-act="end"]')) return;
      return closePanel();
    }
    if (in3D()) return pauseMenu();
    if (AI.Intro && AI.Intro.active()) return AI.Intro.skip();
    if (!$("#screen").hidden && $("#screen .settings-card")) return ACTS.settingsBack();
  }

  // ================================================================ speed test
  // "Test this computer": a short tour of all three places at the current graphics setting.
  // It times real frames, which on a real computer include the graphics chip's work, then says
  // in plain words whether the game runs smoothly here. Nothing is sent anywhere.
  const SPEED_PLACES = ["university", "zoo", "museum"];
  const SMOOTH_MS = 20; // a frame drawn within 20 ms looks smooth on a 60 Hz screen (16.7 ms + a little slack)
  let speedRun = null;
  let lastSpeed = null;

  function browserName() {
    const ua = navigator.userAgent;
    const ver = (re) => { const m = ua.match(re); return m ? " " + m[1] : ""; };
    const os = /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? "iPad" : /iPhone/.test(ua) ? "iPhone" : /Android/.test(ua) ? "Android" : /CrOS/.test(ua) ? "ChromeOS" : /Windows/.test(ua) ? "Windows" : /Macintosh/.test(ua) ? "Mac" : /Linux/.test(ua) ? "Linux" : "";
    let name = /Edg(e|A|iOS)?\//.test(ua) ? "Edge" + ver(/Edg(?:e|A|iOS)?\/(\d+)/) : /OPR\//.test(ua) ? "Opera" + ver(/OPR\/(\d+)/) : /(Firefox|FxiOS)\//.test(ua) ? "Firefox" + ver(/(?:Firefox|FxiOS)\/(\d+)/) : /(Chrome|CriOS)\//.test(ua) ? "Chrome" + ver(/(?:Chrome|CriOS)\/(\d+)/) : /Safari\//.test(ua) ? "Safari" + ver(/Version\/(\d+)/) : "Browser";
    if (/^Safari/.test(name) && (os === "Linux" || os === "")) name = "WebKit browser"; // Safari itself only runs on Apple devices
    return name + (os ? " on " + os : "");
  }

  function gpuName() {
    try {
      const gl = E.renderer.getContext();
      let r = gl.getParameter(gl.RENDERER);
      if (!r || /^(WebKit WebGL|Mozilla)$/i.test(r)) {
        const ext = gl.getExtension("WEBGL_debug_renderer_info");
        if (ext) r = gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
      }
      r = String(r || "unknown").replace(/\s*\(0x[0-9a-f]+\)/gi, "").replace(/\s+/g, " ").trim();
      return r.length > 90 ? r.slice(0, 89) + "…" : r;
    } catch (e) {
      return "unknown";
    }
  }

  // Where the tour looks: the start, then every inspection spot (the same views the perf test uses).
  function speedViews(loc) {
    const st = loc.start.inspector;
    return [[st.x, st.z, st.yaw]].concat(loc.spots.map((s) => (s.goto ? [s.goto[0], s.goto[1], s.goto[2] || 0] : [s.pos[0], s.pos[2] + 2, 0])));
  }

  function frameStats(ms) {
    const s = [...ms].sort((a, b) => a - b);
    const total = ms.reduce((t, x) => t + x, 0);
    const at = (p) => s[Math.min(s.length - 1, Math.floor(p * s.length))] || 0;
    return {
      frames: ms.length,
      fps: total ? Math.round((ms.length * 1000) / total) : 0,
      smooth: ms.length ? ms.filter((x) => x <= SMOOTH_MS).length / ms.length : 0,
      p99: Math.round(at(0.99)),
      worst: Math.round(s[s.length - 1] || 0),
    };
  }

  function startSpeedTest(opts = {}) {
    if (speedRun) return;
    const per = opts.perView || 0.45; // seconds at each view
    const warm = opts.warm ?? 0.8; // seconds to settle after loading each place, not timed
    const still = !!AI.settings.reduceMotion;
    closePanel(true);
    $("#screen").hidden = true;
    $("#hud").hidden = true;
    $("#compass").hidden = true;
    $("#captions").hidden = true;
    $("#toasts").innerHTML = "";
    E.attract = null;
    E.paused = true; // no walking, doors or messages: just drawing
    E.keys = {};
    E.releaseLock();
    E.speedTest = true; // lets Automatic graphics adjust as it would in play
    const box = $("#speedtest");
    const msg = $("#speedtest-msg");
    box.hidden = false;
    const R = (speedRun = { rows: [], all: [], stop: false, idx: -1, startScale: E.scale });
    const next = () => {
      if (R.stop) return;
      R.idx++;
      if (R.idx >= SPEED_PLACES.length) return finishSpeedTest(R);
      const loc = AI.LOCATIONS[SPEED_PLACES[R.idx]];
      msg.textContent = `Speed test: ${loc.name}, ${R.idx + 1} of ${SPEED_PLACES.length}. Press Esc to stop.`;
      // let the message show before the place loads
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (R.stop) return;
        try {
          E.load(loc, { fixes: {} });
        } catch (err) {
          console.error(err);
          return cancelSpeedTest(`The speed test couldn't load ${loc.name}. Nothing changed.`);
        }
        E.setMode("walk");
        E.setMarkers([]);
        E.setBeacon(null);
        R.loc = loc;
        R.views = speedViews(loc);
        R.view = -1;
        R.t = 0;
        R.ms = [];
        R.last = null;
        R.warm = warm;
        requestAnimationFrame(step);
      }));
    };
    const look = () => {
      const v = Math.min(R.views.length - 1, Math.floor(R.t / per));
      const [x, z, yaw] = R.views[v];
      if (v !== R.view) {
        R.view = v;
        E.place(x, z, yaw);
      }
      // turn slowly so each view shows more of the place (no turning with Reduce motion)
      E.player.yaw = yaw + (still ? 0 : ((R.t % per) / per - 0.5) * 0.9);
      E.player.pitch = -0.04;
    };
    const step = (t) => {
      if (R.stop) return;
      const dt = R.last == null ? 0 : t - R.last;
      R.last = t;
      if (R.warm > 0) {
        R.warm -= dt / 1000;
        look();
        return requestAnimationFrame(step);
      }
      if (dt > 0) {
        R.ms.push(dt);
        R.t += dt / 1000;
      }
      if (R.t >= R.views.length * per) {
        R.rows.push({ id: SPEED_PLACES[R.idx], name: R.loc.name, ...frameStats(R.ms) });
        R.all.push(...R.ms);
        return next();
      }
      look();
      requestAnimationFrame(step);
    };
    next();
    const stopBtn = box.querySelector("button");
    if (stopBtn) stopBtn.focus({ preventScroll: true });
  }

  function endSpeedRun() {
    const R = speedRun;
    if (R) R.stop = true;
    speedRun = null;
    E.speedTest = false;
    $("#speedtest").hidden = true;
    $("#speedtest-msg").textContent = "";
    return R;
  }

  function cancelSpeedTest(why) {
    if (!speedRun) return;
    endSpeedRun();
    showSettings();
    const m = $("#speed-msg");
    if (m) m.textContent = why || "Speed test stopped. Nothing changed.";
    const b = $('[data-act="speedTest"]');
    if (b) b.focus({ preventScroll: true });
  }

  function finishSpeedTest(R) {
    endSpeedRun();
    const all = frameStats(R.all);
    const q = AI.settings.quality;
    const verdict = all.fps >= 55 && all.smooth >= 0.97 ? "smooth" : all.fps >= 40 && all.smooth >= 0.85 ? "ok" : "slow";
    lastSpeed = {
      when: new Date(),
      verdict,
      all,
      rows: R.rows,
      quality: q,
      res: Math.round(E.renderer.getPixelRatio() * 100),
      scale: E.scale,
      browser: browserName(),
      gpu: gpuName(),
      screen: `${screen.width}×${screen.height}, ${window.devicePixelRatio || 1}× pixels`,
    };
    showSpeedResult();
  }

  function speedText(r) {
    const day = r.when.toISOString().slice(0, 10);
    const title = { smooth: "Smooth", ok: "Mostly smooth", slow: "Choppy" }[r.verdict];
    const places = r.rows.map((p) => `${p.name}: ${p.fps} fps, ${Math.round(p.smooth * 100)}% smooth frames, slowest 1 in 100 took ${p.p99} ms`).join("; ");
    return `${T.title} speed test, ${day}: ${title}. ${r.browser}. Graphics chip: ${r.gpu}. Setting: ${QUALITY_LABEL[r.quality] || r.quality}, drawing at ${r.res}% of screen pixels. Screen: ${r.screen}. ${places}. Overall: ${r.all.fps} fps, ${Math.round(r.all.smooth * 100)}% smooth frames, longest frame ${r.all.worst} ms.`;
  }

  function showSpeedResult() {
    const r = lastSpeed;
    if (!r) return showSettings();
    const pct = (x) => Math.round(x * 100) + "%";
    const autoNote = r.quality === "auto" && r.scale < 0.999 ? ` Automatic graphics lowered the resolution to keep up, so it now draws at ${r.res}% of the screen's pixels.` : "";
    const head = {
      smooth: ["Smooth", `This computer runs the game smoothly: about ${r.all.fps} frames a second, with ${pct(r.all.smooth)} of frames on time.${autoNote}`],
      ok: ["Mostly smooth", `It's playable, about ${r.all.fps} frames a second, but ${pct(1 - r.all.smooth)} of frames were late, so you may see the odd hitch.${autoNote} For steadier motion, choose a lower graphics quality.`],
      slow: ["Choppy", `Only about ${r.all.fps} frames a second, and ${pct(1 - r.all.smooth)} of frames were late, so motion will look jumpy.${autoNote} Choose Low graphics and test again. If this is a laptop on battery saver, plug it in or turn battery saver off first.`],
    }[r.verdict];
    const low = r.verdict !== "smooth" && r.quality !== "low" ? `<button data-act="speedLow">Use Low graphics</button>` : "";
    showScreen(`
      <p class="kicker">Speed test</p>
      <h1>${esc(head[0])}</h1>
      <div class="card">
        <p class="verdict ${r.verdict}">${esc(head[1])}</p>
        <table>
          <caption class="sr-only">Results for each place</caption>
          <thead><tr><th scope="col">Place</th><th scope="col">Frames a second</th><th scope="col">Smooth frames</th><th scope="col">Slowest 1 in 100</th></tr></thead>
          <tbody>${r.rows.map((p) => `<tr><th scope="row">${esc(p.name)}</th><td>${p.fps}</td><td>${pct(p.smooth)}</td><td>${p.p99} ms</td></tr>`).join("")}</tbody>
        </table>
        <p class="small">A smooth frame is drawn within ${SMOOTH_MS} ms. A 60 Hz screen shows a new frame every 16.7 ms. Tested with ${esc(r.browser)}, graphics chip ${esc(r.gpu)}, graphics set to ${esc(QUALITY_LABEL[r.quality] || r.quality)}.</p>
      </div>
      <div class="card">
        <h2>Share the result</h2>
        <p class="small">Nothing was sent anywhere. To share the result, copy it.</p>
        <label for="speed-text" class="small">Result</label>
        <textarea id="speed-text" readonly rows="4">${esc(speedText(r))}</textarea>
        <div class="row"><button data-act="copySpeed">Copy result</button><span id="copy-msg" class="small" role="status" aria-live="polite"></span></div>
      </div>
      <div class="endnav"><span class="row">${low}<button data-act="speedTest">Test again</button></span><button class="primary" data-act="speedBack">Back to settings</button></div>`, { solid: true });
  }

  function copySpeed() {
    const ta = $("#speed-text");
    const m = $("#copy-msg");
    if (!ta) return;
    const done = (ok) => { if (m) m.textContent = ok ? "Copied." : "Couldn't copy. Select the text and copy it yourself."; };
    const fallback = () => {
      ta.focus();
      ta.select();
      let ok = false;
      try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
      done(ok);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(ta.value).then(() => done(true), fallback);
    else fallback();
  }

  // ================================================================ events
  function onClick(t) {
    if (!t && !(M && M.active)) return;
    if (M && M.active) {
      const miss = M.click(E.lastNdc);
      if (miss) toast(miss, "warn", 2500);
      return;
    }
    if (t.type === "pet") return petPet();
    if (t.type === "spot") {
      const s = spotById(t.id);
      if (s) inspectPanel(s);
      return;
    }
    if (t.type === "door") {
      const d = E.world.doors[t.id];
      if (!d) return;
      if (S.phase === "p2" && t.spot) {
        const s = spotById(t.spot);
        if (s && s.barrier && s.affects.includes(S.visitor) && !S.run.resolved[s.id]) {
          // Unfixed: the visitor hits the barrier. Fixed: note that the fix helped, then open the door.
          if (meet(s)) return;
        }
      }
      if (d.o.act) {
        d.o.act(API);
        return;
      }
      if (d.o.locked) {
        toast(typeof d.o.locked === "string" ? d.o.locked : "It's locked.", "warn", 3000);
        return;
      }
      d.set(!d.isOpen);
      if (d.o.onOpen && d.isOpen) d.o.onOpen(API);
      return;
    }
    if (t.type === "button" && AI.audio) AI.audio.button(t.x0 != null ? [(t.x0 + t.x1) / 2, (t.z0 + t.z1) / 2] : null);
    if (t.act) t.act(API);
    if (t.obj) objDone(t.obj);
  }

  function onHover(t) {
    let p = "";
    if (t) {
      if (t.type === "spot") {
        const s = spotById(t.id);
        p = inspected(s) ? `${s.name} (inspected)` : `Click to inspect: ${s.name}`;
      } else if (t.type === "door") {
        const d = E.world.doors[t.id];
        p = t.prompt || (d && d.isOpen ? "Click to close the door" : "Click to open the door");
      } else p = t.prompt || "";
    }
    $("#prompt").textContent = p;
    $("#crosshair").classList.toggle("hot", !!t);
  }

  function onZone(z) {
    if (z.id && z.id.startsWith("p_")) practiceCheck("zone", z.id);
    if (S.phase === "p2" && S.run && !S.run.done) {
      if (z.spot && z.who === S.visitor) meet(spotById(z.spot));
      if (z.obj && z.who === S.visitor) objDone(z.obj);
    }
    if (z.act) z.act(API, z);
  }

  function onKey(e) {
    if (!$("#panel").hidden) return;
    const c = e.code;
    if ((S.phase === "p1" || S.phase === "practice") && /^Digit[123]$/.test(c)) {
      const m = { Digit1: "walk", Digit2: "chair", Digit3: "lowvision" }[c];
      if (E.player.mode !== m) {
        E.setMode(m);
        toast(m === "chair" ? "Wheelchair: you're lower, wider, and stopped by ledges over ½ inch, steep slopes and narrow gaps." : m === "lowvision" ? "Low vision: blurry and low contrast. Dim light makes it worse." : "Walking.", "info", 4000);
      }
    }
    if (S.phase === "p2" && /^Digit[123]$/.test(c)) toast(`You're playing as ${AI.VISITORS[S.visitor].name}. The inspector modes are off in Phase 2.`, "info", 3000);
    if (c === AI.settings.keys.checklist && (S.phase === "p1" || S.phase === "practice")) checklistPanel();
    if (c === AI.settings.keys.help) helpPanel();
    if (c === AI.settings.keys.describe) describeAround();
    if (c === AI.settings.keys.skip && S.phase === "practice") ACTS.select();
    // Go home ends a visit, so the key asks for a second press (the button, being a deliberate click, doesn't)
    if (c === AI.settings.keys.giveup && S.phase === "p2" && S.run && !S.run.done) {
      const now = performance.now();
      if (now - goHomeAt < 3000) { goHomeAt = 0; ACTS.giveup(); }
      else { goHomeAt = now; toast(`Press ${keyOf("giveup")} again to go home and end this visit.`, "info", 3000); }
    }
  }
  let goHomeAt = 0;

  let lastYaw = null;
  setInterval(() => {
    if (S.phase === "practice" && S.practice && !E.paused) {
      const y = E.player.yaw;
      if (lastYaw != null) S.practice.look += Math.abs(y - lastYaw);
      lastYaw = y;
      if (S.practice.look > 1.2) practiceCheck("look");
    }
  }, 200);

  const ACTS = {
    title: () => showTitle(),
    continue: () => continueRun(),
    mode: (m) => { onKey({ code: "Digit" + (["walk", "chair", "lowvision"].indexOf(m) + 1) }); if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); },
    intro: () => showIntro(),
    introNext: () => AI.Intro && AI.Intro.next(),
    introSkip: () => AI.Intro && AI.Intro.skip(),
    slides: () => { S.slide = 0; showSlide(); },
    slideNext: () => { if (S.slide < AI.SLIDES.length - 1) { S.slide++; showSlide(); } else startPractice(); },
    slideBack: () => { if (S.slide) { S.slide--; showSlide(); } else showTitle(); },
    practice: () => startPractice(),
    keepPracticing: () => closePanel(),
    select: () => showSelect(),
    measureAuto: () => { if (M && M.active) M.auto(); },
    measureCancel: () => {
      const id = S.measuring;
      stopMeasuring();
      updateHUD();
      if (id) inspectPanel(spotById(id));
    },
    rewards: () => rewardsPanel(),
    adopt: () => { S.adopt = null; adoptPanel(); },
    petKind: (k) => { S.adopt.kind = k; adoptPanel(); const b = $(`#panel [data-act="petKind"][data-arg="${k}"]`); if (b) b.focus(); },
    petCoat: (c) => { S.adopt.coat = c; adoptPanel(); const b = $(`#panel [data-act="petCoat"][data-arg="${c}"]`); if (b) b.focus(); },
    adoptYes: () => adoptYes(),
    adoptCancel: () => { S.adopt = null; closePanel(); },
    brief: (id) => showBrief(id),
    startP1: (id) => startP1(id),
    closePanel: () => closePanel(),
    tool: (t) => chooseTool(t),
    answer: (a) => answer(a),
    fix: (id) => chooseFix(id),
    checklist: () => checklistPanel(),
    reopen: (id) => inspectPanel(spotById(id)),
    goto: (id) => gotoSpot(id),
    finishP1: () => { if (spotsOf().every(inspected)) showReport(); },
    report: () => showReport(),
    print: () => window.print(),
    p2intro: (who) => showP2Intro(who),
    startP2: (who) => startP2(who),
    choose: (i) => chooseOption(+i),
    giveup: () => { closePanel(true); endRun("fail", `${AI.VISITORS[S.visitor].name} gave up and went home ${S.loc.visitors[S.visitor].missSuffix}.`); },
    end: (i) => showEnd(+i),
    who: (arg) => { const [id, v] = arg.split("|"); S.who[id] = v; const y = $("#screen").scrollTop; showEnd(3); $("#screen").scrollTop = y; const b = $(`[data-act="who"][data-arg="${arg}"]`); if (b) b.focus({ preventScroll: true }); },
    sources: () => showSources(),
    help: () => helpPanel(),
    pause: () => pauseMenu(),
    settings: () => { if (!in3D()) S.settingsReturn = !$("#screen").hidden && S.phase === "wrap" ? "wrap" : S.phase === null && $("#screen .places") ? "select" : "title"; showSettings(); },
    settingsBack: () => { const r = S.settingsReturn || "title"; S.settingsReturn = null; if (r === "wrap") showEnd(S.end); else if (r === "select") showSelect(); else showTitle(); },
    resetSettings: () => { AI.resetSettings(); showSettings(); },
    speedTest: () => startSpeedTest(),
    stopSpeedTest: () => cancelSpeedTest(),
    speedBack: () => showSettings(),
    speedLow: () => { AI.setSetting("quality", "low"); showSettings(); const m = $("#speed-msg"); if (m) m.textContent = "Graphics set to Low. Choose Test this computer to check it."; const b = $('[data-act="speedTest"]'); if (b) b.focus({ preventScroll: true }); },
    copySpeed: () => copySpeed(),
    unstuck: () => goToStart(),
    restart: () => confirmRestart(),
    quit: () => confirmQuit(),
    rebind: (a) => rebind(a),
    rebindPad: (a) => rebindPad(a),
    restartYes: () => restartPhase(),
  };

  document.addEventListener("click", (e) => {
    const el = e.target.closest("[data-act]");
    if (!el || el.getAttribute("aria-disabled") === "true") return;
    const fn = ACTS[el.dataset.act];
    if (fn) {
      e.preventDefault();
      sfx("click");
      fn(el.dataset.arg, el);
    }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    // the same Esc press that freed the mouse already opened the pause menu
    if (S.pauseAt && performance.now() - S.pauseAt < 350) return;
    goBack();
  });
  document.addEventListener("mousemove", () => document.body.classList.remove("pad-nav"), { passive: true });
  // Leaving the tab pauses the game.
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && speedRun) cancelSpeedTest("The speed test stopped because the game's tab was hidden. Keep it in front and test again.");
    if (document.hidden) saveRun(true);
    if (document.hidden && in3D() && $("#panel").hidden) pauseMenu();
  });
  addEventListener("pagehide", () => saveRun(true));

  // ================================================================ start
  // Shown when the browser can't start 3D graphics.
  function noGraphics(err) {
    console.error(err);
    const sc = $("#screen");
    sc.className = "solid";
    sc.hidden = false;
    sc.innerHTML = `<div class="wrap"><div class="card"><h1 tabindex="-1">3D graphics couldn't start</h1>
      <p>This game needs WebGL, which lets a web page draw 3D scenes. Your browser or computer turned it off or doesn't support it.</p>
      <ul><li>Try an up-to-date Chrome, Edge, Firefox or Safari.</li>
      <li>In your browser's settings, turn on <strong>hardware acceleration</strong> (sometimes called "Use graphics acceleration when available"), then restart the browser.</li>
      <li>On a school computer, the IT department may have turned it off.</li></ul></div></div>`;
    $("#loading").hidden = true;
    sc.querySelector("h1").focus();
  }

  function init() {
    applyPageSettings();
    AI.onSetting(() => applyPageSettings());
    try {
      E = new AI.Engine($("#view"));
    } catch (err) {
      return noGraphics(err);
    }
    AI.engine = E;
    M = AI.Measure ? new AI.Measure(E) : null;
    E.on("pad", padMenu);
    E.on("frame", (dt) => {
      if (M) M.update(dt);
      updateCompass();
      if (S.phase === "p1" && !E.paused) saveRun();
    });
    if (AI.audio) AI.audio.onCaption(showCaption);
    E.on("contextlost", () => {
      const l = $("#loading");
      l.textContent = "The graphics card reset. Getting things back…";
      l.hidden = false;
    });
    E.on("contextrestored", () => {
      if (S.loc && (S.phase === "p1" || S.phase === "p2" || S.phase === "practice")) rebuildKeep();
      $("#loading").hidden = true;
    });
    S.finished = AI.progress ? AI.progress.finished : {};
    E.on("click", onClick);
    E.on("hover", onHover);
    E.on("zone", onZone);
    E.on("key", onKey);
    E.on("message", (text, key) => {
      toast(text, "warn", 4500, true);
      practiceCheck("message", key);
    });
    E.on("lock", (locked, released) => {
      updateHUD();
      // Esc frees the mouse: open the pause menu, like most games
      if (released && in3D() && $("#panel").hidden && !E.paused) pauseMenu();
    });
    E.on("mode", (m) => {
      updateHUD();
      practiceCheck("mode", m);
    });
    showTitle();
    $("#loading").hidden = true;
  }

  // Test hooks for automated playtests.
  AI.debug = { S, ACTS, get measure() { return M; }, startMeasure, scorePct, rewardsPanel, speedTest: (o) => startSpeedTest(o), speedResult: () => lastSpeed, speedRunning: () => !!speedRun, describeAround, meet, objDone, spotById, inspectPanel, points, spent, isFixed, startP1, startP2, showReport, showEnd, chooseFix, answer, chooseTool, onClick, toast };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
