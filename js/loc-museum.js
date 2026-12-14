"use strict";
/*
  Hillcrest Art Museum. The name, layout and every barrier in it are made up for the game.
*/
(function () {
  const AI = window.AI;
  const IN = AI.IN;
  const PI = Math.PI;
  const F = 0.9; // the museum's floor, up on its podium

  const DO_NOTHING = { id: "none", label: "Do nothing", cost: 0, works: false };
  const LEAVE_IT = { id: "none", label: "Leave it as it is", cost: 0, works: false };

  // ------------------------------------------------------------------ helpers
  function painting(W, x, y, z, w, h, rotY, seed, style) {
    W.paintingX(x, y, z, w, h, rotY, seed, style, { light: true });
  }

  // A small wall label beside a painting. Big and at eye level once the labels are fixed.
  function label(W, x, z, rotY, title, big) {
    const c = Math.cos(rotY), s = Math.sin(rotY);
    if (big) {
      // Large print, white on black, with its own small light so it reads in a dim gallery.
      const m = W.sign(x + s * 0.012, F + 1.45, z + c * 0.012, 0.46, 0.34, rotY, { bg: "#111111", fg: "#ffffff", lines: [{ text: title, size: 0.2, bold: true }, { text: "Oil on canvas", size: 0.15, bold: true }, { text: "Audio guide: 12", size: 0.15, bold: true }] }, { depth: 0.01 });
      m.material.emissive = new THREE.Color("#ffffff");
      m.material.emissiveMap = m.material.map;
      m.material.emissiveIntensity = 0.45;
    } else
      W.sign(x + s * 0.012, F + 1.02, z + c * 0.012, 0.13, 0.09, rotY, { bg: "#f6f4ef", fg: "#9a968e", lines: [{ text: title, size: 0.13, weight: "300" }, { text: "Oil on canvas, gift of a friend of the museum", size: 0.08, weight: "300" }, { text: "Audio guide stop 12", size: 0.08, weight: "300" }] }, { depth: 0.01 });
  }

  // A pedestrian signal head showing WALK or DON'T WALK.
  function pedHead(W, x, z, rotY) {
    W.box(x - 0.17, 2.3, z - 0.17, x + 0.17, 2.85, z + 0.17, "#1b1d20", { solid: false });
    const c = Math.cos(rotY), s = Math.sin(rotY);
    const opts = { backing: false };
    const walk = W.sign(x + s * 0.175, 2.575, z + c * 0.175, 0.3, 0.42, rotY, { bg: "#111", fg: "#f2f2f2", lines: [{ text: "WALK", size: 0.26, bold: true }] }, opts);
    const hand = W.sign(x + s * 0.175, 2.575, z + c * 0.175, 0.3, 0.42, rotY, { bg: "#111", fg: "#ff8a1c", lines: [{ text: "DON'T", size: 0.22, bold: true }, { text: "WALK", size: 0.22, bold: true }] }, opts);
    for (const m of [walk, hand]) {
      m.material.emissive = new THREE.Color("#ffffff");
      m.material.emissiveMap = m.material.map;
      m.material.emissiveIntensity = 0.6;
    }
    return { walk, hand };
  }

  // ------------------------------------------------------------------ the place
  AI.LOCATIONS.museum = {
    id: "museum",
    name: "Hillcrest Art Museum",
    where: "Art museum in a city park",
    blurb: "A grand old museum on a hill: a crosswalk, front steps, a marble hall, a painting gallery and a restroom.",
    lists: "CHEC-M and CHEC-LV",
    owner: "the museum",
    brief: "You're inspecting an art museum: the crosswalk out front, the grand front steps, the side entrance, the marble Sculpture Hall, the information desk, a gallery hallway, a painting gallery and a restroom. The museum, its layout and its barriers are made up for the game.",
    attract: { cx: 0, cz: -4, r: 32, lx: 0, lz: -14, h: 5.5, a0: PI / 2, span: 0.55 },
    start: {
      inspector: { x: 3.2, z: 19.4, yaw: 0.08 },
      maya: { x: 0, z: 23.6, yaw: 0 },
      rosa: { x: 0.6, z: 34.2, yaw: 0 },
    },

    build(W, fixes) {
      W.defaultArea = { hemi: 1.0, exposure: 1.0, sun: 1, lux: 15000 };
      const aps = fixes.msCross === "aps";

      // ---- ground, Gallery Drive and its sidewalks
      W.floor(-120, -120, 120, 18, 0, "grass", { thick: 0.5 });
      W.floor(-120, 35, 120, 90, 0, "grass", { thick: 0.5 });
      W.floor(-120, 22, 120, 32, -0.15, "asphalt");
      for (const [a, b] of [[-120, -1.45], [1.45, 120]]) {
        W.box(a, -0.15, 21.95, b, 0.016, 22.05, "curb", { solid: false });
        W.box(a, -0.15, 31.95, b, 0.016, 32.05, "curb", { solid: false });
      }
      for (let x = -118; x < 120; x += 6) W.paint(x, 26.95, x + 3, 27.05, -0.146, "#e3b322");
      for (let x = -1.6; x < 1.7; x += 0.8) W.paint(x, 22.2, x + 0.45, 31.8, -0.146, "#f2f2ee");
      W.paint(-1.9, 22.3, 1.9, 22.42, -0.146, "#f2f2ee");
      // near sidewalk with a curb ramp
      W.floor(-120, 18, -1.2, 22, 0.01, "sidewalk");
      W.floor(1.2, 18, 120, 22, 0.01, "sidewalk");
      W.floor(-1.2, 18, 1.2, 19.6, 0.01, "sidewalk");
      W.ramp(-1.2, 19.6, 1.2, 21.4, "z", 0.01, -0.14, "sidewalkNew");
      W.floor(-1.2, 21.4, 1.2, 22.0, -0.145, "tactile");
      W.box(-1.45, -0.15, 19.6, -1.2, 0.016, 22.0, "#d9d6cf", { solid: false });
      W.box(1.2, -0.15, 19.6, 1.45, 0.016, 22.0, "#d9d6cf", { solid: false });
      // far sidewalk with a curb ramp
      W.floor(-120, 32, -1.2, 35, 0.01, "sidewalk");
      W.floor(1.2, 32, 120, 35, 0.01, "sidewalk");
      W.floor(-1.2, 32, 1.2, 32.6, -0.145, "tactile");
      W.ramp(-1.2, 32.6, 1.2, 34.4, "z", -0.14, 0.01, "sidewalkNew");
      W.floor(-1.2, 34.4, 1.2, 35, 0.01, "sidewalk");
      W.box(-1.45, -0.15, 32, -1.2, 0.016, 34.4, "#d9d6cf", { solid: false });
      W.box(1.2, -0.15, 32, 1.45, 0.016, 34.4, "#d9d6cf", { solid: false });
      for (let x = -66; x <= 66; x += 11) W.treeX(x, 41 + ((x * 7) % 5), 1.3, 0, { lod: 1 });
      W.car(-5, 23.6, PI / 2, "#405a74", -0.15);
      W.car(14, 29.5, -PI / 2, "#c9c4ba", -0.15);

      // ---- crossing signals (silent unless the accessible signal is installed)
      const heads = [];
      for (const [x, z, rot, bz] of [[1.9, 21.65, PI, 0.12], [-1.9, 32.35, 0, -0.12]]) {
        W.cyl(x, 0.01, z, 0.06, 3.0, "#2a2d30", { seg: 10 });
        heads.push(pedHead(W, x, z, rot));
        // push button, facing the sidewalk
        W.box(x - 0.08, 0.95, z - bz * 0.6, x + 0.08, 1.2, z + bz * 0.6 - Math.sign(bz) * 0.0, "#d8c21a", { solid: false });
        if (aps) {
          W.box(x - 0.09, 1.3, z - 0.09, x + 0.09, 1.5, z + 0.09, "#1b1d20", { solid: false });
          W.sign(x, 1.85, z + bz * 0.85, 0.24, 0.3, bz > 0 ? 0 : PI, { bg: "#ffffff", fg: "#111", border: "#111", lines: [{ text: "PUSH", size: 0.2, bold: true }, { text: "for walk", size: 0.13 }, { text: "→", size: 0.22, bold: true }] });
        }
      }
      let cycle = 0;
      const showSignal = () => {
        const walk = cycle < 30;
        for (const h of heads) {
          h.walk.visible = walk;
          h.hand.visible = !walk;
        }
      };
      showSignal(); // so only one face is drawn from the very first frame
      W.tickers.push((dt) => {
        cycle = (cycle + dt) % 50;
        showSignal();
      });
      if (aps) {
        // On Rosa's visit the crosswalk spot already tells her about the new signal.
        W.zone(-2.4, 32, 2.4, 34.6, "apsFar", { act: (api) => { if (AI.audio) AI.audio.chirp([1.6, 33.3]); if (!(api.phase === "p2" && api.visitor === "rosa")) api.toast("The button chirps. A voice says: \"Walk sign is on to cross Gallery Drive.\"", "info", 4500); } });
        W.zone(-2.4, 19.4, 2.4, 22, "apsNear", { act: (api) => { if (AI.audio) AI.audio.chirp([1.6, 20.7]); if (!(api.phase === "p2" && api.visitor === "rosa")) api.toast("The button chirps. A voice says: \"Walk sign is on to cross Gallery Drive.\"", "info", 4500); } });
      }

      // ---- the plaza on top of the hill
      W.floor(-40, -8.5, 34, 18, 0.01, "pavers");
      // a compass inlaid in the paving, centered in front of the stairs (flat, a few millimeters high)
      W.ring(0, 0.0135, 5, 4.5, 4.7, "stoneLt");
      W.ring(0, 0.0135, 5, 3.7, 3.82, "brick");
      W.ring(0, 0.0135, 5, 0, 0.9, "brick");
      W.ring(0, 0.0145, 5, 0.9, 1.1, "stoneLt");
      W.pb(-0.12, 0.01, -1.4, 0.12, 0.0135, 11.4, "stoneLt", { shadow: false });
      W.pb(-5.4, 0.01, 4.9, 5.4, 0.0135, 5.1, "stoneLt", { shadow: false });
      for (const a of [PI / 4, -PI / 4]) W.pb(-3.6, 0.01, 4.93, 3.6, 0.0138, 5.07, "brick", { shadow: false, ry: a });
      W.box(-15, 0.01, 4.5, -11, 1.4, 7.5, "limestone");
      const knot = new THREE.TorusKnotGeometry(0.95, 0.3, 100, 12, 2, 3);
      knot.translate(-13, 2.75, 6);
      W.addGeom(knot, AI.mat("#7a5a32", { metal: 0.85, rough: 0.35 }), { worldUV: false });
      W.box(9.5, 0.01, 11.6, 16.5, 1.0, 12.4, "limestone");
      W.sign(13, 0.52, 12.42, 6.6, 0.8, 0, { bg: "#ece4d4", fg: "#2a2622", lines: [{ text: "HILLCREST ART MUSEUM", size: 0.42, bold: true }] }, { backing: false });
      for (const [x, z] of [[-30, 12], [-24, 4], [-30, -2], [26, 12], [30, 4], [29, -4], [-36, 6], [33, 14]]) W.treeX(x, z, 1.3, 0.01, { conifers: 0.12 });
      W.bench(-6, 10, 0, 0.01);
      W.bench(6, 10, 0, 0.01);
      for (const x of [-10, 10]) W.lampX(x, 16, 0.01, { h: 4.2 });
      W.person(-7.4, 4.2, 0.4, { shirt: "#8e44ad" });
      W.person(7.2, 2.4, -0.3, { shirt: "#e67e22", pants: "#34495e", hair: "#a0522d" });

      // ---- the building: a limestone shell up on a podium
      W.floor(-34, -40, 24, -8.5, F, "limestone", { thick: F + 0.2 });
      W.floor(-12, -8.5, 12, -6, F, "limestone", { thick: F + 0.2 });
      const front = [{ a0: -1.05, a1: 1.05, b0: F - 0.01, b1: F + 3.2 }];
      const hallWin = [[-8, -5], [-1.5, 1.5], [5, 8]];
      for (const [a, b] of hallWin) front.push({ a0: a, a1: b, b0: F + 4.2, b1: F + 9.0 });
      W.wall("x", -8.5, -34.2, 24.2, 0, F + 10, 0.4, ["paintGallery", "limestone"], front);
      W.wall("x", -40, -34.2, 24.2, 0, F + 10, 0.4, ["limestone", "paintGallery"]);
      W.wall("z", -34, -39.8, -8.7, 0, F + 10, 0.4, ["limestone", "paintGallery"]);
      W.wall("z", 24, -39.8, -8.7, 0, F + 10, 0.4, ["paintGallery", "limestone"], [W.hole(-14, 36 * IN, 2.13, F)]);
      W.box(-34.5, F + 10.2, -40.5, 24.5, F + 10.6, -8.0, "#cbbfa8", { solid: false });
      for (const [a, b] of hallWin) W.window("x", -8.29, a, b, F + 4.2, F + 9.0, 1, { frame: "#3a3530", glass: "glass" });
      // windows on the east wing, and matching ones on the west wing
      for (let x = 13.5; x < 23; x += 3) for (const y of [F + 1.2, F + 5.4]) { W.window("x", -8.29, x, x + 1.4, y, y + 2.6, 1, { frame: "#3a3530" }); W.windowTrim("x", -8.3, x, x + 1.4, y, y + 2.6, 1); }
      for (let x = -32.5; x < -10; x += 3) for (const y of [F + 1.2, F + 5.4]) { W.window("x", -8.29, x, x + 1.4, y, y + 2.6, 1, { frame: "#3a3530" }); W.windowTrim("x", -8.3, x, x + 1.4, y, y + 2.6, 1); }
      // a base course, a string course between the window rows, and a cornice under the roof
      W.band("x", -8.3, -34.2, -12, 0, 0.55, 0.1, 1, "stoneDk");
      W.band("x", -8.3, 12, 24.2, 0, 0.55, 0.1, 1, "stoneDk");
      W.band("x", -8.3, -34.2, -8.4, F + 4.5, F + 4.66, 0.08, 1, "stoneLt");
      W.band("x", -8.3, 8.4, 24.2, F + 4.5, F + 4.66, 0.08, 1, "stoneLt");
      W.cornice("x", -8.3, -34.2, -8.4, F + 10, 1);
      W.cornice("x", -8.3, 8.4, 24.2, F + 10, 1);
      W.cornice("z", 24.2, -39.8, -8.3, F + 10, 1);
      W.band("z", 24.2, -39.8, -8.3, F + 4.5, F + 4.66, 0.08, 1, "stoneLt");
      // portico: columns, beam and the inscription
      for (const x of [-7.2, -4.5, -1.8, 1.8, 4.5, 7.2]) { // a wider middle bay keeps the doors in the clear
        W.box(x - 0.6, F, -7.6, x + 0.6, F + 0.35, -6.4, "limestone");
        W.columnX(x, F + 0.35, -7.0, 0.45, 7.0, 0.4);
        W.box(x - 0.6, F + 7.35, -7.6, x + 0.6, F + 7.7, -6.4, "limestone", { solid: false });
      }
      W.box(-8.4, F + 7.7, -8.3, 8.4, F + 9.2, -6.2, "limestone", { solid: false });
      W.pediment(0, F + 9.2, -8.3, -6.2, 8.8, 2.6);
      W.band("x", -6.2, -8.5, 8.5, F + 7.62, F + 7.72, 0.14, 1, "stoneLt");
      W.sign(0, F + 8.45, -6.18, 14, 0.7, 0, { bg: "#d9cfbd", fg: "#5a5146", lines: [{ text: "DEDICATED TO ART AND FREE TO ALL", size: 0.55, bold: true }] }, { backing: false });
      // balustrades along the portico edge beside the stairs
      for (const [a, b] of [[-12, -8.4], [8.4, 12]]) {
        W.box(a, F, -6.2, b, F + 0.95, -6.0, "limestone");
        W.box(a, 0, -6.05, b, F, -6.0, "limestone", { solid: false });
        W.pb(a - 0.04, F + 0.95, -6.26, b + 0.04, F + 1.02, -5.94, "stoneLt", { shadow: false });
        W.pb(a - 0.04, F - 0.06, -6.26, b + 0.04, F + 0.1, -5.94, "stoneDk", { shadow: false });
      }
      // planting beds along the front of both wings, and low hedges between them and the portico
      W.flowerbedX(-33, -8.3, -24, -6.9, 0.01, { solid: false });
      W.flowerbedX(-21.5, -8.3, -13, -6.9, 0.01, { solid: false, colors: ["fWhite", "fPink", "fPurple", "fYellow"] });
      W.flowerbedX(13, -8.3, 21.5, -6.9, 0.01, { solid: false, colors: ["fWhite", "fPink", "fPurple", "fYellow"] });
      for (const x of [-11.3, 11.3, -9.6, 9.6]) W.urn(x, F + 1.02, -6.1, 0.95, "topiary");

      // ---- grand front stairs
      W.stairs(-8, -6, 8, -3.9, "z", -1, 0.01, F, 6, "limestone", { edge: AI.mat("#ffcf1a", { rough: 0.6 }), edgeW: 0.1 });
      W.box(-8.4, 0, -6.2, -8.0, F + 0.95, -3.9, "limestone");
      W.box(8.0, 0, -6.2, 8.4, F + 0.95, -3.9, "limestone");
      const ext = fixes.msRails === "extend";
      for (const x of [-7.7, -3.0, 3.0, 7.7]) {
        const pts = ext ? [[x, -3.6], [x, -3.9], [x, -6.0], [x, -6.3]] : [[x, -3.9], [x, -6.0]];
        const ys = ext ? [0.01, 0.01, F, F] : [0.01, F];
        W.railing(pts, ys, { h: 0.86, mat: AI.mat("#6b5a3a", { metal: 0.6, rough: 0.4 }) });
      }
      if (fixes.msStepsSign === "sign") {
        W.cyl(9.6, 0.01, -2.6, 0.05, 2.0, "#2d3033", { seg: 8 });
        W.sign(9.6, 1.75, -2.54, 1.1, 0.7, 0, { bg: "#1f5fa8", fg: "#ffffff", lines: [{ text: "♿ Accessible entrance", size: 0.17, bold: true }, { text: "East side →", size: 0.2, bold: true }] });
      }

      // ---- the sloped side walkway and the east entrance
      W.ramp(24.2, -11, 26.9, 7, "z", F, 0.01, "sidewalkNew");
      W.floor(24.0, -16.5, 26.9, -11, F, "sidewalkNew", { thick: F + 0.2 }); // starts right at the door, so there is no gap under it
      W.railing([[26.85, 7.2], [26.85, -11], [26.85, -16.4]], [0.01, F, F], { h: 0.95 });
      W.railing([[24.3, -16.45], [26.85, -16.45]], F, { h: 0.95 });
      W.box(24.6, F + 2.5, -15.2, 26.9, F + 2.7, -12.8, "#8d9399", { solid: false });
      W.sign(24.22, F + 2.45, -14, 1.6, 0.35, PI / 2, { bg: "#1f3d2d", fg: "#fff", lines: [{ text: "East Entrance", size: 0.55, bold: true }] }, { backing: false });
      W.door({ x: 24, z: -14, axis: "z", width: 36 * IN, t: 0.4, y: F, hinge: -1, swing: 1, glass: true, panel: "#8a8f94", frame: "#5c6166", handle: "pull", opener: true, name: "eastDoor" });
      let eastTimer = 0;
      const openEast = (api) => { api.E.world.doors.eastDoor.set(true); eastTimer = 7; };
      W.cyl(25.5, F, -12.75, 0.05, 1.0, "#5c6166", { seg: 10 });
      W.sign(25.5, F + 0.95, -12.69, 0.16, 0.16, 0, { bg: "#1f5fa8", fg: "#ffffff", lines: [{ text: "♿", size: 0.7 }] }, { depth: 0.04 });
      W.pick([25.3, F + 0.7, -12.95, 25.7, F + 1.2, -12.55], { type: "button", prompt: "Click the push button", act: openEast });
      W.cyl(22.7, F, -12.75, 0.05, 1.0, "#5c6166", { seg: 10 });
      W.sign(22.7, F + 0.95, -12.69, 0.16, 0.16, 0, { bg: "#1f5fa8", fg: "#ffffff", lines: [{ text: "♿", size: 0.7 }] }, { depth: 0.04 });
      W.pick([22.5, F + 0.7, -12.95, 22.9, F + 1.2, -12.55], { type: "button", prompt: "Click the push button", act: openEast });
      W.tickers.push((dt, E) => {
        const d = W.doors.eastDoor;
        if (!d || !d.isOpen || eastTimer <= 0) return;
        eastTimer -= dt;
        const P = E.player;
        if (eastTimer <= 0) {
          if (Math.abs(P.x - 24) < 0.9 && Math.abs(P.z + 14) < 0.8) eastTimer = 1.5;
          else d.set(false);
        }
      });

      // ---- Sculpture Hall
      const matte = fixes.msGlare === "shades";
      W.floor(-11.9, -29.9, 11.9, -8.7, F + 0.006, matte ? AI.mat("marbleCheck", { rough: 0.7 }) : "marbleCheck", { thick: 0.05, surf: "tile" });
      {
        // an inlaid border of dark marble with brass lines, and a round medallion under the chandelier
        const hy = F + 0.006, bx0 = -11.4, bx1 = 11.4, bz0 = -29.4, bz1 = -9.15, bw = 0.55;
        const dark = AI.mat("marbleDark", matte ? { rough: 0.7 } : {});
        W.box(bx0, hy, bz0, bx1, hy + 0.004, bz0 + bw, dark, { solid: false, shadow: false });
        W.box(bx0, hy, bz1 - bw, bx1, hy + 0.004, bz1, dark, { solid: false, shadow: false });
        W.box(bx0, hy, bz0 + bw, bx0 + bw, hy + 0.004, bz1 - bw, dark, { solid: false, shadow: false });
        W.box(bx1 - bw, hy, bz0 + bw, bx1, hy + 0.004, bz1 - bw, dark, { solid: false, shadow: false });
        for (const [x0, z0, x1, z1] of [[bx0, bz0, bx1, bz1], [bx0 + bw, bz0 + bw, bx1 - bw, bz1 - bw]]) {
          W.pb(x0, hy + 0.003, z0, x1, hy + 0.0055, z0 + 0.04, "gold", { metal: true, shadow: false });
          W.pb(x0, hy + 0.003, z1 - 0.04, x1, hy + 0.0055, z1, "gold", { metal: true, shadow: false });
          W.pb(x0, hy + 0.003, z0, x0 + 0.04, hy + 0.0055, z1, "gold", { metal: true, shadow: false });
          W.pb(x1 - 0.04, hy + 0.003, z0, x1, hy + 0.0055, z1, "gold", { metal: true, shadow: false });
        }
        W.medallionX(0, hy + 0.0045, -19, 2.4, matte ? AI.mat("medallion", { rough: 0.7 }) : "medallion");
      }
      W.wall("z", -12, -30, -8.5, F, F + 10, 0.3, ["paintGallery", "paintGallery"], [{ a0: -15, a1: -13.4, b0: F - 0.01, b1: F + 3.0 }]);
      W.wall("z", 12, -30, -8.5, F, F + 10, 0.3, ["paintGallery", "paintGallery"], [{ a0: -16, a1: -12, b0: F - 0.01, b1: F + 3.0 }]);
      W.wall("x", -30, -12, 12, F, F + 10, 0.3, ["paintGallery", "paintGallery"], [W.hole(0, 1.8, 3.0, F)]);
      W.box(-1.0, F, -30.12, 1.0, F + 3.0, -29.95, "#5b4a3a");
      W.sign(0, F + 3.6, -29.83, 3.2, 0.5, 0, { bg: "#2a2622", fg: "#efe6d6", lines: [{ text: "Galleries 200–236 · Closed for installation", size: 0.32 }] }, { backing: false });
      W.box(-12, F + 10, -30, 12, F + 10.2, -8.5, "#f4f1ea", { solid: false });
      W.box(-6, F + 9.97, -25, 6, F + 10, -13, AI.mat("#ffffff", { emissive: "#fff8ea", emissiveIntensity: 0.9 }), { solid: false, shadow: false });
      for (const [x, z] of [[-6, -14], [6, -14], [-6, -24], [6, -24], [0, -19]]) W.fixture(x, F + 10, z, { type: "can", intensity: 7, drop: 1.2, dist: 16 });
      if (matte) {
        for (const [a, b] of hallWin) W.box(a + 0.05, F + 4.25, -8.32, b - 0.05, F + 8.95, -8.3, AI.mat("#d9cdb5", { opacity: 0.88 }), { solid: false, shadow: false });
      } else {
        // sun patches on the polished floor
        for (const [a, b] of hallWin) W.box(a + 0.3, F + 0.012, -13.4, b + 0.8, F + 0.014, -9.0, AI.mat("#fff8e6", { emissive: "#fff1cc", emissiveIntensity: 1.7, opacity: 0.62 }), { solid: false, shadow: false });
      }
      W.area(-12, -30, 12, -8.5, { hemi: 1.25, exposure: 1.3, sun: 1, lux: 900, glare: matte ? 0 : 1 });
      // sculptures and benches
      for (const [x, z, k] of [[-7, -19, 0], [7, -19, 1], [-7, -26, 2], [7, -26, 3]]) {
        W.box(x - 0.6, F, z - 0.6, x + 0.6, F + 1.0, z + 0.6, "#d9d2c3");
        const m = AI.mat("#efebe3", { rough: 0.45 });
        let g;
        if (k === 0) g = new THREE.SphereGeometry(0.55, 24, 16);
        else if (k === 1) g = new THREE.TorusGeometry(0.5, 0.17, 16, 40);
        else if (k === 2) g = new THREE.CylinderGeometry(0.18, 0.38, 1.5, 16);
        else g = new THREE.IcosahedronGeometry(0.6, 0);
        g.translate(x, F + 1.0 + (k === 2 ? 0.75 : 0.62), z);
        W.addGeom(g, m, { worldUV: false });
      }
      W.bench(-3.5, -22.5, 0, F, { noBack: true, len: 2.0 });
      W.bench(3.5, -22.5, 0, F, { noBack: true, len: 2.0 });
      // hall dressing: paneled lining, pilasters, a crown molding, paintings, a chandelier, ropes and potted palms
      {
        const hx0 = -11.85, hx1 = 11.85, hz0 = -29.85, hz1 = -8.7, wh = 0.92;
        const gW = [[-15, -13.4]], gE = [[-16, -12]], gN = [[-1.05, 1.05]], gS = [[-1.0, 1.0]];
        W.wainscotX("z", hx0, hz0, hz1, F, wh, 1, "wainscotGreen", gW);
        W.wainscotX("z", hx1, hz0, hz1, F, wh, -1, "wainscotGreen", gE);
        W.wainscotX("x", hz0, hx0, hx1, F, wh, 1, "wainscotGreen", gS);
        W.wainscotX("x", hz1, hx0, hx1, F, wh, -1, "wainscotGreen", gN);
        W.band("z", hx0, hz0, hz1, F + wh, F + wh + 0.05, 0.07, 1, "stoneLt", { gaps: gW, shadow: false });
        W.band("z", hx1, hz0, hz1, F + wh, F + wh + 0.05, 0.07, -1, "stoneLt", { gaps: gE, shadow: false });
        W.band("x", hz0, hx0, hx1, F + wh, F + wh + 0.05, 0.07, 1, "stoneLt", { gaps: gS, shadow: false });
        W.band("x", hz1, hx0, hx1, F + wh, F + wh + 0.05, 0.07, -1, "stoneLt", { gaps: gN, shadow: false });
        W.crown(hx0, hz0, hx1, hz1, F + 10);
        W.baseboards(hx0, hz0, hx1, hz1, F, "stoneLt", { w: gW, e: gE, n: gS, s: gN }, 0.17);
        for (const z of [-10.3, -17.3, -21.5, -25.7]) W.pilaster("z", hx0, z, 1, F, F + 9.7);
        for (const z of [-10.3, -17.6, -21.5, -25.7]) W.pilaster("z", hx1, z, -1, F, F + 9.7);
        for (const x of [-6.5, -2.9, 2.9, 6.5]) W.pilaster("x", hz0, x, 1, F, F + 9.7);
        for (const x of [-9.8, -3.25, 3.25, 9.8]) W.pilaster("x", hz1, x, -1, F, F + 9.7);
        // framed paintings between the pilasters
        painting(W, hx0, F + 3.7, -19.4, 3.0, 2.1, PI / 2, 17, "landscape");
        painting(W, hx0, F + 3.7, -23.6, 3.0, 2.1, PI / 2, 5, "dabs");
        painting(W, hx0, F + 3.7, -27.7, 2.0, 2.1, PI / 2, 3, "portrait");
        painting(W, hx1, F + 3.7, -19.6, 3.0, 2.1, -PI / 2, 11, "sea");
        painting(W, hx1, F + 3.7, -23.6, 3.0, 2.1, -PI / 2, 13, "abstract");
        painting(W, hx1, F + 3.7, -27.7, 2.0, 2.1, -PI / 2, 21, "portrait");
        painting(W, -4.7, F + 3.7, hz0, 2.0, 2.1, 0, 9, "abstract");
        painting(W, 4.7, F + 3.7, hz0, 2.0, 2.1, 0, 23, "sea");
        // the doorway at the back: a molded frame
        W.band("x", hz0, -1.12, 1.12, F + 3.0, F + 3.22, 0.1, 1, "stoneLt", { shadow: false });
        W.band("x", hz0, -1.12, 1.12, F + 3.22, F + 3.34, 0.16, 1, "stone", { shadow: false });
        W.band("x", hz0, -1.12, -0.97, F, F + 3.0, 0.1, 1, "stoneLt", { shadow: false });
        W.band("x", hz0, 0.97, 1.12, F, F + 3.0, 0.1, 1, "stoneLt", { shadow: false });
        W.chandelier(0, F + 10, -19, 1.15);
        for (const [x, z] of [[-7, -19], [7, -19], [-7, -26], [7, -26]]) {
          W.pedestalTrim(x, F, z, 1.2, 1.0);
          W.roped(x - 1.55, z - 1.55, x + 1.55, z + 1.55, F);
        }
        W.cushion(-3.5, F, -22.5, 0, 2.0);
        W.cushion(3.5, F, -22.5, 0, 2.0);
        for (const [x, z] of [[-11.1, -9.5], [11.1, -9.5], [-11.1, -29.2], [11.1, -29.2], [-2.5, -29.3], [2.5, -29.3]]) W.pot(x, F, z, 1.3, "palm");
      }
      W.person(-2.4, -24.2, 2.6, { shirt: "#2e86c1", y: F });
      W.person(8.4, -15.4, -2.2, { shirt: "#c0392b", pants: "#2c3e50", hair: "#d4a373", y: F });

      // ---- information desk (42 inches high)
      W.box(-1.6, F, -14.6, 1.6, F + 1.04, -14.0, "woodDark");
      W.box(-1.7, F + 1.04, -14.7, 1.7, F + 1.07, -13.92, "#2b2622", { solid: false });
      W.box(-1.6, F + 0.75, -15.3, 1.6, F + 0.78, -14.6, "#2b2622", { solid: false });
      if (fixes.msDesk === "lower") {
        W.box(1.6, F, -14.6, 2.6, F + 0.83, -14.0, "woodDark");
        W.box(1.6, F + 0.83, -14.7, 2.7, F + 0.86, -13.92, "#2b2622", { solid: false });
      } else if (fixes.msDesk === "shelf") {
        W.box(1.6, F + 0.82, -14.55, 2.15, F + 0.85, -14.05, "#2b2622", { solid: false });
        W.box(1.6, F + 0.6, -14.55, 1.65, F + 0.82, -14.05, "#2b2622", { solid: false });
      }
      for (let i = 0; i < 3; i++) W.pb(-1.42 + i * 1.0, F + 0.14, -14.0, -0.58 + i * 1.0 + 0.1, F + 0.92, -13.97, "woodLt", { shadow: false });
      W.pb(-1.6, F, -14.0, 1.6, F + 0.1, -13.96, "brass", { metal: true, shadow: false });
      W.pot(1.25, F + 1.09, -14.35, 0.45, "flowers", "ceramic");
      for (let i = 0; i < 4; i++) W.box(-1.4 + i * 0.32, F + 1.07, -14.4, -1.15 + i * 0.32, F + 1.09, -14.1, i % 2 ? "#e8d8b0" : "#c9e0e8", { solid: false, shadow: false });
      W.person(0.3, -15.1, 0, { shirt: "#1f3d2d", pants: "#222", y: F });
      W.cyl(0, F + 3.2, -14.3, 0.01, 1.0, "#222", { solid: false, seg: 4 });
      W.sign(0, F + 3.0, -14.3, 1.6, 0.4, 0, { bg: "#1f3d2d", fg: "#fff", lines: [{ text: "Information", size: 0.5, bold: true }] });

      // ---- east corridor and the restroom
      W.floor(12, -16, 24, -12, F + 0.006, "tileFloor", { thick: 0.05 });
      W.wall("x", -16.1, 12.15, 24, F, F + 3.5, 0.2, ["tileWhite", "paintGallery"], [W.hole(17.3, 34 * IN, 2.13, F)]);
      W.wall("x", -11.9, 12.15, 24, F, F + 3.5, 0.2, ["paintGallery", "paintGallery"]);
      W.box(12, F + 3.5, -16.2, 24, F + 3.65, -11.8, "#f4f1ea", { solid: false });
      for (const x of [14.5, 18, 21.5]) W.fixture(x, F + 3.5, -14, { type: "panel", intensity: 6 });
      W.area(12, -16, 24, -12, { hemi: 0.45, exposure: 1.15, sun: 0.5, lux: 380 });
      W.sign(13.2, F + 2.3, -11.98, 1.6, 0.3, PI, { bg: "#1f3d2d", fg: "#fff", lines: [{ text: "Restrooms · Sculpture Hall →", size: 0.5, bold: true }] }, { backing: false });
      W.room(15, -20.6, 19.5, -16.2, { y: F, h: 3.0, wall: "tileWhite", outer: "paintGallery", floor: "tileFloor", ceil: "#ebe8e1", skip: ["s"], t: 0.15 });
      const rrOpener = fixes.msRrDoor === "opener";
      W.door({ x: 17.3, z: -16.1, axis: "x", width: 34 * IN, t: 0.2, y: F, hinge: -1, swing: -1, name: "rrDoor", panel: "doorWood", handle: "lever", kick: true, spot: "msRrDoor", opener: rrOpener });
      W.sign(18.2, F + 1.55, -15.99, 0.42, 0.42, PI, { bg: "#1f3d2d", fg: "#fff", lines: [{ text: "Restroom", size: 0.17, bold: true }, { text: "♿", size: 0.4 }] });
      if (rrOpener) {
        W.cyl(16.0, F, -15.3, 0.05, 1.0, "#5c6166", { seg: 10 });
        W.sign(16.0, F + 0.95, -15.24, 0.16, 0.16, 0, { bg: "#1f5fa8", fg: "#ffffff", lines: [{ text: "♿", size: 0.7 }] }, { depth: 0.04 });
        W.pick([15.8, F + 0.7, -15.5, 16.2, F + 1.2, -15.1], { type: "button", prompt: "Click the push button", act: (api) => { if (api.phase === "p2") api.meet("msRrDoor"); api.E.world.doors.rrDoor.set(true); } });
      }
      // toilet with grab bars on two walls, and a sink with knee space
      W.cyl(15.53, F, -19.95, 0.2, 0.42, "#f6f6f4", { seg: 16 });
      W.box(15.28, F + 0.42, -20.525, 15.78, F + 0.82, -20.3, "#f6f6f4");
      W.box(15.33, F + 0.42, -20.3, 15.73, F + 0.46, -19.75, "#ffffff", { solid: false });
      W.box(15.2, F + 0.84, -20.525, 16.45, F + 0.88, -20.465, "steel", { solid: false });
      W.box(15.075, F + 0.84, -20.4, 15.135, F + 0.88, -19.2, "steel", { solid: false });
      W.box(19.0, F + 29 * IN, -18.6, 19.425, F + 34 * IN, -18.0, "#f6f6f4");
      W.box(19.4, F + 1.1, -18.65, 19.42, F + 1.8, -17.95, AI.mat("#c8d6de", { rough: 0.05, metal: 0.9 }), { solid: false });
      W.fixture(17.3, F + 3.0, -18.4, { type: "panel", intensity: 6 });
      W.area(15, -20.6, 19.5, -16.2, { hemi: 0.5, exposure: 1.15, sun: 0.3, lux: 420 });

      // ---- gallery hallway (dim) with a display case sticking out
      const bright = fixes.msHall === "light";
      W.floor(-22, -15, -12, -13.4, F + 0.006, "woodDark", { thick: 0.05 });
      W.wall("x", -15.1, -21.9, -12.15, F, F + 3.5, 0.2, ["paintGallery", "paintDark"]);
      W.wall("x", -13.3, -21.9, -12.15, F, F + 3.5, 0.2, ["paintDark", "paintGallery"]);
      W.box(-22, F + 3.5, -15.2, -12, F + 3.65, -13.2, "#d9d5cc", { solid: false });
      for (const x of [-20, -17, -14]) W.fixture(x, F + 3.5, -14.2, { type: "can", intensity: bright ? 7 : 1.2, glowI: bright ? 1.4 : 0.35, drop: 0.6 });
      W.area(-22, -15, -12, -13.4, bright ? { hemi: 0.45, exposure: 1.1, sun: 0.3, lux: 350 } : { hemi: 0.12, exposure: 1.1, sun: 0.3, lux: 90 });
      W.band("x", -15.0, -21.9, -12.15, F, F + 0.14, 0.035, 1, "stoneDk", { shadow: false });
      W.band("x", -13.4, -21.9, -12.15, F, F + 0.14, 0.035, -1, "stoneDk", { shadow: false });
      const caseAt = fixes.msCase === "move" ? [-29.5, -25.86, -27, -25.02] : [-19.5, -15.0, -17, -14.16];
      const [cx0, cz0, cx1, cz1] = caseAt;
      W.box(cx0, F, cz0, cx1, F + 0.85, cz1, "woodDark", { name: "case" });
      W.box(cx0 + 0.04, F + 0.85, cz0 + 0.04, cx1 - 0.04, F + 1.25, cz1 - 0.04, "glass", { solid: false, name: "case_glass" });
      for (let i = 0; i < 3; i++) W.cyl(cx0 + 0.5 + i * 0.75, F + 0.85, (cz0 + cz1) / 2, 0.1, 0.22 + i * 0.05, ["#b5651d", "#2e6f8e", "#d4c19c"][i], { solid: false, name: "case_v" + i, rTop: 0.06 });

      // ---- painting gallery
      W.floor(-33.8, -25.9, -22.1, -8.7, F + 0.006, "parquet", { thick: 0.05, surf: "wood" });
      W.wall("x", -26, -34, -22, F, F + 5.5, 0.2, ["paintGallery", "paintGallery"]);
      W.wall("z", -22, -26, -8.5, F, F + 5.5, 0.2, ["paintGallery", "paintGallery"], [{ a0: -15, a1: -13.4, b0: F - 0.01, b1: F + 3.0 }]);
      W.box(-34, F + 5.5, -26, -22, F + 5.65, -8.5, "#f4f1ea", { solid: false });
      for (const [x, z] of [[-31, -12], [-25, -12], [-31, -20], [-25, -20], [-28, -16]]) W.fixture(x, F + 5.5, z, { type: "can", intensity: 3.2, drop: 1.0 });
      W.area(-34, -26, -22, -8.5, { hemi: 0.45, exposure: 1.3, sun: 0.3, lux: 150 });
      const big = fixes.msLabels === "reprint";
      painting(W, -33.8, F + 2.15, -17, 3.0, 2.0, PI / 2, 7, "landscape");
      label(W, -33.79, -15.15, PI / 2, "Evening on the River", big);
      painting(W, -33.8, F + 1.9, -22.6, 1.6, 1.2, PI / 2, 3, "portrait");
      label(W, -33.79, -21.4, PI / 2, "Portrait of a Woman", big);
      painting(W, -33.8, F + 1.9, -11.4, 1.8, 1.3, PI / 2, 11, "sea");
      label(W, -33.79, -10.1, PI / 2, "Boats at Dawn", big);
      painting(W, -30.5, F + 1.95, -25.88, 2.6, 1.7, 0, 5, "dabs");
      label(W, -28.8, -25.87, 0, "Garden Pond", big);
      painting(W, -25.3, F + 1.9, -25.88, 1.6, 1.2, 0, 9, "abstract");
      label(W, -24.1, -25.87, 0, "Composition No. 4", big);
      painting(W, -30, F + 1.9, -8.72, 2.0, 1.4, PI, 13, "abstract");
      label(W, -31.4, -8.71, PI, "Red and Blue", big);
      painting(W, -25.5, F + 1.9, -8.72, 1.5, 1.1, PI, 21, "portrait");
      label(W, -26.6, -8.71, PI, "The Artist's Father", big);
      painting(W, -22.12, F + 1.9, -21.5, 2.0, 1.4, -PI / 2, 17, "landscape");
      label(W, -22.11, -19.9, -PI / 2, "Hills in Autumn", big);
      painting(W, -22.12, F + 1.9, -10.6, 1.6, 1.2, -PI / 2, 23, "sea");
      label(W, -22.11, -11.8, -PI / 2, "Harbor", big);
      W.bench(-28.2, -17, PI / 2, F, { noBack: true, len: 2.2 });
      // gallery dressing: a rug, paneled lining, a crown molding, a cushion and corner palms
      {
        const gx0 = -33.8, gx1 = -22.1, gz0 = -25.9, gz1 = -8.7, wh = 0.88;
        W.rugX(-31.6, -22.2, -24.3, -11.8, F + 0.006, "rugRed");
        W.pb(-31.75, F + 0.003, -22.35, -24.15, F + 0.005, -22.2, "gold", { shadow: false });
        const gE = [[-15, -13.4]];
        W.wainscotX("z", gx0, gz0, gz1, F, wh, 1, "wainscot");
        W.wainscotX("z", gx1, gz0, gz1, F, wh, -1, "wainscot", gE);
        W.wainscotX("x", gz0, gx0, gx1, F, wh, 1, "wainscot");
        W.wainscotX("x", gz1, gx0, gx1, F, wh, -1, "wainscot");
        W.band("z", gx0, gz0, gz1, F + wh, F + wh + 0.05, 0.07, 1, "woodLt", { shadow: false });
        W.band("z", gx1, gz0, gz1, F + wh, F + wh + 0.05, 0.07, -1, "woodLt", { gaps: gE, shadow: false });
        W.band("x", gz0, gx0, gx1, F + wh, F + wh + 0.05, 0.07, 1, "woodLt", { shadow: false });
        W.band("x", gz1, gx0, gx1, F + wh, F + wh + 0.05, 0.07, -1, "woodLt", { shadow: false });
        W.crown(gx0, gz0, gx1, gz1, F + 5.5);
        W.baseboards(gx0, gz0, gx1, gz1, F, "woodDk", { e: gE }, 0.15);
        W.cushion(-28.2, F, -17, PI / 2, 2.2);
        W.pot(-33.0, F, -25.1, 1.3, "palm");
        W.pot(-22.9, F, -25.1, 1.3, "palm");
        W.pot(-33.0, F, -9.6, 1.1, "flowers");
        W.pot(-22.9, F, -9.6, 1.1, "flowers");
      }
      W.person(-23.0, -24.6, -0.7, { shirt: "#1f1f1f", pants: "#1f1f1f", y: F });
      W.person(-29.6, -12.2, PI / 2 + 0.2, { shirt: "#c49a6c", hair: "#e0c080", y: F });
      W.sign(-21.88, F + 3.25, -14.2, 1.4, 0.36, PI / 2, { bg: "#2a2622", fg: "#efe6d6", lines: [{ text: "European Paintings", size: 0.42 }] }, { backing: false });
      W.sign(-11.83, F + 3.45, -14.2, 2.0, 0.4, PI / 2, { bg: "#2a2622", fg: "#efe6d6", lines: [{ text: "← European Paintings", size: 0.42 }] }, { backing: false });

      // ---- front doors (propped open)
      W.door({ x: -0.5, z: -8.5, axis: "x", width: 0.9, t: 0.4, y: F, h: 3.1, hinge: -1, swing: -1, open: true, name: "frontL", panel: "#6b5235", frame: "#4a3a28", handle: "pull", handleMat: "#b08d57" });
      W.door({ x: 0.5, z: -8.5, axis: "x", width: 0.9, t: 0.4, y: F, h: 3.1, hinge: 1, swing: -1, open: true, name: "frontR", panel: "#6b5235", frame: "#4a3a28", handle: "pull", handleMat: "#b08d57" });

      // keep everyone on the grounds
      W.solid(-60, -1, -60, -59.5, 12, 36);
      W.solid(55, -1, -60, 55.5, 12, 36);
      W.solid(-60, -1, -60.5, 55.5, 12, -60);
      W.solid(-60, -1, 35, 55.5, 12, 35.5);
    },

    // ---------------------------------------------------------------- spots
    spots: [
      {
        id: "msCross",
        name: "Crosswalk signal",
        group: "Outside",
        pos: [1.9, 3.2, 21.65],
        hit: [1.6, 0.8, 21.3, 2.2, 2.9, 22.0],
        goto: [0.2, 19.0, -2.56, 0.12],
        see: "The crosswalk across Gallery Drive has a walk signal and a push button.",
        tool: "timer",
        reading: "30 seconds, silent",
        readingText: "The walk signal lasts 30 seconds, plenty of time for two lanes. But it makes no sound at all: no beeps, no voice, and the button doesn't vibrate.",
        checklist: [
          { id: "CHEC-LV #1", text: "The traffic signal provides at least 15 seconds for each lane of traffic an individual must cross, OR there is a pedestrian crossing zone that allows an individual time to cross traffic lanes." },
          { id: "CHEC-LV #2", text: "Auditory cues accompany traffic-crossing signals." },
        ],
        barrier: true,
        affects: ["rosa"],
        fixes: [
          { id: "aps", label: "Pay for an accessible signal that talks and vibrates", cost: 1500, works: true, smooth: { rosa: "The button chirps, and a voice tells you when the walk sign is on. You cross with confidence." } },
          { id: "report", label: "Report it to the city", cost: 0, works: false, note: "The city may add it, but probably not soon." },
          DO_NOTHING,
        ],
        zone: { rosa: [-1.6, 32, 1.6, 33.8] },
        encounter: {
          rosa: {
            title: "Is it safe to cross?",
            text: "Cars rush past. The signal makes no sound, and you can't see the little sign across the street.",
            options: [
              { label: "Listen to the traffic through a few light cycles", cost: 2 },
              { label: "Ask someone at the corner to tell you when to go", cost: 1, help: "crossing the street" },
            ],
          },
        },
        who: "city",
        whoWhy: "Traffic signals on public streets belong to the city. The museum could ask for one, or help pay for it.",
      },
      {
        id: "msStepsSign",
        name: "Bottom of the front steps",
        group: "Entrance",
        pos: [8.2, 1.6, -3.7],
        hit: [7.95, 0, -4.4, 8.6, 1.25, -3.6],
        goto: [6.4, -1.0, -0.56, -0.23],
        see: "The main entrance is at the top of six steps. Is there another way in?",
        tool: "look",
        reading: "No sign",
        readingText: "There's an accessible entrance around the east side, but nothing at the steps says so.",
        checklist: [{ id: "CHEC-M #7", text: "All entrances with stairs have signs posted to indicate location of nearest accessible entrance." }],
        barrier: true,
        affects: ["maya"],
        fixes: [
          { id: "sign", label: "Post a sign pointing to the accessible entrance", cost: 100, works: true, smooth: { maya: "A sign by the steps points to the accessible entrance on the east side. You head straight there." }, after: (api) => api.E.setBeacon([25.5, -14, F]) },
          DO_NOTHING,
        ],
        zone: { maya: [-8, -3.9, 8, -2.4] },
        encounter: {
          maya: {
            title: "Only steps",
            text: "The main entrance is up a flight of stairs, and nothing says where the accessible entrance is.",
            options: [
              { label: "Call up to a guard at the top of the steps", cost: 1, help: "finding the accessible entrance", do: (api) => { api.E.setBeacon([25.5, -14, F]); api.toast("The guard calls down: \"Around the right side, there's a ramp!\"", "info", 5000); } },
              { label: "Roll around the building looking for another way in", cost: 3, do: (api) => { api.E.teleport(25.5, 8.5, 0); api.E.setBeacon([25.5, -14, F]); api.toast("You roll all the way around the building and finally find a sloped walkway on the east side.", "info", 6000); } },
            ],
          },
        },
        who: "owner",
        whoWhy: "The museum controls its own entrances and signs.",
      },
      {
        id: "msRails",
        name: "Handrails on the front steps",
        group: "Entrance",
        pos: [3.0, 2.3, -3.7],
        hit: [2.8, 0.5, -6.1, 3.2, 1.95, -3.75],
        goto: [3.9, -0.6, 0.22, -0.17],
        see: "Handrails run up the middle and both sides of the front steps.",
        tool: "tape",
        reading: "0 inches past the steps",
        readingText: "The handrails stop right at the top and bottom steps. They should reach 12 inches past them.",
        measure: { a: [3.0, 0.88, -3.9], b: [3.0, 0.88, -3.9 + 12 * IN], label: "needs 12 in" },
        checklist: [{ id: "CHEC-LV #9", text: "Handrails are present on at least one side of stairs and ramps along the accessible route within 100 feet of the building AND extend 12 inches beyond the top and bottom riser or ramp segment." }],
        barrier: true,
        affects: ["rosa"],
        fixes: [
          { id: "extend", label: "Extend the handrails 12 inches", cost: 400, works: true, smooth: { rosa: "The handrail reaches out past the first step. You grab it before you start climbing." } },
          DO_NOTHING,
        ],
        zone: { rosa: [-8, -3.9, 8, -2.6] },
        encounter: {
          rosa: {
            title: "Where's the railing?",
            text: "You reach for the handrail, but it starts right at the first step. Your hand finds it too late, and you stumble.",
            options: [{ label: "Steady yourself and climb slowly", cost: 2 }],
          },
        },
        who: "owner",
        whoWhy: "The steps are part of the museum.",
      },
      {
        id: "msAutoDoor",
        name: "East entrance door",
        group: "Entrance",
        pos: [24.7, F + 1.6, -14],
        hit: [23.9, F, -15.1, 25.0, F + 2.4, -12.95],
        goto: [26.9, -14, PI / 2, -0.05],
        see: "The east entrance at the top of the sloped walkway.",
        tool: "look",
        reading: "Push button, flat sill",
        readingText: "A push-button opener stands on the latch side, clear of the door's swing. The threshold is flat.",
        tryIt: "press 2, then click the blue button.",
        checklist: [
          { id: "CHEC-M #16", text: "Threshold/doorsill is flat or no more than ¼ inch high." },
          { id: "CHEC-M #20", text: "The control button for the automatic door is on the latch side of the door (side with handle) OR is otherwise positioned so that the door may open without interference." },
        ],
        barrier: false,
        fixes: [{ id: "sliding", label: "Replace it with sliding doors anyway", cost: 4000, works: false }, LEAVE_IT],
        zone: { maya: [24.3, -15.4, 26.8, -12.6] },
        normal: { maya: "There is a push button right beside the door, on the latch side, and the sill is flat. Press the button, and the door swings open for you." },
        who: "owner",
        whoWhy: "The museum owns its doors.",
      },
      {
        id: "msGlare",
        name: "Sculpture Hall floor and windows",
        group: "Inside",
        pos: [0.45, F + 1.2, -11.2],
        hit: [-3, F - 0.05, -13, 3, F + 0.15, -9.6],
        goto: [3.5, -15.5, 2.78, -0.45],
        see: "Tall windows over the entrance light up the polished marble floor.",
        tool: "light",
        reading: "Glare: 2,000+ lux",
        readingText: "In the sun patches on the shiny floor, the light meter jumps past 2,000 lux. The windows have no shades, and the polished marble reflects the glare.",
        tryIt: "press 3 and look across the hall.",
        checklist: [{ id: "CHEC-LV #20", text: "The floor is covered in matte tile or carpet, AND windows are tinted or have window coverings such as blinds." }],
        barrier: true,
        affects: ["rosa"],
        fixes: [
          { id: "shades", label: "Add window shades and a matte floor finish", cost: 1800, works: true, smooth: { rosa: "The shades soften the sunlight, and the floor no longer shines. You see across the hall." } },
          { id: "film", label: "Put tinted film on the windows only", cost: 600, works: false, note: "Less glare from the windows, but the polished floor still shines." },
          DO_NOTHING,
        ],
        zone: { rosa: [-3, -11.8, 3, -9.2] },
        encounter: {
          rosa: {
            title: "Blinding glare",
            text: "Sunlight pours through the tall windows and bounces off the polished floor. Everything ahead turns into a white blur.",
            options: [
              { label: "Shade your eyes and wait for them to adjust", cost: 1 },
              { label: "Edge along the wall, away from the windows", cost: 2 },
            ],
          },
        },
        who: "owner",
        whoWhy: "Floors and windows are part of the museum building.",
      },
      {
        id: "msDesk",
        name: "Information desk",
        group: "Inside",
        pos: [0, F + 1.6, -14.3],
        hit: [-1.6, F, -14.6, 1.6, F + 1.1, -14.0],
        goto: [0, -11.2, 0, -0.25],
        see: "The information desk hands out maps and large-print guides.",
        tool: "tape",
        reading: "42 inches",
        readingText: "The counter is 42 inches high all the way across. There's no lower section and no shelf at the side.",
        measure: { a: [1.63, F, -13.95], b: [1.63, F + 1.07, -13.95], label: "42 in" },
        tryIt: "press 2 and roll up to the desk.",
        checklist: [{ id: "CHEC-M #34", text: "A portion of all counters measures no more than 36 inches from the floor OR there is space at the side for passing items to customers." }],
        barrier: true,
        affects: ["maya"],
        fixes: [
          { id: "shelf", label: "Add a fold-down shelf at the side", cost: 150, works: true, smooth: { maya: "Staff hand you a map across the low side shelf, face to face." } },
          { id: "lower", label: "Build a lower section of counter", cost: 1500, works: true, smooth: { maya: "You roll up to the low end of the counter and pick up a map." } },
          DO_NOTHING,
        ],
        zone: { maya: [-2.2, -13.9, 2.2, -12.6] },
        encounter: {
          maya: {
            title: "The counter is too high",
            text: "The desk comes up to your eyes. The staff member can't see you, and you can't reach the maps on top.",
            options: [
              { label: "Wave and call out until they notice you", cost: 1 },
              { label: "Ask another visitor to hand you a map", cost: 2, help: "getting a map at the desk" },
            ],
          },
        },
        who: "owner",
        whoWhy: "The desk is the museum's furniture.",
      },
      {
        id: "msHall",
        name: "Gallery hallway lighting",
        group: "Inside",
        pos: [-13.4, F + 2.9, -14.2],
        hit: [-14.5, F, -15, -12.2, F + 3.5, -13.4],
        goto: [-9.0, -14.2, PI / 2, 0.05],
        see: "A hallway with dark walls leads from the hall to the painting gallery.",
        tool: "light",
        reading: "90 lux",
        readingText: "Your light meter reads 90 lux in the hallway. Museums keep light low on paintings to protect them, but this is a hallway, not a gallery wall.",
        tryIt: "press 3 and walk in from the bright hall.",
        checklist: [{ id: "CHEC-LV #23", text: "The lighting level in a typical hallway is greater than 300 lux." }],
        barrier: true,
        affects: ["rosa"],
        fixes: [
          { id: "light", label: "Brighten the hallway lights (not the paintings)", cost: 300, works: true, smooth: { rosa: "The hallway is bright now, and you walk through easily." } },
          DO_NOTHING,
        ],
        zone: { rosa: [-13.6, -15, -12.2, -13.4] },
        encounter: {
          rosa: {
            title: "A dark hallway",
            text: "Coming from the bright hall, the gallery hallway looks almost black. You can't see the floor or the walls.",
            options: [
              { label: "Stop and let your eyes adjust", cost: 1 },
              { label: "Trail your hand along the wall", cost: 2 },
            ],
          },
        },
        who: "owner",
        whoWhy: "Lighting inside the museum is the museum's job.",
      },
      {
        id: "msCase",
        name: "Display case in the hallway",
        group: "Inside",
        pos: [-18.25, F + 1.6, -14.6],
        hit: [-19.5, F, -15, -17, F + 1.25, -14.16],
        goto: [-14.9, -13.9, PI / 2 - 0.21, -0.27],
        see: "A glass display case stands against one wall of the hallway.",
        tool: "tape",
        reading: "30 inches",
        readingText: "The case sticks out so far that only 30 inches of hallway are left beside it.",
        measure: { a: [-18.25, F + 0.03, -14.16], b: [-18.25, F + 0.03, -13.4], label: "30 in" },
        tryIt: "press 2 and try to roll past it.",
        checklist: [
          { id: "CHEC-M #28", text: "All public pathways (halls, aisles, etc.) and spaces within the facility are at least 36 inches wide." },
          { id: "CHEC-M #30", text: "Public spaces and pathways to access materials and services are clear and unobstructed by chairs, displays, or merchandise." },
        ],
        barrier: true,
        affects: ["maya"],
        fixes: [
          { id: "move", label: "Move the case into the gallery", cost: 0, works: true, smooth: { maya: "The hallway is clear. You roll straight through to the gallery." } },
          DO_NOTHING,
        ],
        zone: { maya: [-16.8, -15, -15.4, -13.4] },
        encounter: {
          maya: {
            title: "Too narrow",
            text: "A display case sticks out into the hallway. The gap beside it is too narrow for your wheelchair.",
            options: [
              { label: "Ask a guard to move the case", cost: 1, help: "getting past the display case", do: (api) => { api.E.world.remove("case"); api.toast("Two guards slide the case aside.", "info"); } },
              { label: "Go back and find a way around through other galleries", cost: 3, do: (api) => api.E.teleport(-24.4, -14.2, PI / 2) },
            ],
          },
        },
        who: "owner",
        whoWhy: "The museum decides where its display cases go. Moving one costs nothing.",
      },
      {
        id: "msLabels",
        name: "Painting labels",
        group: "Gallery",
        pos: [-33.6, F + 1.5, -15.15],
        hit: [-34, F + 0.8, -18.6, -33.7, F + 3.2, -14.9],
        goto: [-31.1, -16.0, PI / 2, -0.1],
        see: "Each painting has a small label beside it.",
        tool: "tape",
        reading: "40 in high, tiny print",
        readingText: "The labels are the size of an index card, in thin gray type, about 40 inches off the floor.",
        measure: { a: [-33.75, F, -14.95], b: [-33.75, F + 1.02, -14.95], label: "40 in" },
        tryIt: "press 3 and try to read a label.",
        checklist: [{ id: "CHEC-LV #17", text: "Signs inside the building are located at eye level (4.5–6 feet, or 54–72 inches) AND are written in a large, simple, bold font AND contain contrast (dark background with light text or light background with dark text)." }],
        barrier: true,
        affects: ["rosa"],
        fixes: [
          { id: "reprint", label: "Reprint the labels larger, at eye level", cost: 800, works: true, smooth: { rosa: "The label is big, bold and at eye level. You read it easily." } },
          { id: "guide", label: "Offer a large-print guide at the desk", cost: 150, works: false, note: "Helps, but the wall labels still don't meet the checklist." },
          DO_NOTHING,
        ],
        zone: { rosa: [-33.5, -18.6, -31.2, -14.6] },
        encounter: {
          rosa: {
            title: "Too small to read",
            text: "The label is tiny and low on the wall. Even bending close, you can't read the painting's name.",
            options: [
              { label: "Hold your phone's magnifier up to it", cost: 2 },
              { label: "Ask a guard to read it to you", cost: 1, help: "reading the label" },
            ],
          },
        },
        who: "owner",
        whoWhy: "The museum makes its own labels.",
      },
      {
        id: "msRrDoor",
        name: "Restroom door",
        group: "Restroom",
        pos: [17.3, F + 2.5, -15.7],
        hit: [16.8, F, -16.25, 17.8, F + 2.15, -15.95],
        goto: [17.3, -13.0, 0, -0.1],
        see: "The single-user restroom off the east hallway.",
        tool: "force",
        reading: "9 lb",
        readingText: "It takes about 9 pounds of force to pull the restroom door open. The doorway itself is a good 34 inches wide.",
        tryIt: "press 2, then click the door.",
        checklist: [{ id: "CHEC-M #37", text: "Entrance and stall doors can be opened in both directions using the strength of only 2 fingers (5 lbs of force or less) OR all doors needed to access the bathroom are automatic and open without interference." }],
        barrier: true,
        affects: ["maya"],
        fixes: [
          { id: "closer", label: "Adjust the door closer", cost: 150, works: true, smooth: { maya: "The restroom door is light now. You open it with one hand." } },
          { id: "opener", label: "Install a push-button opener", cost: 2000, works: true, smooth: { maya: "You press the button, and the restroom door swings open." } },
          DO_NOTHING,
        ],
        encounter: {
          maya: {
            title: "The door is too heavy",
            text: "The restroom door is so heavy that you can't pull it open and roll through at the same time.",
            options: [
              { label: "Pull with everything you've got", cost: 2, do: (api) => api.E.world.doors.rrDoor.set(true) },
              { label: "Wait for someone to hold it", cost: 1, help: "opening the restroom door", do: (api) => api.E.world.doors.rrDoor.set(true) },
            ],
          },
        },
        who: "owner",
        whoWhy: "The restroom is part of the museum.",
      },
      {
        id: "msGrab",
        name: "Toilet and grab bars",
        group: "Restroom",
        pos: [15.6, F + 1.7, -20.0],
        hit: [15.075, F + 0.4, -20.5, 16.4, F + 1.2, -19.45],
        goto: [18.4, -17.0, 0.8, -0.28],
        see: "The toilet in the restroom, with the walls beside and behind it.",
        tool: "look",
        reading: "Two grab bars",
        readingText: "There are grab bars on the side wall and the back wall, close to the toilet.",
        checklist: [{ id: "CHEC-M #42", text: "Grab bars are mounted on two sidewalls close to the toilet." }],
        barrier: false,
        fixes: [{ id: "redo", label: "Replace the grab bars anyway", cost: 300, works: false }, LEAVE_IT],
        zone: { maya: [15.9, -20.4, 17.0, -18.8] },
        normal: { maya: "Grab bars on two walls. You transfer to the toilet safely, on your own." },
        who: "owner",
        whoWhy: "The restroom is part of the museum.",
      },
    ],

    // ---------------------------------------------------------------- visitors
    visitors: {
      maya: {
        intro: "A friend is waiting for you in the museum's painting gallery. Your ride just dropped you off on Gallery Drive.",
        goal: "Get inside, pick up a map, meet your friend in the painting gallery, then use the restroom.",
        opening: "Your ride pulls away. The museum is across the plaza, up on the hill.",
        objectives: [
          { id: "inside", text: "Get inside the museum", zone: [-11.6, -29.6, 11.6, -9.0], y: F, at: [0, -9.6, F] },
          { id: "desk", text: "Get a map at the information desk", zone: [-2.2, -13.9, 2.2, -12.6], y: F, at: [0, -13.2, F] },
          { id: "gallery", text: "Meet your friend in the painting gallery", zone: [-33.6, -25.6, -22.4, -9.0], y: F, at: [-28, -16, F] },
          { id: "restroom", text: "Use the restroom off the east hallway", zone: [15.9, -20.4, 17.0, -18.8], y: F, at: [16.4, -19.4, F] },
        ],
        success: "Maya got in, met her friend in the gallery and used the restroom, all on her own.",
        successHelp: "Maya met her friend in the gallery and used the restroom, but needed help",
        missSuffix: "early",
      },
      rosa: {
        intro: "You're going to the museum to see a landscape painting you read about. You'll pick up a large-print guide inside.",
        goal: "Cross the street, go in the front entrance, get a guide, then find the painting and read its label.",
        opening: "You're on the far side of Gallery Drive. The museum is across the street and up the hill.",
        objectives: [
          { id: "cross", text: "Cross Gallery Drive", zone: [-6, 18, 6, 21.2], at: [0, 20] },
          { id: "enter", text: "Go up the front steps and inside", zone: [-3, -12, 3, -9], y: F, at: [0, -10, F] },
          { id: "desk", text: "Pick up a large-print guide at the information desk", zone: [-2.2, -13.9, 2.2, -12.6], y: F, at: [0, -13.2, F] },
          { id: "painting", text: "Find the big landscape painting and read its label", zone: [-33.5, -18.6, -31.2, -14.6], y: F, at: [-32.3, -16, F] },
        ],
        success: "Rosa crossed the street, found the landscape painting and read its label on her own.",
        successHelp: "Rosa found the landscape painting, but needed help",
        missSuffix: "early",
      },
    },

    law: {
      prompt: "The museum is free and supported by local taxes, and the crosswalk in front of it belongs to the city. Who has to fix what: the museum, the city, or both? Does a museum's duty change because its building is over 100 years old?",
      hint: "Laws to look up: ADA Title II and Title III, and the 2010 ADA Standards for Accessible Design. For crossing signals, search the U.S. Access Board's website for \"accessible pedestrian signals\". For old buildings, search ada.gov for \"historic properties\".",
      lawButton: "A law can require a fix, but a person or an agency still has to make it. Who would do the work here?",
    },
  };
})();
