"use strict";
/*
  Player settings and saved progress. Both are kept in the browser
  (localStorage), so they're still there next time the game opens.
  If the browser blocks storage, the game still works; it just forgets.
*/
(function () {
  const AI = (window.AI = window.AI || {});
  const KEY = "accessInspector.settings.v1";
  const PKEY = "accessInspector.progress.v1";

  const DEFAULTS = {
    sensitivity: 1.0, // mouse and stick look speed, 0.3 to 2.5
    invertY: false,
    fov: 70, // field of view in degrees
    quality: "auto", // auto | low | medium | high
    headBob: true,
    reduceMotion: false, // shorter fades, no bobbing, no pulsing markers
    master: 0.8,
    sfx: 1.0,
    ambience: 0.6,
    captions: true,
    textSize: "normal", // normal | large | larger
    showFps: false,
    moveSpeed: 1,
    autoMeasure: false, // walking speed, 0.6 to 1.6 times the normal speed
    autoScale: 1, // the resolution Automatic graphics settled on last time (0.6 to 1), so it starts there
    padLayout: "standard", // standard | swapAB | swapSticks | both
    keys: null, // filled in below
  };
  // Keyboard actions you can rebind in Settings. Arrow keys also move, unless you give one a job.
  const KEY_DEFAULTS = { forward: "KeyW", back: "KeyS", left: "KeyA", right: "KeyD", turnLeft: "KeyZ", turnRight: "KeyX", lookUp: "KeyR", lookDown: "KeyF", run: "ShiftLeft", use: "KeyE", jump: "Space", checklist: "KeyC", help: "KeyH", describe: "KeyT", skip: "KeyP", giveup: "KeyG" };
  DEFAULTS.keys = KEY_DEFAULTS;
  // Controller buttons for each action, by their standard number (0 is A). Start and View always pause,
  // and the D-pad and left stick move through menus.
  const PAD_DEFAULTS = { use: 0, back: 1, checklist: 3, help: 2, modePrev: 4, modeNext: 5, describe: 12, jump: 7 };
  DEFAULTS.padButtons = PAD_DEFAULTS;
  AI.PAD_ACTIONS = [
    ["use", "Use things"], ["back", "Back"], ["checklist", "Open the checklist"], ["help", "Show the controls"],
    ["modePrev", "Previous mode"], ["modeNext", "Next mode"], ["describe", "Say what's around you"], ["jump", "Jump"],
  ];
  AI.PAD_NAMES = ["A", "B", "X", "Y", "LB", "RB", "LT", "RT", "View", "Start", "Left stick press", "Right stick press", "D-pad up", "D-pad down", "D-pad left", "D-pad right", "Home"];
  AI.PAD_RESERVED = [8, 9, 16];
  const PAD_MENU = ["use", "back"]; // these work in menus too, so they can't be on the D-pad
  const isDpad = (i) => i >= 12 && i <= 15;
  AI.KEY_ACTIONS = [
    ["forward", "Move forward"], ["back", "Move back"], ["left", "Step left"], ["right", "Step right"],
    ["turnLeft", "Turn left"], ["turnRight", "Turn right"], ["lookUp", "Look up"], ["lookDown", "Look down"],
    ["run", "Move faster (hold)"], ["use", "Use, inspect, open"], ["jump", "Jump"],
    ["checklist", "Open the checklist"], ["help", "Show the controls"], ["describe", "Say what's around you"],
    ["skip", "Skip the practice room"], ["giveup", "Go home and end a visit (press twice)"],
  ];
  // Keys the game already uses for something fixed.
  AI.RESERVED_KEYS = ["Escape", "Enter", "NumpadEnter", "Tab", "Digit1", "Digit2", "Digit3", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "MetaLeft", "MetaRight"];
  AI.keyName = (code) => {
    if (!code) return "none";
    if (/^Key[A-Z]$/.test(code)) return code.slice(3);
    if (/^Digit\d$/.test(code)) return code.slice(5);
    if (/^Numpad/.test(code)) return "Num " + code.slice(6);
    const names = { Space: "Space", ShiftLeft: "Left Shift", ShiftRight: "Right Shift", ControlLeft: "Left Ctrl", ControlRight: "Right Ctrl", AltLeft: "Left Alt", AltRight: "Right Alt", Backquote: "`", Minus: "-", Equal: "=", BracketLeft: "[", BracketRight: "]", Backslash: "\\", Semicolon: ";", Quote: "'", Comma: ",", Period: ".", Slash: "/", CapsLock: "Caps Lock", Backspace: "Backspace" };
    return names[code] || code;
  };

  const read = (k) => {
    try {
      return JSON.parse(localStorage.getItem(k) || "null");
    } catch (e) {
      return null;
    }
  };
  const write = (k, v) => {
    try {
      localStorage.setItem(k, JSON.stringify(v));
    } catch (e) {
      /* storage blocked: keep going without saving */
    }
  };

  const saved = read(KEY) || {};
  const settings = { ...DEFAULTS };
  for (const k of Object.keys(DEFAULTS)) if (saved[k] !== undefined && typeof saved[k] === typeof DEFAULTS[k]) settings[k] = saved[k];
  settings.keys = { ...KEY_DEFAULTS, ...(saved.keys && typeof saved.keys === "object" ? saved.keys : {}) };
  // Keys saved before E became "use" and Space became "jump": move the old Q/E turning to Z/X.
  if (saved.keys && typeof saved.keys === "object" && !("use" in saved.keys)) {
    if (settings.keys.turnLeft === "KeyQ") settings.keys.turnLeft = KEY_DEFAULTS.turnLeft;
    if (settings.keys.turnRight === "KeyE") settings.keys.turnRight = KEY_DEFAULTS.turnRight;
  }
  // No key may do two jobs: a later action that clashes gets its default, or no key if that's taken too.
  {
    const taken = new Set();
    for (const [a] of AI.KEY_ACTIONS) {
      let code = settings.keys[a];
      if (code && (taken.has(code) || AI.RESERVED_KEYS.includes(code))) code = !taken.has(KEY_DEFAULTS[a]) ? KEY_DEFAULTS[a] : null;
      settings.keys[a] = code;
      if (code) taken.add(code);
    }
  }
  settings.padButtons = { ...PAD_DEFAULTS };
  if (saved.padButtons && typeof saved.padButtons === "object")
    for (const a of Object.keys(PAD_DEFAULTS)) if (Number.isInteger(saved.padButtons[a]) && saved.padButtons[a] >= 0 && saved.padButtons[a] < 32) settings.padButtons[a] = saved.padButtons[a];
  // A button saved for another action before "jump" existed keeps that action; jump moves to a free one.
  if (Object.keys(settings.padButtons).some((a) => a !== "jump" && settings.padButtons[a] === settings.padButtons.jump))
    settings.padButtons.jump = [7, 6, 10, 11, 14, 15].find((i) => !Object.values(settings.padButtons).includes(i)) ?? 7;
  settings.moveSpeed = Math.min(1.6, Math.max(0.6, Number(settings.moveSpeed) || 1));
  settings.autoScale = Math.min(1, Math.max(0.6, Number(settings.autoScale) || 1));
  // The operating system's "reduce motion" choice is the default.
  if (saved.reduceMotion === undefined && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    settings.reduceMotion = true;
    settings.headBob = false;
  }

  const listeners = [];
  AI.settings = settings;
  AI.SETTINGS_DEFAULTS = DEFAULTS;
  AI.setSetting = (k, v) => {
    if (!(k in DEFAULTS)) return;
    settings[k] = v;
    write(KEY, settings);
    listeners.forEach((fn) => fn(k, v));
  };
  // Give an action a new key. If another action had that key, the two swap.
  AI.bindKey = (action, code) => {
    if (!(action in KEY_DEFAULTS) || AI.RESERVED_KEYS.includes(code)) return false;
    const keys = { ...settings.keys };
    const other = Object.keys(keys).find((a) => a !== action && keys[a] === code);
    if (other) keys[other] = keys[action];
    keys[action] = code;
    AI.setSetting("keys", keys);
    return other || true;
  };
  // Give a controller action a new button. If another action had it, the two swap.
  // Returns { ok, other } or { ok: false, why }.
  AI.bindPad = (action, i) => {
    if (!(action in PAD_DEFAULTS) || !Number.isInteger(i)) return { ok: false, why: "bad" };
    if (AI.PAD_RESERVED.includes(i)) return { ok: false, why: "reserved" };
    if (PAD_MENU.includes(action) && isDpad(i)) return { ok: false, why: "dpad" };
    const pb = { ...settings.padButtons };
    const other = Object.keys(pb).find((a) => a !== action && pb[a] === i);
    if (other && PAD_MENU.includes(other) && isDpad(pb[action])) return { ok: false, why: "swapToDpad", other };
    if (other) pb[other] = pb[action];
    pb[action] = i;
    AI.setSetting("padButtons", pb);
    return { ok: true, other };
  };
  AI.resetSettings = () => {
    Object.assign(settings, DEFAULTS);
    settings.keys = { ...KEY_DEFAULTS };
    settings.padButtons = { ...PAD_DEFAULTS };
    write(KEY, settings);
    Object.keys(DEFAULTS).forEach((k) => listeners.forEach((fn) => fn(k, settings[k])));
  };
  AI.onSetting = (fn) => listeners.push(fn);

  // ---------------------------------------------------------------- progress
  const progress = read(PKEY) || { finished: {}, best: {} };
  progress.finished = progress.finished || {};
  progress.best = progress.best || {};
  progress.rewards = progress.rewards && typeof progress.rewards === "object" ? progress.rewards : {};
  if (progress.pet && (typeof progress.pet !== "object" || !progress.pet.name)) delete progress.pet;
  progress.introSeen = progress.introSeen === true; // watched or skipped the CHEC 101 intro video
  AI.progress = progress;
  AI.setIntroSeen = (seen = true) => {
    progress.introSeen = !!seen;
    AI.saveProgress();
  };
  // Unlock every reward this score reaches. Returns the ones that are new.
  AI.grantRewards = (pct) => {
    const fresh = [];
    for (const t of (AI.TEXT && AI.TEXT.rewards) || []) if (pct >= t.pct && !progress.rewards[t.id]) { progress.rewards[t.id] = true; fresh.push(t.id); }
    if (fresh.length) AI.saveProgress();
    return fresh;
  };
  AI.setPet = (info) => {
    progress.pet = info ? { kind: info.kind === "cat" ? "cat" : "dog", coat: String(info.coat || ""), name: String(info.name || "").slice(0, 16) } : undefined;
    AI.saveProgress();
  };
  AI.saveProgress = () => write(PKEY, progress);
  // An unfinished inspection, so you can pick up where you left off.
  const RKEY = "accessInspector.run.v1";
  AI.saveRun = (run) => write(RKEY, run);
  AI.loadRun = () => {
    const r = read(RKEY);
    return r && r.v === 1 && r.loc && AI.LOCATIONS && AI.LOCATIONS[r.loc] ? r : null;
  };
  AI.clearRun = () => {
    try {
      localStorage.removeItem(RKEY);
    } catch (e) {
      /* storage blocked */
    }
  };

  AI.recordResult = (locId, points, maxPoints) => {
    progress.finished[locId] = true;
    const b = progress.best[locId];
    if (!b || points > b.points) progress.best[locId] = { points, max: maxPoints };
    AI.saveProgress();
  };
})();
