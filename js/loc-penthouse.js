"use strict";
/*
  The Aurora Penthouse: a luxury apartment at the top of a tower. The name, the layout and every
  barrier in it are made up for the game. It is a reward place: you can also open it from the place list.
*/
(function () {
  const AI = window.AI;
  const IN = AI.IN;
  const PI = Math.PI;
  const GH = 4.2; // ceiling of the great room
  const H = 3.2; // ceiling of the lobby, the hall and the bathroom
  const SILL = 2 * IN;

  const DO_NOTHING = { id: "none", label: "Do nothing", cost: 0, works: false };
  const LEAVE_IT = { id: "none", label: "Leave it as it is", cost: 0, works: false };

  AI.LOCATIONS.penthouse = {
    id: "penthouse",
    name: "Aurora Penthouse",
    where: "Luxury apartment on the 40th floor",
    blurb: "A private elevator lobby, a front door, a great room with a kitchen island, a glass terrace door, a long hallway and a spa bathroom.",
    lists: "CHEC-M and CHEC-LV",
    owner: "the owner",
    brief: "You're inspecting a luxury penthouse that its owner wants to rent out to guests: the private elevator lobby, the front door, the great room with its kitchen island and glass wall, the terrace door, the hallway and the bathroom. Walk around with 1, roll with 2, and see it with low vision with 3. Look for the yellow ? markers.",
    attract: { cx: 0, cz: -6, r: 10, lx: 0, lz: -8, h: 3.4, a0: PI / 2, span: 0.4 },
    start: {
      inspector: { x: 0, z: 4.6, yaw: 0 },
      maya: { x: 0, z: 4.6, yaw: 0 },
      rosa: { x: 0, z: 4.6, yaw: 0 },
    },

    build(W, fixes) {
      W.defaultArea = { hemi: 1.0, exposure: 1.0, sun: 1, lux: 20000 };
      const pw = (fixes.phDoor ? 32 : 30) * IN; // the front door: clear width with the door open
      const dw = 36 * IN; // terrace door
      const wall = (axis, c, a0, a1, y0, y1, t, m, holes) => W.wall(axis, c, a0, a1, y0, y1, t, m, holes || []);
      const brass = AI.mat("#b08d57", { metal: 0.7, rough: 0.35 });

      // ---- the city far below and around: a hazy ground and a skyline of plain blocks
      W.box(-700, -260, -700, 700, -250, 700, "#8f969e", { solid: false, shadow: false });
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * PI * 2 + 0.3, d = 90 + ((i * 37) % 70);
        const x = Math.cos(a) * d, z = Math.sin(a) * d - 40, w = 12 + ((i * 13) % 18), hgt = 60 + ((i * 53) % 150);
        W.box(x - w / 2, -250, z - w / 2, x + w / 2, -250 + hgt + 120, z + w / 2, ["#9aa5b1", "#8995a3", "#aab3be", "#7f8b99"][i % 4], { solid: false, shadow: false });
      }

      // ---- private elevator lobby
      W.room(-3, 0, 3, 6, { h: H, floor: "marbleDark", wall: "paintBeige", ceil: "#e8e3d8", base: "#2c2a2a", skip: ["n"] });
      for (const z of [1.6, 4.4]) W.fixture(0, H - 0.05, z, { type: "can", intensity: 6, glowI: 1.2 });
      W.area(-3, 0, 3, 6, { hemi: 0.5, exposure: 1.15, sun: 0, lux: 380 });
      // the elevator doors
      W.box(-0.62, 0, 5.84, -0.02, 2.3, 5.9, "steel", { solid: false });
      W.box(0.02, 0, 5.84, 0.62, 2.3, 5.9, "steel", { solid: false });
      W.box(-0.7, 0, 5.82, 0.7, 2.38, 5.86, "#2b2d30", { solid: false, shadow: false });
      // call panel: a flat touchscreen, or raised buttons once it is fixed
      W.box(1.0, 0.95, 5.84, 1.5, 1.45, 5.9, "#101214", { solid: false });
      if (fixes.phPanel === "buttons") {
        for (const [y, t] of [[1.28, "▲"], [1.1, "▼"]]) {
          W.sign(1.25, y, 5.795, 0.07, 0.07, PI, { bg: "#d9c58a", fg: "#1b1b1b", lines: [{ text: t, size: 0.7, bold: true }] }, { backing: false });
          for (const dx of [-0.03, 0.03]) for (const dy of [-0.025, 0, 0.025]) W.box(1.25 + dx - 0.004, y - 0.075 + dy - 0.004, 5.84, 1.25 + dx + 0.004, y - 0.075 + dy + 0.004, 5.86, "#e8e2d0", { solid: false, shadow: false });
        }
      } else {
        W.sign(1.25, 1.2, 5.838, 0.34, 0.4, PI, { bg: "#16191c", fg: "#3a4048", lines: [{ text: "▲", size: 0.4, bold: true }, { text: "▼", size: 0.4, bold: true }] }, { backing: false });
      }
      // apartment plaque by the front door: small bronze on bronze, low on the wall, or large and clear
      if (fixes.phPlaque === "large") {
        W.sign(-1.35, 1.62, 0.115, 0.46, 0.26, 0, { bg: "#14213d", fg: "#ffffff", lines: [{ text: "PENTHOUSE", size: 0.42, bold: true }, { text: "Aurora · 40", size: 0.28, bold: true }] });
      } else {
        W.sign(-1.35, 0.98, 0.115, 0.15, 0.09, 0, { bg: "#7a6238", fg: "#8e7545", lines: [{ text: "PENTHOUSE 40", size: 0.3, weight: "300" }] });
      }
      W.person(-1.9, 4.9, 0.5, { shirt: "#5b4a7a" });
      W.pot(2.3, 0, 5.2, 1.1, "shrub", "clay");
      W.pot(-2.3, 0, 5.2, 1.1, "shrub", "clay");

      // ---- the great room
      W.room(-12, -14, 12, 0, {
        h: GH, floor: "marble", wall: "paintGallery", ceil: "#f4f1ea", base: "#2b2b2b", skip: ["n"],
        holes: { s: [W.hole(0, pw)], e: [W.hole(-4.5, 1.6)] },
      });
      W.door({
        x: 0, z: 0, axis: "x", width: pw, t: 0.2, hinge: -1, swing: -1, name: "phFront", panel: "#5a3a24", frame: "#3d2819",
        handle: "pull", handleMat: brass, openAngle: fixes.phDoor === "hinges" ? 1.05 : 1,
      });
      // north wall: floor-to-ceiling glass in thin dark frames, with the terrace door in it
      const fr = "#23262a";
      const decal = fixes.phGlass === "decal";
      for (const [a, b] of [[-12, 5 - dw / 2 - 0.05], [5 + dw / 2 + 0.05, 12]]) {
        W.box(a, 0, -14.02, b, GH, -13.98, "glass");
        for (let x = Math.ceil(a / 3) * 3; x <= b + 0.01; x += 3) W.box(x - 0.03, 0, -14.05, x + 0.03, GH, -13.95, fr, { solid: false });
        if (decal) W.box(a, 1.4, -13.975, b, 1.52, -13.965, "#2d2f33", { solid: false, shadow: false });
      }
      W.box(5 - dw / 2 - 0.05, 2.21, -14.05, 5 + dw / 2 + 0.05, GH, -13.95, "glass");
      W.box(-12, 2.17, -14.06, 12, 2.25, -13.94, fr, { solid: false });
      W.box(-12, GH - 0.08, -14.06, 12, GH, -13.94, fr, { solid: false });
      W.box(-12, 0, -14.06, 12, 0.08, -13.94, fr, { solid: false });
      const sill = fixes.phSill === "flat" ? 0 : SILL;
      W.door({ x: 5, z: -14, axis: "x", width: dw, t: 0.2, hinge: 1, swing: 1, glass: true, panel: fr, frame: fr, name: "phTerrace", sill, handle: "pull", handleMat: brass, decal: decal ? "#2d2f33" : null });
      if (fixes.phSill === "bevel") {
        W.ramp(4.55, -13.87, 5.45, -13.12, "z", sill, 0, "#9a968e");
        W.ramp(4.55, -14.88, 5.45, -14.13, "z", 0, sill, "#9a968e");
      }
      // kitchen along the west wall, with a 42 inch island
      W.box(-11.9, 0, -10.5, -11.25, 0.88, -1.5, "#e9e6df");
      W.box(-11.95, 0.88, -10.55, -11.2, 0.92, -1.45, "#2f3236", { solid: false });
      W.box(-11.9, 1.5, -10.5, -11.55, 2.9, -1.5, "#e9e6df", { solid: false });
      W.box(-11.9, 0, -10.5, -10.75, 2.4, -9.9, "#c9ced3"); // tall fridge
      const isl = [-9.4, -6.6, -5.6, -4.9]; // x0, z0, x1, z1
      const hi = 42 * IN, lo = 34 * IN;
      const part = (xa, xb, top) => {
        W.box(xa, 0, isl[1], xb, top - 0.04, isl[3], "#e9e6df");
        W.box(xa - 0.05, top - 0.04, isl[1] - 0.05, xb + 0.05, top, isl[3] + 0.05, "#e7e1d6");
      };
      if (fixes.phIsland === "lower") { part(isl[0], isl[0] + 1.6, lo); part(isl[0] + 1.6, isl[2], hi); } else part(isl[0], isl[2], hi);
      for (const x of [-8.6, -7.5, -6.4]) { W.cyl(x, 0, -7.2, 0.19, 0.7, "#3b3e42", { seg: 10 }); W.cyl(x, 0.7, -7.2, 0.21, 0.06, "#6a5436", { seg: 10 }); }
      W.person(-4.3, -5.9, PI / 2, { shirt: "#c2703d" });
      // living area
      W.rugX(-7.2, -13.2, -1.4, -8.2, 0.012, "rugBlue");
      W.box(-6.8, 0, -13.1, -2.6, 0.42, -11.9, "#6e7a86");
      W.box(-6.8, 0.42, -13.1, -2.6, 0.95, -12.7, "#6e7a86", { solid: false });
      W.box(-5.6, 0, -10.6, -3.9, 0.36, -9.4, "#2a2c30");
      W.box(-5.6, 0.36, -10.6, -3.9, 0.39, -9.4, AI.mat("glass", {}), { solid: false });
      W.chandelier(-4.2, GH, -10.0, 0.8);
      // dining table
      W.box(1.8, 0.74, -9.2, 6.6, 0.78, -7.8, "woodDark");
      for (const x of [2.4, 4.2, 6.0]) for (const z of [-9.6, -7.4]) W.box(x - 0.2, 0, z - 0.2, x + 0.2, 0.45, z + 0.2, "#d8d2c4");
      W.box(1.9, 0, -9.1, 2.0, 0.74, -9.0, "woodDark");
      W.box(6.4, 0, -9.1, 6.5, 0.74, -9.0, "woodDark");
      W.box(1.9, 0, -8.0, 2.0, 0.74, -7.9, "woodDark");
      W.box(6.4, 0, -8.0, 6.5, 0.74, -7.9, "woodDark");
      // fireplace wall and art
      W.box(11.4, 0, -13, 11.9, 3.2, -8, "marbleDark");
      W.box(11.35, 0.35, -11.5, 11.4, 0.75, -9.5, "#ff9a3c", { solid: false, shadow: false });
      for (const [z, sd] of [[-2, 3], [-6.9, 4]]) W.paintingX(11.86, 1.9, z, 1.6, 1.2, -PI / 2, sd, undefined, { light: true });
      W.paintingX(6, 2.0, -0.11, 2.2, 1.5, PI, 5, undefined, { light: true });
      W.paintingX(9.5, 2.0, -0.11, 1.6, 1.2, PI, 6, undefined, { light: true });
      W.pot(-11.0, 0, -13.0, 1.5, "shrub", "clay");
      W.pot(11.0, 0, -13.2, 1.5, "shrub", "clay");
      // lights
      for (const [x, z] of [[-6, -4], [0, -4], [6, -4], [-4, -10], [4, -11]]) W.fixture(x, GH - 0.05, z, { type: "can", intensity: 6, dist: 14, glowI: 1.2 });
      W.area(-12, -14, 12, 0, { hemi: 1.0, exposure: 1.2, sun: 1, lux: 900 });

      // ---- the terrace
      W.floor(-12.4, -20.2, 12.4, -14, 0, "tileFloor", { thick: 0.3 });
      W.railing([[-12.2, -14.1], [-12.2, -19.9], [12.2, -19.9], [12.2, -14.1]], 0.005, { h: 1.1, mat: "steel", mid: false });
      W.box(-12.2, 0.2, -19.93, 12.2, 1.1, -19.87, "glass", { solid: false });
      W.box(-12.23, 0.2, -19.9, -12.17, 1.1, -14.1, "glass", { solid: false });
      W.box(12.17, 0.2, -19.9, 12.23, 1.1, -14.1, "glass", { solid: false });
      for (const x of [-8, 8]) {
        W.box(x - 0.6, 0, -17.8, x + 0.6, 0.42, -16.6, "#c9c2b4");
        W.box(x - 0.6, 0.42, -17.8, x + 0.6, 0.85, -17.5, "#c9c2b4", { solid: false });
      }
      W.pot(-3, 0, -19, 1.4, "shrub", "clay");
      W.pot(10, 0, -19, 1.4, "shrub", "clay");
      W.area(-12.4, -20.2, 12.4, -14, { hemi: 1.0, exposure: 1.0, sun: 1, lux: 18000 });

      // ---- the hallway to the bathroom
      const bright = fixes.phHall === "led";
      W.room(12, -6, 20, -3, {
        h: H, floor: "parquet", wall: "paintDark", ceil: "#4a4448", base: "#1b1819", skip: ["w"],
        holes: { s: [W.hole(17.6, 34 * IN)] },
      });
      W.door({ x: 17.6, z: -3, axis: "x", width: 34 * IN, t: 0.2, hinge: 1, swing: 1, open: true, name: "phBathDoor", panel: "#2c2420", frame: "#1d1713", handle: "pull", handleMat: brass });
      // a marble bench that leaves 30 inches along the south wall
      if (fixes.phPath !== "move") {
        W.box(14.2, 0, -5.9, 16.6, 0.5, -3.1 - 30 * IN, AI.mat("marbleDark", { tint: "#9aa4a0" }), { name: "phBench" });
        W.box(14.15, 0.5, -5.9, 16.65, 0.55, -3.1 - 30 * IN + 0.05, "#2a2a2a", { solid: false, name: "phBench_top" });
      }
      W.fixture(15.6, H - 0.02, -4.5, { type: "can", intensity: bright ? 6 : 2.0, glowI: bright ? 1.5 : 0.3 });
      W.fixture(18.6, H - 0.02, -4.5, { type: "can", intensity: bright ? 6 : 2.0, glowI: bright ? 1.5 : 0.3 });
      W.area(12, -6, 20, -3, { hemi: bright ? 0.45 : 0.12, exposure: 1.05, sun: 0, lux: bright ? 350 : 120 });
      W.paintingX(13.6, 1.7, -5.88, 0.9, 1.1, 0, 7, undefined, { light: true });
      W.pot(19.3, 0, -5.2, 1.0, "shrub", "clay");

      // ---- the bathroom
      W.room(14, -3, 20, 3, { h: H, floor: "tileWhite", wall: "tileWhite", ceil: "#f2efe8", base: "#cfcac0", skip: ["n"] });
      W.fixture(17, H - 0.02, 0, { type: "panel", intensity: 6 });
      W.area(14, -3, 20, 3, { hemi: 0.5, exposure: 1.15, sun: 0, lux: 450 });
      // toilet on the west wall, with a grab bar on the wall behind it and on the side wall
      W.cyl(14.75, 0, 2.2, 0.2, 0.4, "#f6f6f4", { seg: 16 });
      W.box(14.3, 0.4, 1.95, 14.52, 0.8, 2.45, "#f6f6f4");
      W.box(14.12, 0.84, 0.7, 14.18, 0.88, 2.9, "steel", { solid: false });
      W.box(14.12, 0.84, 2.84, 15.4, 0.88, 2.9, "steel", { solid: false });
      // soaking tub along the south wall
      W.box(15.8, 0, 2.0, 18.6, 0.6, 2.9, "#f6f6f4");
      W.box(15.9, 0.6, 2.1, 18.5, 0.62, 2.8, "#9ec3d6", { solid: false });
      // vanity on the east wall: a closed cabinet, or a wall-hung sink with room for knees
      if (fixes.phVanity === "wallsink") {
        W.box(19.15, 29 * IN, -1.6, 19.9, 34 * IN, 0.2, "#f6f6f4");
        W.cyl(19.8, 0.3, -0.7, 0.025, 29 * IN - 0.3, "#c9ced3", { solid: false, seg: 8 });
      } else {
        W.box(19.15, 0, -1.6, 19.9, 0.86, 0.2, "#3a3e44");
        W.box(19.1, 0.86, -1.65, 19.95, 0.9, 0.25, "#e7e1d6");
        W.box(19.3, 0.9, -1.1, 19.8, 0.94, -0.3, "#f6f6f4", { solid: false });
      }
      W.box(19.885, 1.1, -1.65, 19.9, 1.9, 0.25, AI.mat("#c8d6de", { rough: 0.05, metal: 0.9 }), { solid: false });
    },

    spots: [
      {
        id: "phPanel",
        name: "Elevator call panel",
        group: "Lobby",
        pos: [1.25, 1.85, 5.8],
        hit: [0.95, 0.9, 5.6, 1.55, 1.5, 5.92],
        goto: [1.25, 3.4, PI, -0.15],
        see: "A flat, smooth touchscreen beside the private elevator. There's nothing to feel with your fingers.",
        tool: "look",
        reading: "No raised characters",
        readingText: "The panel is a flat glass touchscreen. There are no raised characters or Braille beside any button.",
        tryIt: "press 3 and try to tell the two buttons apart.",
        checklist: [{ id: "CHEC-LV #15", text: "All elevator control buttons are designated by Braille or by raised characters to the left of the button." }],
        barrier: true,
        affects: ["rosa"],
        fixes: [
          { id: "buttons", label: "Replace it with raised buttons that have Braille", cost: 900, works: true, smooth: { rosa: "The buttons are raised, with Braille beside each one. You find the right one by touch." } },
          DO_NOTHING,
        ],
        encounter: {
          rosa: {
            title: "Which button?",
            text: "The flat screen has no edges or bumps. With low vision, you can't tell which button is which.",
            options: [{ label: "Ask the concierge on the phone", cost: 1, help: "calling the elevator" }, { label: "Press one and hope", cost: 2 }],
          },
        },
        who: "owner",
        whoWhy: "The panel is part of the penthouse's private elevator, which the owner controls.",
      },
      {
        id: "phPlaque",
        name: "Apartment plaque",
        group: "Lobby",
        pos: [-1.35, 1.6, 0.4],
        hit: [-1.5, 0.82, 0.0, -1.2, 1.14, 0.3],
        goto: [-1.35, 2.4, 0, -0.35],
        see: "A tiny bronze plaque with bronze lettering, low on the wall beside the front door.",
        tool: "tape",
        reading: "40 in high, tiny print",
        readingText: "The plaque is about 40 inches off the floor. The letters are thin, small and almost the same color as the plaque.",
        measure: { a: [-1.35, 0, 0.14], b: [-1.35, 0.98, 0.14], label: "40 in" },
        tryIt: "press 3 and try to read it.",
        checklist: [{ id: "CHEC-LV #17", text: "Signs inside the building are located at eye level (4.5–6 feet, or 54–72 inches) AND are written in a large, simple, bold font AND contain contrast (dark background with light text or light background with dark text)." }],
        barrier: true,
        affects: ["rosa"],
        fixes: [
          { id: "large", label: "Install a large white-on-navy plaque at eye level", cost: 350, works: true, smooth: { rosa: "The new plaque is big and bold, right at eye level. You read PENTHOUSE from across the lobby." } },
          DO_NOTHING,
        ],
        zone: { rosa: [-1.9, 0.9, -0.8, 2.2] },
        encounter: {
          rosa: {
            title: "Which door is it?",
            text: "You can't read the tiny bronze plaque, even up close.",
            options: [{ label: "Lean in until your nose almost touches it", cost: 2 }, { label: "Ask the concierge to confirm the number", cost: 1, help: "finding the right door" }],
          },
        },
        who: "owner",
        whoWhy: "The owner picks the signs at their own front door.",
      },
      {
        id: "phDoor",
        name: "Front door",
        group: "Entry",
        pos: [0, 2.6, 0.45],
        hit: [-0.65, 0, -0.35, 0.65, 2.25, 0.35],
        goto: [0, 3.0, 0, -0.1],
        see: "The penthouse's front door: a tall dark wood door in a wall of white paint.",
        tool: "tape",
        reading: "30 inches clear",
        readingText: "With the door open at 90 degrees, the clear opening is 30 inches wide. The door itself is about 32 inches wide.",
        measure: { a: [-15 * IN, 1.0, 0.14], b: [15 * IN, 1.0, 0.14], label: "30 in clear" },
        tryIt: "press 2 and roll through.",
        checklist: [{ id: "CHEC-M #23", text: "The doorway measures at least 32 inches wide." }],
        barrier: true,
        affects: ["maya"],
        fixes: [
          { id: "widen", label: "Replace it with a 36-inch door (gives 32 inches clear)", cost: 2200, works: true, smooth: { maya: "The new door is wider. You roll through with room to spare." } },
          { id: "hinges", label: "Install offset hinges (gains about 2 inches)", cost: 150, works: true, smooth: { maya: "The offset hinges swing the door out of the way. You have 32 inches, just enough, and you roll through." } },
          DO_NOTHING,
        ],
        zone: { maya: [-1.4, 0.2, 1.4, 1.8] },
        encounter: {
          maya: {
            title: "You don't fit",
            text: "Even with the door open, the clear opening is only 30 inches. Your wheelchair doesn't fit.",
            options: [
              { label: "Ask the concierge to carry the chair around through the service entrance", cost: 3, help: "getting through the front door", do: (api) => api.E.teleport(0, -1.6, 0) },
              { label: "Leave without going in", leave: "Maya couldn't get through the penthouse door and left." },
            ],
          },
        },
        who: "owner",
        whoWhy: "The owner controls the apartment's doors.",
      },
      {
        id: "phIsland",
        name: "Kitchen island",
        group: "Great room",
        pos: [-7.5, 1.9, -5.75],
        hit: [-9.45, 0.5, -6.65, -5.55, 1.2, -4.85],
        goto: [-7.5, -2.3, 0, -0.35],
        see: "A big marble island with stools. The counter is a tall bar all the way along.",
        tool: "tape",
        reading: "42 inches",
        readingText: "The top of the island is 42 inches high all the way along. There's no lower section.",
        measure: { a: [-5.5, 0, -5.75], b: [-5.5, 42 * IN, -5.75], label: "42 in" },
        tryIt: "press 2 and try to reach the counter.",
        checklist: [{ id: "CHEC-M #34", text: "A portion of all counters measures no more than 36 inches from the floor OR there is space at the side for passing items to customers." }],
        barrier: true,
        affects: ["maya"],
        fixes: [
          { id: "lower", label: "Add a lowered 34-inch section at one end", cost: 1100, works: true, smooth: { maya: "A lowered end of the island is just the right height. You set your glass down and pour a drink." } },
          { id: "stool", label: "Add a taller stool", cost: 120, works: false, note: "A stool doesn't help a wheelchair user. The counter itself has to be lower." },
          DO_NOTHING,
        ],
        zone: { maya: [-9.6, -4.7, -5.4, -3.4] },
        encounter: {
          maya: {
            title: "Too high",
            text: "The counter is above your chin. You can't see the top, reach the sink or set anything down.",
            options: [{ label: "Ask your host to hand you a glass", cost: 1, help: "reaching the counter" }, { label: "Use the small table by the sofa", cost: 2 }],
          },
        },
        who: "owner",
        whoWhy: "The kitchen is part of the apartment.",
      },
      {
        id: "phGlass",
        name: "Terrace glass door",
        group: "Great room",
        pos: [5, 2.5, -13.9],
        hit: [3.4, 0.3, -14.12, 6.6, 2.3, -13.88],
        goto: [5, -9.8, 0, -0.05],
        see: "A glass door in a wall of glass. The frames are thin and dark.",
        tool: "look",
        reading: "No contrast on the glass",
        readingText: "The door and the wall around it are clear glass. Only a thin frame marks where the door is.",
        tryIt: "press 3 and walk toward the terrace.",
        checklist: [{ id: "CHEC-LV #10", text: "The doors are automatic, OR there is contrast between the wall and the door or between the wall and the doorframe." }],
        barrier: true,
        affects: ["rosa"],
        fixes: [
          { id: "decal", label: "Add a dark frosted band across the glass", cost: 90, works: true, smooth: { rosa: "A dark stripe across the glass shows exactly where the door is. You find the handle right away." } },
          DO_NOTHING,
        ],
        zone: { rosa: [3.4, -13.4, 6.6, -11.6] },
        encounter: {
          rosa: {
            title: "Where's the door?",
            text: "The glass wall and the glass door look the same. You can't tell where to go through.",
            options: [{ label: "Slide your hand along the glass to feel for the handle", cost: 2 }, { label: "Ask your host to point it out", cost: 1, help: "finding the terrace door" }],
          },
        },
        who: "owner",
        whoWhy: "The owner picks their own doors.",
      },
      {
        id: "phSill",
        name: "Terrace door threshold",
        group: "Great room",
        pos: [5, 1.0, -13.6],
        hit: [4.3, 0, -14.3, 5.7, 0.14, -13.7],
        goto: [5, -10.9, 0, -0.5],
        see: "A raised marble sill under the terrace door.",
        tool: "tape",
        reading: "2 inches high",
        readingText: "The marble sill under the terrace door is 2 inches high. It should be flat, or no more than ¼ inch.",
        measure: { a: [4.45, 0, -13.7], b: [4.45, 2 * IN, -13.7], label: "2 in" },
        tryIt: "press 2 and try to roll out onto the terrace.",
        checklist: [{ id: "CHEC-M #16", text: "Threshold/doorsill is flat or no more than ¼ inch high." }],
        barrier: true,
        affects: ["maya"],
        fixes: [
          { id: "bevel", label: "Add small ramps on both sides of the sill", cost: 200, works: true, smooth: { maya: "The little ramps carry your wheels over the sill. You roll out onto the terrace." } },
          { id: "flat", label: "Replace it with a flat sill", cost: 1200, works: true, smooth: { maya: "The new sill is flat. You roll out onto the terrace without a bump." } },
          DO_NOTHING,
        ],
        zone: { maya: [4.2, -13.6, 5.8, -12.4] },
        encounter: {
          maya: {
            title: "Stuck on the sill",
            text: "Your front wheels hit the marble sill and stop. You can't get over it.",
            options: [
              { label: "Back up and tip the chair up over the sill", cost: 3, do: (api) => { api.E.world.remove("phTerrace:sill"); api.E.teleport(5, -15.2, 0); } },
              { label: "Ask your host to lift you over it", cost: 1, help: "getting out to the terrace", do: (api) => { api.E.world.remove("phTerrace:sill"); api.E.teleport(5, -15.2, 0); } },
            ],
          },
        },
        who: "owner",
        whoWhy: "The owner controls the door and its sill.",
      },
      {
        id: "phHall",
        name: "Hallway lighting",
        group: "Hallway",
        pos: [15.6, 2.7, -4.5],
        hit: [15.0, 2.6, -5.1, 16.2, 3.1, -3.9],
        goto: [13.2, -4.5, -PI / 2, 0.25],
        see: "The hallway to the bathroom has dark walls and a few dim lights. Hold up the light meter.",
        tool: "light",
        reading: "120 lux",
        readingText: "Your light meter reads 120 lux in the middle of the hallway.",
        tryIt: "press 3 to see the hallway with low vision.",
        checklist: [{ id: "CHEC-LV #23", text: "The lighting level in a typical hallway is greater than 300 lux." }],
        barrier: true,
        affects: ["rosa"],
        fixes: [
          { id: "led", label: "Install brighter LED fixtures", cost: 300, works: true, smooth: { rosa: "The hallway is bright now. You can see the doors, the bench and the floor clearly." } },
          DO_NOTHING,
        ],
        zone: { rosa: [12.4, -5.5, 14.0, -3.6] },
        encounter: {
          rosa: {
            title: "Too dark to see",
            text: "In the dim hallway, the dark walls, the dark floor and the marble bench all blur together.",
            options: [{ label: "Move slowly, with one hand on the wall", cost: 2 }],
          },
        },
        who: "owner",
        whoWhy: "The lighting is part of the apartment.",
      },
      {
        id: "phPath",
        name: "Bench in the hallway",
        group: "Hallway",
        pos: [15.4, 1.5, -4.6],
        hit: [14.1, 0, -5.95, 16.7, 0.7, -3.8],
        goto: [13.0, -4.4, -PI / 2, -0.2],
        see: "A big marble bench stands in the hallway, close to one wall.",
        tool: "tape",
        reading: "30 inches",
        readingText: "The bench leaves only 30 inches of hallway between it and the wall.",
        measure: { a: [15.4, 0.7, -3.1 - 30 * IN], b: [15.4, 0.7, -3.1], label: "30 in" },
        tryIt: "press 2 and try to roll past it.",
        checklist: [
          { id: "CHEC-M #28", text: "All public pathways (halls, aisles, etc.) and spaces within the facility are at least 36 inches wide." },
          { id: "CHEC-M #30", text: "Public spaces and pathways to access materials and services are clear and unobstructed by chairs, displays, or merchandise." },
        ],
        barrier: true,
        affects: ["maya"],
        fixes: [
          { id: "move", label: "Move the bench into the great room", cost: 0, works: true, smooth: { maya: "The hallway is clear. You roll straight down to the bathroom." } },
          DO_NOTHING,
        ],
        zone: { maya: [13.2, -4.2, 15.0, -3.1] },
        encounter: {
          maya: {
            title: "Too narrow",
            text: "A marble bench stands in the hallway. The gap beside it is too narrow for your wheelchair.",
            options: [
              { label: "Ask your host to move the bench", cost: 1, help: "getting past the bench", do: (api) => { api.E.world.remove("phBench"); api.toast("Your host slides the bench out of the hallway.", "info"); } },
              { label: "Go back to the great room and wait", cost: 3, do: (api) => api.E.teleport(10.5, -4.5, -PI / 2) },
            ],
          },
        },
        who: "owner",
        whoWhy: "The owner decides where the furniture goes. Moving the bench costs nothing.",
      },
      {
        id: "phVanity",
        name: "Bathroom sink",
        group: "Bathroom",
        pos: [19.5, 1.85, -0.7],
        hit: [19.1, 0, -1.65, 19.95, 1.0, 0.25],
        goto: [16.4, -0.7, -PI / 2, -0.25],
        see: "A beautiful dark vanity cabinet with a stone top and a sink.",
        tool: "tape",
        reading: "0 inches of knee space",
        readingText: "The vanity is a closed cabinet from the floor to the countertop. There's no clear space under the sink for knees.",
        measure: { a: [19.0, 0, -0.7], b: [19.0, 29 * IN, -0.7], label: "needs 29 in" },
        tryIt: "press 2 and try to roll up to the sink.",
        checklist: [{ id: "CHEC-M #43", text: "There is clear space under the sink for knee clearance (i.e., not a vanity style) and the bottom of the sink (excluding pipes) measures at least 29 inches from the floor." }],
        barrier: true,
        affects: ["maya"],
        fixes: [
          { id: "wallsink", label: "Replace it with a wall-hung sink", cost: 900, works: true, smooth: { maya: "The new sink has open space underneath. You roll right up and wash your hands." } },
          DO_NOTHING,
        ],
        zone: { maya: [17.9, -1.5, 19.0, 0.1] },
        encounter: {
          maya: {
            title: "Can't get close",
            text: "The cabinet keeps your wheelchair away from the sink. You can't reach the faucet.",
            options: [{ label: "Reach as far as you can and wash one hand at a time", cost: 2 }, { label: "Ask your host to bring you a bowl of water", cost: 1, help: "washing your hands" }],
          },
        },
        who: "owner",
        whoWhy: "The bathroom is part of the apartment.",
      },
      {
        id: "phGrab",
        name: "Toilet and grab bars",
        group: "Bathroom",
        pos: [14.6, 1.7, 2.0],
        hit: [14.1, 0.3, 0.7, 15.4, 1.1, 2.95],
        goto: [16.8, 1.2, PI / 2 + 0.15, -0.3],
        see: "The toilet, with grab bars on the wall behind it and on the wall beside it.",
        tool: "look",
        reading: "Two grab bars",
        readingText: "There are grab bars on the back wall and the side wall, close to the toilet.",
        checklist: [{ id: "CHEC-M #42", text: "Grab bars are mounted on two sidewalls close to the toilet." }],
        barrier: false,
        fixes: [{ id: "redo", label: "Replace the grab bars anyway", cost: 300, works: false }, LEAVE_IT],
        zone: { maya: [14.2, 0.8, 15.6, 2.8] },
        normal: { maya: "Grab bars on two walls. You transfer to the toilet safely, on your own." },
        who: "owner",
        whoWhy: "The bathroom is part of the apartment.",
      },
    ],

    visitors: {
      maya: {
        intro: "A friend has invited you to see their new penthouse. The private elevator just brought you up to the 40th floor.",
        goal: "Get inside, have a drink at the kitchen island, step out on the terrace, then wash your hands in the bathroom.",
        opening: "The elevator doors close behind you. The penthouse door is straight ahead.",
        objectives: [
          { id: "inside", text: "Get through the front door", zone: [-1.5, -3, 1.5, -0.8], at: [0, -1.5] },
          { id: "drink", text: "Get a drink at the kitchen island", zone: [-9.6, -4.7, -5.4, -3.4], at: [-7.5, -3.9] },
          { id: "terrace", text: "Step out onto the terrace", zone: [3, -19, 7, -15], at: [5, -16.5] },
          { id: "wash", text: "Wash your hands in the bathroom", zone: [17.9, -1.5, 19.0, 0.1], at: [18.4, -0.7] },
        ],
        success: "Maya got in, had a drink, stepped out onto the terrace and washed her hands, all on her own.",
        successHelp: "Maya made it through the penthouse, but needed help",
        missSuffix: "early",
      },
      rosa: {
        intro: "You're meeting a friend at their penthouse. The private elevator just opened onto the 40th floor.",
        goal: "Find the right door, go inside, walk out onto the terrace, then find the bathroom at the end of the hall.",
        opening: "The elevator lobby is quiet. Somewhere here is the number of the apartment.",
        objectives: [
          { id: "plaque", text: "Read the number beside the front door", zone: [-1.9, 0.9, -0.8, 2.2], at: [-1.35, 1.5] },
          { id: "inside", text: "Go through the front door", zone: [-1.5, -3, 1.5, -0.8], at: [0, -1.5] },
          { id: "terrace", text: "Walk out onto the terrace", zone: [3, -19, 7, -15], at: [5, -16.5] },
          { id: "bath", text: "Find the bathroom at the end of the hall", zone: [16.6, -2.4, 18.6, -0.4], at: [17.6, -1.2] },
        ],
        success: "Rosa read the apartment number, went through the glass door and found the bathroom on her own.",
        successHelp: "Rosa made it through the penthouse, but needed help",
        missSuffix: "early",
      },
    },

    law: {
      prompt: "A penthouse is someone's private home. Does the Americans with Disabilities Act (ADA) apply to it? What if the owner rents it to guests, like a hotel room? Who has to make the fixes: the owner, the building's management, or both?",
      hint: "Laws to look up: ADA Title III and \"places of public accommodation\"; the Fair Housing Act's design and construction requirements for multifamily buildings. Search hud.gov for \"accessibility requirements for covered multifamily dwellings\".",
      lawButton: "A law can require a fix, but a person still has to make it. Who would do the work in a penthouse?",
    },
  };
})();
