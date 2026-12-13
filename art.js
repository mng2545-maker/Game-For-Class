"use strict";
/*
  Simple drawings for each room, as inline SVG.
  Each function gets `fx`: the fixes made in Phase 1 (spot id -> fix id),
  so the Phase 2 pictures show what the inspector changed.
  The drawings are decorative copies of the room's alt text in data.js.
*/
window.ROOM_ART = (function () {
  const svg = (body, defs) =>
    `<svg viewBox="0 0 800 450" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">` +
    (defs ? `<defs>${defs}</defs>` : "") +
    body +
    `</svg>`;

  // Simplified International Symbol of Access, centred on (x, y), size s.
  function isa(x, y, s) {
    const k = s / 40;
    return `<g transform="translate(${x - s / 2} ${y - s / 2}) scale(${k})">
      <rect width="40" height="40" rx="5" fill="#1f5fbf"/>
      <circle cx="18" cy="8" r="3.6" fill="#fff"/>
      <path d="M17 13 V24 H26 L30 32" stroke="#fff" stroke-width="3.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M13 20 A9 9 0 1 0 26 31" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/>
    </g>`;
  }

  function car(x, y, color) {
    return `<g>
      <rect x="${x}" y="${y}" width="108" height="112" rx="20" fill="${color}" stroke="#2b2b2b" stroke-width="3"/>
      <rect x="${x + 12}" y="${y + 12}" width="84" height="26" rx="7" fill="#d6eaf8"/>
      <rect x="${x + 12}" y="${y + 78}" width="84" height="20" rx="6" fill="#d6eaf8"/>
      <rect x="${x - 6}" y="${y + 18}" width="8" height="22" rx="3" fill="#222"/>
      <rect x="${x + 106}" y="${y + 18}" width="8" height="22" rx="3" fill="#222"/>
      <rect x="${x - 6}" y="${y + 72}" width="8" height="22" rx="3" fill="#222"/>
      <rect x="${x + 106}" y="${y + 72}" width="8" height="22" rx="3" fill="#222"/>
    </g>`;
  }

  function newsBox(x, y) {
    return `<g>
      <rect x="${x + 6}" y="${y + 60}" width="6" height="16" fill="#1b4f72"/>
      <rect x="${x + 34}" y="${y + 60}" width="6" height="16" fill="#1b4f72"/>
      <rect x="${x}" y="${y}" width="46" height="62" rx="4" fill="#2e86c1" stroke="#1b4f72" stroke-width="3"/>
      <rect x="${x + 7}" y="${y + 9}" width="32" height="20" fill="#eaf2f8"/>
      <text x="${x + 23}" y="${y + 47}" font-family="Arial, sans-serif" font-size="11" font-weight="700" fill="#fff" text-anchor="middle">NEWS</text>
    </g>`;
  }

  /* ---------------------------------------------- Room 1: Parking and sidewalk */
  function parking(fx) {
    const aisleW = fx.aisle === "restripe" ? 96 : 40;
    const ax = 200;
    const defs = `<pattern id="hatch" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <rect width="14" height="14" fill="#1f5fbf"/><rect width="6" height="14" fill="#ffffff"/></pattern>`;
    let b = `<rect width="800" height="450" fill="#cfe6f5"/>`;
    // building
    b += `<rect x="470" y="28" width="330" height="152" fill="#b5654a"/>`;
    for (let r = 0; r < 2; r++)
      for (let i = 0; i < 5; i++)
        b += `<rect x="${490 + i * 62}" y="${46 + r * 62}" width="40" height="40" fill="#e8f1f7" stroke="#7a3d2a" stroke-width="3"/>`;
    // lot
    b += `<rect y="170" width="800" height="182" fill="#5f646b"/>`;
    b += `<rect x="${ax}" y="180" width="${aisleW}" height="166" fill="url(#hatch)"/>`;
    const lines = [52, ax, ax + aisleW, ax + aisleW + 150];
    lines.forEach((x) => (b += `<rect x="${x - 3}" y="180" width="6" height="166" fill="#ffffff"/>`));
    b += isa(127, 322, 34);
    b += car(73, 192, "#c0392b");
    b += car(ax + aisleW + 22, 192, "#7f8c8d");
    // curb and sidewalk
    b += `<rect y="346" width="800" height="10" fill="#a9a49a"/>`;
    b += `<rect y="356" width="800" height="94" fill="#d8d4cc"/>`;
    [140, 280, 560, 700].forEach((x) => (b += `<rect x="${x}" y="356" width="3" height="94" fill="#b9b4aa"/>`));
    // curb cut with yellow warning strip
    b += `<polygon points="340,346 450,346 435,392 355,392" fill="#c9c4ba"/>`;
    b += `<rect x="356" y="348" width="78" height="14" fill="#e0a800"/>`;
    for (let i = 0; i < 8; i++) b += `<circle cx="${361 + i * 10}" cy="355" r="2.5" fill="#7a5c00"/>`;
    // newspaper box
    b += fx.curb === "movebox" ? newsBox(16, 366) : newsBox(372, 298);
    // sidewalk cracks or patch
    if (fx.sidewalk === "patch") {
      b += `<rect x="540" y="356" width="260" height="94" fill="#ebe8e1"/>`;
      b += `<rect x="668" y="356" width="3" height="94" fill="#c9c4ba"/>`;
    } else {
      b += `<rect x="700" y="356" width="100" height="94" fill="#c4bfb4"/>`;
      b += `<rect x="697" y="356" width="6" height="94" fill="#3d3a34"/>`;
      b += `<polyline points="560,360 584,384 572,402 606,424 596,450" stroke="#3d3a34" stroke-width="4" fill="none"/>`;
      b += `<polyline points="640,358 630,382 664,398 652,422 684,450" stroke="#3d3a34" stroke-width="4" fill="none"/>`;
    }
    return svg(b, defs);
  }

  /* ---------------------------------------------- Room 2: Front entrance */
  function entrance(fx) {
    let b = `<rect width="800" height="450" fill="#a8806a"/>`;
    for (let y = 24; y < 395; y += 30) b += `<rect y="${y}" width="800" height="2" fill="#94705c"/>`;
    b += `<rect x="250" y="8" width="300" height="36" rx="4" fill="#2b2b2b"/>`;
    b += `<text x="400" y="32" font-family="Arial, sans-serif" font-size="16" font-weight="700" fill="#f5f5f5" text-anchor="middle" letter-spacing="2">UNIVERSITY SQUARE</text>`;
    // glass wall
    b += `<rect x="140" y="54" width="520" height="341" fill="#9aa3ab"/>`;
    b += `<rect x="150" y="64" width="500" height="331" fill="#cfe8f1"/>`;
    // reflections
    [[170, 300, 230, 100], [270, 330, 330, 130], [480, 320, 530, 150], [575, 300, 630, 120]].forEach(
      ([x1, y1, x2, y2]) => (b += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#ffffff" stroke-opacity="0.6" stroke-width="8"/>`)
    );
    if (fx.glassdoor === "decal") {
      b += `<rect x="150" y="226" width="500" height="28" fill="#f2b705"/>`;
      b += `<rect x="150" y="226" width="500" height="4" fill="#5c4400"/><rect x="150" y="250" width="500" height="4" fill="#5c4400"/>`;
    }
    [245, 345, 455, 550].forEach((x) => (b += `<rect x="${x}" y="64" width="10" height="331" fill="#9aa3ab"/>`));
    // door (same silver frame as the wall)
    b += `<rect x="358" y="112" width="94" height="283" fill="none" stroke="#9aa3ab" stroke-width="6"/>`;
    b += `<rect x="364" y="117" width="40" height="10" fill="#6d747b"/>`;
    b += `<rect x="432" y="205" width="8" height="95" rx="4" fill="#7f878f"/>`;
    if (fx.heavydoor === "opener") {
      b += `<rect x="488" y="258" width="12" height="137" fill="#555"/>`;
      b += isa(494, 242, 36);
    }
    // level ground and door mat
    b += `<rect y="395" width="800" height="55" fill="#d8d4cc"/>`;
    b += `<rect x="350" y="395" width="110" height="10" fill="#4a4a4a"/>`;
    return svg(b);
  }

  /* ---------------------------------------------- Room 3: Lobby and elevator */
  function lobby(fx) {
    let b = `<rect width="800" height="292" fill="#efe4d2"/>`;
    b += `<rect y="286" width="800" height="8" fill="#a88d6a"/>`;
    b += `<rect y="292" width="800" height="158" fill="#c49a6c"/>`;
    [325, 362, 405].forEach((y) => (b += `<rect y="${y}" width="800" height="3" fill="#a77f53"/>`));
    // mailboxes
    b += `<rect x="40" y="100" width="150" height="110" fill="#c8b27a" stroke="#8f7a45" stroke-width="3"/>`;
    for (let c = 1; c < 3; c++) b += `<rect x="${40 + c * 50}" y="100" width="3" height="110" fill="#8f7a45"/>`;
    for (let r = 1; r < 3; r++) b += `<rect x="40" y="${100 + r * 36}" width="150" height="3" fill="#8f7a45"/>`;
    // elevator
    b += `<rect x="455" y="70" width="200" height="222" fill="#7d858e"/>`;
    b += `<rect x="467" y="82" width="87" height="210" fill="#b3bac2"/><rect x="556" y="82" width="87" height="210" fill="#b3bac2"/>`;
    b += `<rect x="515" y="38" width="80" height="26" rx="3" fill="#222"/>`;
    b += `<text x="555" y="58" font-family="Arial, sans-serif" font-size="18" font-weight="700" fill="#ffb000" text-anchor="middle">3</text>`;
    // button panel with Braille
    b += `<rect x="676" y="150" width="40" height="84" rx="5" fill="#c9ced3" stroke="#5f666d" stroke-width="3"/>`;
    [174, 210].forEach((cy) => {
      b += `<circle cx="692" cy="${cy}" r="9" fill="#f4f4f4" stroke="#444" stroke-width="2"/>`;
      [[704, cy - 4], [709, cy - 4], [704, cy + 1], [709, cy + 5]].forEach(
        ([x, y]) => (b += `<circle cx="${x}" cy="${y}" r="1.8" fill="#333"/>`)
      );
    });
    // rug to the elevator
    b += `<polygon points="300,450 520,450 540,292 440,292" fill="#8c2f39"/>`;
    // package table
    const moved = fx.table === "movetable";
    const tx = moved ? -96 : 0;
    const box = (x, y, w, h) => `<rect x="${x + tx}" y="${y}" width="${w}" height="${h}" fill="#d2b48c" stroke="#8b6b43" stroke-width="3"/>`;
    b += `<rect x="${118 + tx}" y="352" width="10" height="64" fill="#5e3d22"/><rect x="${396 + tx}" y="352" width="10" height="64" fill="#5e3d22"/>`;
    b += `<polygon points="${120 + tx},322 ${400 + tx},322 ${418 + tx},346 ${104 + tx},346" fill="#7a5230"/>`;
    b += `<rect x="${104 + tx}" y="346" width="314" height="10" fill="#5e3d22"/>`;
    b += box(150, 276, 62, 46) + box(225, 290, 54, 32) + box(292, 268, 60, 54) + box(360, 294, 34, 28);
    if (!moved) {
      b += `<rect x="420" y="392" width="92" height="30" rx="4" fill="#ffffff" stroke="#1b1b1f" stroke-width="2"/>`;
      b += `<text x="466" y="413" font-family="Arial, sans-serif" font-size="16" font-weight="700" fill="#1b1b1f" text-anchor="middle">30 in</text>`;
    }
    return svg(b);
  }

  /* ---------------------------------------------- Room 4: Hallway and signs */
  function hallway(fx) {
    const lit = fx.lighting === "led";
    let b = "";
    b += `<polygon points="0,0 800,0 520,150 280,150" fill="#d8d8dc"/>`;
    b += `<polygon points="0,0 280,150 280,300 0,450" fill="#6e5c4d"/>`;
    b += `<polygon points="800,0 520,150 520,300 800,450" fill="#6e5c4d"/>`;
    b += `<rect x="280" y="150" width="240" height="150" fill="#7a6655"/>`;
    b += `<polygon points="0,450 280,300 520,300 800,450" fill="#a89276"/>`;
    // doors
    const door = (pts) => `<polygon points="${pts}" fill="#c9a27a" stroke="#3b2a1c" stroke-width="3"/>`;
    b += door("60,148 150,167 150,364 60,410") + door("190,176 230,184 230,323 190,343");
    b += door("740,148 650,167 650,364 740,410") + door("610,176 570,184 570,323 610,343");
    b += `<circle cx="138" cy="270" r="5" fill="#3b2a1c"/><circle cx="662" cy="270" r="5" fill="#3b2a1c"/>`;
    // unit numbers
    if (fx.signs === "newsigns") {
      b += `<rect x="12" y="226" width="42" height="34" rx="3" fill="#102a5c"/>`;
      b += `<text x="33" y="250" font-family="Arial, sans-serif" font-size="20" font-weight="800" fill="#ffffff" text-anchor="middle">3A</text>`;
      b += `<rect x="746" y="226" width="42" height="34" rx="3" fill="#102a5c"/>`;
      b += `<text x="767" y="250" font-family="Arial, sans-serif" font-size="20" font-weight="800" fill="#ffffff" text-anchor="middle">3B</text>`;
    } else {
      b += `<rect x="92" y="116" width="26" height="13" fill="#cbbfa9"/>`;
      b += `<text x="105" y="126" font-family="Arial, sans-serif" font-size="9" fill="#9a907f" text-anchor="middle">3A</text>`;
      b += `<rect x="682" y="116" width="26" height="13" fill="#cbbfa9"/>`;
      b += `<text x="695" y="126" font-family="Arial, sans-serif" font-size="9" fill="#9a907f" text-anchor="middle">3B</text>`;
    }
    // ceiling lights
    [[400, 40, 60, 10], [400, 92, 40, 7], [400, 128, 24, 5]].forEach(([cx, cy, rx, ry]) => {
      if (lit) b += `<ellipse cx="${cx}" cy="${cy + 10}" rx="${rx * 2}" ry="${ry * 4}" fill="#fffbe0" fill-opacity="0.35"/>`;
      b += `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${lit ? "#fffbe0" : "#8d8a70"}" stroke="#555" stroke-width="2"/>`;
    });
    // fire-extinguisher cabinet
    if (fx.cabinet === "recess") {
      b += `<polygon points="205,192 247,200 247,246 205,248" fill="#c0392b" stroke="#7b241c" stroke-width="3"/>`;
      b += `<rect x="214" y="206" width="24" height="30" fill="#f5b7b1"/>`;
    } else {
      b += `<polygon points="205,186 222,192 222,242 205,246" fill="#922b21"/>`;
      b += `<polygon points="205,186 249,186 266,192 222,192" fill="#e06050"/>`;
      b += `<rect x="222" y="192" width="44" height="50" fill="#c0392b" stroke="#7b241c" stroke-width="3"/>`;
      b += `<rect x="230" y="200" width="28" height="30" fill="#f5b7b1"/>`;
    }
    if (fx.cabinet === "planter") {
      b += `<ellipse cx="238" cy="282" rx="36" ry="24" fill="#3f8f4f"/>`;
      b += `<polygon points="212,292 264,292 258,332 218,332" fill="#8e5a3b"/>`;
    }
    if (!lit) b += `<rect width="800" height="450" fill="#000000" fill-opacity="0.4"/>`;
    return svg(b);
  }

  /* ---------------------------------------------- Room 5: Apartment bathroom */
  function bathroom(fx) {
    const w = fx.bathdoor === "widen" ? 160 : fx.bathdoor === "hinges" ? 122 : 110;
    const label = fx.bathdoor === "widen" ? "36 in" : fx.bathdoor === "hinges" ? "32 in" : "30 in";
    let b = `<rect width="800" height="330" fill="#dcecef"/>`;
    for (let x = 40; x < 800; x += 40) b += `<rect x="${x}" width="2" height="330" fill="#c3d8dc"/>`;
    for (let y = 40; y < 330; y += 40) b += `<rect y="${y}" width="800" height="2" fill="#c3d8dc"/>`;
    b += `<rect y="330" width="800" height="120" fill="#cfc8bc"/>`;
    for (let x = 0; x < 800; x += 80) b += `<rect x="${x}" y="330" width="2" height="120" fill="#b5ad9f"/>`;
    // doorway
    b += `<rect x="28" y="60" width="${w + 24}" height="300" fill="#8b5a2b"/>`;
    b += `<rect x="40" y="72" width="${w}" height="288" fill="#f4efe6"/>`;
    b += `<rect x="${40 + w - 16}" y="72" width="14" height="288" fill="#b07a45"/>`;
    if (fx.bathdoor === "hinges") {
      [110, 210, 310].forEach((y) => (b += `<rect x="${40 + w - 20}" y="${y}" width="10" height="22" fill="#444"/>`));
    }
    b += `<line x1="40" y1="44" x2="${40 + w}" y2="44" stroke="#1b1b1f" stroke-width="3"/>`;
    b += `<line x1="40" y1="36" x2="40" y2="52" stroke="#1b1b1f" stroke-width="3"/><line x1="${40 + w}" y1="36" x2="${40 + w}" y2="52" stroke="#1b1b1f" stroke-width="3"/>`;
    b += `<rect x="${40 + w / 2 - 34}" y="16" width="68" height="24" rx="4" fill="#ffffff" stroke="#1b1b1f" stroke-width="2"/>`;
    b += `<text x="${40 + w / 2}" y="34" font-family="Arial, sans-serif" font-size="16" font-weight="700" fill="#1b1b1f" text-anchor="middle">${label}</text>`;
    // grab bars
    if (fx.grabbars === "bars") {
      b += `<rect x="296" y="236" width="84" height="12" rx="6" fill="#9aa3ab" stroke="#4d555c" stroke-width="2"/>`;
      b += `<rect x="490" y="236" width="94" height="12" rx="6" fill="#9aa3ab" stroke="#4d555c" stroke-width="2"/>`;
    }
    // toilet
    b += `<rect x="395" y="186" width="80" height="62" rx="6" fill="#fafafa" stroke="#8a9a9d" stroke-width="3"/>`;
    b += `<rect x="410" y="288" width="50" height="54" fill="#fafafa" stroke="#8a9a9d" stroke-width="3"/>`;
    b += `<ellipse cx="435" cy="282" rx="50" ry="24" fill="#fafafa" stroke="#8a9a9d" stroke-width="3"/>`;
    b += `<ellipse cx="435" cy="280" rx="34" ry="13" fill="#e3eef0"/>`;
    // wall-mounted sink with open space below
    b += `<rect x="620" y="76" width="112" height="112" fill="#eaf6f8" stroke="#8a9a9d" stroke-width="4"/>`;
    b += `<rect x="668" y="206" width="14" height="20" fill="#9aa3ab"/>`;
    b += `<rect x="610" y="224" width="130" height="30" rx="10" fill="#fafafa" stroke="#8a9a9d" stroke-width="3"/>`;
    b += `<path d="M675 254 V292 H740" stroke="#9aa3ab" stroke-width="8" fill="none"/>`;
    return svg(b);
  }

  return { parking, entrance, lobby, hallway, bathroom };
})();
