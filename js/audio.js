"use strict";
/*
  Sound, made in code with the Web Audio API (no sound files).
  Footsteps, wheelchair wheels, the white cane, doors, buttons, menu
  clicks, short music stings and background ambience. Sounds near you
  are panned left or right and get quieter with distance.
  Captions: sounds that tell you something also send a caption, which
  the game shows when captions are on.
*/
(function () {
  const AI = (window.AI = window.AI || {});
  const S = () => AI.settings || {};

  let ctx = null, master, sfxBus, ambBus, noiseBuf, brownBuf;
  const captionFns = [];
  const caption = (text, key) => captionFns.forEach((fn) => fn(text, key));

  function makeNoise(seconds, brown) {
    const len = Math.floor(ctx.sampleRate * seconds);
    const b = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = b.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (brown) {
        last = (last + 0.02 * w) / 1.02;
        d[i] = last * 3.5;
      } else d[i] = w;
    }
    return b;
  }

  function applyVolumes() {
    if (!ctx) return;
    const s = S();
    const t = ctx.currentTime;
    master.gain.setTargetAtTime(s.master ?? 0.8, t, 0.05);
    sfxBus.gain.setTargetAtTime(s.sfx ?? 1, t, 0.05);
    ambBus.gain.setTargetAtTime(s.ambience ?? 0.6, t, 0.05);
  }

  // Start sound on the first click or key press (browsers require a gesture).
  function unlock() {
    if (ctx) {
      if (ctx.state === "suspended" && !document.hidden) ctx.resume().catch(() => {});
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      ctx = new AC();
    } catch (e) {
      ctx = null;
      return;
    }
    master = ctx.createGain();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    master.connect(comp).connect(ctx.destination);
    sfxBus = ctx.createGain();
    ambBus = ctx.createGain();
    sfxBus.connect(master);
    ambBus.connect(master);
    noiseBuf = makeNoise(2, false);
    brownBuf = makeNoise(4, true);
    applyVolumes();
    buildAmbience();
    buildRolling();
  }
  ["pointerdown", "keydown", "touchstart"].forEach((ev) => window.addEventListener(ev, unlock, { capture: true, passive: true }));
  document.addEventListener("visibilitychange", () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend().catch(() => {});
    else ctx.resume().catch(() => {});
  });
  if (AI.onSetting) AI.onSetting(() => applyVolumes());

  // ---------------------------------------------------------------- building blocks
  // Where a sound at (x, z) sits for the listener: pan -1..1 and loudness 0..1.
  function place(pos) {
    const E = AI.engine;
    if (!pos || !E) return { pan: 0, gain: 1 };
    const P = E.player;
    const dx = pos[0] - P.x, dz = pos[1] - P.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.01) return { pan: 0, gain: 1 };
    // right vector for yaw: (cos, -sin)
    const right = (dx * Math.cos(P.yaw) - dz * Math.sin(P.yaw)) / d;
    return { pan: Math.max(-1, Math.min(1, right * 0.85)), gain: Math.max(0, 1 / (1 + d / 3.5) - (d > 40 ? 1 : 0)) };
  }

  function out(pos, vol = 1) {
    const g = ctx.createGain();
    const p = place(pos);
    g.gain.value = vol * p.gain;
    if (ctx.createStereoPanner) {
      const pn = ctx.createStereoPanner();
      pn.pan.value = p.pan;
      g.connect(pn).connect(sfxBus);
    } else g.connect(sfxBus);
    return g;
  }

  function tone(freq, start, dur, { type = "sine", vol = 0.2, to = null, attack = 0.005, dest = null } = {}) {
    const t = ctx.currentTime + start;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(dest || sfxBus);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  function noise(start, dur, { freq = 1000, q = 1, type = "bandpass", vol = 0.2, attack = 0.003, dest = null } = {}) {
    const t = ctx.currentTime + start;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(dest || sfxBus);
    src.start(t, Math.random() * 1.5);
    src.stop(t + dur + 0.02);
  }

  // ---------------------------------------------------------------- one-shot sounds
  const SURF = {
    hard: { freq: 1800, q: 1.4, vol: 0.09, dur: 0.07 },
    wood: { freq: 700, q: 2.2, vol: 0.12, dur: 0.09 },
    soft: { freq: 500, q: 0.8, vol: 0.05, dur: 0.1 },
    grass: { freq: 3200, q: 0.6, vol: 0.035, dur: 0.12 },
    gravel: { freq: 2600, q: 0.5, vol: 0.12, dur: 0.16 },
    tile: { freq: 2400, q: 1.8, vol: 0.09, dur: 0.06 },
  };

  const A = {
    unlock,
    get ready() { return !!ctx; },
    onCaption: (fn) => captionFns.push(fn),

    // menu and feedback sounds
    ui(kind) {
      if (!ctx) return;
      const d = { dest: sfxBus };
      switch (kind) {
        case "click": tone(880, 0, 0.06, { type: "triangle", vol: 0.06, ...d }); break;
        case "open": tone(520, 0, 0.09, { vol: 0.06, ...d }); tone(780, 0.05, 0.1, { vol: 0.05, ...d }); break;
        case "close": tone(700, 0, 0.08, { vol: 0.05, ...d }); tone(470, 0.05, 0.1, { vol: 0.045, ...d }); break;
        case "good": tone(660, 0, 0.14, { vol: 0.07, ...d }); tone(990, 0.08, 0.2, { vol: 0.07, ...d }); break;
        case "info": tone(740, 0, 0.16, { vol: 0.045, ...d }); break;
        case "warn": tone(220, 0, 0.18, { type: "triangle", vol: 0.09, ...d }); tone(185, 0.09, 0.2, { type: "triangle", vol: 0.08, ...d }); break;
        case "correct": tone(784, 0, 0.12, { vol: 0.08, ...d }); tone(1175, 0.09, 0.22, { vol: 0.08, ...d }); break;
        case "wrong": tone(330, 0, 0.14, { type: "square", vol: 0.035, ...d }); tone(262, 0.11, 0.22, { type: "square", vol: 0.035, ...d }); break;
        case "money": tone(1320, 0, 0.07, { type: "triangle", vol: 0.05, ...d }); tone(1760, 0.06, 0.12, { type: "triangle", vol: 0.05, ...d }); break;
        case "encounter": tone(294, 0, 0.35, { type: "triangle", vol: 0.09, ...d }); tone(277, 0.18, 0.5, { type: "triangle", vol: 0.08, ...d }); break;
        case "success": [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.35, { vol: 0.07, ...d })); break;
        case "fail": [392, 349, 294].forEach((f, i) => tone(f, i * 0.16, 0.4, { type: "triangle", vol: 0.07, ...d })); break;
        case "objective": tone(880, 0, 0.12, { vol: 0.06, ...d }); tone(1320, 0.1, 0.25, { vol: 0.06, ...d }); break;
      }
    },

    step(surface = "hard") {
      if (!ctx) return;
      const s = SURF[surface] || SURF.hard;
      noise(0, s.dur, { freq: s.freq * (0.9 + Math.random() * 0.2), q: s.q, vol: s.vol * (0.8 + Math.random() * 0.4) });
      if (surface === "wood" || surface === "hard") tone(90 + Math.random() * 20, 0, 0.06, { vol: 0.03 });
    },

    caneTap(surface = "hard") {
      if (!ctx) return;
      if (surface === "grass" || surface === "soft") return noise(0, 0.05, { freq: 2500, q: 0.7, vol: 0.02 });
      tone(2300 + Math.random() * 300, 0, 0.035, { type: "triangle", vol: 0.025 });
      noise(0, 0.03, { freq: 5000, q: 1, type: "highpass", vol: 0.03 });
    },

    door(open, pos) {
      if (!ctx) return;
      const o = out(pos, 1);
      if (open) {
        tone(1400, 0, 0.05, { type: "square", vol: 0.04, dest: o }); // latch
        noise(0.02, 0.35, { freq: 900, q: 6, vol: 0.03, dest: o }); // swing
      } else {
        noise(0, 0.2, { freq: 700, q: 4, vol: 0.025, dest: o });
        tone(120, 0.18, 0.12, { vol: 0.12, dest: o }); // thud
        tone(1200, 0.2, 0.04, { type: "square", vol: 0.035, dest: o });
      }
      caption(open ? "[Door opens]" : "[Door closes]", "door");
    },

    button(pos) {
      if (!ctx) return;
      const o = out(pos, 1);
      tone(1000, 0, 0.06, { type: "square", vol: 0.04, dest: o });
      caption("[Button clicks]", "button");
    },

    opener(pos) {
      if (!ctx) return;
      const o = out(pos, 1);
      tone(120, 0, 1.1, { type: "sawtooth", vol: 0.015, to: 150, attack: 0.15, dest: o });
      caption("[Automatic door opener hums]", "opener");
    },

    chirp(pos) {
      if (!ctx) return;
      const o = out(pos, 1);
      for (let i = 0; i < 3; i++) tone(2800, i * 0.12, 0.05, { vol: 0.06, to: 1800, dest: o });
      caption("[Crossing signal chirps: \"Walk sign is on\"]", "chirp");
    },

    // The elevator's arrival tone. A label (such as "3rd floor") is added to the caption.
    chime(label) {
      if (!ctx) return;
      tone(1319, 0, 0.6, { vol: 0.07 });
      tone(1047, 0.25, 0.9, { vol: 0.07 });
      caption(label ? `[Elevator chimes: ${label}]` : "[Elevator chimes]", "chime");
    },

    // A soft tone as the car passes a floor without stopping.
    elevatorPass(label) {
      if (!ctx) return;
      tone(880, 0, 0.28, { vol: 0.03 });
      caption(label ? `[Soft tone as the car passes the ${label}]` : "[Soft tone as the car passes a floor]", "elevpass");
    },

    // The steady hum of the motor while the car moves.
    hum(seconds = 3.5) {
      if (!ctx) return;
      const t = ctx.currentTime, end = t + seconds;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.05, t + 0.5);
      g.gain.setValueAtTime(0.05, Math.max(t + 0.6, end - 0.7));
      g.gain.exponentialRampToValueAtTime(0.0001, end);
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 170;
      const o = ctx.createOscillator();
      o.type = "sawtooth";
      o.frequency.setValueAtTime(48, t);
      o.frequency.linearRampToValueAtTime(58, t + 0.8);
      o.frequency.setValueAtTime(58, Math.max(t + 0.9, end - 0.8));
      o.frequency.linearRampToValueAtTime(46, end);
      o.connect(lp);
      const rumble = ctx.createBufferSource();
      rumble.buffer = brownBuf;
      rumble.loop = true;
      const rg = ctx.createGain();
      rg.gain.value = 0.35;
      rumble.connect(rg).connect(lp);
      lp.connect(g).connect(sfxBus);
      o.start(t);
      rumble.start(t);
      o.stop(end + 0.05);
      rumble.stop(end + 0.05);
      caption("[Elevator hums]", "hum");
    },

    bump() {
      if (!ctx) return;
      tone(85, 0, 0.12, { vol: 0.14 });
      noise(0, 0.08, { freq: 400, q: 1, vol: 0.06 });
    },

    seaLion(pos) {
      if (!ctx) return;
      const o = out(pos, 1.6);
      const n = 2 + Math.floor(Math.random() * 3);
      for (let i = 0; i < n; i++) {
        const t = i * 0.32;
        tone(360 + Math.random() * 60, t, 0.22, { type: "sawtooth", vol: 0.05, to: 240, attack: 0.02, dest: o });
        noise(t, 0.2, { freq: 700, q: 2, vol: 0.03, dest: o });
      }
      if (place(pos).gain > 0.08) caption("[Sea lions barking]", "sealion");
    },

    // ---------------------------------------------------------------- continuous
    setAmbience(kind) {
      if (!ctx || !amb) return;
      if (amb.kind === kind) return;
      amb.kind = kind;
      const t = ctx.currentTime;
      const lv = { outdoor: [0.09, 0.0, 0.05], indoor: [0.0, 0.05, 0.0], tunnel: [0.04, 0.07, 0.0], none: [0, 0, 0] }[kind] || [0, 0, 0];
      amb.traffic.gain.setTargetAtTime(lv[0], t, 0.6);
      amb.room.gain.setTargetAtTime(lv[1], t, 0.6);
      amb.wind.gain.setTargetAtTime(lv[2], t, 0.6);
    },

    // called every frame by the engine
    update(dt, E) {
      if (!ctx || ctx.state !== "running") return;
      // wheelchair wheels
      if (roll) {
        const P = E.player;
        const sp = E.paused || P.mode !== "chair" ? 0 : Math.min(1, Math.hypot(P.vx, P.vz) / 2.1);
        const gravel = E.surface === "gravel";
        const t = ctx.currentTime;
        roll.gain.gain.setTargetAtTime(sp * (gravel ? 0.16 : 0.07), t, 0.08);
        roll.filter.frequency.setTargetAtTime(gravel ? 2400 : 520 + sp * 300, t, 0.1);
        roll.filter.Q.value = gravel ? 0.5 : 0.9;
        if (gravel && sp > 0.1 && Math.random() < dt * 14) noise(0, 0.04, { freq: 3500 + Math.random() * 2000, q: 2, vol: 0.05 });
      }
      // birds outdoors
      if (amb && amb.kind === "outdoor" && !E.paused) {
        amb.birdT -= dt;
        if (amb.birdT <= 0) {
          amb.birdT = 3 + Math.random() * 7;
          const base = 2600 + Math.random() * 1800, n = 2 + Math.floor(Math.random() * 4);
          const g = ctx.createGain();
          g.gain.value = 0.5;
          if (ctx.createStereoPanner) {
            const pn = ctx.createStereoPanner();
            pn.pan.value = Math.random() * 1.6 - 0.8;
            g.connect(pn).connect(ambBus);
          } else g.connect(ambBus);
          for (let i = 0; i < n; i++) tone(base * (0.9 + Math.random() * 0.25), i * 0.13, 0.09, { vol: 0.05, to: base * 1.3, dest: g });
        }
      }
    },
  };

  let amb = null, roll = null;
  function loop(buf, freq, type, dest) {
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.value = 0;
    src.connect(f).connect(g).connect(dest);
    src.start();
    return { src, filter: f, gain: g };
  }
  function buildAmbience() {
    const traffic = loop(brownBuf, 320, "lowpass", ambBus);
    const room = loop(brownBuf, 180, "lowpass", ambBus);
    const wind = loop(noiseBuf, 600, "lowpass", ambBus);
    amb = { kind: null, traffic: traffic.gain, room: room.gain, wind: wind.gain, birdT: 2 };
    if (A._pendingAmb) A.setAmbience(A._pendingAmb);
  }
  function buildRolling() {
    const r = loop(noiseBuf, 600, "bandpass", sfxBus);
    roll = { gain: r.gain, filter: r.filter };
  }
  const setAmb = A.setAmbience;
  A.setAmbience = (kind) => {
    A._pendingAmb = kind;
    setAmb(kind);
  };

  AI.audio = A;
})();
