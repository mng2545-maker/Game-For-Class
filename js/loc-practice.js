"use strict";
/* The CHEC 101 practice room: learn to move, measure and use the wheelchair. */
(function () {
  const AI = window.AI;
  const IN = AI.IN;

  const DOOR30 = { x: -2.5, z: -6 };
  const DOOR32 = { x: 2.5, z: -6 };
  const PI = Math.PI;
  // Every doorway here is described by its clear opening: the space left with the door swung open 90 degrees.
  const doorWidth = (fixes) => (fixes.p_door30 === "widen" || fixes.p_door30 === "hinges" ? 32 : 30) * IN;

  AI.LOCATIONS.practice = {
    id: "practice",
    name: "Practice room",
    owner: "the building owner",
    ownerShort: "Owner",
    start: { inspector: { x: 0, z: 4.2, yaw: 0 } },

    build(W, fixes) {
      W.sky = false;
      W.fogColor = "#1d1f22";
      const brightHall = fixes.p_light === "led";
      // main room
      W.room(-7, -6, 7, 6, {
        h: 3, floor: "tileFloor", wall: "paintWhite", ceil: "#f1efe9", base: "#5d5a55",
        holes: { n: [W.hole(DOOR30.x, doorWidth(fixes)), W.hole(DOOR32.x, 32 * IN)] },
      });
      // back hallway
      W.room(-7, -11, 7, -6, { h: 3, floor: "carpetBlue", wall: "paintDark", ceil: "#d9d5cc", skip: ["s"], base: "#2c2a2a" });
      W.door({ x: DOOR30.x, z: DOOR30.z, axis: "x", width: doorWidth(fixes), hinge: -1, swing: -1, open: true, name: "d30", offset: fixes.p_door30 === "hinges" });
      W.door({ x: DOOR32.x, z: DOOR32.z, axis: "x", width: 32 * IN, hinge: 1, swing: -1, open: true, name: "d36" });
      W.sign(DOOR30.x, 2.45, -5.89, 0.5, 0.2, 0, { bg: "#1a1a1a", fg: "#ffffff", lines: [{ text: fixes.p_door30 === "widen" || fixes.p_door30 === "hinges" ? "32 in" : "30 in", size: 0.6, bold: true }] });
      W.sign(DOOR32.x, 2.45, -5.89, 0.5, 0.2, 0, { bg: "#1a1a1a", fg: "#ffffff", lines: [{ text: "32 in", size: 0.6, bold: true }] });

      // two ramps up to a platform on the east side
      const top = 0.3;
      W.box(3.3, 0, -3.5, 6.9, top, 0.9, "concrete");
      W.ramp(5.2, 0.9, 6.6, 0.9 + top * 12, "z", top, 0, "concrete"); // 1:12
      W.ramp(3.6, 0.9, 4.9, 0.9 + top * 8, "z", top, 0, "concrete"); // 1:8
      W.box(4.9, 0, 0.9, 5.2, top + 0.05, 0.9 + top * 12, "#6d6a66");
      W.box(3.3, 0, 0.9, 3.6, top + 0.05, 0.9 + top * 12, "#6d6a66");
      W.box(6.6, 0, 0.9, 6.9, top + 0.05, 0.9 + top * 12, "#6d6a66");
      W.railing([[5.25, 0.9 + top * 12 + 0.3], [5.25, 0.9], [5.25, -0.5]], [0, top, top], { h: 0.86, solid: false });
      W.railing([[6.55, 0.9 + top * 12 + 0.3], [6.55, 0.9], [6.55, -0.5]], [0, top, top], { h: 0.86, solid: false });
      W.sign(4.25, 1.5, -3.4, 1.0, 0.36, 0, { bg: "#ffffff", fg: "#111", border: "#111", lines: [{ text: "Steep ramp 1:8", size: 0.38, bold: true }] });
      W.sign(5.9, 1.5, -3.4, 1.0, 0.36, 0, { bg: "#ffffff", fg: "#111", border: "#111", lines: [{ text: "Ramp 1:12", size: 0.38, bold: true }] });
      W.box(3.3, top, -3.55, 6.9, top + 1.0, -3.45, "paintWhite");

      // furniture
      W.box(-6.7, 0, -1.5, -5.9, 0.75, 1.5, "woodDark");
      W.box(-6.8, 0.75, -1.6, -5.8, 0.8, 1.6, "wood", { solid: false });
      W.sign(0, 1.7, 5.88, 3.2, 0.9, Math.PI, { bg: "#16324f", fg: "#ffffff", lines: [{ text: "CHEC Practice Room", size: 0.32, bold: true }, { text: "Measure it. Try it. Then decide.", size: 0.2 }] });

      // dressing for the main room: a floor border, a painted lower wall with a chair rail, a ceiling molding,
      // posters, plants and a few things on the table. Everything here is flat or small and not solid.
      {
        const x0 = -6.9, x1 = 6.9, z0 = -5.9, z1 = 5.9, bw = 0.3;
        W.pb(x0, 0.001, z0, x1, 0.005, z0 + bw, "navy", { shadow: false });
        W.pb(x0, 0.001, z1 - bw, x1, 0.005, z1, "navy", { shadow: false });
        W.pb(x0, 0.001, z0 + bw, x0 + bw, 0.005, z1 - bw, "navy", { shadow: false });
        W.pb(x1 - bw, 0.001, z0 + bw, x1, 0.005, z1 - bw, "navy", { shadow: false });
        W.pb(x0 + bw, 0.003, z0 + bw, x1 - bw, 0.006, z0 + bw + 0.03, "gold", { shadow: false });
        W.pb(x0 + bw, 0.003, z1 - bw - 0.03, x1 - bw, 0.006, z1 - bw, "gold", { shadow: false });
        W.pb(x0 + bw, 0.003, z0 + bw, x0 + bw + 0.03, 0.006, z1 - bw, "gold", { shadow: false });
        W.pb(x1 - bw - 0.03, 0.003, z0 + bw, x1 - bw, 0.006, z1 - bw, "gold", { shadow: false });
        const doors = [[DOOR30.x - 0.62, DOOR30.x + 0.62], [DOOR32.x - 0.62, DOOR32.x + 0.62]];
        const dado = (axis, c, a0, a1, side, gaps) => {
          W.band(axis, c, a0, a1, 0.1, 0.95, 0.02, side, "slate", { shadow: false, gaps });
          W.band(axis, c, a0, a1, 0.95, 1.0, 0.045, side, "cream", { shadow: false, gaps });
          W.band(axis, c, a0, a1, 2.88, 3.0, 0.06, side, "cream", { shadow: false, gaps });
        };
        dado("x", z0, x0, x1, 1, doors);
        dado("x", z1, x0, x1, -1);
        dado("z", x0, z0, z1, 1);
        dado("z", x1, z0, z1, -1);
        // posters (a bit above the chair rail), a clock, and plants in two corners
        W.posterX(-5.4, 1.75, z0, 0, 0);
        W.posterX(-4.3, 1.7, z1, PI, 1);
        W.posterX(4.3, 1.7, z1, PI, 2);
        W.posterX(x0, 1.7, -3.9, PI / 2, 3);
        W.posterX(x0, 1.9, 3.9, PI / 2, 0);
        W.posterX(x1, 1.75, -4.75, -PI / 2, 1, 0.8, 1.05);
        W.clockX(-0.0, 2.45, z0 + 0.0);
        W.pot(-6.35, 0, 5.2, 1.5, "palm");
        W.pot(6.35, 0, -5.2, 1.5, "flowers");
        W.pot(-6.35, 0, -5.2, 1.3, "shrub");
        // the table: a clipboard, a coiled yellow tape measure and a mug
        W.pb(-6.55, 0.8, -0.8, -6.15, 0.815, -0.35, "woodLt", { shadow: false });
        W.pb(-6.5, 0.815, -0.75, -6.2, 0.82, -0.4, "white", { shadow: false });
        W.pc(-6.3, 0.8, 0.35, 0.07, 0.035, "fYellow", { seg: 12, shadow: false });
        W.pc(-6.3, 0.835, 0.35, 0.05, 0.01, "steel", { seg: 12, shadow: false, metal: true });
        W.pc(-6.4, 0.8, 1.0, 0.04, 0.09, "bannerRed", { seg: 10, shadow: false });
      }

      // light
      for (const [x, z] of [[-4, -3], [0, -3], [4, -3], [-4, 2], [0, 2], [4, 2]]) W.fixture(x, 3, z, { type: "panel", intensity: 9 });
      for (const x of [-5, 0, 5]) W.fixture(x, 3, -8.5, { type: "can", intensity: brightHall ? 8 : 1.5, glowI: brightHall ? 1.4 : 0.4 });
      W.area(-7, -6, 7, 6, { hemi: 0.55, exposure: 1.1, sun: 0, lux: 450 });
      W.area(-7, -11, 7, -6, { hemi: brightHall ? 0.5 : 0.1, exposure: 1.0, sun: 0, lux: brightHall ? 380 : 90 });

      // tutorial targets
      W.zone(-3.3, -4.4, -1.7, -2.8, "p_circle");
      W.zone(1.6, -9, 3.4, -6.4, "p_through36");
      W.zone(-3.4, -9, -1.6, -6.4, "p_through30");
      W.zone(3.4, -3.5, 6.8, 0.9, "p_platform", { y: top });
    },

    spots: [
      {
        id: "p_door30",
        name: "Left doorway",
        group: "Practice room",
        pos: [DOOR30.x, 2.3, DOOR30.z + 0.3],
        goto: [DOOR30.x, -3.4, 0, -0.1],
        hit: [DOOR30.x - 0.5, 0, DOOR30.z - 0.3, DOOR30.x + 0.5, 2.2, DOOR30.z + 0.3],
        see: "A doorway into the back hallway. The door is propped open.",
        tool: "tape",
        reading: "30 inches clear",
        readingText: "With the door open, the clear opening is 30 inches wide. The door itself is about 32 inches wide.",
        measure: { a: [DOOR30.x - 15 * IN, 1.0, DOOR30.z + 0.12], b: [DOOR30.x + 15 * IN, 1.0, DOOR30.z + 0.12], label: "30 in" },
        checklist: [{ id: "CHEC-M #23", text: "The doorway measures at least 32 inches wide." }],
        barrier: true,
        affects: ["maya"],
        fixes: [
          { id: "widen", label: "Replace it with a 36-inch door (gives 32 inches clear)", cost: 1500, works: true },
          { id: "hinges", label: "Install offset hinges (gains about 2 inches)", cost: 100, works: true },
          { id: "none", label: "Do nothing", cost: 0, works: false },
        ],
        who: "owner",
      },
      {
        id: "p_door36",
        name: "Right doorway",
        group: "Practice room",
        pos: [DOOR32.x, 2.3, DOOR32.z + 0.3],
        goto: [DOOR32.x, -3.4, 0, -0.1],
        hit: [DOOR32.x - 0.55, 0, DOOR32.z - 0.3, DOOR32.x + 0.55, 2.2, DOOR32.z + 0.3],
        see: "A second doorway into the back hallway.",
        tool: "tape",
        reading: "32 inches clear",
        readingText: "With the door open, the clear opening is 32 inches wide. The door itself is about 34 inches wide.",
        measure: { a: [DOOR32.x - 16 * IN, 1.0, DOOR32.z + 0.12], b: [DOOR32.x + 16 * IN, 1.0, DOOR32.z + 0.12], label: "32 in clear" },
        checklist: [{ id: "CHEC-M #23", text: "The doorway measures at least 32 inches wide." }],
        barrier: false,
        fixes: [
          { id: "widen", label: "Widen it anyway", cost: 1500, works: false },
          { id: "none", label: "Leave it as it is", cost: 0, works: false },
        ],
      },
      {
        id: "p_ramp",
        name: "Ramp on the right",
        group: "Practice room",
        pos: [5.9, 0.9, 3.6],
        goto: [5.6, 5.5, 0.05, -0.45],
        hit: [5.2, 0, 0.9, 6.6, 0.6, 4.5],
        see: "A ramp up to a platform, with railings on both sides.",
        tool: "angle",
        reading: "1:12",
        readingText: "The angle finder reads 4.8 degrees: a slope of 1:12 (8.3%).",
        measure: { a: [5.9, 0.05, 4.4], b: [5.9, 0.33, 1.0], label: "1:12" },
        checklist: [{ id: "CHEC-M #13", text: "The slope of the ramp is no more than 1:12 (one inch of rise for every 12 inches of length)." }],
        barrier: false,
        fixes: [
          { id: "rebuild", label: "Rebuild it longer", cost: 2000, works: false },
          { id: "none", label: "Leave it as it is", cost: 0, works: false },
        ],
      },
      {
        id: "p_light",
        name: "Back hallway lighting",
        group: "Practice room",
        pos: [0, 2.2, -8.5],
        goto: [0, -7.0, 0, 0.2],
        hit: [-1.2, 0, -10, 1.2, 3, -7],
        see: "The back hallway has dark walls and a few dim lights.",
        tool: "light",
        reading: "90 lux",
        readingText: "Your light meter reads 90 lux in the middle of the hallway.",
        checklist: [{ id: "CHEC-LV #23", text: "The lighting level in a typical hallway is greater than 300 lux." }],
        barrier: true,
        affects: ["rosa"],
        fixes: [
          { id: "led", label: "Install brighter LED fixtures", cost: 300, works: true },
          { id: "none", label: "Do nothing", cost: 0, works: false },
        ],
        who: "owner",
      },
    ],

    // Steps the practice walks you through.
    steps: [
      { id: "look", text: "Look around: move your mouse. (No mouse? {turnLeft} and {turnRight} turn.)" },
      { id: "walk", text: "Walk to the yellow circle with {forward} {left} {back} {right} or the arrow keys.", beacon: [-2.5, -3.6] },
      { id: "inspect", text: "Point at the left doorway and click it (or press {use}) to inspect it." },
      { id: "chair", text: "Press 2 to switch to a wheelchair." },
      { id: "try30", text: "Try to roll through the left doorway." },
      { id: "go36", text: "Now roll through the right doorway.", beacon: [2.5, -7.6] },
      { id: "lowvision", text: "This hallway is dim. Press 3 to see it with low vision." },
      { id: "light", text: "Click the hallway lights area to measure the light." },
      { id: "ramps", text: "Press 2 again, then try both ramps on the right side of the room.", beacon: [5.1, -1.5, 0.3] },
      { id: "done", text: "Practice done!" },
    ],
  };
})();
