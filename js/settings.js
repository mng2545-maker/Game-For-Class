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
    padLayout: "standard", // standard | swapAB | swapSticks | both
    keys: null, // filled in below
  };
  // Keyboard actions you can rebind in Settings. Arrow keys also move, unless you give one a job.
  const KEY_DEFAULTS = { forward: "KeyW", back: "KeyS", left: "KeyA", right: "KeyD", turnLeft: "KeyQ", turnRight: "KeyE", lookUp: "KeyR", lookDown: "KeyF", run: "ShiftLeft", checklist: "KeyC", help: "KeyH" };
  DEFAULTS.keys = KEY_DEFAULTS;
  AI.KEY_ACTIONS = [
    ["forward", "Move forward"], ["back", "Move back"], ["left", "Step left"], ["right", "Step right"],
    ["turnLeft", "Turn left"], ["turnRight", "Turn right"], ["lookUp", "Look up"], ["lookDown", "Look down"],
    ["run", "Move faster (hold)"], ["checklist", "Open the checklist"], ["help", "Show the controls"],
  ];
  // Keys the game already uses for something fixed.
  AI.RESERVED_KEYS = ["Escape", "Enter", "NumpadEnter", "Space", "Tab", "Digit1", "Digit2", "Digit3", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "MetaLeft", "MetaRight"];
  AI.keyName = (code) => {
    if (!code) return "none";
    if (/^Key[A-Z]$/.test(code)) return code.slice(3);
    if (/^Digit\d$/.test(code)) return code.slice(5);
    if (/^Numpad/.test(code)) return "Num " + code.slice(6);
    const names = { ShiftLeft: "Left Shift", ShiftRight: "Right Shift", ControlLeft: "Left Ctrl", ControlRight: "Right Ctrl", AltLeft: "Left Alt", AltRight: "Right Alt", Backquote: "`", Minus: "-", Equal: "=", BracketLeft: "[", BracketRight: "]", Backslash: "\\", Semicolon: ";", Quote: "'", Comma: ",", Period: ".", Slash: "/", CapsLock: "Caps Lock", Backspace: "Backspace" };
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
  AI.resetSettings = () => {
    Object.assign(settings, DEFAULTS);
    settings.keys = { ...KEY_DEFAULTS };
    write(KEY, settings);
    Object.keys(DEFAULTS).forEach((k) => listeners.forEach((fn) => fn(k, settings[k])));
  };
  AI.onSetting = (fn) => listeners.push(fn);

  // ---------------------------------------------------------------- progress
  const progress = read(PKEY) || { finished: {}, best: {} };
  progress.finished = progress.finished || {};
  progress.best = progress.best || {};
  AI.progress = progress;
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
