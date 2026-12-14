"use strict";
/*
  Riverbend Zoo. The name, layout and every barrier in it are made up for the game.
*/
(function () {
  const AI = window.AI;
  const IN = AI.IN;
  const PI = Math.PI;
  const T = 1.0; // the upper terrace
  const D = 1.6; // the sea lion overlook deck

  const DO_NOTHING = { id: "none", label: "Do nothing", cost: 0, works: false };
  const LEAVE_IT = { id: "none", label: "Leave it as it is", cost: 0, works: false };

  // ------------------------------------------------------------------ helpers
  // A sea lion built from a dozen small ovals, joined into one shape (so it costs one draw call, or none when it
  // just lies there). swim: head low in the water.
  function sealion(W, x, y, z, rot, swim) {
    const D = AI.decor, T = D.T, parts = [];
    const add = (px, py, pz, sx, sy, sz, color, rx = 0, ry = 0, rz = 0, seg = [10, 7]) => parts.push(D.paint(D.xf(T.sph(seg[0], seg[1]), px, py, pz, sx, sy, sz, rx, ry, rz), color));
    add(0, 0.3, 0, 0.3, 0.27, 0.78, "woodDk");
    add(0, 0.21, -0.72, 0.2, 0.17, 0.44, "woodDk");
    add(0, swim ? 0.4 : 0.58, 0.5, 0.17, swim ? 0.2 : 0.3, 0.22, "trunk", swim ? -0.9 : -0.35);
    add(0, swim ? 0.5 : 0.88, swim ? 0.9 : 0.68, 0.14, 0.13, 0.2, "trunk");
    add(0, swim ? 0.46 : 0.82, swim ? 1.12 : 0.9, 0.07, 0.065, 0.14, "trunk");
    add(0, swim ? 0.46 : 0.82, swim ? 1.26 : 1.03, 0.035, 0.03, 0.03, "black", 0, 0, 0, [6, 4]);
    for (const s of [-1, 1]) {
      add(s * 0.075, swim ? 0.56 : 0.94, swim ? 1.02 : 0.8, 0.022, 0.022, 0.022, "black", 0, 0, 0, [6, 4]);
      add(s * 0.34, 0.12, 0.38, 0.25, 0.04, 0.11, "blackSoft", 0, s * 0.5, s * -0.3);
      add(s * 0.15, 0.08, -1.05, 0.2, 0.035, 0.15, "blackSoft", 0, s * -0.4, 0);
    }
    const geo = D.mergeG(parts);
    const mat = AI.mat("palette", { rough: 0.3 });
    if (!swim) {
      geo.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot), new THREE.Vector3(1, 1, 1)));
      W.addGeom(geo, mat, { worldUV: false });
      return null;
    }
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.rotation.y = rot;
    mesh.castShadow = true;
    W.root.add(mesh);
    return mesh;
  }

  function rock(W, x, y, z, s, sy = 0.6, color) {
    W.rockX(x, y, z, s, sy, color && color !== "#7d7468" ? "#bdb2a2" : undefined);
  }

  // An iron fence with pickets, along x (axis "x") or z.
  function fence(W, axis, c, a0, a1, h = 1.8) {
    W.fenceX(axis, c, a0, a1, h);
  }

  function flowerBed(W, x0, z0, x1, z1, y = 0) {
    W.flowerbedX(x0, z0, x1, z1, y);
  }

  // ------------------------------------------------------------------ the place
  AI.LOCATIONS.zoo = {
    id: "zoo",
    name: "Riverbend Zoo",
    where: "Zoo in a city park",
    blurb: "A big outdoor zoo in a city park: a hill, a sea lion overlook, an underpass and a family restroom.",
    lists: "CHEC-M and CHEC-LV",
    owner: "the zoo",
    brief: "You're inspecting a zoo: the curb at the entrance, the map, the main path up the hill, the sea lion overlook, an underpass and the family restroom. Outdoor places need checking too, not just buildings. The zoo, its layout and its barriers are made up for the game.",
    attract: { cx: 0, cz: -12, r: 30, lx: 2, lz: -22, h: 6, a0: PI / 2, span: 0.6 },
    start: {
      inspector: { x: 0, z: 18.6, yaw: 0 },
      maya: { x: 0, z: 23.2, yaw: 0 },
      rosa: { x: -8, z: 18.4, yaw: 0.2 },
    },

    build(W, fixes) {
      W.defaultArea = { hemi: 1.0, exposure: 1.0, sun: 1, lux: 15000 };

      // ---- ground: the plaza level, the street, and the hill up to the terrace
      W.floor(-120, -120, 120, 16, 0, "grass", { thick: 0.5 });
      W.floor(-120, 35, 120, 90, 0, "grass", { thick: 0.5 });
      W.floor(-120, 20, 120, 32, -0.15, "asphalt");
      for (const [a, b] of [[-120, -1.45], [1.45, 120]]) {
        W.box(a, -0.15, 19.95, b, 0.016, 20.05, "curb", { solid: false });
        W.box(a, -0.15, 31.95, b, 0.016, 32.05, "curb", { solid: false });
      }
      for (let x = -118; x < 120; x += 6) W.paint(x, 25.95, x + 3, 26.05, -0.146, "#f2f2ee");
      for (let x = -1.6; x < 1.7; x += 0.8) W.paint(x, 20.2, x + 0.45, 31.8, -0.146, "#f2f2ee");
      W.floor(-120, 32, -1.2, 35, 0.01, "sidewalk");
      W.floor(1.2, 32, 120, 35, 0.01, "sidewalk");
      W.ramp(-1.2, 32.6, 1.2, 34.4, "z", -0.14, 0.01, "sidewalkNew");
      W.floor(-1.2, 34.4, 1.2, 35, 0.01, "sidewalk");
      for (let x = -60; x <= 60; x += 9) W.treeX(x + 3, 40 + ((x * 13) % 7), 1.25, 0, { lod: 1 });

      // the hill: grass slope up to the terrace, which has the sea lion pool cut into it
      W.ramp(-70, -26, 60, -16, "z", T, 0, "grass");
      W.floor(-70, -90, 14, -26, T, "grass", { thick: T + 0.5 });
      W.floor(14, -28, 32, -26, T, "grass", { thick: T + 0.5 });
      W.floor(14, -90, 32, -48, T, "grass", { thick: T + 0.5 });
      W.floor(32, -90, 60, -26, T, "grass", { thick: T + 0.5 });

      // ---- sidewalk along the street, with a curb ramp at the crosswalk
      W.floor(-60, 16, -1.2, 20, 0.01, "sidewalk");
      W.floor(1.2, 16, 60, 20, 0.01, "sidewalk");
      W.floor(-1.2, 16, 1.2, 17.6, 0.01, "sidewalk");
      W.ramp(-1.2, 17.6, 1.2, 19.4, "z", 0.01, -0.14, "sidewalkNew");
      W.floor(-1.2, 19.4, 1.2, 20.0, -0.145, "tactile");
      // painted curb edges beside the ramp
      W.box(-1.45, -0.15, 17.6, -1.2, 0.016, 20.0, "#d9d6cf", { solid: false });
      W.box(1.2, -0.15, 17.6, 1.45, 0.016, 20.0, "#d9d6cf", { solid: false });
      // the far side of the street gets one too
      W.floor(-1.2, 32, 1.2, 32.6, -0.145, "tactile");
      W.box(-1.45, -0.15, 32, -1.2, 0.016, 34.4, "#d9d6cf", { solid: false });
      W.box(1.2, -0.15, 32, 1.45, 0.016, 34.4, "#d9d6cf", { solid: false });

      // bus stop and drop-off
      W.cyl(-8.6, 0.01, 19.4, 0.04, 2.6, "#2d3033", { seg: 8 });
      W.sign(-8.6, 2.35, 19.46, 0.5, 0.5, PI, { bg: "#1b5fa8", fg: "#fff", lines: [{ text: "BUS", size: 0.34, bold: true }, { text: "Stop 90", size: 0.2 }] });
      W.bench(-11, 17.0, PI, 0.01);
      W.car(-5.2, 22.4, PI / 2, "#8c9aa6", -0.15);
      W.car(9, 22.4, PI / 2, "#7a2f2a", -0.15);

      // ---- entrance plaza
      W.floor(-22, -6, 22, 16, 0.01, "pavers");
      // a compass inlaid in the paving in front of the gate (flat, a few millimeters high)
      W.ring(0, 0.0135, 12.5, 3.2, 3.4, "stoneLt");
      W.ring(0, 0.0135, 12.5, 2.55, 2.65, "brick");
      W.ring(0, 0.0135, 12.5, 0, 0.6, "brick");
      W.ring(0, 0.0145, 12.5, 0.6, 0.78, "stoneLt");
      W.pb(-0.1, 0.01, 9.4, 0.1, 0.0135, 15.6, "stoneLt", { shadow: false });
      W.pb(-3.1, 0.01, 12.4, 3.1, 0.0135, 12.6, "stoneLt", { shadow: false });
      for (const a of [PI / 4, -PI / 4]) W.pb(-2.2, 0.01, 12.43, 2.2, 0.0138, 12.57, "brick", { shadow: false, ry: a, rx: 0 });
      // main gate: two stone piers and a beam with the name on it
      W.box(-7.2, 0.01, 7.3, -4.5, 5.0, 8.7, "ashlar");
      W.box(4.5, 0.01, 7.3, 7.2, 5.0, 8.7, "ashlar");
      W.box(-7.4, 4.1, 7.2, 7.4, 5.5, 8.8, "ashlar");
      W.box(-7.6, 5.5, 7.1, 7.6, 5.7, 8.9, "#8e8576", { solid: false });
      for (const sx of [-1, 1]) {
        const a = sx * 5.85, b = sx * 6.7;
        W.pb(Math.min(a - 1.5, a + 1.5), 0.01, 7.2, Math.max(a - 1.5, a + 1.5), 0.45, 8.8, "stoneDk"); // plinth
        W.pb(a - 1.5, 3.9, 7.2, a + 1.5, 4.1, 8.8, "stoneLt"); // string course under the beam
        W.flagpole(b, 5.7, 8.0, 3.4, sx < 0 ? "bannerGreen" : "bannerTeal", sx < 0 ? 0 : PI);
        W.banner(sx * 6.45, 3.95, 8.78, 0.6, 1.2, 0, sx < 0 ? "bannerGreen" : "bannerBlue", "bannerYellow");
        W.pot(sx * 3.4, 0.01, 9.6, 1.1, "topiary");
        W.pot(sx * 8.0, 0.01, 9.6, 1.1, "topiary");
      }
      W.sign(0, 4.8, 8.82, 8.4, 0.95, 0, { bg: "#1f3d2d", fg: "#f4efe2", lines: [{ text: "RIVERBEND ZOO", size: 0.56, bold: true }] }, { depth: 0.03 });
      W.sign(0, 4.8, 7.18, 6.0, 0.7, PI, { bg: "#1f3d2d", fg: "#f4efe2", lines: [{ text: "Thanks for visiting!", size: 0.5 }] }, { depth: 0.03 });
      for (const x of [-5.85, 5.85]) W.sign(x, 2.6, 8.72, 1.6, 0.6, 0, { bg: "#f4efe2", fg: "#1f3d2d", border: "#1f3d2d", lines: [{ text: "Free admission", size: 0.36, bold: true }] });
      fence(W, "x", 8, -22, -7.2);
      fence(W, "x", 8, 7.2, 22);
      fence(W, "z", -22, -16, 8);
      fence(W, "z", 22, -16, 8);
      flowerBed(W, -19, 10, -10, 13);
      flowerBed(W, 10, 10, 19, 13);
      flowerBed(W, -18, 1, -9, 4);
      // bronze animals on plinths in the beds, and a few penguins
      W.plinth(-14.5, 0.42, 11.5, 1.1, 0.55);
      W.elephant(-14.5, 0.97, 11.5, 0.2, 1.15);
      W.plinth(14.5, 0.42, 11.5, 1.1, 0.55);
      W.giraffe(14.5, 0.97, 11.5, -0.25, 1.0);
      W.penguin(-15.6, 0.42, 2.6, 0.5, 1.2);
      W.penguin(-14.6, 0.42, 3.0, -0.2, 1.0);
      W.penguin(-13.6, 0.42, 2.4, 0.9, 1.3);
      for (const [x, z] of [[-20.5, 14.2], [20.5, 14.2], [-14, -2.5], [14, -2.5], [-19, 5.5], [19, 5.5]]) W.treeX(x, z, 1.15, 0.01);
      for (const x of [-14, 14]) W.lampX(x, 15, 0.01, { h: 4.2 });
      W.bench(-12, 6.2, 0, 0.01);
      W.bench(12, 6.2, 0, 0.01);
      W.binX(-9.6, 6.0, 0.01, { rot: 1.57 });
      W.binX(9.6, 6.0, 0.01, { color: "bannerBlue", stripe: "cream", rot: -1.57 });
      // a teaching board by the penguin bed, and a pond on each lawn beside the plaza
      W.signPost(-11.2, 0.01, 0.4, 1.3, 0.5, 0, "woodDk");
      W.sign(-11.2, 0.01 + 0.95 + 0.25, 0.4, 1.3, 0.5, 0, { bg: "#f1ead6", fg: "#1f3d2d", border: "#1f3d2d", lines: [{ text: "Penguin Corner", size: 0.2, bold: true }, { text: "Made of bronze. They never need fish.", size: 0.1 }] }, { backing: false });
      W.pondX(-31, 3, 4.4, 0);
      W.pondX(31, -1, 3.6, 0);
      W.treeX(-27, 8.5, 1.2, 0, { kind: "maple" });
      W.treeX(27.5, 5, 1.1, 0, { kind: "oak" });

      // ---- the zoo map (low contrast unless fixed)
      for (const x of [4.75, 6.25]) W.cyl(x, 0.01, 2.0, 0.05, 2.15, "#4f5b4c", { seg: 8 });
      W.box(4.6, 2.12, 1.9, 6.4, 2.2, 2.2, "#4f5b4c", { solid: false });
      let mapTex;
      if (fixes.zoosign === "newsign")
        mapTex = { bg: "#0f3b2a", fg: "#ffffff", lines: [
          { text: "ZOO MAP", size: 0.17, bold: true },
          { text: "Sea lions: up the hill, then right", size: 0.1, bold: true },
          { text: "Restrooms: up the hill, then left,", size: 0.1, bold: true },
          { text: "through the underpass", size: 0.1, bold: true },
          { text: "You are here: Main Gate", size: 0.085, bold: true, color: "#ffd34d" },
        ] };
      else
        mapTex = { bg: "#c7d8b4", fg: fixes.zoosign === "darker" ? "#2f4426" : "#9db58a", lines: [
          { text: "Zoo Map", size: 0.075, weight: "300" },
          { text: "Sea Lions — up the hill, then to the right", size: 0.04, weight: "300" },
          { text: "Restrooms — up the hill, left, through the underpass", size: 0.04, weight: "300" },
          { text: "Snacks · Gift Shop · Railroad · Bird House · Big Cats", size: 0.04, weight: "300" },
          { text: "You are here: Main Gate", size: 0.04, weight: "300" },
        ] };
      W.sign(5.5, 1.55, 2.13, 1.5, 1.05, 0, mapTex, { depth: 0.06, backMat: "#4f5b4c" });

      // ---- inner plaza and the main path north
      W.floor(-2.5, -16, 2.5, -6, 0.01, "sidewalk");
      // the light pole in the middle of the path
      const poleAt = fixes.zoopole === "move" ? [3.3, -9] : [0.8, -9];
      W.lamp(poleAt[0], poleAt[1], 0.01, { h: 4.6, mat: "#a29f98", band: fixes.zoopole === "band" ? AI.mat("#ffd21f", { rough: 0.5 }) : null });
      if (fixes.zoopole === "band") W.cyl(poleAt[0], 1.6, poleAt[1], 0.1, 0.25, AI.mat("#ffd21f", { rough: 0.5 }), { seg: 10, solid: false });
      for (const z of [-7, -13]) {
        W.lampX(-3.4, z, 0, { h: 4.2 });
        W.shrubX(3.6, z + 1.2, 1.1);
        W.shrubX(-3.6, z - 1.8, 1.0);
      }
      W.treeX(-7, -10, 1.3);
      W.treeX(8.5, -11, 1.2);
      W.treeX(-11, -3, 1.1);
      // the steep part of the main path (1:10)
      W.ramp(-2.5, -26, 2.5, -16, "z", T + 0.01, 0.01, "sidewalk");
      W.ramp(-2.7, -26, -2.5, -16, "z", T + 0.09, 0.09, "curb");
      W.ramp(2.5, -26, 2.7, -16, "z", T + 0.09, 0.09, "curb");
      if (fixes.zooslope === "sign") {
        W.cyl(-2.9, 0, -15.6, 0.04, 1.9, "#2d3033", { seg: 8 });
        W.sign(-2.9, 1.7, -15.55, 0.8, 0.6, 0, { bg: "#ffd21f", fg: "#111", border: "#111", lines: [{ text: "STEEP HILL", size: 0.26, bold: true }, { text: "10% grade", size: 0.18 }] });
      }
      // the gentler path beside it (1:20), if built
      if (fixes.zooslope === "path") {
        W.ramp(4.5, -26, 6.5, -6, "z", T + 0.01, 0.01, "sidewalkNew");
        W.railing([[4.55, -6.3], [4.55, -26]], [0.01, T + 0.01], { h: 0.86 });
        W.railing([[6.45, -6.3], [6.45, -26]], [0.01, T + 0.01], { h: 0.86 });
        W.sign(5.5, 1.5, -5.9, 1.4, 0.4, 0, { bg: "#0f3b2a", fg: "#fff", lines: [{ text: "Gentle path to Sea Lions", size: 0.34, bold: true }] });
      }

      // ---- the terrace at the top of the hill
      W.floor(-10, -50, 14, -26, T + 0.01, "pavers");
      W.floor(14, -28, 32, -26, T + 0.01, "pavers");
      W.floor(14, -50, 32, -48, T + 0.01, "pavers");
      W.box(-10, T - 0.3, -26.15, -2.7, T + 0.04, -26, "limestone", { solid: false });
      W.box(2.7, T - 0.3, -26.15, fixes.zooslope === "path" ? 4.5 : 32, T + 0.04, -26, "limestone", { solid: false });
      if (fixes.zooslope === "path") W.box(6.5, T - 0.3, -26.15, 32, T + 0.04, -26, "limestone", { solid: false });
      for (const [x, z] of [[-6, -29], [4, -29], [-6, -48], [4, -48.5]]) {
        W.box(x - 0.9, T, z - 0.9, x + 0.9, T + 0.5, z + 0.9, "limestone");
        W.treeX(x, z, 1.05, T + 0.5);
      }
      W.bench(-1, -30.2, 0, T + 0.01);
      W.bench(-8.6, -40, PI / 2, T + 0.01);
      W.lampX(-0.5, -38, T + 0.01, { h: 4.2 });
      // snack stand
      W.box(-6, T, -46.5, -1.5, T + 2.4, -43.8, "paintSage");
      W.box(-6.3, T + 2.4, -47, -1.2, T + 2.55, -43.2, "#5a3a2a", { solid: false });
      for (let i = 0; i < 8; i++) W.box(-6.3 + i * 0.6375, T + 2.2, -43.6, -6.3 + (i + 1) * 0.6375, T + 2.42, -43.2, i % 2 ? "#ffffff" : "#c2302b", { solid: false });
      W.box(-5.6, T + 0.95, -43.85, -1.9, T + 1.0, -43.4, "woodDark", { solid: false });
      W.sign(-3.75, T + 2.85, -43.15, 2.2, 0.5, 0, { bg: "#c2302b", fg: "#fff", lines: [{ text: "SNACKS", size: 0.6, bold: true }] });
      W.person(-3.3, -43.1, PI, { shirt: "#2f6d8c", pants: "#3b3b3b", y: T + 0.01 });
      W.person(-5.0, -41.9, PI, { shirt: "#d0a03a", hair: "#7a5230", y: T + 0.01 });
      W.sign(4.2, T + 1.9, -31.2, 1.8, 0.5, 0, { bg: "#0f3b2a", fg: "#fff", lines: [{ text: "Sea Lions →", size: 0.5, bold: true }] });
      W.signPost(11.2, T + 0.01, -30.6, 1.5, 0.8, 0, "woodDk");
      W.sign(11.2, T + 0.01 + 0.95 + 0.4, -30.6, 1.5, 0.8, 0, { bg: "#f1ead6", fg: "#1f3d2d", border: "#1f3d2d", lines: [{ text: "Meet the Sea Lions", size: 0.17, bold: true }, { text: "They bark to talk to each other.", size: 0.09 }, { text: "Feeding talks: ask at the snack stand.", size: 0.09 }] }, { backing: false });
      W.cyl(4.2, T, -31.25, 0.05, 1.65, "#2d3033", { seg: 8 });
      W.sign(-7.6, T + 1.9, -31.2, 1.8, 0.5, 0, { bg: "#0f3b2a", fg: "#fff", lines: [{ text: "← Restrooms", size: 0.5, bold: true }] });
      W.cyl(-7.6, T, -31.25, 0.05, 1.65, "#2d3033", { seg: 8 });

      // ---- sea lion pool
      W.floor(14, -48, 32, -28, -0.6, "#2c5560", { thick: 0.4 });
      W.box(14, -0.6, -48, 14.3, T, -28, "ashlar");
      W.box(31.7, -0.6, -48, 32, T, -28, "ashlar");
      W.box(14, -0.6, -28.3, 32, T, -28, "ashlar");
      W.box(14, -0.6, -48, 32, T, -47.7, "ashlar");
      W.box(14.3, -0.6, -47.7, 31.7, 0.35, -28.3, AI.mat("water", { opacity: 0.82 }), { solid: false, shadow: false });
      W.box(31.7, T, -48, 34, 4.8, -28, "rockface");
      for (const [x, z, s, sy] of [[31, -31, 2.2, 1.6], [31, -38, 2.6, 1.9], [31, -45, 2.0, 1.4], [24, -38, 1.8, 0.55], [20, -44.5, 1.4, 0.45], [27.5, -30.5, 1.2, 0.5]])
        rock(W, x, 0.1, z, s, sy);
      // a waterfall down the rock backdrop between the big boulders, with reeds and boulders along the pool edge
      W.waterfallX(31.7, -34.3, 2.2, 4.55, 0.35);
      W.rockX(31.5, 2.0, -32.4, 0.75, 0.6);
      W.rockX(31.5, 2.9, -36.3, 0.85, 0.55);
      W.rockX(31.4, 1.2, -35.9, 0.6, 0.6);
      for (const [x, z] of [[15.6, -29.6], [15.6, -46.4], [20, -29.4], [29, -29.4], [29.5, -46.6]]) W.reeds(x, z, 0.3, 8, 0.5);
      rock(W, 33.5, 4.6, -33, 2.4, 0.8, "#6d6458");
      rock(W, 33.5, 4.6, -42, 2.6, 0.7, "#6d6458");
      for (const z of [-30, -36, -42, -47]) W.treeX(37, z, 1.4, T);
      sealion(W, 24, 0.65, -38, 0.6, false);
      sealion(W, 20.2, 0.5, -44.5, -1.2, false);
      const swimmers = [sealion(W, 22, 0.08, -33, 0, true), sealion(W, 26, 0.08, -42, 0, true)];
      let t = 0, bark = 4;
      W.tickers.push((dt) => {
        t += dt;
        // sea lions bark now and then; you hear them from the hill
        bark -= dt;
        if (bark <= 0) {
          bark = 9 + Math.random() * 10;
          if (AI.audio) AI.audio.seaLion([22.5, -38]);
        }
        swimmers.forEach((s, i) => {
          const a = t * (0.35 + i * 0.1) + i * 2.5;
          s.position.x = 22.5 + Math.cos(a) * (4.2 - i);
          s.position.z = -38 + Math.sin(a) * (6.5 - i * 1.5);
          s.position.y = 0.06 + Math.sin(t * 2.2 + i) * 0.05;
          s.rotation.y = -a;
        });
      });
      // a stone wall around the pool at terrace level
      W.box(13.7, T, -48, 14.0, T + 1.05, -42, "limestone");
      W.box(13.7, T, -34, 14.0, T + 1.05, -28, "limestone");
      W.box(14, T, -28.0, 32, T + 1.05, -27.7, "limestone");
      W.box(14, T, -48.3, 32, T + 1.05, -48.0, "limestone");

      // ---- overlook deck, with stairs and a ramp up to it
      W.box(8, T, -42, 14, D, -34, "wood");
      W.box(13.85, D, -42, 14.0, D + 1.05, -34, "glass");
      W.stairs(6.8, -38.5, 8.0, -35, "x", 1, T + 0.01, D, 4, "concrete", { edge: fixes.zoostairs === "strips" ? AI.mat("#ffd21f", { rough: 0.6 }) : null });
      if (fixes.zoostairs === "strips") W.paint(6.45, -38.5, 6.8, -35, T + 0.016, "#ffd21f");
      W.railing([[6.5, -35.05], [6.8, -35.05], [8.0, -35.05], [8.3, -35.05]], [T + 0.01, T + 0.01, D, D], { h: 0.86 });
      W.railing([[6.5, -38.45], [6.8, -38.45], [8.0, -38.45], [8.3, -38.45]], [T + 0.01, T + 0.01, D, D], { h: 0.86 });
      W.ramp(0.9, -42, 8.0, -40.4, "x", T + 0.01, D, "concrete");
      W.railing([[0.6, -40.5], [0.9, -40.5], [8.0, -40.5]], [T + 0.01, T + 0.01, D], { h: 0.86 });
      W.railing([[0.6, -41.9], [0.9, -41.9], [8.0, -41.9], [13.8, -41.9]], [T + 0.01, T + 0.01, D, D], { h: 0.86 });
      W.railing([[8.05, -34.05], [13.8, -34.05]], D, { h: 1.0 });
      W.railing([[8.05, -34.05], [8.05, -35.05]], D, { h: 1.0 });
      W.railing([[8.05, -38.45], [8.05, -40.5]], D, { h: 1.0 });
      W.sign(11, D + 2.3, -41.95, 3.0, 0.7, 0, { bg: "#0f3b2a", fg: "#ffffff", lines: [{ text: "SEA LION OVERLOOK", size: 0.38, bold: true }] }, { depth: 0.05 });
      for (const x of [9.6, 12.4]) W.cyl(x, D, -42.0, 0.06, 2.65, "#2d3033", { seg: 8 });
      W.person(12.6, -36.2, PI / 2, { shirt: "#7d3c98", y: D });
      W.person(12.7, -37.1, PI / 2 + 0.3, { shirt: "#2e86c1", pants: "#5d4037", hair: "#d4a373", y: D });

      // ---- the zoo railroad embankment and its underpass
      const lit = fixes.zoodark === "lights";
      W.box(-16, T, -70, -10, T + 3.2, -37, "limestone");
      W.box(-16, T, -33, -10, T + 3.2, -26.2, "limestone");
      W.box(-16, T + 2.6, -37, -10, T + 3.2, -33, "concrete");
      W.box(-15.6, T + 3.2, -70, -10.4, T + 3.32, -26.2, "gravel", { solid: false });
      for (const x of [-13.75, -12.25]) W.box(x - 0.04, T + 3.38, -70, x + 0.04, T + 3.5, -26.2, "steel", { solid: false });
      for (let z = -69.7; z < -26.4; z += 0.6) W.box(-14.4, T + 3.32, z, -11.6, T + 3.38, z + 0.22, "woodDark", { solid: false, shadow: false });
      W.floor(-16, -37, -10, -33, T + 0.016, lit ? "concrete" : "#4a4844");
      // inside faces of the underpass: they look dark from outside unless it's lit
      const liner = lit ? "#a9a49a" : "#33312e";
      W.box(-16, T, -37, -10, T + 2.6, -36.97, liner, { solid: false });
      W.box(-16, T, -33.03, -10, T + 2.6, -33, liner, { solid: false });
      W.box(-16, T + 2.57, -37, -10, T + 2.6, -33, liner, { solid: false, shadow: false });
      W.floor(-10, -36.5, -6, -33.5, T + 0.016, "concrete");
      W.fixture(-13, T + 2.6, -35, { type: "strip", on: lit, glowI: lit ? 1.4 : 0.05, intensity: lit ? 7 : 0, light: lit, drop: 0.4 });
      W.sign(-9.95, T + 2.95, -35, 2.4, 0.4, PI / 2, { bg: "#2d2a26", fg: "#e9e1cf", lines: [{ text: "ZOO RAILROAD", size: 0.55, bold: true }] }, { backing: false });
      W.area(-16.2, -37, -9.8, -33, lit ? { hemi: 0.55, exposure: 1.1, sun: 1, lux: 320, amb: "tunnel" } : { hemi: 0.1, exposure: 1.2, sun: 1, lux: 35, amb: "tunnel" });
      // a hedge along the hilltop west of the railroad, so the path goes through the underpass
      W.hedgeX(-60, -27.4, -16, -26.6, 1.2, T);

      // ---- west side: the gravel path and the restroom building
      W.floor(-17.5, -36.5, -16, -33.5, T + 0.016, "concrete");
      if (fixes.zoogravel === "pave") W.floor(-24.4, -36.5, -17.5, -33.5, T + 0.016, "sidewalkNew");
      else if (fixes.zoogravel === "stabilize") W.floor(-24.4, -36.5, -17.5, -33.5, T + 0.016, AI.mat("gravel", { tint: "#d9c7a0", rough: 0.8 }));
      else W.floor(-24.4, -36.5, -17.5, -33.5, T + 0.016, "gravel", { kind: "gravel" });
      W.box(-24.4, T, -36.62, -17.5, T + 0.06, -36.5, "#6d5a45", { solid: false });
      W.box(-24.4, T, -33.5, -17.5, T + 0.06, -33.38, "#6d5a45", { solid: false });
      W.floor(-26, -37, -24.4, -33, T + 0.016, "concrete");
      for (const [x, z] of [[-20, -30], [-22, -41], [-40, -30], [-42, -44], [-30, -46], [-19, -48], [-48, -36]]) W.treeX(x, z, 1.25, T);
      W.lampX(-21, -32.6, T, { h: 4 });

      // restroom building
      W.room(-36, -40, -26, -30, {
        y: T, h: 3.0, wall: "tileWhite", outer: "brickTan", floor: "tileFloor", ceil: "#ebe8e1",
        holes: { e: [W.hole(-31.5, 34 * IN, 2.13, T), W.hole(-35, 34 * IN, 2.13, T), W.hole(-38.5, 34 * IN, 2.13, T)] },
      });
      W.box(-36.4, T + 3.16, -40.4, -25.6, T + 3.3, -29.6, "#55595c", { solid: false });
      W.wall("x", -33.2, -36, -26.1, T, T + 3.0, 0.12, "tileWhite");
      W.wall("x", -36.8, -36, -26.1, T, T + 3.0, 0.12, "tileWhite");
      W.wall("z", -30.2, -36.74, -33.26, T, T + 3.0, 0.12, "tileWhite");
      const closed = "This restroom is closed for cleaning. The sign points to the family restroom.";
      W.door({ x: -26, z: -31.5, axis: "z", width: 34 * IN, y: T, hinge: -1, swing: -1, name: "rrWomen", panel: "#6f7f8e", handle: "lever", locked: closed });
      W.door({ x: -26, z: -38.5, axis: "z", width: 34 * IN, y: T, hinge: 1, swing: -1, name: "rrMen", panel: "#6f7f8e", handle: "lever", locked: closed });
      W.door({ x: -26, z: -35, axis: "z", width: 34 * IN, y: T, hinge: 1, swing: -1, name: "rrFamily", panel: "#2f6d8c", handle: "lever", kick: true });
      const rrSign = (z, text) => W.sign(-25.88, T + 1.55, z, 0.42, 0.42, PI / 2, { bg: "#1f3d2d", fg: "#fff", lines: [{ text, size: 0.2, bold: true }] });
      rrSign(-32.35, "Women");
      rrSign(-35.85, "Family");
      rrSign(-39.35, "Men");
      W.sign(-25.88, T + 2.55, -35, 2.0, 0.34, PI / 2, { bg: "#1f3d2d", fg: "#fff", lines: [{ text: "RESTROOMS", size: 0.6, bold: true }] });
      // family restroom fixtures
      W.cyl(-29.72, T, -33.73, 0.2, 0.42, "#f6f6f4", { seg: 16 });
      W.box(-30.14, T + 0.42, -33.98, -29.9, T + 0.82, -33.48, "#f6f6f4");
      W.box(-29.92, T + 0.42, -33.93, -29.45, T + 0.46, -33.53, "#ffffff", { solid: false });
      W.box(-30.14, T + 0.84, -34.4, -30.08, T + 0.88, -33.3, "steel", { solid: false });
      if (fixes.zoograb === "bar") W.box(-30.05, T + 0.84, -33.26, -28.95, T + 0.88, -33.2, "steel", { solid: false });
      W.box(-28.6, T + 29 * IN, -36.74, -27.9, T + 34 * IN, -36.3, "#f6f6f4");
      W.box(-28.6, T + 1.1, -36.74, -27.9, T + 1.8, -36.72, AI.mat("#c8d6de", { rough: 0.05, metal: 0.9 }), { solid: false });
      W.box(-30.14, T + 0.85, -36.5, -30.0, T + 1.5, -35.6, "#d9d4c7", { solid: false });
      W.box(-27.1, T + 0.95, -36.74, -26.7, T + 1.25, -36.6, "#c9ced3", { solid: false });
      W.fixture(-28.2, T + 3.0, -35, { type: "panel", intensity: 6 });
      W.area(-30.2, -36.8, -26.1, -33.2, { hemi: 0.5, exposure: 1.15, sun: 0.4, lux: 420 });

      // ---- people around
      W.person(-3.2, 5.4, 0.3, { shirt: "#2f5d3a", pants: "#3e4a3a" });
      W.person(-8.8, -2.2, -0.6, { shirt: "#e07b39", hair: "#1c1c1c" });
      W.person(-8.2, -2.6, -0.9, { shirt: "#5b8bd9", pants: "#4b3b2f", hair: "#8a5a2b" });
      W.person(9.5, -31.5, -0.8, { shirt: "#b03a2e", y: T + 0.01 });

      // ---- picnic spot beside the snack stand's terrace, and tufts of tall grass
      W.picnic(8.6, -45.6, T + 0.01, 0, true);
      W.picnic(12.0, -46.6, T + 0.01, 0.5, false);
      W.binX(5.8, -45.6, T + 0.01, { rot: 1.57 });
      W.binX(-0.3, -43.4, T + 0.01, { color: "bannerBlue", rot: 0 });
      for (const sx of [-1, 1]) W.tufts(sx * 2.7, -15.6, sx * 4.3, -6.3, 12, 0.01, { s: 1.1 });
      for (let b = -25; b < -16; b += 1.3) {
        const hy = (T * (-16 - (b + 0.65))) / 10 + 0.02;
        W.tufts(-44, b, -4.5, b + 1.3, 5, hy);
        W.tufts(4.5, b, 44, b + 1.3, 5, hy);
      }
      W.tufts(22.5, -14, 40, 14, 40, 0);
      W.tufts(-40, -14, -22.5, 14, 40, 0);

      // keep everyone inside the grounds
      W.solid(-60, -1, -80, -59.5, 8, 36);
      W.solid(55, -1, -80, 55.5, 8, 36);
      W.solid(-60, -1, -80.5, 55.5, 8, -80);
      W.solid(-60, -1, 35, 55.5, 8, 35.5);
    },

    // ---------------------------------------------------------------- spots
    spots: [
      {
        id: "zoocurb",
        name: "Curb ramp at the crosswalk",
        group: "Entrance",
        pos: [0, 0.6, 18.8],
        hit: [-1.2, -0.16, 17.6, 1.2, 0.1, 20.0],
        goto: [0, 22.4, 0, -0.42],
        see: "The curb ramp where the crosswalk meets the sidewalk in front of the zoo.",
        tool: "tape",
        reading: "No lip",
        readingText: "The ramp's bottom edge is flush with the street: no lip at all. A bright yellow strip of bumps marks the bottom.",
        tryIt: "press 2 and roll up it from the street.",
        checklist: [
          { id: "CHEC-M #5", text: "All curb cuts measure no more than ¼ inch rise onto sidewalk and street." },
          { id: "CHEC-LV #3", text: "At least one curb, curb cut, or related structure is denoted by contrast (i.e., light paint on dark pavement), AND there are contrasting tactile cues at any curb cuts." },
        ],
        barrier: false,
        fixes: [{ id: "redo", label: "Rebuild the curb ramp anyway", cost: 3000, works: false }, LEAVE_IT],
        zone: [-1.2, 17.6, 1.2, 20.0],
        normal: { maya: "The curb ramp meets the street with no lip. You roll right up onto the sidewalk.", rosa: "Your feet and cane find the bumpy yellow strip, so you know exactly where the street ends." },
        who: "city",
        whoWhy: "The curb ramp is part of the public street and sidewalk, which the city builds and maintains.",
      },
      {
        id: "zoosign",
        name: "Zoo map sign",
        group: "Entrance",
        pos: [5.5, 2.45, 2.1],
        hit: [4.7, 1.0, 1.9, 6.3, 2.1, 2.2],
        goto: [5.5, 5.0, 0, -0.08],
        see: "The map just inside the gate shows where everything is.",
        tool: "look",
        reading: "Small, pale letters",
        readingText: "The letters are thin and about half an inch tall, pale green on light green. There's almost no contrast.",
        tryIt: "press 3 and try to read the map with low vision.",
        checklist: [{ id: "CHEC-LV #7", text: "Signs outside the building are written in large, simple, bold font AND contain contrast (light background with dark text or dark background with light text)." }],
        barrier: true,
        affects: ["rosa"],
        fixes: [
          { id: "newsign", label: "Replace it with a large-print, high-contrast map", cost: 600, works: true, smooth: { rosa: "The new map has big white letters on dark green. You read it from a few steps away." } },
          { id: "darker", label: "Repaint the letters darker", cost: 150, works: false, note: "Better contrast, but the letters are still tiny." },
          DO_NOTHING,
        ],
        zone: { rosa: [4.0, 0.6, 7.0, 3.6] },
        encounter: {
          rosa: {
            title: "You can't read the map",
            text: "You lean in close, but the pale little letters blur into the background. You can't tell where the sea lions are.",
            options: [
              { label: "Ask the staff member at the gate for directions", cost: 1, help: "reading the zoo map" },
              { label: "Hold your phone's magnifier up to every line", cost: 2 },
            ],
          },
        },
        who: "owner",
        whoWhy: "The map is the zoo's own sign, inside its gate.",
      },
      {
        id: "zoopole",
        name: "Light pole on the main path",
        group: "Main path",
        pos: [0.8, 2.3, -9],
        hit: [0.5, 0.01, -9.3, 1.1, 4.7, -8.7],
        goto: [0.8, -5.6, 0, 0],
        see: "A light pole stands in the middle of the main path.",
        tool: "look",
        reading: "Gray on gray",
        readingText: "The pole is painted pale gray, almost the same color as the gray path around it. Nothing marks it.",
        tryIt: "press 3 and walk toward it.",
        checklist: [{ id: "CHEC-LV #26", text: "Poles in the accessible pathway outside the building are denoted by high contrast between the pole and the wall/ground." }],
        barrier: true,
        affects: ["rosa"],
        fixes: [
          { id: "band", label: "Paint a bright yellow band on the pole", cost: 50, works: true, smooth: { rosa: "A bright yellow band on the light pole catches your eye, and you step around it." } },
          { id: "move", label: "Move the pole to the edge of the path", cost: 1200, works: true, smooth: { rosa: "The middle of the path is clear now. You walk straight ahead." } },
          DO_NOTHING,
        ],
        zone: { rosa: [-1.2, -9.7, 2.6, -8.3] },
        encounter: {
          rosa: {
            title: "Ow",
            text: "The gray pole disappears against the gray path. Your cane misses it, and you walk right into it.",
            options: [{ label: "Rub your forehead and keep going", cost: 2 }],
          },
        },
        who: "owner",
        whoWhy: "The path and its lights are inside the zoo, so the zoo is responsible.",
      },
      {
        id: "zooslope",
        name: "Main path up the hill",
        group: "Main path",
        pos: [0, 1.5, -21],
        hit: [-2.5, -0.1, -26, 2.5, 2.4, -16],
        goto: [0, -12.8, 0, 0.06],
        see: "The main path climbs the hill to the sea lions. It's the only paved way up.",
        tool: "angle",
        reading: "1:10 (10%)",
        readingText: "The angle finder reads almost 6 degrees. That's a slope of 1:10: twice as steep as the 1:20 a path should be, and steeper than even a ramp may be (1:12).",
        tryIt: "press 2 and try to roll up the hill.",
        checklist: [{ id: "CHEC-M #10", text: "The route (excluding ramps) is relatively flat (a slope of 1:20 or less)." }],
        barrier: true,
        affects: ["maya"],
        fixes: [
          { id: "path", label: "Build a gentler path beside it (1:20)", cost: 3500, works: true, smooth: { maya: "A new, gentle path winds up beside the hill. You push up it at your own pace." } },
          { id: "sign", label: "Post a \"steep hill\" warning sign", cost: 100, works: false, note: "People are warned, but they still can't get up." },
          DO_NOTHING,
        ],
        zone: { maya: [-2.5, -16.6, 6.5, -15.4] }, // covers the gentle side path too, so its fix is noticed
        encounter: {
          maya: {
            title: "Too steep",
            text: "The path ahead is steeper than a ramp is allowed to be. Every time you push, your chair rolls back.",
            options: [
              { label: "Ask a stranger to push you up", cost: 2, help: "getting up the hill", do: (api) => api.E.teleport(0, -27.6, 0) },
              { label: "Zig-zag up on your own, a little at a time", cost: 3, do: (api) => api.E.teleport(0, -27.6, 0) },
              { label: "Give up and skip the sea lions", leave: "Maya couldn't get up the hill, so she left without seeing the sea lions." },
            ],
          },
        },
        who: "owner",
        whoWhy: "The paths inside the zoo belong to the zoo. Regrading a hill is expensive, which is why a separate gentler path is a common fix.",
      },
      {
        id: "zoostairs",
        name: "Stairs to the overlook",
        group: "Sea lions",
        pos: [7.4, 2.0, -36.75],
        hit: [6.8, 0.95, -38.4, 8.0, 1.65, -35.1],
        goto: [4.6, -36.75, -PI / 2, -0.3],
        see: "Four concrete steps lead up to the sea lion overlook.",
        tool: "look",
        reading: "No contrast edges",
        readingText: "All four steps are the same gray concrete. Nothing marks the top, the bottom, or the edge of each step.",
        tryIt: "press 3 and look at the steps.",
        checklist: [{ id: "CHEC-LV #8", text: "The beginning and the end of all exterior stairs and ramps along the accessible route within 100 feet of the building are marked with a contrasting color at the top and the bottom, AND the edge of each step is clearly marked with contrast tape or paint." }],
        barrier: true,
        affects: ["rosa"],
        fixes: [
          { id: "strips", label: "Paint yellow strips on every step edge", cost: 200, works: true, smooth: { rosa: "Bright yellow strips mark every step. You see exactly where each one starts." } },
          DO_NOTHING,
        ],
        zone: { rosa: [5.8, -38.4, 6.8, -35.1] },
        encounter: {
          rosa: {
            title: "You miss a step",
            text: "The gray steps blend together. You misjudge one and stumble.",
            options: [{ label: "Grab the handrail and steady yourself", cost: 2 }],
          },
        },
        who: "owner",
        whoWhy: "The overlook is part of the zoo.",
      },
      {
        id: "zooramp",
        name: "Ramp to the overlook",
        group: "Sea lions",
        pos: [4.5, 2.0, -41.2],
        hit: [0.9, 0.95, -41.95, 8.0, 2.4, -40.45],
        goto: [-1.6, -41.2, -PI / 2, -0.2],
        see: "A ramp leads up to the overlook, with a handrail on each side.",
        tool: "angle",
        reading: "1:12, rails on both sides",
        readingText: "The ramp rises 1 inch for every 12 inches. It has sturdy handrails on both sides, and they extend past the top and bottom.",
        checklist: [
          { id: "CHEC-M #12", text: "At least one sturdy railing is present on one side of the ramp." },
          { id: "CHEC-M #13", text: "The slope of the ramp is no more than 1:12 (one inch of rise for every 12 inches of length)." },
          { id: "CHEC-LV #9", text: "Handrails are present on at least one side of stairs and ramps along the accessible route within 100 feet of the building AND extend 12 inches beyond the top and bottom riser or ramp segment." },
        ],
        barrier: false,
        fixes: [{ id: "redo", label: "Rebuild the ramp anyway", cost: 2500, works: false }, LEAVE_IT],
        zone: [0.2, -41.95, 1.0, -40.45],
        normal: { maya: "The ramp to the overlook is gentle, with handrails. You push right up.", rosa: "You follow the handrail all the way up the ramp." },
        who: "owner",
        whoWhy: "The overlook is part of the zoo.",
      },
      {
        id: "zoodark",
        name: "Railroad underpass",
        group: "West path",
        pos: [-13, 2.9, -35],
        hit: [-16, T, -37, -10, T + 2.6, -33],
        goto: [-7.4, -35, PI / 2, 0.05],
        see: "The path to the restrooms goes through a short tunnel under the zoo's railroad.",
        tool: "light",
        reading: "35 lux",
        readingText: "Your light meter reads 35 lux in the middle of the underpass. Outside in the sun, it reads over 10,000.",
        tryIt: "press 3 and walk into the underpass.",
        checklist: [{ id: "CHEC-LV #21", text: "The lighting level outdoors is greater than 50 lux on the path leading to the building." }],
        barrier: true,
        affects: ["rosa"],
        fixes: [
          { id: "lights", label: "Install lights in the underpass", cost: 400, works: true, smooth: { rosa: "The underpass is lit now. Your eyes don't have to fight the dark." } },
          DO_NOTHING,
        ],
        zone: { rosa: [-10.6, -37, -9.6, -33] },
        encounter: {
          rosa: {
            title: "Into the dark",
            text: "Coming in from the bright sun, the underpass looks pitch black. You can't see the path or the walls.",
            options: [
              { label: "Stand still until your eyes adjust", cost: 1 },
              { label: "Feel your way along the wall", cost: 2 },
            ],
          },
        },
        who: "owner",
        whoWhy: "The railroad and the underpass belong to the zoo.",
      },
      {
        id: "zoogravel",
        name: "Path to the restrooms",
        group: "West path",
        pos: [-20.5, 1.6, -35],
        hit: [-24.4, 0.95, -36.5, -17.5, 1.25, -33.5],
        goto: [-16.6, -35, PI / 2, -0.42],
        see: "After the underpass, the path to the restrooms is covered in loose gravel.",
        tool: "look",
        reading: "Loose gravel",
        readingText: "The path is loose pea gravel. Your shoe sinks in, and the stones roll underfoot.",
        tryIt: "press 2 and try to roll across.",
        checklist: [
          { id: "CHEC-M #9", text: "The route to the accessible entrance is free of loose gravel, debris, large cracks, and uneven pavement." },
          { id: "CHEC-LV #4", text: "The most accessible pathway has a stable, firm, slip-resistant surface AND is free of cracks measuring 1/4 inch or higher." },
        ],
        barrier: true,
        affects: ["maya"],
        fixes: [
          { id: "pave", label: "Pave the path", cost: 2500, works: true, smooth: { maya: "The path to the restrooms is paved now. You roll along easily." } },
          { id: "stabilize", label: "Bind the gravel with resin so it's firm", cost: 800, works: true, smooth: { maya: "The gravel is bound into a firm surface. Your wheels roll smoothly over it." } },
          DO_NOTHING,
        ],
        zone: { maya: [-17.6, -36.5, -16.6, -33.5] },
        encounter: {
          maya: {
            title: "Stuck in the gravel",
            text: "Your front casters dig into the loose gravel and stop. Each push moves you only a few inches.",
            options: [
              { label: "Ask someone to push you across", cost: 2, help: "crossing the gravel", do: (api) => api.E.teleport(-24.9, -35, PI / 2) },
              { label: "Turn around and pull yourself through backward", cost: 3, do: (api) => api.E.teleport(-24.9, -35, PI / 2) },
            ],
          },
        },
        who: "owner",
        whoWhy: "The path is inside the zoo.",
      },
      {
        id: "zoorrdoor",
        name: "Family restroom door",
        group: "Family restroom",
        pos: [-25.85, 3.4, -35],
        hit: [-26.15, T, -35.45, -25.85, T + 2.15, -34.55],
        goto: [-23.4, -35, PI / 2, -0.05],
        see: "The family restroom has its own door, next to the men's and women's rooms.",
        tool: "tape",
        reading: "34 inches",
        readingText: "The doorway is 34 inches wide, and the door has a lever handle.",
        measure: { a: [-25.85, T + 1.9, -35.43], b: [-25.85, T + 1.9, -34.57], label: "34 in" },
        checklist: [{ id: "CHEC-M #39", text: "Entrance and stall doorways measure at least 32 inches wide." }],
        barrier: false,
        fixes: [{ id: "widen", label: "Widen the doorway anyway", cost: 1500, works: false }, LEAVE_IT],
        zone: { maya: [-26.0, -35.8, -24.9, -34.2] },
        normal: { maya: "The family restroom door is wide and has a lever handle. It will be easy to open." },
        who: "owner",
        whoWhy: "The restroom building belongs to the zoo.",
      },
      {
        id: "zoograb",
        name: "Walls by the toilet",
        group: "Family restroom",
        pos: [-29.6, T + 1.6, -33.4],
        hit: [-30.15, T + 0.5, -34.4, -29.0, T + 1.3, -33.25],
        goto: [-27.0, -35.9, 2.45, -0.3],
        see: "The walls beside and behind the toilet.",
        tool: "look",
        reading: "Only one grab bar",
        readingText: "There's a grab bar on the wall behind the toilet, but none on the side wall next to it.",
        checklist: [{ id: "CHEC-M #42", text: "Grab bars are mounted on two sidewalls close to the toilet." }],
        barrier: true,
        affects: ["maya"],
        fixes: [
          { id: "bar", label: "Install a grab bar on the side wall", cost: 150, works: true, smooth: { maya: "There's a grab bar beside the toilet now. You transfer on your own, safely." } },
          DO_NOTHING,
        ],
        zone: { maya: [-29.5, -35.1, -28.4, -33.3] },
        encounter: {
          maya: {
            title: "Nothing to hold on to",
            text: "With no grab bar beside the toilet, there's nothing to push against. Transferring from your chair is risky.",
            options: [
              { label: "Transfer anyway, gripping the edge of the sink", cost: 3 },
              { label: "Ask your sister to come in and help you", cost: 1, help: "using the restroom" },
            ],
          },
        },
        who: "owner",
        whoWhy: "The restroom is the zoo's.",
      },
    ],

    // ---------------------------------------------------------------- visitors
    visitors: {
      maya: {
        intro: "You're meeting your sister and her kids at the sea lion overlook. A friend just dropped you off at the zoo's front gate.",
        goal: "Get to the sea lion overlook, then use the family restroom.",
        opening: "Your ride pulls away. The crosswalk curb ramp is just ahead, and the zoo gate is past the sidewalk.",
        objectives: [
          { id: "gate", text: "Go through the zoo's main gate", zone: [-4.5, 6.5, 4.5, 9.5], at: [0, 8] },
          { id: "overlook", text: "Get up to the sea lion overlook", zone: [8.4, -41.8, 13.8, -34.2], y: D, at: [11, -38, D] },
          { id: "restroom", text: "Use the family restroom", zone: [-29.5, -35.1, -28.4, -33.3], y: T, at: [-28.9, -34.3, T] },
        ],
        success: "Maya watched the sea lions with her family and used the restroom on her own.",
        successHelp: "Maya saw the sea lions and used the restroom, but needed help",
        missSuffix: "early",
      },
      rosa: {
        intro: "A friend asked you to meet her at the sea lion overlook. You've never been to that part of the zoo, so you'll need the map.",
        goal: "Use the zoo map to find the sea lion overlook, then find the restrooms.",
        opening: "You step off the bus in front of the zoo. The gate is straight ahead.",
        objectives: [
          { id: "map", text: "Read the zoo map just inside the gate", zone: [4.0, 0.6, 7.0, 3.6], at: [5.5, 2.6] },
          { id: "overlook", text: "Get up to the sea lion overlook", zone: [8.4, -41.8, 13.8, -34.2], y: D, at: [11, -38, D] },
          { id: "restroom", text: "Find the restrooms", zone: [-26.0, -36.5, -24.4, -33.5], y: T, at: [-25.2, -35, T] },
        ],
        success: "Rosa used the map, met her friend at the sea lion overlook and found the restrooms on her own.",
        successHelp: "Rosa found the sea lions and the restrooms, but needed help",
        missSuffix: "early",
      },
    },

    law: {
      prompt: "The zoo is in a city park, and it is supported by local taxes. Does a zoo count as a government service or as a business open to the public? Would that change which part of the ADA applies to its paths, signs and restrooms?",
      hint: "Laws to look up: ADA Title II (state and local governments) and ADA Title III (businesses and nonprofits open to the public), plus the 2010 ADA Standards for Accessible Design. Search ada.gov for \"Title II\" and \"Title III\" to compare them.",
      lawButton: "A law can require a fix, but a person or an agency still has to make it. Who would do the work here?",
    },
  };
})();
