"use strict";
/*
  University Square Apartments, St. Louis.
  Barriers marked audit: true come from my real accessibility audit.
  The layout and the other barriers are made up for the game.
*/
(function () {
  const AI = window.AI;
  const IN = AI.IN;
  const PI = Math.PI;
  const DX = 300; // the 3rd floor is built off to the side and reached by elevator
  const UX = 420; // the apartment interior (unit 3B and 3D share one layout)
  const ELEV_X = 3.1;
  let lastCall = null;
  let lastUnit = "u3B";

  const DO_NOTHING = { id: "none", label: "Do nothing", cost: 0, works: false };
  const LEAVE_IT = { id: "none", label: "Leave it as it is", cost: 0, works: false };

  // ------------------------------------------------------------------ helpers
  function openElevator(api, floor, time) {
    const d = api.E.world.doors["elev" + floor];
    if (!d) return;
    d.set(true);
    d.timer = time || (api.isFixed("elevdoors") ? 12 : 4);
  }

  function ride(api, floor) {
    const E = api.E, P = E.player;
    const to = floor === 1 ? 3 : 1;
    const dx = to === 3 ? DX : -DX;
    const d = E.world.doors["elev" + floor];
    if (d) d.set(false);
    E.teleport(P.x + dx, P.z, P.yaw, () => {
      openElevator(api, to);
      if (AI.audio) AI.audio.chime();
      api.toast(to === 3 ? "Ding. The elevator chimes: 3rd floor." : "Ding. The elevator chimes: ground floor.", "info", 3500);
      if (to === 3) api.objDone("floor3");
      if (api.phase === "p2" && api.visitor === "rosa") api.meet("braille");
    });
  }

  function elevatorShaft(W, x, z, floor, fixes) {
    const door = W.slider({ x, z, axis: "x", width: 36 * IN, name: "elev" + floor, side: 1 });
    door.timer = 0;
    W.room(x - 0.85, z - 1.6, x + 0.85, z, { h: 2.6, wall: "steel", ceil: "#d6d6d2", skip: ["s"], t: 0.12 });
    W.floor(x - 0.85, z - 1.6, x + 0.85, z - 0.1, 0.003, "steel");
    W.fixture(x, 2.58, z - 0.85, { type: "panel", intensity: 3 });
    // control panel inside the car
    W.box(x + 0.7, 0.85, z - 1.2, x + 0.76, 1.45, z - 0.9, "#24272b", { solid: false });
    for (let i = 0; i < 3; i++) W.box(x + 0.68, 0.95 + i * 0.16, z - 1.1, x + 0.7, 1.05 + i * 0.16, z - 1.0, AI.mat("#fff4c2", { emissive: "#fff4c2", emissiveIntensity: 0.6 }), { solid: false });
    W.pick([x + 0.55, 0.8, z - 1.3, x + 0.78, 1.5, z - 0.8], { type: "button", prompt: "Click to ride to the " + (floor === 1 ? "3rd floor" : "ground floor"), act: (api) => ride(api, floor) });
    // call button panel outside
    W.box(x + 0.75, 0.95, z + 0.1, x + 0.95, 1.3, z + 0.12, "#2b2e33", { solid: false });
    W.box(x + 0.82, 1.05, z + 0.12, x + 0.88, 1.11, z + 0.13, AI.mat("#ffffff", { emissive: "#ffffff", emissiveIntensity: 0.4 }), { solid: false });
    W.box(x + 0.82, 1.15, z + 0.12, x + 0.88, 1.21, z + 0.13, AI.mat("#ffffff", { emissive: "#ffffff", emissiveIntensity: 0.4 }), { solid: false });
    W.pick([x + 0.65, 0.85, z + 0.05, x + 1.05, 1.4, z + 0.4], {
      type: "button", prompt: "Click to call the elevator",
      act: (api) => {
        lastCall = floor;
        if (api.phase === "p2" && !api.isFixed("elevdoors") && !api.resolved("elevdoors")) {
          openElevator(api, floor, 2.5);
          if (api.meet("elevdoors")) return;
        }
        openElevator(api, floor);
      },
    });
    W.sign(x, 2.45, z + 0.11, 0.3, 0.14, 0, { bg: "#111", fg: "#ff9c38", lines: [{ text: floor === 1 ? "G" : "3", size: 0.8, bold: true }] });
    // doors close on a timer; the fixed timer also reopens if someone is in the way
    W.tickers.push((dt, E) => {
      if (!door.isOpen) return;
      door.timer -= dt;
      if (door.timer > 0) return;
      const P = E.player;
      const inDoor = Math.abs(P.x - x) < 0.75 && Math.abs(P.z - z) < 0.55;
      if (inDoor && fixes.elevdoors === "timer") door.timer = 1.5;
      else {
        door.set(false);
        if (inDoor) E.say("doors", "The elevator doors close on you!");
      }
    });
    W.area(x - 0.85, z - 1.6, x + 0.85, z, { hemi: 0.4, exposure: 1.15, sun: 0, lux: 350 });
  }

  function unitDoor(W, x, z, name, label, north, fixes) {
    const signsFixed = fixes.signs === "newsigns";
    const swing = north ? -1 : 1;
    W.door({
      x, z, axis: "x", width: 34 * IN, hinge: -1, swing, name: "u" + name, panel: "doorWood", frame: "#2a2626",
      act: (api) => enterUnit(api, name),
    });
    const face = north ? z + 0.11 : z - 0.11;
    const rot = north ? 0 : PI;
    if (!signsFixed) {
      W.sign(x, 2.27, face, 0.14, 0.07, rot, { bg: "#d8ccb6", fg: "#8a8478", lines: [{ text: label, size: 0.62, weight: "300" }] }, { backMat: "#b9ad96", depth: 0.01 });
    } else {
      const sx = x + (north ? 0.75 : -0.75);
      W.sign(sx, 1.5, face, 0.26, 0.22, rot, { bg: "#14305a", fg: "#ffffff", lines: [{ text: label, size: 0.62, bold: true }] }, { depth: 0.015 });
      for (let i = 0; i < 4; i++) W.box(sx - 0.05 + i * 0.03, 1.36, face + (north ? 0.004 : -0.004), sx - 0.04 + i * 0.03, 1.37, face + (north ? 0.009 : -0.009), "#ffffff", { solid: false, shadow: false });
    }
  }

  function enterUnit(api, name) {
    const E = api.E;
    if (name !== "3B" && name !== "3D") {
      api.toast("You knock. Nobody answers.", "info", 3000);
      return;
    }
    if (api.phase === "p2") {
      if (api.visitor === "maya" && name !== "3D") return api.toast("Your friend lives in 3D, at the east end of the hall.", "info", 4000);
      if (api.visitor === "rosa" && name !== "3B") return api.toast("You knock. Nobody answers. This isn't 3B.", "info", 4000);
    }
    lastUnit = "u" + name;
    if (api.phase === "p1") api.toast(name === "3B" ? "Unit 3B is empty and open for showings. Every unit on this floor has the same layout." : "Unit 3D has the same layout as 3B.", "info", 5000);
    E.teleport(UX + 1.5, -0.9, 0, () => {
      if (api.phase === "p2") {
        if (api.visitor === "maya") {
          api.objDone("friend");
          api.toast("Your friend: \"You made it! Dinner's almost ready.\"", "info", 4500);
        } else {
          api.objDone("find3B");
          api.toast("The leasing agent: \"Welcome to 3B! Have a look around.\"", "info", 4500);
        }
      }
    });
  }

  function leaveUnit(api) {
    const x = lastUnit === "u3D" ? DX + 12 : DX - 3;
    api.E.teleport(x, -20.5, PI);
  }

  // ------------------------------------------------------------------ the place
  AI.LOCATIONS.university = {
    id: "university",
    name: "University Square Apartments",
    where: "Apartment building · St. Louis, Missouri",
    blurb: "An apartment building I audited for class. Several barriers here come from my real audit.",
    lists: "CHEC-M and CHEC-LV",
    owner: "the landlord",
    brief: "You're inspecting an apartment building: the sidewalk out front, the entrance, the lobby and elevator, a 3rd-floor hallway and an apartment. Barriers tagged \"From my real audit\" are things I found at the real building.",
    attract: { cx: 2, cz: -8, r: 24, lx: 2, lz: -10, h: 4.2, a0: PI / 2, span: 0.55 },
    start: {
      inspector: { x: 0, z: 12.5, yaw: 0 },
      maya: { x: -16.9, z: -11.6, yaw: PI },
      rosa: { x: -40, z: 12.5, yaw: -PI / 2 },
    },

    build(W, fixes) {
      W.defaultArea = { hemi: 1.0, exposure: 1.0, sun: 1, lux: 12000 };
      // ground and street
      W.floor(-90, -70, 90, 70, -0.2, "grass", { thick: 0.5 });
      W.floor(-90, 14, 90, 24, -0.15, "asphalt");
      W.paint(-90, 18.92, 90, 19.02, -0.144, "#e3b322");
      W.paint(-90, 19.1, 90, 19.2, -0.144, "#e3b322");
      for (let x = -88; x < 90; x += 6) W.paint(x, 15.6, x + 3, 15.7, -0.144, "#f2f2ee");
      // crosswalk
      for (let x = 6; x < 10; x += 0.8) W.paint(x, 14.2, x + 0.45, 23.8, -0.144, "#f2f2ee");
      // far side of the street
      W.floor(-90, 24, 90, 27, 0, "sidewalk");
      W.box(-90, -0.15, 23.9, 90, 0, 24.05, "curb");
      const across = [[-60, -38, "brick"], [-36, -14, "brickTan"], [-12, 4, "brick"], [12, 34, "brickTan"], [36, 60, "brick"]];
      for (const [a, b, m] of across) {
        const h = 7 + ((a * 7) % 5 + 5) % 5;
        W.box(a, 0, 27, b, h, 40, m);
        for (let x = a + 1.5; x < b - 1.5; x += 3)
          for (let y = 1.2; y < h - 1.5; y += 3.2) W.window("x", 26.99, x, x + 1.6, y, y + 1.7, -1, { sill: "#cfc8b8" });
        W.box(a - 0.1, h, 26.9, b + 0.1, h + 0.5, 40, "#6f6a63");
      }

      // ---- public sidewalk with a driveway and two curb ramps
      const SW0 = 11, SW1 = 14;
      W.box(-90, -0.15, SW1 - 0.05, 90, 0, SW1 + 0.05, "curb", { solid: false });
      const sidewalkMat = "sidewalk";
      W.floor(-90, SW0, -28.8, SW1, 0, sidewalkMat);
      W.floor(-28.8, SW0, -27, 11.9, 0, sidewalkMat);
      W.floor(-28.8, 13.1, -27, SW1, 0, sidewalkMat);
      W.ramp(-28.8, 11.9, -27, 13.1, "x", 0, -0.15, "sidewalkNew");
      W.floor(-21, SW0, -19.2, 11.9, 0, sidewalkMat);
      W.floor(-21, 13.1, -19.2, SW1, 0, sidewalkMat);
      W.ramp(-21, 11.9, -19.2, 13.1, "x", -0.15, 0, "sidewalkNew");
      // tactile warning strips at the bottom of each curb ramp
      W.paint(-27.35, 11.9, -27, 13.1, -0.146, "#d8a11c");
      W.paint(-21, 11.9, -20.65, 13.1, -0.146, "#d8a11c");
      W.floor(-27, SW0, -21, SW1, -0.15, "asphalt");
      // sidewalk to the east, with the heaved slab
      const heave = fixes.sidewalk === "patch" ? 0 : 1 * IN;
      W.floor(-19.2, SW0, -11, SW1, 0, sidewalkMat);
      W.floor(-11, SW0, -9.5, SW1, heave, fixes.sidewalk === "patch" ? "sidewalkNew" : "concrete", { solidName: "heave" });
      W.floor(-9.5, SW0, 90, SW1, 0, sidewalkMat);
      if (heave) {
        // a dark crack along the raised edge
        W.box(-11.02, heave - 0.02, SW0, -10.98, heave + 0.001, SW1, "#2b2926", { solid: false, shadow: false });
      }
      if (fixes.sidewalk === "report") {
        // an orange cone where the city was told
        W.cyl(-10.25, heave, 13.6, 0.16, 0.5, "#ff6d1f", { rTop: 0.03, solid: false });
      }
      // newspaper box
      const nb = fixes.curb === "movebox" ? [-14.6, 13.35] : [-21.65, 12.22];
      W.box(nb[0], fixes.curb === "movebox" ? 0 : -0.15, nb[1], nb[0] + 0.55, (fixes.curb === "movebox" ? 0 : -0.15) + 1.05, nb[1] + 0.58, "#1f5fa8", { name: "newsbox" });
      W.box(nb[0] + 0.05, (fixes.curb === "movebox" ? 0 : -0.15) + 0.55, nb[1] - 0.005, nb[0] + 0.5, (fixes.curb === "movebox" ? 0 : -0.15) + 0.95, nb[1] + 0.01, "glass", { solid: false });
      // bus stop
      W.box(-42.5, 0, 13.4, -38.5, 0.05, 13.55, "#3a3d42", { solid: false });
      for (const x of [-42.4, -38.6]) W.box(x - 0.04, 0, 13.4, x + 0.04, 2.4, 13.48, "#3a3d42");
      W.box(-42.6, 2.4, 12.9, -38.4, 2.5, 13.9, "#3a3d42", { solid: false });
      W.box(-42.4, 0.4, 13.45, -38.6, 2.3, 13.47, "glass", { solid: false });
      W.bench(-40.5, 13.15, PI, 0, { len: 1.8, name: "busbench" });
      W.cyl(-43.2, 0, 13.6, 0.04, 2.8, "#3a3d42", { seg: 8 });
      W.sign(-43.2, 2.55, 13.66, 0.5, 0.5, 0, { bg: "#ffffff", fg: "#0c4a8c", border: "#0c4a8c", lines: [{ text: "BUS", size: 0.36, bold: true }, { text: "Route 1", size: 0.16 }] });

      // street trees and lights along the sidewalk
      for (let x = -56; x < 60; x += 12) {
        if (x > -30 && x < -18) continue;
        W.box(x - 0.6, -0.02, 13.0, x + 0.6, 0.001, 13.9, "mulch", { solid: false });
        W.tree(x, 13.45, 0.85);
        W.solid(x - 0.2, 0, 13.25, x + 0.2, 3, 13.65);
      }
      for (const x of [-34, -6, 22, 50]) W.lamp(x, 13.75, 0, { h: 6 });

      // ---- parking lot
      W.floor(-44, -16, -12, SW0, -0.15, "asphalt");
      W.box(-44.2, -0.15, -16.4, -12, 1.8, -16.2, "woodDark"); // fence
      for (let x = -44; x < -12; x += 2.4) W.box(x, -0.15, -16.5, x + 0.1, 1.9, -16.1, "woodDark", { solid: false });
      W.hedge(-45, -16, -44, SW0, 1.1, -0.15);
      // stripes and spaces (north row, cars face north)
      const spaces = [];
      let sx = -16.1;
      spaces.push([sx, sx + 8 * 0.3048, true]);
      const aisle0 = sx - 5 * 0.3048;
      for (let x = aisle0; x > -44; x -= 2.7) spaces.push([x - 2.7, x, false]);
      for (const [a, b, acc] of spaces) {
        W.paint(a - 0.05, -16, a + 0.05, -10.5, -0.145, "#f2f2ee");
        W.paint(b - 0.05, -16, b + 0.05, -10.5, -0.145, "#f2f2ee");
        if (acc) {
          W.paint(a + 0.05, -16, b - 0.05, -10.5, -0.146, "#1f5fa8");
          const t = AI.signTexture(1.2, 1.2, { bg: "#1f5fa8", fg: "#ffffff", lines: [{ text: "♿", size: 0.8 }] });
          const m = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), new THREE.MeshStandardMaterial({ map: t, roughness: 0.8, transparent: true }));
          m.rotation.x = -PI / 2;
          m.position.set((a + b) / 2, -0.143, -11.6);
          W.root.add(m);
          W.cyl((a + b) / 2, -0.15, -16.05, 0.04, 2.3, "#8d9297", { seg: 8 });
          W.sign((a + b) / 2, 2.0, -15.98, 0.45, 0.6, 0, { bg: "#ffffff", fg: "#1f5fa8", border: "#1f5fa8", lines: [{ text: "♿", size: 0.45 }, { text: "RESERVED", size: 0.12, bold: true }, { text: "PARKING", size: 0.12, bold: true }] });
        }
      }
      // aisle hatching
      for (let z = -15.6; z < -10.6; z += 0.6) W.paint(aisle0 + 0.05, z, -16.15, z + 0.12, -0.145, "#f2f2ee");
      W.paint(aisle0 - 0.05, -16, aisle0 + 0.05, -10.5, -0.145, "#f2f2ee");
      // cars
      W.car(-14.88, -13.2, 0, "#8a1c1c", -0.15); // Maya's car in the accessible space
      const carColors = ["#2b4c7e", "#d9d9d6", "#3c3f44", "#6b6f2f", "#b8b8b4", "#1f2a33", "#7a5230"];
      spaces.filter((s) => !s[2]).forEach(([a, b], i) => {
        if (i % 3 === 2) return;
        W.car((a + b) / 2, -13.2, 0, carColors[i % carColors.length], -0.15);
      });
      // south row
      for (let x = -40; x < -28; x += 2.7) {
        W.paint(x - 0.05, 4, x + 0.05, 9.5, -0.145, "#f2f2ee");
      }
      W.car(-35.3, 6.8, PI, "#d9d9d6", -0.15);
      W.car(-30, 6.8, PI, "#2b4c7e", -0.15);
      W.lamp(-30, -3, -0.15, { h: 7 });

      // ---- planters and the front walk
      const planter = (x0, z0, x1, z1) => {
        W.box(x0, -0.15, z0, x1, 0.45, z1, "limestone");
        W.box(x0 + 0.2, 0.45, z0 + 0.2, x1 - 0.2, 0.47, z1 - 0.2, "mulch", { solid: false });
      };
      planter(-12, -4, -2, SW0);
      planter(2, -4, 16, SW0);
      for (const [x, z] of [[-9, 2], [-5, 7], [-7, -1.5], [6, 1], [11, 6], [13, -1.5]]) W.tree(x, z, 1.0, 0.45);
      for (let x = -11; x < -2.5; x += 1.4) W.shrub(x, 9.8, 0.9, 0.45);
      for (let x = 3; x < 15.5; x += 1.4) W.shrub(x, 9.8, 0.9, 0.45);
      W.floor(-2, -4, 2, SW0, 0, "sidewalk");
      W.floor(-12, -6, 16, -4, 0, "pavers");
      W.box(-12.2, -0.15, -6, -12, 0, -4, "curb", { solid: false });

      // ---- the building shell
      const B = { x0: -12, x1: 16, z0: -32, z1: -6, h: 10.5 };
      const facade = "brickTan";
      W.floor(B.x0, B.z0, B.x1, B.z1, 0, "lobbyTile");
      // south facade with the storefront opening
      W.wall("x", -6, B.x0, B.x1, 0, B.h, 0.3, ["paintWhite", facade], [{ a0: -4, a1: 4, b0: -0.1, b1: 3.0 }]);
      W.wall("x", B.z0, B.x0, B.x1, 0, B.h, 0.3, [facade, "paintWhite"], [W.hole(-4, 36 * IN, 2.13)]);
      W.wall("z", B.x0, B.z0, B.z1, 0, B.h, 0.3, [facade, "paintWhite"]);
      W.wall("z", B.x1, B.z0, B.z1, 0, B.h, 0.3, ["paintWhite", facade]);
      W.box(B.x0 - 0.3, B.h, B.z0 - 0.3, B.x1 + 0.3, B.h + 0.8, B.z1 + 0.3, "#8a7f72", { solid: false });
      W.box(B.x0 - 0.2, 3.3, B.z1 - 0.05, B.x1 + 0.2, 3.55, B.z1 + 0.25, "limestone", { solid: false }); // band
      // windows on the upper floors and beside the storefront
      for (let x = B.x0 + 1; x < B.x1 - 1.4; x += 3) {
        for (const y of [4.4, 7.9]) W.window("x", -5.85, x, x + 1.5, y, y + 1.7, 1, { sill: "limestone" });
        if (x < -5 || x > 4.5) W.window("x", -5.85, x, x + 1.5, 0.9, 2.7, 1, { sill: "limestone" });
      }
      for (let z = B.z0 + 2; z < B.z1 - 1.5; z += 3)
        for (const y of [0.9, 4.4, 7.9]) {
          W.window("z", B.x1 + 0.15, z, z + 1.5, y, y + 1.7, 1, { sill: "limestone" });
          W.window("z", B.x0 - 0.15, z, z + 1.5, y, y + 1.7, -1, { sill: "limestone" });
        }
      // canopy and building sign
      W.box(-4.6, 3.05, -6, 4.6, 3.25, -3.6, "#2f3338", { solid: false });
      W.sign(0, 3.15, -3.58, 6, 0.24, 0, { bg: "#2f3338", fg: "#f2ede4", lines: [{ text: "UNIVERSITY SQUARE", size: 0.62, bold: true }] }, { backing: false });
      for (const x of [-4.4, 4.4]) W.cyl(x, 0, -3.8, 0.06, 3.05, "#2f3338", { seg: 10 });
      W.fixture(-2, 3.04, -4.8, { type: "can", intensity: 0, glowI: 0.8, light: false });
      W.fixture(2, 3.04, -4.8, { type: "can", intensity: 0, glowI: 0.8, light: false });

      // storefront: clear glass wall and a clear glass door, all in the same silver frame
      const silver = "#b9bec4";
      const decal = fixes.glassdoor === "decal";
      const dw = 36 * IN;
      for (const [a, b] of [[-4, -dw / 2 - 0.05], [dw / 2 + 0.05, 4]]) {
        W.box(a, 0, -6.02, b, 3.0, -5.98, "glass");
        for (let x = a; x <= b + 0.01; x += (b - a) / 3) W.box(x - 0.04, 0, -6.06, x + 0.04, 3.0, -5.94, silver, { solid: false });
        W.box(a, 0, -6.06, b, 0.1, -5.94, silver, { solid: false });
        if (decal) W.box(a, 1.4, -5.975, b, 1.52, -5.965, "#ffd54a", { solid: false, shadow: false });
      }
      W.box(-dw / 2 - 0.05, 2.21, -6.06, dw / 2 + 0.05, 3.0, -5.94, "glass");
      W.box(-4, 2.17, -6.07, 4, 2.25, -5.93, silver, { solid: false });
      W.box(-4, 2.95, -6.07, 4, 3.02, -5.93, silver, { solid: false });
      const opener = fixes.heavydoor === "opener";
      W.door({
        x: 0, z: -6, axis: "x", width: dw, t: 0.12, hinge: -1, swing: 1, glass: true, panel: silver, frame: silver,
        handle: "pull", handleMat: silver, decal: decal ? "#ffd54a" : null, opener, name: "front", spot: "heavydoor",
      });
      if (opener) {
        W.cyl(1.4, 0, -4.9, 0.05, 1.0, "#5c6166", { seg: 10 });
        W.sign(1.4, 0.95, -4.84, 0.16, 0.16, 0, { bg: "#1f5fa8", fg: "#ffffff", lines: [{ text: "♿", size: 0.7 }] }, { depth: 0.04 });
        W.pick([1.2, 0.7, -5.1, 1.6, 1.2, -4.7], { type: "button", prompt: "Click the push button", act: (api) => api.E.world.doors.front.set(true) });
        W.zone(-1.5, -5.0, 1.5, -3.6, "autoFront", { act: (api) => api.E.world.doors.front.set(true) });
        W.zone(-1.5, -8.0, 1.5, -6.6, "autoFrontIn", { act: (api) => api.E.world.doors.front.set(true) });
      }

      // ---- lobby
      W.area(-7, -18, 7, -6, { hemi: 0.42, exposure: 1.15, sun: 1, lux: 420 });
      W.wall("z", -7, -18, -6, 0, 3.2, 0.2, ["paintWhite", "paintWhite"]);
      W.wall("z", 7, -18, -6, 0, 3.2, 0.2, ["paintWhite", "paintWhite"]);
      W.wall("x", -18, -7, 7, 0, 3.2, 0.2, ["paintWhite", "paintWhite"], [{ a0: -5, a1: -3, b0: -0.1, b1: 2.6 }, { a0: 2.0, a1: 4.2, b0: -0.1, b1: 2.6 }]);
      W.box(-7, 3.2, -18, 7, 3.35, -6, "#efece6", { solid: false });
      for (const [x, z] of [[-4, -9], [0, -9], [4, -9], [-4, -14], [0, -14], [4, -14]]) W.fixture(x, 3.2, z, { type: "panel", intensity: 8 });
      W.floor(-6.9, -17.9, 6.9, -6.1, 0.002, "lobbyTile");
      W.box(-2.2, 0.002, -10, 2.2, 0.008, -7.2, "carpet", { solid: false, shadow: false }); // flat entry mat
      // mailboxes
      W.box(-6.9, 0.3, -12, -6.55, 1.9, -8.5, "steel");
      for (let z = -11.9; z < -8.6; z += 0.35)
        for (let y = 0.4; y < 1.85; y += 0.3) W.box(-6.552, y, z, -6.545, y + 0.25, z + 0.3, "#9aa1a8", { solid: false, shadow: false });
      W.sign(-6.53, 2.1, -10.25, 1.2, 0.2, PI / 2, { bg: "#2a2d33", fg: "#ffffff", lines: [{ text: "MAIL", size: 0.6, bold: true }] });
      // seating
      W.box(4.2, 0, -10.5, 6.8, 0.45, -9.6, "#5b6b7a");
      W.box(6.4, 0.45, -10.5, 6.8, 0.85, -9.6, "#5b6b7a", { solid: false });
      W.box(4.6, 0, -8.6, 5.6, 0.4, -7.6, "woodDark");
      W.cyl(-6.2, 0, -7.0, 0.25, 0.45, "#6b4a30", { seg: 12 });
      W.shrub(-6.2, -7.0, 1.0, 0.45, "#467a3a");
      W.sign(0, 1.75, -17.88, 1.4, 0.9, 0, { bg: "#f6f4ef", fg: "#222", border: "#6b4a30", lines: [{ text: "Community Board", size: 0.12, bold: true }, { text: "Laundry room: B1", size: 0.08, align: "left" }, { text: "Rent due on the 1st", size: 0.08, align: "left" }, { text: "Quiet hours 10 PM", size: 0.08, align: "left" }] });

      // package table: in the corridor to the elevator, or moved to the side
      if (fixes.table === "movetable") {
        W.box(-6.85, 0, -16.5, -6.1, 0.76, -14.3, "wood", { name: "pkgTable" });
        for (let i = 0; i < 4; i++) W.box(-6.75, 0.76, -16.3 + i * 0.5, -6.25, 0.76 + 0.18 + (i % 2) * 0.1, -15.95 + i * 0.5, "#b08a5c", { solid: false });
      } else {
        W.box(2.0, 0, -19.0, 3.44, 0.76, -18.25, "wood", { name: "pkgTable", solidName: "pkgTable" });
        for (let i = 0; i < 4; i++) W.box(2.1 + i * 0.32, 0.76, -18.9, 2.38 + i * 0.32, 0.76 + 0.16 + (i % 2) * 0.12, -18.5, "#b08a5c", { solid: false, name: "pkgTable_" + i });
      }
      // corridor to the elevator
      W.wall("z", 1.9, -24, -18, 0, 2.8, 0.2, "paintWhite");
      W.wall("z", 4.3, -24, -18, 0, 2.8, 0.2, "paintWhite");
      W.wall("x", -24, 1.8, 4.4, 0, 2.8, 0.2, "paintWhite", [{ a0: ELEV_X - 0.56, a1: ELEV_X + 0.56, b0: -0.1, b1: 2.25 }]);
      W.box(1.8, 2.8, -24, 4.4, 2.95, -18, "#efece6", { solid: false });
      W.fixture(3.1, 2.8, -21, { type: "panel", intensity: 6 });
      W.area(2, -24, 4.2, -18, { hemi: 0.35, exposure: 1.15, sun: 0, lux: 380 });
      elevatorShaft(W, ELEV_X, -24, 1, fixes);

      // rear corridor to the emergency exit
      W.wall("z", -5.1, -32, -18, 0, 2.8, 0.2, "paintWhite");
      W.wall("z", -2.9, -32, -18, 0, 2.8, 0.2, "paintWhite");
      W.box(-5.2, 2.8, -32, -2.8, 2.95, -18, "#efece6", { solid: false });
      W.fixture(-4, 2.8, -22, { type: "panel", intensity: 5 });
      W.fixture(-4, 2.8, -29, { type: "panel", intensity: 5 });
      W.area(-5, -32, -3, -18, { hemi: 0.35, exposure: 1.15, sun: 0, lux: 320 });
      const sill = fixes.rearexit === "flat" ? 0 : 1 * IN;
      W.door({ x: -4, z: -32, axis: "x", width: 36 * IN, t: 0.3, hinge: 1, swing: -1, panel: "#7d8a96", frame: "#5c6166", name: "rear", sill: sill, kick: true, handle: "lever" });
      if (fixes.rearexit === "bevel") {
        W.ramp(-4.46, -31.82, -3.54, -31.37, "z", sill, 0, "#9a968e");
        W.ramp(-4.46, -32.63, -3.54, -32.18, "z", 0, sill, "#9a968e");
      }
      W.sign(-4, 2.45, -31.84, 0.6, 0.22, 0, { bg: "#1b1b1b", fg: "#ff3b30", lines: [{ text: "EXIT", size: 0.7, bold: true }] });
      W.floor(-12, -42, 16, -32, 0, "concrete");
      W.floor(-90, -70, 90, -42, 0, "grass");
      W.box(-6, 0, -40, 6, 1.4, -38, "#3d4247"); // dumpster
      W.box(-6.05, 1.4, -40.05, 6.05, 1.5, -37.95, "#2f3338", { solid: false });

      // lawn east of the building with a neighbor
      W.floor(16, -42, 90, SW0, 0, "grass");
      W.floor(-90, -42, -45, SW0, 0, "grass");
      W.box(24, 0, -34, 44, 8, -14, "brick");
      for (let z = -32; z < -15; z += 3)
        for (const y of [1, 4.5]) W.window("z", 23.99, z, z + 1.5, y, y + 1.7, -1, { sill: "#cfc8b8" });
      W.box(23.9, 8, -34.1, 44.1, 8.5, -13.9, "#6f6a63");
      for (const [x, z] of [[19, 4], [20, -10], [19, -26], [30, 3], [42, 6], [50, -20], [-50, -10], [-52, 5]]) W.tree(x, z, 1.15);

      // ---- 3rd floor (built off to the side)
      const hallBright = fixes.lighting === "led";
      const H0 = -21.2, H1 = -19.2;
      const northDoors = [[-8, "3A"], [-3, "3B"], [8, "3C"], [12, "3D"]];
      const southDoors = [[-8, "3H"], [-3, "3G"], [3, "3F"], [8, "3E"]];
      W.floor(DX - 14, -30, DX + 18, -12, 0, "carpetBlue");
      W.wall("x", H0, DX - 12, DX + 16, 0, 2.7, 0.2, ["paintBeige", "paintDark"], [...northDoors.map(([x]) => W.hole(DX + x, 34 * IN)), { a0: DX + 2, a1: DX + 4.2, b0: -0.1, b1: 2.6 }]);
      W.wall("x", H1, DX - 12, DX + 16, 0, 2.7, 0.2, ["paintDark", "paintBeige"], southDoors.map(([x]) => W.hole(DX + x, 34 * IN)));
      W.wall("z", DX - 12, H0, H1, 0, 2.7, 0.2, "paintDark");
      W.wall("z", DX + 16, H0, H1, 0, 2.7, 0.2, "paintDark");
      W.window("z", DX - 11.89, -20.7, -19.7, 0.9, 2.2, 1, { glass: "#8eb7d6" });
      W.window("z", DX + 15.89, -20.7, -19.7, 0.9, 2.2, -1, { glass: "#8eb7d6" });
      W.box(DX - 12, 2.7, H0, DX + 16, 2.85, H1, "#cfcac0", { solid: false });
      W.box(DX - 12, 0, H0 + 0.1, DX + 16, 0.1, H0 + 0.12, "#2c2a2a", { solid: false, shadow: false });
      W.box(DX - 12, 0, H1 - 0.12, DX + 16, 0.1, H1 - 0.1, "#2c2a2a", { solid: false, shadow: false });
      for (let x = -10; x <= 14; x += 4) W.fixture(DX + x, 2.7, -20.2, { type: "can", intensity: hallBright ? 8 : 2.2, glowI: hallBright ? 1.5 : 0.35, glow: hallBright ? "#ffffff" : "#ffe2b0" });
      W.area(DX - 12, H0, DX + 16, H1, { hemi: hallBright ? 0.45 : 0.14, exposure: hallBright ? 1.15 : 1.05, sun: 0, lux: hallBright ? 350 : 120 });
      for (const [x, n] of northDoors) unitDoor(W, DX + x, H0, n, n, true, fixes);
      for (const [x, n] of southDoors) unitDoor(W, DX + x, H1, n, n, false, fixes);
      // elevator lobby on the 3rd floor
      W.wall("z", DX + 1.9, -24, H0, 0, 2.7, 0.2, "paintDark");
      W.wall("z", DX + 4.3, -24, H0, 0, 2.7, 0.2, "paintDark");
      W.wall("x", -24, DX + 1.8, DX + 4.4, 0, 2.7, 0.2, "paintDark", [{ a0: DX + ELEV_X - 0.56, a1: DX + ELEV_X + 0.56, b0: -0.1, b1: 2.25 }]);
      W.box(DX + 1.8, 2.7, -24, DX + 4.4, 2.85, H0, "#cfcac0", { solid: false });
      W.fixture(DX + 3.1, 2.7, -22.6, { type: "can", intensity: hallBright ? 6 : 2.2, glowI: hallBright ? 1.5 : 0.35 });
      W.area(DX + 2, -24, DX + 4.2, H0, { hemi: hallBright ? 0.4 : 0.14, exposure: 1.05, sun: 0, lux: hallBright ? 340 : 130 });
      elevatorShaft(W, DX + ELEV_X, -24, 3, fixes);
      // fire-extinguisher cabinet: sticks out 8 inches at chest height, or fixed
      const cabX = DX - 0.5;
      if (fixes.cabinet === "recess") {
        W.box(cabX - 0.3, 1.0, H1 - 0.11, cabX + 0.3, 1.6, H1 - 0.1, "#c62828", { solid: false });
        W.box(cabX - 0.24, 1.08, H1 - 0.115, cabX + 0.24, 1.52, H1 - 0.112, "glass", { solid: false });
      } else {
        W.box(cabX - 0.3, 1.0, H1 - 0.1 - 8 * IN, cabX + 0.3, 1.6, H1 - 0.1, "#c62828", { name: "cabinet", msg: "Ow! Something sticks out from the wall at shoulder height." });
        W.box(cabX - 0.24, 1.08, H1 - 0.105 - 8 * IN, cabX + 0.24, 1.52, H1 - 0.1 - 8 * IN + 0.01, "glass", { solid: false });
        if (fixes.cabinet === "planter") {
          W.box(cabX - 0.32, 0, H1 - 0.12 - 8 * IN, cabX + 0.32, 0.55, H1 - 0.1, "#4a4f55");
          W.shrub(cabX, H1 - 0.3, 0.6, 0.55, "#467a3a");
        }
      }
      W.cyl(cabX, 1.12, H1 - 0.22, 0.07, 0.36, "#d32f2f", { solid: false });

      // ---- apartment interior (3B and 3D share this layout)
      const U = UX;
      const bathW = fixes.bathdoor === "widen" ? 36 : fixes.bathdoor === "hinges" ? 32 : 30;
      W.floor(U - 2, -10, U + 10, 2, 0, "wood");
      W.room(U, -8, U + 8, 0, { h: 2.7, wall: "paintBeige", outer: "paintBeige", ceil: "#f2efe8", base: "#ffffff", holes: { s: [W.hole(U + 1.5, 34 * IN)], w: [{ a0: -3.5, a1: -1.5, b0: 0.9, b1: 2.2 }] } });
      W.window("z", U + 0.11, -3.5, -1.5, 0.9, 2.2, 1, { glass: "#a8c8e0" });
      W.door({ x: U + 1.5, z: 0, axis: "x", width: 34 * IN, hinge: -1, swing: -1, name: "unitExit", panel: "doorWood", act: (api) => leaveUnit(api), prompt: "Click to go back to the hallway" });
      W.wall("x", -4, U, U + 8, 0, 2.7, 0.15, ["paintBeige", "paintBeige"], [W.hole(U + 2.2, 32 * IN), W.hole(U + 5.8, bathW * IN)]);
      W.wall("z", U + 4.6, -8, -4, 0, 2.7, 0.15, ["paintBeige", "tileWhite"]);
      W.door({ x: U + 2.2, z: -4, axis: "x", width: 32 * IN, t: 0.15, hinge: -1, swing: -1, open: true, name: "bedDoor", panel: "#f2efe8", frame: "#ffffff" });
      W.door({ x: U + 5.8, z: -4, axis: "x", width: bathW * IN, t: 0.15, hinge: 1, swing: -1, open: true, name: "bathDoor", panel: "#f2efe8", frame: "#ffffff", openAngle: fixes.bathdoor === "hinges" ? 1.05 : 1 });
      // living room and kitchen
      W.box(U + 6.9, 0, -3.7, U + 7.9, 0.9, -0.3, "#e8e4dc");
      W.box(U + 6.85, 0.9, -3.75, U + 7.95, 0.94, -0.25, "#3b3b3b", { solid: false });
      W.box(U + 7.6, 1.5, -3.7, U + 7.9, 2.3, -0.3, "#e8e4dc", { solid: false });
      W.box(U + 6.8, 0, -0.95, U + 7.9, 1.9, -0.1, "#d6d8da");
      // sofa under the west window, clear of the bedroom doorway
      W.box(U + 0.15, 0, -3.3, U + 0.95, 0.45, -1.5, "#6a7b8c");
      W.box(U + 0.15, 0.45, -3.3, U + 0.35, 0.85, -1.5, "#6a7b8c", { solid: false });
      W.box(U + 3.6, 0, -2.6, U + 4.8, 0.75, -1.6, "wood");
      W.box(U + 1.2, 0.003, -2.6, U + 2.6, 0.008, -1.4, "#a85d43", { solid: false, shadow: false });
      for (const [x, z] of [[2, -2], [6, -2]]) W.fixture(U + x, 2.7, z, { type: "can", intensity: 6 });
      W.area(U, -4, U + 8, 0, { hemi: 0.45, exposure: 1.15, sun: 0, lux: 420 });
      // bedroom
      W.box(U + 0.2, 0, -7.8, U + 2.2, 0.55, -5.6, "#e8e4dc");
      W.box(U + 0.2, 0.55, -7.8, U + 2.2, 0.62, -5.6, "#8095b0", { solid: false });
      W.box(U + 3.4, 0, -7.85, U + 4.4, 1.1, -7.3, "woodDark");
      W.fixture(U + 2.3, 2.7, -6, { type: "can", intensity: 5 });
      W.area(U, -8, U + 4.6, -4, { hemi: 0.45, exposure: 1.15, sun: 0, lux: 380 });
      // bathroom
      W.floor(U + 4.65, -7.95, U + 7.95, -4.05, 0.003, "tileWhite");
      W.box(U + 7.85, 0, -7.95, U + 7.95, 1.2, -4.05, "tileWhite", { solid: false });
      // toilet against the west wall
      W.cyl(U + 5.15, 0, -7.0, 0.2, 0.4, "#f6f6f4", { seg: 16 });
      W.box(U + 4.7, 0.4, -7.25, U + 4.92, 0.8, -6.75, "#f6f6f4");
      W.box(U + 4.95, 0.4, -7.2, U + 5.45, 0.44, -6.8, "#ffffff", { solid: false });
      // tub along the north wall
      W.box(U + 6.1, 0, -7.95, U + 7.95, 0.55, -7.2, "#f6f6f4");
      // sink with open space underneath (29 inches to the bottom)
      W.box(U + 7.45, 29 * IN, -6.3, U + 7.95, 34 * IN, -5.7, "#f6f6f4");
      W.cyl(U + 7.85, 0.3, -6.0, 0.025, 29 * IN - 0.3, "#c9ced3", { solid: false, seg: 8 });
      W.box(U + 7.92, 1.1, -6.35, U + 7.94, 1.8, -5.65, AI.mat("#c8d6de", { rough: 0.05, metal: 0.9 }), { solid: false });
      if (fixes.grabbars === "bars") {
        W.box(U + 4.72, 0.84, -7.9, U + 4.78, 0.88, -6.4, "steel", { solid: false });
        W.box(U + 4.72, 0.84, -7.9, U + 5.8, 0.88, -7.84, "steel", { solid: false });
      }
      W.fixture(U + 6.3, 2.7, -6, { type: "panel", intensity: 6 });
      W.area(U + 4.6, -8, U + 8, -4, { hemi: 0.5, exposure: 1.15, sun: 0, lux: 450 });
      // people
      W.person(U + 2.6, -1.2, -2.4, { shirt: "#3f7f5a" });
      W.person(DX + 12.7, -20.4, -PI / 2, { shirt: "#c2703d", hide: true, name: "friend3D" });
    },

    // ---------------------------------------------------------------- spots
    spots: [
      {
        id: "curb",
        name: "Curb cut",
        group: "Outside",
        pos: [-20.1, 1.0, 12.5],
        hit: [-21.8, -0.15, 11.8, -19.2, 1.2, 13.2],
        goto: [-24.5, 12.5, -PI / 2, -0.3],
        see: "A curb cut ramps from the parking-lot driveway up to the public sidewalk. A newspaper box sits at the bottom of the ramp.",
        tool: "look",
        reading: "Blocked",
        readingText: "The newspaper box leaves only about 12 inches on each side of the curb cut.",
        tryIt: "press 2 and try to roll up the curb cut.",
        checklist: [{ id: "CHEC-M #6", text: "Curb cuts are free of obstacles or barriers (e.g., parked car, leaf pile, newspaper box)." }],
        barrier: true,
        affects: ["maya", "rosa"],
        fixes: [
          { id: "movebox", label: "Move the newspaper box", cost: 0, works: true, smooth: { maya: "The curb cut is clear. You roll up onto the sidewalk without slowing down.", rosa: "The curb cut is clear, and the newspaper box is out of your way." } },
          DO_NOTHING,
        ],
        zone: [-24.2, 11.3, -21.2, 13.7],
        encounter: {
          maya: {
            title: "The curb cut is blocked",
            text: "The newspaper box blocks the curb cut. There's no other ramp up onto the sidewalk.",
            options: [{ label: "Roll down the driveway, into traffic, to get around it", cost: 2, do: (api) => api.E.teleport(-17.6, 12.5, -PI / 2) }],
          },
          rosa: {
            title: "Something in the way",
            text: "You don't see the newspaper box on the curb cut, and you walk right into it.",
            options: [{ label: "Rub your bruised shin and keep going", cost: 1 }],
          },
        },
        who: "city",
        whoWhy: "The curb cut is part of the public sidewalk, so the city is responsible for keeping it clear.",
      },
      {
        id: "sidewalk",
        name: "Sidewalk to the entrance",
        group: "Outside",
        audit: true,
        pos: [-10.25, 0.8, 12.5],
        hit: [-11.2, -0.1, 11, -9.3, 0.3, 14],
        goto: [-14, 12.5, -PI / 2, -0.45],
        see: "The public sidewalk toward the entrance has wide cracks. One slab has heaved up above the next one.",
        tool: "tape",
        reading: "1 inch",
        readingText: "The raised edge of the slab is about 1 inch high.",
        measure: { a: [-11.02, 0, 12.2], b: [-11.02, 1 * IN, 12.2], label: "1 in" },
        tryIt: "press 2 and roll up to the raised slab.",
        checklist: [
          { id: "CHEC-M #9", text: "The route to the accessible entrance is free of loose gravel, debris, large cracks, and uneven pavement." },
          { id: "CHEC-LV #4", text: "The most accessible pathway has a stable, firm, slip-resistant surface AND is free of cracks measuring 1/4 inch or higher." },
        ],
        barrier: true,
        affects: ["maya", "rosa"],
        fixes: [
          { id: "patch", label: "Patch the sidewalk", cost: 1500, works: true, smooth: { maya: "The patched sidewalk is smooth and even. You roll right along.", rosa: "The new pavement is smooth and even. You walk at your normal pace." } },
          { id: "report", label: "Report it to the city", cost: 0, works: false, note: "City repairs can take months." },
          DO_NOTHING,
        ],
        zone: [-13, 11, -11.1, 14],
        encounter: {
          maya: {
            title: "A ledge in the sidewalk",
            text: "Your front casters hit the raised slab, and your chair nearly tips forward.",
            options: [{ label: "Pop a wheelie and force your chair over it", cost: 2, do: (api) => api.E.teleport(-8.8, 12.5, -PI / 2) }],
          },
          rosa: {
            title: "You trip",
            text: "Your foot catches on the raised edge of a slab, and you stumble.",
            options: [{ label: "Slow down and feel ahead with your cane", cost: 2 }],
          },
        },
        who: "city",
        whoWhy: "Public sidewalks are usually the city's job. In some cities, though, property owners have to repair the sidewalk in front of their building.",
      },
      {
        id: "level",
        name: "Path to the front door",
        group: "Entrance",
        audit: true,
        pos: [0, 0.7, -4.6],
        hit: [-1.6, -0.1, -5.6, 1.6, 0.25, -3.6],
        goto: [0, -0.4, 0, -0.38],
        see: "The path from the sidewalk to the front door. There are no steps or curbs at the door.",
        tool: "angle",
        reading: "1:50 (2%)",
        readingText: "The angle finder reads about 1 degree. That's a slope of 1:50, so the path counts as flat.",
        checklist: [
          { id: "CHEC-M #8", text: "At least one entrance is level with pathway (no curbs/steps) OR has a ramp or working lift." },
          { id: "CHEC-M #10", text: "The route (excluding ramps) is relatively flat (a slope of 1:20 or less)." },
        ],
        barrier: false,
        fixes: [{ id: "ramp", label: "Build a ramp anyway", cost: 1200, works: false }, LEAVE_IT],
        zone: [-2, -4, 2, -2.6],
        normal: { maya: "The entrance is level. You roll straight up to the door.", rosa: "There are no steps to find or trip on. You walk straight up to the door." },
      },
      {
        id: "heavydoor",
        name: "Front door",
        group: "Entrance",
        audit: true,
        pos: [0.3, 2.45, -5.75],
        hit: [-0.55, 0, -6.4, 0.55, 2.15, -5.7],
        goto: [0, -2.2, 0, -0.1],
        see: "The front door has a pull handle and no push-button opener.",
        tool: "force",
        reading: "12 lb",
        readingText: "You hook the force gauge on the handle and pull. It takes about 12 pounds of force to open the door.",
        checklist: [{ id: "CHEC-M #18", text: "The entrance door can be opened using the strength of only 2 fingers (5 lbs of force or less)." }],
        barrier: true,
        affects: ["maya"],
        fixes: [
          { id: "opener", label: "Install an automatic opener", cost: 2500, works: true, smooth: { maya: "The automatic opener swings the door open for you, and you roll right in." } },
          { id: "closer", label: "Adjust the door closer", cost: 150, works: true, smooth: { maya: "The door is light now. You push it open with one hand." } },
          DO_NOTHING,
        ],
        zone: { maya: [-1.6, -5.4, 1.6, -4.2] },
        encounter: {
          maya: {
            title: "The door is too heavy",
            text: "You pull hard, but the door is too heavy to open from your chair.",
            options: [
              { label: "Wait for someone to come out", cost: 2, help: "at the front door", do: (api) => { api.E.world.doors.front.set(true); api.toast("A neighbor comes out and holds the door for you.", "info"); } },
              { label: "Call your friend to come down", cost: 1, help: "at the front door", do: (api) => { api.E.world.doors.front.set(true); api.toast("Your friend comes down and holds the door.", "info"); } },
            ],
          },
        },
        who: "owner",
        whoWhy: "The front door is part of the building, which the landlord controls.",
      },
      {
        id: "glassdoor",
        name: "Glass door and wall",
        group: "Entrance",
        pos: [-2.6, 2.0, -5.8],
        hit: [-4, 0.3, -6.2, -0.6, 2.8, -5.8],
        goto: [-1, -2.2, 0, 0],
        see: "The front door is clear glass, set into a wall of clear glass. The door frame and the wall frames are the same silver color.",
        tool: "look",
        reading: "No contrast",
        readingText: "Nothing marks where the wall ends and the door begins. There's no automatic opener either.",
        tryIt: "press 3 and look at the entrance with low vision.",
        checklist: [{ id: "CHEC-LV #10", text: "The doors are automatic, OR there is contrast between the wall and the door or between the wall and the doorframe." }],
        barrier: true,
        affects: ["rosa"],
        fixes: [
          { id: "decal", label: "Add a contrast decal strip", cost: 50, works: true, smooth: { rosa: "A bright stripe across the glass shows exactly where the door is. You find the handle right away." } },
          DO_NOTHING,
        ],
        zone: { rosa: [-2, -5.4, 2, -4.2] },
        encounter: {
          rosa: {
            title: "Where's the door?",
            text: "You can't tell the door from the wall, and you walk into the glass.",
            options: [{ label: "Feel along the glass for the handle", cost: 2 }],
          },
        },
        who: "owner",
        whoWhy: "The entrance is part of the building, which the landlord controls.",
      },
      {
        id: "table",
        name: "Package table",
        group: "Lobby",
        pos: [2.7, 1.3, -18.6],
        hit: [2.0, 0, -19.1, 3.5, 1.05, -18.2],
        goto: [3, -15, 0, -0.3],
        see: "A table piled with packages sits in the corridor to the elevator.",
        tool: "tape",
        reading: "30 inches",
        readingText: "The path between the table and the wall is 30 inches wide.",
        measure: { a: [3.44, 0.9, -18.6], b: [4.2, 0.9, -18.6], label: "30 in" },
        tryIt: "press 2 and try to roll past the table.",
        checklist: [
          { id: "CHEC-M #28", text: "All public pathways (halls, aisles, etc.) and spaces within the facility are at least 36 inches wide." },
          { id: "CHEC-M #30", text: "Public spaces and pathways to access materials and services are clear and unobstructed by chairs, displays, or merchandise." },
        ],
        barrier: true,
        affects: ["maya", "rosa"],
        fixes: [
          { id: "movetable", label: "Move the table against the wall", cost: 0, works: true, smooth: { maya: "The package table is out of the way now. You roll straight to the elevator.", rosa: "The corridor is wide open. You walk straight to the elevator." } },
          DO_NOTHING,
        ],
        zone: [1.6, -17.9, 4.6, -16.6],
        encounter: {
          maya: {
            title: "Too narrow",
            text: "Your chair won't fit through the 30-inch gap beside the package table.",
            options: [{ label: "Ask someone to move the table", cost: 1, help: "in the lobby", do: (api) => api.E.world.remove("pkgTable") }],
          },
          rosa: {
            title: "Bump",
            text: "You bump into the package table, and a box falls to the floor.",
            options: [{ label: "Pick it up and keep going", cost: 1 }],
          },
        },
        who: "owner",
        whoWhy: "The lobby is a common area that the landlord controls.",
      },
      {
        id: "elevdoors",
        name: "Elevator doors",
        group: "Lobby",
        audit: true,
        pos: [3.1, 2.45, -23.7],
        hit: [2.5, 0, -24.3, 3.7, 2.2, -23.85],
        goto: [3.1, -21.2, 0, 0],
        see: "Call the elevator and watch how long the doors stay open.",
        tool: "timer",
        reading: "4 seconds",
        readingText: "The doors start closing 4 seconds after they open, and they don't reliably reopen when someone is in the way.",
        tryIt: "click the call button beside the doors, then try to roll in with the wheelchair (press 2).",
        checklist: [{ id: "CHEC-M #27", text: "The elevator doors remain open at least 10 seconds OR reopen if blocked by an object/person." }],
        barrier: true,
        affects: ["maya", "rosa"],
        fixes: [
          { id: "timer", label: "Adjust the door timer and sensor", cost: 200, works: true, smooth: { maya: "The doors wait for you. You roll in without rushing.", rosa: "The doors stay open long enough. You step in without rushing." }, after: (api) => openElevator(api, lastCall || 1) },
          DO_NOTHING,
        ],
        encounter: {
          maya: {
            title: "The doors are closing",
            text: "The elevator doors start closing before you're all the way in.",
            options: [
              { label: "Press the button again and hurry", cost: 1 },
              { label: "Wait for the next car", cost: 2 },
            ],
            after: (api) => openElevator(api, lastCall || 1, 30),
          },
          rosa: {
            title: "The doors are closing",
            text: "The elevator doors start closing before you're inside.",
            options: [
              { label: "Press the button again and hurry", cost: 1 },
              { label: "Wait for the next car", cost: 2 },
            ],
            after: (api) => openElevator(api, lastCall || 1, 30),
          },
        },
        who: "owner",
        whoWhy: "The landlord maintains the elevator.",
      },
      {
        id: "braille",
        name: "Elevator buttons and chime",
        group: "Lobby",
        audit: true,
        pos: [4.0, 1.55, -23.6],
        hit: [3.8, 0.85, -23.95, 4.15, 1.4, -23.5],
        goto: [3.4, -22.4, -0.45, -0.35],
        see: "The call buttons and the buttons inside the car. Ride the elevator and listen when it stops.",
        tool: "look",
        reading: "Braille and a chime",
        readingText: "The buttons have raised numbers and Braille. A chime sounds when the car stops at a floor.",
        checklist: [
          { id: "CHEC-LV #14", text: "Audible signals are provided at each elevator entrance to indicate which car is answering a call, AND audible signals are provided as the car passes or stops at a floor (tone or verbal announcement of floor)." },
          { id: "CHEC-LV #15", text: "All elevator control buttons are designated by Braille or by raised characters to the left of the button." },
        ],
        barrier: false,
        fixes: [{ id: "panel", label: "Replace the button panel anyway", cost: 800, works: false }, LEAVE_IT],
        normal: { rosa: "You feel the Braille on the buttons and press 3. A chime tells you when you reach your floor." },
      },
      {
        id: "rearexit",
        name: "Rear emergency exit",
        group: "Lobby",
        audit: true,
        pos: [-4, 0.6, -31.5],
        hit: [-4.6, -0.05, -32.4, -3.4, 0.3, -31.6],
        goto: [-4, -29.3, 0, -0.5],
        see: "The emergency exit at the back of the building. A metal sill runs across the bottom of the doorway.",
        tool: "tape",
        reading: "1 inch",
        readingText: "The door sill is about 1 inch high, with a square edge.",
        measure: { a: [-3.4, 0, -31.8], b: [-3.4, 1 * IN, -31.8], label: "1 in" },
        tryIt: "open the door, press 2 and try to roll out.",
        checklist: [{ id: "CHEC-M #16", text: "Threshold/doorsill is flat or no more than ¼ inch high." }],
        barrier: true,
        affects: ["maya"],
        fixes: [
          { id: "bevel", label: "Add small ramps on both sides of the sill", cost: 150, works: true },
          { id: "flat", label: "Replace it with a flat sill", cost: 900, works: true },
          DO_NOTHING,
        ],
        who: "owner",
        whoWhy: "The exit is part of the building, which the landlord controls. In my real audit this was the most serious barrier: in an emergency, a wheelchair user might not get out.",
      },
      {
        id: "lighting",
        name: "Hallway lighting",
        group: "3rd floor",
        audit: true,
        pos: [DX + 2, 2.35, -20.2],
        hit: [DX + 1.4, 2.4, -20.8, DX + 2.6, 2.75, -19.6],
        goto: [DX + 5.6, -20.2, PI / 2, 0.3],
        see: "The hallway walls are painted a dark color, and the lights are dim. Hold up the light meter.",
        tool: "light",
        reading: "120 lux",
        readingText: "Your light meter reads 120 lux in the middle of the hallway.",
        tryIt: "press 3 to see the hallway with low vision.",
        checklist: [{ id: "CHEC-LV #23", text: "The lighting level in a typical hallway is greater than 300 lux." }],
        barrier: true,
        affects: ["rosa"],
        fixes: [
          { id: "led", label: "Install brighter LED fixtures", cost: 300, works: true, smooth: { rosa: "The hallway is bright now. You can see the doors, the floor and the walls clearly." } },
          DO_NOTHING,
        ],
        zone: { rosa: [DX + 1.9, -21.2, DX + 4.3, -19.2] },
        encounter: {
          rosa: {
            title: "Too dark to see",
            text: "In the dim hallway, the dark walls, the floor and the doors blur together.",
            options: [{ label: "Move slowly, with one hand on the wall", cost: 2 }],
          },
        },
        who: "owner",
        whoWhy: "Hallway lighting is in a common area that the landlord controls.",
      },
      {
        id: "cabinet",
        name: "Fire-extinguisher cabinet",
        group: "3rd floor",
        pos: [DX - 0.5, 1.9, -19.5],
        hit: [DX - 0.85, 0.95, -19.55, DX - 0.15, 1.65, -19.25],
        goto: [DX - 0.5, -20.6, PI, -0.15],
        see: "A fire-extinguisher cabinet on the hallway wall, at chest height. There's nothing on the floor below it.",
        tool: "tape",
        reading: "8 inches out",
        readingText: "The cabinet sticks 8 inches out from the wall. Its bottom edge is about 39 inches up, too high for a cane to find.",
        measure: { a: [DX - 0.85, 1.0, -19.3], b: [DX - 0.85, 1.0, -19.3 - 8 * IN], label: "8 in" },
        checklist: [{ id: "CHEC-LV #13", text: "The pathway is at least 3 feet (36 inches) wide, AND any objects posted on walls above waist level (27 inches) protrude no more than 4 inches into the pathway, AND headroom is maintained at 80 inches." }],
        barrier: true,
        affects: ["rosa"],
        fixes: [
          { id: "recess", label: "Recess the cabinet into the wall", cost: 250, works: true, smooth: { rosa: "The fire-extinguisher cabinet sits flush with the wall now. Nothing sticks out." } },
          { id: "planter", label: "Put a planter underneath so a cane finds it", cost: 75, works: true, smooth: { rosa: "Your cane taps the planter under the fire-extinguisher cabinet, so you step around it." } },
          DO_NOTHING,
        ],
        zone: { rosa: [DX - 1.8, -20.2, DX + 0.8, -19.2] },
        encounter: {
          rosa: {
            title: "Ow",
            text: "Your cane sweeps right under the fire-extinguisher cabinet, and you hit your shoulder on it.",
            options: [{ label: "Keep going, hurt", cost: 2 }],
          },
        },
        who: "owner",
        whoWhy: "The hallway is a common area that the landlord controls.",
      },
      {
        id: "signs",
        name: "Unit numbers",
        group: "3rd floor",
        pos: [DX - 3, 2.6, -21.0],
        hit: [DX - 3.35, 1.9, -21.2, DX - 2.65, 2.45, -20.9],
        goto: [DX - 3, -19.8, 0, 0.35],
        see: "Each apartment door has a small number plate above it.",
        tool: "tape",
        reading: "84 inches up",
        readingText: "The unit numbers are small, thin, gray letters on a beige plate, mounted about 7 feet (84 inches) up.",
        tryIt: "press 3 and try to read the numbers with low vision.",
        checklist: [{ id: "CHEC-LV #17", text: "Signs inside the building are located at eye level (4.5–6 feet, or 54–72 inches) AND are written in a large, simple, bold font AND contain contrast (dark background with light text or light background with dark text)." }],
        barrier: true,
        affects: ["rosa"],
        fixes: [
          { id: "newsigns", label: "Put up new signs at eye level", cost: 400, works: true, smooth: { rosa: "Big, bold numbers at eye level. You spot 3B from down the hall." } },
          DO_NOTHING,
        ],
        zone: { rosa: [DX - 11, -21.2, DX + 1.8, -19.2] },
        encounter: {
          rosa: {
            title: "Which door is 3B?",
            text: "The unit numbers are tiny and too high to read. You can't find unit 3B.",
            options: [
              { label: "Use your phone's magnifier at every door", cost: 1, do: (api) => { api.E.setBeacon([DX - 3, -20.5]); api.toast("Door after door... there it is: 3B, on the north side.", "info"); } },
              { label: "Knock on doors and ask", cost: 2, help: "finding the right door", do: (api) => { api.E.setBeacon([DX - 3, -20.5]); api.toast("A neighbor points you to 3B.", "info"); } },
            ],
          },
        },
        who: "owner",
        whoWhy: "Hallway signs are in a common area that the landlord controls.",
      },
      {
        id: "bathdoor",
        name: "Bathroom doorway",
        group: "Apartment",
        pos: [UX + 5.8, 2.4, -3.85],
        hit: [UX + 5.3, 0, -4.3, UX + 6.3, 2.15, -3.75],
        goto: [UX + 5.8, -1.6, 0, 0],
        see: "The doorway into the apartment's bathroom. The door is open.",
        tool: "tape",
        reading: "30 inches",
        readingText: "With the door open, the bathroom doorway measures 30 inches wide.",
        measure: { a: [UX + 5.8 - 15 * IN, 1.0, -3.9], b: [UX + 5.8 + 15 * IN, 1.0, -3.9], label: "30 in" },
        tryIt: "press 2 and try to roll in.",
        checklist: [{ id: "CHEC-M #39", text: "Entrance and stall doorways measure at least 32 inches wide." }],
        barrier: true,
        affects: ["maya"],
        fixes: [
          { id: "widen", label: "Widen the doorway", cost: 1500, works: true, smooth: { maya: "The doorway is wide. You roll into the bathroom easily." } },
          { id: "hinges", label: "Install offset hinges (gains about 2 inches)", cost: 100, works: true, smooth: { maya: "The offset hinges swing the door out of the way. The doorway is just wide enough, and you roll through." } },
          DO_NOTHING,
        ],
        zone: { maya: [UX + 5.0, -3.9, UX + 6.6, -2.7] },
        encounter: {
          maya: {
            title: "You don't fit",
            text: "The bathroom doorway is only 30 inches wide. Your wheelchair doesn't fit.",
            options: [
              { label: "Transfer to a desk chair with your friend's help", cost: 3, help: "in the bathroom", do: (api) => api.E.teleport(UX + 6.2, -5.0, PI / 4) },
              { label: "Leave without reaching your goal", leave: "Maya couldn't get into the bathroom and went home before dinner." },
            ],
          },
        },
        who: "owner",
        whoWhy: "The landlord owns the building, including the units. The law card below asks what the law says about changes inside a unit.",
      },
      {
        id: "grabbars",
        name: "Walls by the toilet",
        group: "Apartment",
        pos: [UX + 4.9, 1.5, -6.2],
        hit: [UX + 4.68, 0.6, -7.6, UX + 5.2, 1.4, -6.3],
        goto: [UX + 6.4, -5.2, 0.7, -0.27],
        see: "The walls beside the toilet.",
        tool: "look",
        reading: "No grab bars",
        readingText: "The walls beside the toilet are bare. There are no grab bars.",
        checklist: [{ id: "CHEC-M #42", text: "Grab bars are mounted on two sidewalls close to the toilet." }],
        barrier: true,
        affects: ["maya"],
        fixes: [
          { id: "bars", label: "Install grab bars", cost: 250, works: true, smooth: { maya: "There are grab bars beside the toilet. You transfer safely, on your own." } },
          DO_NOTHING,
        ],
        zone: { maya: [UX + 4.7, -7.9, UX + 6.0, -5.6] },
        encounter: {
          maya: {
            title: "No grab bars",
            text: "There are no grab bars by the toilet. You can't transfer from your chair to the toilet safely on your own.",
            options: [
              { label: "Ask your friend to help, giving up your privacy", cost: 2, help: "in the bathroom" },
              { label: "Skip it and leave", leave: "Maya couldn't use the bathroom safely and went home before dinner." },
            ],
          },
        },
        who: "owner",
        whoWhy: "The landlord owns the building, including the units. The law card below asks what the law says about changes inside a unit.",
      },
      {
        id: "sink",
        name: "Sink",
        group: "Apartment",
        pos: [UX + 7.7, 1.35, -6.0],
        hit: [UX + 7.4, 0.6, -6.35, UX + 7.95, 0.9, -5.65],
        goto: [UX + 6.3, -6.0, -PI / 2, -0.6],
        see: "A wall-mounted sink with open space underneath.",
        tool: "tape",
        reading: "29 inches",
        readingText: "The bottom of the sink is 29 inches above the floor, with open knee space underneath.",
        measure: { a: [UX + 7.7, 0, -5.7], b: [UX + 7.7, 29 * IN, -5.7], label: "29 in" },
        checklist: [{ id: "CHEC-M #43", text: "There is clear space under the sink for knee clearance (i.e., not a vanity style) and the bottom of the sink (excluding pipes) measures at least 29 inches from the floor." }],
        barrier: false,
        fixes: [{ id: "newsink", label: "Replace the sink anyway", cost: 400, works: false }, LEAVE_IT],
        zone: { maya: [UX + 6.6, -6.9, UX + 7.5, -5.1] },
        normal: { maya: "The sink has open space underneath. You roll right up and wash your hands." },
      },
    ],

    // ---------------------------------------------------------------- visitors
    visitors: {
      maya: {
        intro: "Your friend lives on the 3rd floor of University Square Apartments and invited you to dinner. You just parked in the accessible space.",
        goal: "Get to your friend's apartment (3D) and use the bathroom before dinner.",
        opening: "You get out of your car in the accessible space. The building's front door is around the corner, past the driveway.",
        objectives: [
          { id: "lobby", text: "Get into the building", zone: [-6, -12, 6, -7], at: [0, -9] },
          { id: "floor3", text: "Take the elevator to the 3rd floor", at: [3.1, -22.6] },
          { id: "friend", text: "Go to your friend's apartment, 3D", at: [DX + 12, -20.4] },
          { id: "toilet", text: "Use the bathroom", zone: [UX + 4.7, -7.9, UX + 6.0, -5.6], at: [UX + 5.4, -6.4] },
          { id: "wash", text: "Wash your hands at the sink", zone: [UX + 6.6, -6.9, UX + 7.5, -5.1], at: [UX + 7.0, -6.0] },
        ],
        success: "Maya reached her friend's apartment and used the bathroom on her own before dinner.",
        successHelp: "Maya reached her friend's apartment but needed help",
        missSuffix: "before dinner",
        onStart: (api) => {
          const f = api.E.world.named.friend3D;
          if (f) f.visible = true;
        },
      },
      rosa: {
        intro: "Unit 3B is for rent, and you're meeting the leasing agent there for a tour. You just got off the bus.",
        goal: "Find unit 3B and tour it as a possible new home.",
        opening: "You step off the bus. The building is down the sidewalk to your right, past a driveway.",
        objectives: [
          { id: "lobby", text: "Get into the building", zone: [-6, -12, 6, -7], at: [0, -9] },
          { id: "floor3", text: "Take the elevator to the 3rd floor", at: [3.1, -22.6] },
          { id: "find3B", text: "Find unit 3B and go in" },
          { id: "tour", text: "Tour the apartment: see the bedroom", zone: [UX + 0.2, -7.8, UX + 4.4, -4.4], at: [UX + 2.2, -6] },
        ],
        success: "Rosa found unit 3B on her own and toured it.",
        successHelp: "Rosa found unit 3B and toured it, but needed help",
        missSuffix: "without seeing unit 3B",
      },
    },

    law: {
      prompt: "Laws don't fix barriers by themselves, but they decide who has to. Which laws do you think apply to an apartment building like this one? Would the answer be the same for the lobby, a common area, and your friend's bathroom, inside a unit?",
      hint: "Laws to look up: the Fair Housing Act, the Americans with Disabilities Act (ADA) and Section 504 of the Rehabilitation Act. Search HUD's website for \"Fair Housing Act accessibility requirements\" to see which parts of a building each one covers.",
      lawButton: "A law can require a fix, but a person or an agency still has to make it. Who would do the work here?",
    },
  };
})();
