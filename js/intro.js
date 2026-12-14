"use strict";
/*
  The CHEC 101 intro "video": a short animated story shown before the slides.
  It is drawn in code (SVG and CSS), so there is no video file to download.

  What it has
  - 7 scenes, each with a picture, a caption that is always on screen, and
    optional spoken narration (the browser's speech, off until you turn on "Read aloud").
  - Play and Pause, Back and Next, a progress bar with a dot for each scene, and Skip.
  - Three things to do: find the barriers in a hallway, change a doorway's width
    to see when a wheelchair fits, and fix the building with cheap changes.
  - The words live in AI.INTRO (js/content.js). This file draws them and runs the player.

  Accessibility
  - Captions are in a polite live region. Every picture has a text description.
  - Left and Right arrows change scene, Space plays and pauses, Esc skips.
  - With "Reduce motion" on (or the computer's own setting), nothing moves: each scene
    is a still picture with all its words, and you move on yourself.
  - A caption is never on screen for less than the time it takes to read it.
*/
(function () {
  const AI = (window.AI = window.AI || {});
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

  // ================================================================ timing
  // Characters a viewer gets per second. 15 is about the fastest anyone reads comfortably,
  // so 14.5 plus a little extra time always leaves room.
  const CPS = 14.5;
  const MIN_BEAT = 2400; // ms
  const SLOW = 1.6; // "Slower pace" stretches every caption by this much
  const beatMs = (text, slow) => Math.round(Math.max(MIN_BEAT, (text.length / CPS) * 1000 + 600) * (slow ? SLOW : 1));
  // How long a caption stays up after the player does something (a longer reading, so a bit more time).
  const feedbackMs = (text, slow) => beatMs(text, slow) + 600;

  // ================================================================ art: shared bits
  const SKIN_M = "#c68a5e", HAIR_M = "#2b1d14", SHIRT_M = "#e05d5d", PANTS_M = "#2f3e57";
  const SKIN_R = "#e0b48f", HAIR_R = "#d9d4cc", SHIRT_R = "#6a8caf", PANTS_R = "#3d3d4f";
  const YEL = "#ffd54a", NAVY = "#1d2633";

  // Maya, side view, facing right. (0,0) is the ground under the big wheel.
  // o.wheel: "" (still) | "spin" (rolls on the spot) | "in" (rolls in, then stops)
  function maya(x, y, s = 1, o = {}) {
    const wheel = o.wheel ? " m-" + o.wheel : "";
    return `<g transform="translate(${x} ${y}) scale(${(o.flip ? -s : s)} ${s})">
      <ellipse cx="16" cy="1" rx="54" ry="5" fill="#000" opacity=".16"/>
      <g class="m-body">
        <path d="M-17 -48 L-24 -88" stroke="#3a424d" stroke-width="5" stroke-linecap="round"/>
        <path d="M-18 -48 L26 -48" stroke="#3a424d" stroke-width="6" stroke-linecap="round"/>
        <path d="M0 -26 L38 -28 L26 -48 M26 -48 L40 -20" stroke="#3a424d" stroke-width="4.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
        <rect x="32" y="-18" width="22" height="6" rx="3" fill="#3a424d"/>
        <circle cx="41" cy="-9" r="9" fill="#2b2f37"/><circle cx="41" cy="-9" r="3" fill="#b9c0c9"/>
        <path d="M-2 -53 L28 -53 L40 -22" stroke="${PANTS_M}" stroke-width="13" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M38 -17 L52 -17" stroke="#1f2124" stroke-width="9" stroke-linecap="round"/>
        <path d="M-15 -50 Q-20 -76 -11 -96 Q0 -104 11 -96 Q16 -74 9 -50 Z" fill="${SHIRT_M}"/>
        <g class="m-head">
          <rect x="-6" y="-112" width="11" height="14" rx="4" fill="${SKIN_M}"/>
          <circle cx="0" cy="-114" r="14.5" fill="${SKIN_M}"/>
          <path d="M-15 -113 Q-17 -131 0 -130 Q16 -129 15 -114 Q8 -122 -3 -120 Q-11 -118 -13 -106 Z" fill="${HAIR_M}"/>
          <path d="M-12 -122 Q-32 -122 -29 -98 Q-24 -108 -14 -110 Z" fill="${HAIR_M}"/>
          <circle cx="7" cy="-115" r="1.9" fill="#1d1d1d"/>
          <path d="M4 -108 q4 4.5 8.5 0" stroke="#7a3b2e" stroke-width="1.7" fill="none" stroke-linecap="round"/>
        </g>
      </g>
      <g transform="translate(0 -26)"><g class="m-wheel${wheel}">
        <circle r="25" fill="none" stroke="#2b2f37" stroke-width="5"/><circle r="19.5" fill="none" stroke="#b9c0c9" stroke-width="2.5"/>
        ${[0, 1, 2, 3, 4, 5].map((i) => `<path d="M0 0 L${(Math.cos((i * Math.PI) / 3) * 19).toFixed(1)} ${(Math.sin((i * Math.PI) / 3) * 19).toFixed(1)}" stroke="#8a929c" stroke-width="1.6"/>`).join("")}
        <circle r="4.5" fill="#8a929c"/>
      </g></g>
      <g class="m-arm"><path d="M-4 -90 L9 -70 L3 -52" stroke="${SKIN_M}" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M-4 -90 L4 -78" stroke="${SHIRT_M}" stroke-width="10" stroke-linecap="round"/><circle cx="3" cy="-51" r="4.5" fill="${SKIN_M}"/></g>
    </g>`;
  }

  // Rosa, side view, facing right, walking with a white cane. (0,0) is the ground under her.
  function rosa(x, y, s = 1, o = {}) {
    const walk = o.walk ? " r-walk" : "";
    return `<g transform="translate(${x} ${y}) scale(${(o.flip ? -s : s)} ${s})">
      <ellipse cx="6" cy="1" rx="30" ry="5" fill="#000" opacity=".18"/>
      <g class="r-body${walk}">
        <g class="r-leg r-l2${walk}"><path d="M0 -66 L0 -10" stroke="#2b2b39" stroke-width="12" stroke-linecap="round"/><ellipse cx="6" cy="-4" rx="11" ry="5.5" fill="#1f2124"/></g>
        <g class="r-leg r-l1${walk}"><path d="M0 -66 L0 -10" stroke="${PANTS_R}" stroke-width="12" stroke-linecap="round"/><ellipse cx="6" cy="-4" rx="11" ry="5.5" fill="#26262e"/></g>
        <path d="M-15 -64 Q-19 -96 -10 -122 Q2 -130 14 -121 Q19 -94 15 -64 Z" fill="${SHIRT_R}"/>
        <path d="M-15 -64 L15 -64 L13 -76 L-13 -76 Z" fill="#8aa6c5" opacity=".65"/>
        <rect x="-5" y="-136" width="11" height="14" rx="4" fill="${SKIN_R}"/>
        <circle cx="1" cy="-142" r="15" fill="${SKIN_R}"/>
        <circle cx="-11" cy="-153" r="9" fill="${HAIR_R}"/>
        <path d="M-15 -142 Q-17 -161 2 -159 Q18 -157 16 -142 Q8 -150 -2 -148 Q-10 -146 -13 -134 Z" fill="${HAIR_R}"/>
        <circle cx="9" cy="-142" r="5" fill="none" stroke="#333" stroke-width="1.9"/><path d="M4 -142 L-6 -143" stroke="#333" stroke-width="1.7"/>
        <path d="M6 -134 q4 4 8 0" stroke="#8a4a3a" stroke-width="1.7" fill="none" stroke-linecap="round"/>
        <path d="M-2 -116 L16 -94 L32 -84" stroke="${SKIN_R}" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M-2 -116 L8 -104" stroke="${SHIRT_R}" stroke-width="10" stroke-linecap="round"/>
        <g class="r-cane${walk}"><path d="M32 -84 L66 -2" stroke="#f4f4f4" stroke-width="4" stroke-linecap="round"/><path d="M62.6 -10 L66 -2" stroke="#d93a3a" stroke-width="5" stroke-linecap="round"/></g>
      </g>
    </g>`;
  }

  // A tag with a dark background, so its text is always easy to read.
  const plate = (x, y, w, text, o = {}) => `<g class="${o.cls || ""}"${o.id ? ` id="${o.id}"` : ""}><rect x="${x - w / 2}" y="${y - 13}" width="${w}" height="26" rx="7" fill="${o.bg || YEL}" stroke="#111" stroke-width="2"/>
    <text x="${x}" y="${y + 5.5}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="${o.size || 15}" font-weight="700" fill="${o.fg || "#111"}">${esc(text)}</text></g>`;

  // The hallway side view shared by "The barriers" and "Change the building".
  // Door at x 150-225, ledge at its foot, optional steep ramp, a dim section on the right.
  function hall(o = {}) {
    const lamps = (xs, cls) => xs.map((x) => `<g class="${cls}"><ellipse cx="${x}" cy="46" rx="44" ry="26" fill="#fff6c9" opacity=".5" class="glow"/><rect x="${x - 18}" y="30" width="36" height="9" rx="3" fill="#fffbe6" stroke="#8d8566" stroke-width="1.5"/></g>`).join("");
    return `<defs>
        <linearGradient id="hdim" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0a0e1c" stop-opacity="0"/><stop offset=".25" stop-color="#0a0e1c" stop-opacity=".72"/><stop offset="1" stop-color="#0a0e1c" stop-opacity=".8"/></linearGradient>
        <linearGradient id="hroom" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff2c4"/><stop offset="1" stop-color="#f4cf8a"/></linearGradient>
      </defs>
      <rect width="640" height="292" fill="#e9e2d3"/>
      <rect width="640" height="24" fill="#cfc6b4"/>
      <rect y="262" width="640" height="30" fill="#d7ccb6"/><rect y="288" width="640" height="4" fill="#b9ae98"/>
      <rect y="292" width="640" height="68" fill="#8b909a"/>
      <g stroke="#7a7f89" stroke-width="2" opacity=".55">${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => `<path d="M${i * 64 - 14} 360 L${i * 64 + 26} 292"/>`).join("")}<path d="M0 326 H640"/></g>
      ${lamps([110, 300, 440], "lamp")}
      <!-- the doorway -->
      <g class="doorway">
        <rect x="140" y="104" width="95" height="188" fill="#6b4a30"/>
        <rect x="150" y="114" width="75" height="178" fill="url(#hroom)"/>
        <rect x="150" y="114" width="75" height="178" fill="none" stroke="#3d2a1a" stroke-width="3"/>
        <rect x="196" y="236" width="20" height="56" rx="3" fill="#e6b44f" opacity=".6"/>
        <path d="M164 292 L150 292 L150 118 Z" fill="#8a6540" opacity=".8" class="doorleaf"/>
      </g>
      <!-- the ledge in front of the door -->
      <g class="ledge"><rect x="128" y="281" width="119" height="11" rx="2" fill="#b3b9c1" stroke="#5f6670" stroke-width="2"/></g>
      <g class="fixramps"><path d="M104 292 L128 292 L128 281 Z M247 281 L247 292 L271 292 Z" fill="#7bd88f" stroke="#2f7a45" stroke-width="2" stroke-linejoin="round"/></g>
      ${o.ramp ? `<g class="ramp"><path d="M266 292 L390 292 L390 222 Z" fill="#a4abb5" stroke="#5f6670" stroke-width="2.5" stroke-linejoin="round"/><rect x="390" y="222" width="56" height="70" fill="#8f97a2" stroke="#5f6670" stroke-width="2.5"/>
        <path d="M292 281 l14 -7 M318 266 l14 -7 M344 251 l14 -7" stroke="${YEL}" stroke-width="5" stroke-linecap="round"/></g>` : ""}
      <!-- the dim part of the hallway -->
      <g class="dimhall"><rect class="dimrect" x="470" y="0" width="170" height="292" fill="url(#hdim)"/>${lamps([548, 612], "lamp dimlamp")}</g>
      <rect class="dimlight" x="470" y="24" width="170" height="268" fill="#fff2c4" opacity="0"/>`;
  }

  // ================================================================ art: the scenes
  const ART = {};

  // 1. A day in Maya's life: she rolls up the sidewalk; a friend waves from the third floor.
  ART.maya = () => {
    const win = (x, y, lit) => `<rect x="${x}" y="${y}" width="50" height="52" rx="3" fill="#fff"/><rect x="${x + 4}" y="${y + 4}" width="42" height="44" fill="${lit ? "#fde9a9" : "#9cc3e6"}"/>${lit ? "" : `<path d="M${x + 4} ${y + 44} L${x + 24} ${y + 4} L${x + 46} ${y + 4}" stroke="#fff" stroke-width="4" opacity=".35" fill="none"/>`}<rect x="${x + 23}" y="${y + 4}" width="4" height="44" fill="#fff"/><rect x="${x - 4}" y="${y + 52}" width="58" height="6" rx="2" fill="#c9a97a"/>`;
    return `<defs><linearGradient id="sky1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fc7ff"/><stop offset="1" stop-color="#fdf0d2"/></linearGradient></defs>
      <rect width="640" height="360" fill="url(#sky1)"/>
      <circle class="halo" cx="92" cy="72" r="56" fill="#ffd54a" opacity=".28"/><circle cx="92" cy="72" r="34" fill="#ffd54a"/>
      <g class="drift"><g fill="#fff" opacity=".92"><ellipse cx="200" cy="62" rx="46" ry="13"/><ellipse cx="226" cy="49" rx="27" ry="13"/><ellipse cx="176" cy="54" rx="23" ry="10"/></g></g>
      <g class="drift slow"><g fill="#fff" opacity=".8"><ellipse cx="438" cy="30" rx="38" ry="10"/><ellipse cx="458" cy="22" rx="21" ry="10"/></g></g>
      <g fill="#b9cfe6"><rect x="0" y="196" width="44" height="100"/><rect x="50" y="164" width="36" height="132"/><rect x="92" y="208" width="58" height="88"/><rect x="156" y="180" width="40" height="116"/><rect x="202" y="204" width="56" height="92"/></g>
      <g class="tree"><rect x="288" y="238" width="9" height="56" rx="3" fill="#7a5236"/><circle cx="292" cy="222" r="30" fill="#4aa564"/><circle cx="272" cy="240" r="20" fill="#3d9157"/><circle cx="312" cy="238" r="22" fill="#56b36f"/></g>
      <rect x="338" y="40" width="272" height="254" fill="#ecd3a8"/><rect x="330" y="30" width="288" height="14" rx="3" fill="#a9855a"/>
      <g fill="#d9bb8a">${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<rect x="338" y="${54 + i * 30}" width="272" height="2"/>`).join("")}</g>
      ${win(364, 62, false)}${win(426, 62, true)}${win(550, 62, false)}
      ${win(364, 138, false)}${win(426, 138, false)}${win(488, 138, false)}${win(550, 138, false)}
      <g class="friend"><path d="M436 114 Q438 98 450 98 Q462 98 464 114 Z" fill="#7a3fa0"/><circle cx="450" cy="88" r="9.5" fill="#8d5a3b"/><path d="M440 86 Q440 76 450 76 Q460 76 460 86 Q454 81 450 82 Q444 82 440 86Z" fill="#1b1b1b"/>
        <circle cx="447" cy="89" r="1.2" fill="#111"/><circle cx="453" cy="89" r="1.2" fill="#111"/><path d="M447 93 q3 2.5 6 0" stroke="#5a2a1c" stroke-width="1.2" fill="none"/>
        <g class="wave"><path d="M463 108 L470 94" stroke="#8d5a3b" stroke-width="5" stroke-linecap="round"/><circle cx="471" cy="91" r="4" fill="#8d5a3b"/></g></g>
      <g class="floor3"><circle cx="402" cy="62" r="13" fill="${YEL}" stroke="#111" stroke-width="2"/><text x="402" y="68" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="17" font-weight="800" fill="#111">3</text></g>
      ${win(364, 214, false)}${win(550, 214, false)}
      <polygon points="438,198 514,198 524,216 428,216" fill="#3a6ea5"/><g fill="#8fc1ff">${[0, 1, 2, 3].map((i) => `<polygon points="${438 + i * 19.5},198 ${447 + i * 19.5},198 ${448 + i * 19.5},216 ${437 + i * 19.5},216"/>`).join("")}</g>
      <rect x="442" y="216" width="64" height="78" fill="#6b4a30"/><rect x="448" y="222" width="52" height="72" fill="#cfe8f7"/><rect x="472" y="222" width="4" height="72" fill="#6b4a30"/><rect x="466" y="256" width="3" height="14" rx="1.5" fill="#6b4a30"/><rect x="479" y="256" width="3" height="14" rx="1.5" fill="#6b4a30"/>
      <rect x="0" y="292" width="640" height="34" fill="#c9cfd6"/><rect x="0" y="322" width="640" height="38" fill="#6b7079"/><rect x="0" y="322" width="640" height="4" fill="#9aa1ab"/>
      <path d="M0 344 H640" stroke="${YEL}" stroke-width="3" stroke-dasharray="26 18" opacity=".8"/>
      <g class="roll-in">${maya(378, 316, 1.1, { wheel: "in" })}</g>
      <g class="thought"><circle cx="338" cy="158" r="5" fill="#fff" stroke="#111" stroke-width="1.5"/><circle cx="326" cy="142" r="8" fill="#fff" stroke="#111" stroke-width="1.5"/>
        <ellipse cx="292" cy="96" rx="50" ry="33" fill="#fff" stroke="#111" stroke-width="2.5"/><text x="292" y="109" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="38" font-weight="800" fill="#111">?</text></g>`;
  };

  // 2. The barriers: four things to find in a hallway.
  ART.barriers = () => `${hall({ ramp: true })}
      <g class="itag t-door">${plate(187, 94, 74, "30 in")}</g>
      <g class="itag t-ledge">${plate(187, 262, 66, "1 in")}</g>
      <g class="itag t-ramp">${plate(338, 188, 92, "Too steep", { bg: "#ffb4a8" })}</g>
      <g class="itag t-hall">${plate(554, 92, 112, "Too dim", { bg: "#ffb4a8" })}</g>
      <g class="enter-l">${maya(66, 308, 1.08, { wheel: "in" })}</g>
      <g class="rosa-in">${rosa(548, 306, 0.92, { walk: true })}</g>`;

  // 3. What a barrier costs: a number, then three panels (energy, independence, belonging).
  ART.cost = () => {
    const F = 'font-family="Segoe UI, Arial, sans-serif"';
    // a standing person; (x, y) is the ground under their feet
    const person = (x, y, c, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><circle cx="0" cy="-52" r="9" fill="${c}"/><rect x="-9" y="-42" width="18" height="28" rx="7" fill="${c}"/><rect x="-7" y="-18" width="6" height="18" rx="2" fill="${c}"/><rect x="1" y="-18" width="6" height="18" rx="2" fill="${c}"/></g>`;
    const panel = (x, title, inner, cls) => `<g class="panel ${cls}"><rect x="${x}" y="142" width="190" height="198" rx="14" fill="#26364d" stroke="#5b6b82" stroke-width="2.5"/>
      <text x="${x + 95}" y="170" text-anchor="middle" ${F} font-size="18" font-weight="800" fill="#fff">${title}</text>${inner}</g>`;
    const pips = Array.from({ length: 10 }, (_, i) => `<rect class="pip${i >= 3 ? " gone" : ""}" style="--i:${9 - i}" x="${36 + i * 13.5}" y="202" width="10" height="26" rx="2" fill="${YEL}"/>`).join("");
    return `<defs><linearGradient id="bgc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d2633"/><stop offset="1" stop-color="#2d405c"/></linearGradient></defs>
      <rect width="640" height="360" fill="url(#bgc)"/>
      <g class="stat"><text x="320" y="56" text-anchor="middle" ${F} font-size="44" font-weight="800" fill="${YEL}">19 million</text>
        <text x="320" y="82" text-anchor="middle" ${F} font-size="16" fill="#fff">people in the U.S. with a disability that affects how they move, see or hear</text>
        <g>${Array.from({ length: 13 }, (_, i) => person(80 + i * 40, 128, i % 4 === 1 ? YEL : "#8fc1ff", 0.62)).join("")}</g></g>
      ${panel(20, "Energy", `<rect x="30" y="190" width="150" height="50" rx="8" fill="none" stroke="#fff" stroke-width="3"/><rect x="180" y="203" width="8" height="24" rx="2" fill="#fff"/>${pips}
        <path d="M110 328 L196 328 L196 294 Z" fill="#8f97a2"/><path d="M110 328 L196 294" stroke="${YEL}" stroke-width="3" stroke-dasharray="7 6"/>${maya(68, 328, 0.52, { wheel: "" })}<path d="M96 262 q6 -8 0 -14 M106 266 q6 -8 0 -14" stroke="#8fc1ff" stroke-width="2.5" fill="none" stroke-linecap="round"/>`, "p1")}
      ${panel(225, "Independence", `${maya(268, 328, 0.58, { wheel: "" })}<g class="helper">${person(352, 328, "#8fc1ff", 1.15)}</g>
        <g class="bubble"><rect x="268" y="188" width="128" height="40" rx="12" fill="#fff"/><path d="M296 228 L304 242 L314 228 Z" fill="#fff"/><text x="332" y="214" text-anchor="middle" ${F} font-size="16" font-weight="700" fill="#111">Can you help?</text></g>`, "p2")}
      ${panel(430, "Belonging", `<rect x="442" y="182" width="166" height="152" rx="8" fill="#34486a"/><rect x="452" y="190" width="146" height="82" rx="6" fill="#fde9a9" stroke="#fff" stroke-width="3"/>
        ${person(486, 272, "#7a3fa0", 0.82)}${person(525, 272, "#3a9d6a", 0.82)}${person(564, 272, "#d9892a", 0.82)}
        <g class="closed"><rect x="548" y="282" width="44" height="46" rx="3" fill="#6b4a30"/><circle cx="584" cy="306" r="3" fill="${YEL}"/></g>${maya(496, 328, 0.5, { wheel: "" })}`, "p3")}`;
  };

  // 4. What the CHEC is: a clipboard, a tape measure across a doorway, a No, a flag.
  ART.chec = () => {
    const rows = [0, 1, 2].map((i) => `<rect x="368" y="${76 + i * 26}" width="14" height="14" rx="3" fill="#fff" stroke="#111" stroke-width="2"/><path class="tick" style="--i:${i}" d="M370 ${83 + i * 26} l4 4 l7 -9" stroke="#2e7d32" stroke-width="3" fill="none"/><rect x="392" y="${79 + i * 26}" width="${150 - i * 24}" height="8" rx="3" fill="#bfc5cc"/>`).join("");
    return `<defs><linearGradient id="cd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff2c4"/><stop offset="1" stop-color="#f4cf8a"/></linearGradient>
        <pattern id="tape" width="14" height="14" patternUnits="userSpaceOnUse"><rect width="14" height="14" fill="#ffd54a"/><rect width="1.6" height="9" fill="#111"/><rect x="7" width="1.2" height="5" fill="#111"/></pattern></defs>
      <rect width="640" height="360" fill="#dfe8f1"/><rect y="296" width="640" height="64" fill="#8b909a"/>
      <rect x="40" y="70" width="220" height="226" fill="#6b4a30"/><rect x="52" y="82" width="196" height="214" fill="url(#cd)"/>
      <g class="flag"><path d="M150 62 V22" stroke="#111" stroke-width="4" stroke-linecap="round"/><path d="M150 22 L196 34 L150 48 Z" fill="#d93a3a" stroke="#111" stroke-width="2.5" stroke-linejoin="round"/></g>
      <g class="tape-case"><rect x="20" y="180" width="46" height="44" rx="10" fill="${YEL}" stroke="#111" stroke-width="3"/><circle cx="43" cy="202" r="9" fill="#111" opacity=".85"/></g>
      <g class="tape-strip"><rect x="52" y="196" width="196" height="12" fill="url(#tape)" stroke="#111" stroke-width="2"/></g>
      <g class="tape-label">${plate(150, 170, 80, "30 in")}</g>
      <g class="clip"><rect x="326" y="26" width="270" height="298" rx="12" fill="#8a5a34" stroke="#4a2f1b" stroke-width="3"/><rect x="342" y="48" width="238" height="262" rx="6" fill="#fff"/><rect x="420" y="16" width="82" height="26" rx="8" fill="#9aa3ad" stroke="#4b515b" stroke-width="2.5"/>
        <text x="358" y="68" font-family="Segoe UI, Arial, sans-serif" font-size="13" font-weight="800" fill="#1d2633">CHEC-M</text>${rows}
        <rect x="352" y="158" width="218" height="84" rx="6" fill="#fff4c2" stroke="${YEL}" stroke-width="3"/>
        <text x="362" y="178" font-family="Segoe UI, Arial, sans-serif" font-size="13" font-weight="800" fill="#111">CHEC-M #23</text>
        <text x="362" y="198" font-family="Segoe UI, Arial, sans-serif" font-size="13" fill="#111">The doorway measures at least</text>
        <text x="362" y="216" font-family="Segoe UI, Arial, sans-serif" font-size="13" fill="#111">32 inches wide.</text>
        <g font-family="Segoe UI, Arial, sans-serif" font-size="14" font-weight="800" fill="#111"><circle cx="396" cy="274" r="14" fill="#fff" stroke="#111" stroke-width="2.5"/><text x="418" y="279">Yes</text>
          <circle cx="498" cy="274" r="14" fill="#fff" stroke="#111" stroke-width="2.5"/><g class="no-mark"><circle cx="498" cy="274" r="14" fill="#d93a3a" stroke="#111" stroke-width="2.5"/><path d="M491 267 l14 14 M505 267 l-14 14" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/></g><text x="520" y="279">No</text></g></g>`;
  };

  // 5. Why measuring matters: a floor plan, Maya's wheelchair from above, and a doorway that changes width.
  // The doorway's width and the chair's position are set by the slider (see the "slider" activity).
  ART.measure = () => `<defs><pattern id="tiles" width="40" height="40" patternUnits="userSpaceOnUse"><rect width="40" height="40" fill="#cfd5dc"/><path d="M0 0 H40 V40" stroke="#b6bdc6" stroke-width="2" fill="none"/></pattern>
      <linearGradient id="rm" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4cf8a"/><stop offset="1" stop-color="#fff2c4"/></linearGradient></defs>
      <rect width="640" height="360" fill="url(#tiles)"/>
      <rect width="640" height="150" fill="url(#rm)"/><rect x="56" y="70" width="190" height="60" rx="10" fill="#e5b97b" opacity=".85"/><circle cx="574" cy="104" r="17" fill="#4aa564"/><rect x="566" y="116" width="16" height="14" fill="#a67c52"/>
      <g id="wallL"><rect x="-700" y="150" width="700" height="26" fill="#4b515b"/><rect x="-700" y="150" width="700" height="4" fill="#6b727c"/></g>
      <g id="wallR"><rect x="0" y="150" width="700" height="26" fill="#4b515b"/><rect x="0" y="150" width="700" height="4" fill="#6b727c"/></g>
      <rect id="jambL" x="0" y="144" width="12" height="38" rx="2" fill="${YEL}" stroke="#111" stroke-width="2"/><rect id="jambR" x="0" y="144" width="12" height="38" rx="2" fill="${YEL}" stroke="#111" stroke-width="2"/>
      <g id="chair" class="chair">
        <rect x="-98" y="-46" width="15" height="72" rx="6" fill="#2b2f37"/><rect x="83" y="-46" width="15" height="72" rx="6" fill="#2b2f37"/>
        <path d="M-90.5 -30 v52 M90.5 -30 v52" stroke="#8a929c" stroke-width="2" stroke-dasharray="3 5"/>
        <rect x="-74" y="-34" width="148" height="76" rx="14" fill="#3a424d"/>
        <path d="M-36 -8 V-62 M36 -8 V-62" stroke="${PANTS_M}" stroke-width="26" stroke-linecap="round"/><rect x="-44" y="-96" width="88" height="14" rx="7" fill="#3a424d"/>
        <circle cx="-30" cy="-84" r="11" fill="#2b2f37"/><circle cx="30" cy="-84" r="11" fill="#2b2f37"/>
        <ellipse cx="0" cy="-2" rx="64" ry="24" fill="${SHIRT_M}"/>
        <path d="M-52 -4 L-100 10 M52 -4 L100 10" stroke="${SKIN_M}" stroke-width="10" stroke-linecap="round"/>
        <circle cx="-103" cy="11" r="9" fill="${SKIN_M}"/><circle cx="103" cy="11" r="9" fill="${SKIN_M}"/>
        <circle cx="0" cy="-2" r="23" fill="${SKIN_M}"/><path d="M-23 -2 Q-24 -26 0 -25 Q24 -26 23 -2 Q12 -14 0 -12 Q-14 -14 -23 -2 Z" fill="${HAIR_M}"/><path d="M0 22 Q-14 22 -14 36 Q-6 46 4 36 Q6 28 0 22Z" fill="${HAIR_M}"/>
        <circle cx="-9" cy="-14" r="2" fill="#111"/><circle cx="9" cy="-14" r="2" fill="#111"/>
      </g>
      <g id="hit"><circle id="hitL" r="9" fill="#d93a3a" stroke="#fff" stroke-width="3"/><circle id="hitR" r="9" fill="#d93a3a" stroke="#fff" stroke-width="3"/></g>
      <g id="dim"><path id="dimExtL" d="M0 150 V56" stroke="#111" stroke-width="2" stroke-dasharray="5 4"/><path id="dimExtR" d="M0 150 V56" stroke="#111" stroke-width="2" stroke-dasharray="5 4"/>
        <path id="dimLine" d="M0 70 H10" stroke="#111" stroke-width="3.5"/><path id="dimArrL" d="M0 0" fill="#111"/><path id="dimArrR" d="M0 0" fill="#111"/>
        <g id="dimLabel"><rect id="dimBox" x="0" y="55" width="84" height="30" rx="8" fill="${YEL}" stroke="#111" stroke-width="2.5"/><text id="dimText" x="0" y="77" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="800" fill="#111">30 in</text></g></g>
      <g id="verdict" class="iverdict"><circle id="vIcon" cx="590" cy="312" r="26" fill="#d93a3a" stroke="#fff" stroke-width="4"/><path id="vMark" d="M578 300 l24 24 M602 300 l-24 24" stroke="#fff" stroke-width="6" stroke-linecap="round" fill="none"/></g>`;

  // 6. The building changed, not the person: the same hallway, with fixes you can switch on.
  ART.social = () => `${hall({ ramp: false })}
      <g class="fixtag f-door">${plate(187, 94, 150, "32 in: offset hinges", { bg: "#7bd88f", size: 14 })}</g>
      <g class="fixtag f-ledge">${plate(187, 262, 104, "Small ramps", { bg: "#7bd88f", size: 14 })}</g>
      <g class="fixtag f-hall">${plate(554, 92, 130, "Brighter lights", { bg: "#7bd88f", size: 14 })}</g>
      <g class="same s-maya"><rect x="26" y="146" width="112" height="162" rx="14" fill="none" stroke="#111" stroke-width="3" stroke-dasharray="9 7"/>${plate(82, 334, 100, "Same Maya", { size: 14 })}</g>
      <g class="same s-rosa"><rect x="496" y="136" width="104" height="172" rx="14" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="9 7"/>${plate(548, 334, 100, "Same Rosa", { size: 14 })}</g>
      <g>${maya(70, 308, 1.08, { wheel: "" })}</g>
      <g>${rosa(540, 306, 0.92, { walk: false })}</g>
`;

  // 7. What you'll do: three cards.
  ART.plan = () => {
    const F = 'font-family="Segoe UI, Arial, sans-serif"';
    // each card is drawn in its own coordinates, 190 wide, then moved into place
    const card = (x, n, title, sub, inner, cls) => `<g class="card3 ${cls}"><rect x="${x}" y="52" width="190" height="260" rx="16" fill="#26364d" stroke="#5b6b82" stroke-width="2.5"/>
      <circle cx="${x + 28}" cy="86" r="16" fill="${YEL}"/><text x="${x + 28}" y="93" text-anchor="middle" ${F} font-size="20" font-weight="800" fill="#111">${n}</text>
      <text x="${x + 53}" y="93" ${F} font-size="19" font-weight="800" fill="#fff">${title}</text>
      <g transform="translate(${x} 0)">${inner}</g>
      <text x="${x + 95}" y="290" text-anchor="middle" ${F} font-size="13.5" fill="#e8e5dc">${sub}</text></g>`;
    const st = `stroke="${YEL}" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"`;
    const arrow = (x, cls) => `<path class="arrow ${cls}" d="M${x} 182 h12 m-5 -6 l6 6 l-6 6" stroke="${YEL}" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
    return `<rect width="640" height="360" fill="${NAVY}"/>
      ${card(20, 1, "Inspect", "Measure, then say Yes or No", `<g><rect x="24" y="124" width="70" height="96" rx="8" fill="#f6f4ef"/><rect x="47" y="116" width="24" height="12" rx="4" fill="#9aa3ad"/><path d="M34 152 h50 M34 170 h50 M34 188 h34" stroke="#9aa3ad" stroke-width="4"/><path d="M34 152 l5 5 l9 -10" stroke="#2e7d32" stroke-width="4" fill="none"/>
        <g transform="translate(96 168)"><rect x="0" y="0" width="54" height="54" rx="12" fill="${YEL}" stroke="#111" stroke-width="3"/><circle cx="25" cy="27" r="11" fill="#111" opacity=".85"/><path d="M54 42 H72" stroke="${YEL}" stroke-width="6" stroke-linecap="round"/></g></g>`, "c1")}
      ${card(225, 2, "Fix", "Choose fixes, watch the bill", `<g transform="translate(22 122)"><path d="M8 88 L52 44 a20 20 0 1 1 24 -24 l-14 14 l6 6 l14 -14 a20 20 0 0 1 -24 24 L20 100 Z" ${st}/></g>
        <g transform="translate(104 176)"><path d="M0 14 L16 0 H54 V46 H16 Z" fill="#fff" stroke="#111" stroke-width="3" stroke-linejoin="round"/><circle cx="17" cy="14" r="3.5" fill="#111"/><text x="36" y="34" text-anchor="middle" ${F} font-size="20" font-weight="800" fill="#111">$</text></g>`, "c2")}
      ${card(430, 3, "Walk through", "As Maya and as Rosa", `${maya(56, 262, 0.62, { wheel: "spin" })}${rosa(128, 262, 0.62, { walk: true })}`, "c3")}
      ${arrow(210, "a1")}${arrow(415, "a2")}`;
  };

  // ================================================================ activities (things to do)
  // Each one builds its controls in the player. ctx has: sc (the scene), mem (what the player did, kept
  // while the intro is open), area, hot, svg, root, say(text, kind) for feedback in the caption area, and
  // complete() to say the scene may move on. start() runs once the scene's captions reach the activity.
  const ACT = {};

  // Find the four barriers in the hallway.
  ACT.hotspots = {
    pos: { door: [29.2, 50], ledge: [29.2, 79], ramp: [51.5, 66], hall: [87, 27] },
    mount(c) {
      const a = c.sc.activity;
      const found = (c.mem.found = c.mem.found || {});
      const total = a.items.length;
      const label = (it, i) => (found[it.id] ? `Barrier ${i + 1} of ${total}, found: ${it.label}. Press to hear it again.` : `Barrier ${i + 1} of ${total}. Press to inspect it.`);
      c.hot.innerHTML = a.items.map((it, i) => `<button type="button" class="hot${found[it.id] ? " found" : ""}" data-hot="${it.id}" style="left:${this.pos[it.id][0]}%;top:${this.pos[it.id][1]}%" aria-label="${esc(label(it, i))}"><span aria-hidden="true">${found[it.id] ? "✓" : "?"}</span></button>`).join("");
      c.area.innerHTML = `<p class="act-count"><strong>${esc(a.label)}:</strong> <span class="n">${Object.keys(found).length}</span> of ${total}</p>`;
      for (const id of Object.keys(found)) c.svg.classList.add("found-" + id);
      c.hot.addEventListener("click", (e) => {
        const b = e.target.closest("[data-hot]");
        if (!b) return;
        const i = a.items.findIndex((x) => x.id === b.dataset.hot), it = a.items[i];
        const had = !!found[it.id];
        found[it.id] = true;
        b.classList.add("found");
        b.firstChild.textContent = "✓";
        b.setAttribute("aria-label", label(it, i));
        c.svg.classList.add("found-" + it.id);
        const n = Object.keys(found).length;
        c.area.querySelector(".n").textContent = n;
        if (n === total) {
          c.say(it.text + " " + a.done, "yes");
          c.complete();
        } else c.say(it.text, had ? "" : "info");
      });
      return {};
    },
  };

  // Change the doorway's width and see when the wheelchair fits.
  const PLAN = { px: 7.5, cx: 320, wall: 176, start: 352, through: 124 };
  ACT.slider = {
    mount(c) {
      const a = c.sc.activity, m = c.mem;
      if (m.w == null) m.w = a.start;
      m.chair = "start";
      const fits = (w) => w >= a.need;
      c.area.innerHTML = `<div class="act-slider"><label for="intro-width">${esc(a.label)}</label>
        <input type="range" id="intro-width" min="${a.min}" max="${a.max}" step="1" value="${m.w}">
        <output for="intro-width" id="intro-width-out"></output></div>`;
      const input = c.area.querySelector("input"), out = c.area.querySelector("output");
      const q = (s) => c.svg.querySelector(s);
      const chair = q("#chair");
      const setCy = (y, animate) => {
        if (!animate) chair.style.transition = "none";
        chair.style.setProperty("--cy", y + "px");
        if (!animate) { void chair.getBoundingClientRect(); chair.style.transition = ""; }
      };
      const geometry = (w) => {
        const gl = PLAN.cx - (w * PLAN.px) / 2, gr = PLAN.cx + (w * PLAN.px) / 2;
        q("#wallL").setAttribute("transform", `translate(${gl} 0)`);
        q("#wallR").setAttribute("transform", `translate(${gr} 0)`);
        q("#jambL").setAttribute("x", gl - 12);
        q("#jambR").setAttribute("x", gr);
        q("#dimExtL").setAttribute("d", `M${gl} 150 V56`);
        q("#dimExtR").setAttribute("d", `M${gr} 150 V56`);
        q("#dimLine").setAttribute("d", `M${gl} 70 H${gr}`);
        q("#dimArrL").setAttribute("d", `M${gl} 70 l11 -7 v14 z`);
        q("#dimArrR").setAttribute("d", `M${gr} 70 l-11 -7 v14 z`);
        q("#dimBox").setAttribute("x", PLAN.cx - 42);
        q("#dimText").setAttribute("x", PLAN.cx);
        q("#dimText").textContent = w + " in";
        for (const [id, x] of [["#hitL", gl], ["#hitR", gr]]) { q(id).setAttribute("cx", x); q(id).setAttribute("cy", PLAN.wall); }
        out.innerHTML = `<strong>${w} in</strong>`;
        input.setAttribute("aria-valuetext", `${w} inches. ${fits(w) ? "Wide enough." : "Too narrow."}`);
      };
      // Move the chair to where this width puts it, and show the verdict mark.
      const settle = () => {
        const want = fits(m.w) ? "through" : "blocked";
        if (m.chair === "through" && want === "blocked") setCy(PLAN.start, false); // back out, instead of rolling through the wall
        setCy(want === "through" ? PLAN.through : PLAN.wall, true);
        m.chair = want;
        c.svg.classList.toggle("blocked", want === "blocked");
        c.svg.classList.toggle("through", want === "through");
        q("#vIcon").setAttribute("fill", want === "through" ? "#2e9d56" : "#d93a3a");
        q("#vMark").setAttribute("d", want === "through" ? "M577 312 l9 10 l17 -20" : "M578 300 l24 24 M602 300 l-24 24");
      };
      geometry(m.w);
      setCy(PLAN.start, false);
      let begun = false, last = null;
      const verdict = (first) => {
        const f = fits(m.w);
        if (first || f !== last) {
          const firstYes = f && !c.done();
          c.say(f ? (firstYes ? a.yes + " " + a.done : a.yes) : a.no, f ? "yes" : "no");
          if (firstYes) c.complete();
        }
        last = f;
      };
      input.addEventListener("input", () => {
        m.w = +input.value;
        geometry(m.w);
        if (begun) { settle(); verdict(false); }
      });
      return {
        start() {
          if (begun) return;
          begun = true;
          // let the picture show the start first, then roll the chair up to the doorway
          requestAnimationFrame(() => requestAnimationFrame(() => { if (c.live()) { settle(); verdict(true); } }));
        },
      };
    },
  };

  // Switch the cheap fixes on and off.
  ACT.fix = {
    mount(c) {
      const a = c.sc.activity, m = c.mem;
      c.area.innerHTML = `<button type="button" class="act-btn" data-fix aria-pressed="${m.on ? "true" : "false"}"><span class="act-check" aria-hidden="true"></span>${esc(a.label)}</button>`;
      const btn = c.area.querySelector("button");
      c.root.dataset.fixed = m.on ? "1" : "0";
      btn.addEventListener("click", () => {
        m.on = !m.on;
        btn.setAttribute("aria-pressed", m.on ? "true" : "false");
        c.root.dataset.fixed = m.on ? "1" : "0";
        c.say(m.on ? a.on : a.off, m.on ? "yes" : "info");
        if (m.on) c.complete();
      });
      return {};
    },
  };

  // ================================================================ the player
  let S = null; // the open intro, or null
  const isStill = () => !!(AI.settings && AI.settings.reduceMotion) || !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const synthOK = () => !!(window.speechSynthesis && window.SpeechSynthesisUtterance);
  const scene = () => S.scenes[S.scene];
  const lastScene = () => S.scenes.length - 1;
  const cleanTitle = (t) => String(t).replace(/\s+/g, " ").trim();

  function frameHTML(I, o) {
    const n = S.scenes.length;
    const transcript = S.scenes
      .map((sc) => {
        const a = sc.activity;
        const extra = !a ? "" : a.kind === "hotspots" ? a.items.map((it) => it.text).concat(a.done) : a.kind === "slider" ? [a.no, a.yes, a.done] : [a.on, a.off];
        return `<li><strong>${esc(sc.title)}.</strong> <em>Picture:</em> ${esc(sc.alt)} <em>Captions:</em> ${esc(sc.beats.join(" "))}${extra.length ? ` <em>When you try it:</em> ${esc(extra.join(" "))}` : ""}${sc.note ? ` <em>Note:</em> ${esc(sc.note)}` : ""}</li>`;
      })
      .join("");
    return `<div class="intro" data-beat="0" data-scene="0">
      <div class="intro-top">
        <div><p class="kicker">${esc(I.kicker)}</p><h1>${esc(I.title)}</h1></div>
        <button type="button" class="intro-skip" id="intro-skip" data-i="skip" aria-keyshortcuts="Escape">Skip to the slides <span aria-hidden="true">(Esc)</span></button>
      </div>
      ${o.returning ? `<p class="intro-returning"><span>Welcome back. You've been through this intro before.</span> <button type="button" class="primary" data-i="skip">Skip to the slides</button></p>` : ""}
      <div class="intro-player">
        <div class="intro-head"><h2 class="intro-title" tabindex="-1"></h2><span class="intro-count" aria-hidden="true"></span></div>
        <div class="intro-body">
          <div class="intro-stage"><div class="intro-art"></div><div class="intro-hot" hidden></div></div>
          <div class="intro-side">
            <div class="intro-live" aria-live="polite" aria-atomic="false"><p class="intro-caption"></p><p class="intro-feedback"></p></div>
            <p class="intro-note"></p>
          </div>
          <div class="intro-act" hidden></div>
        </div>
      </div>
      <div class="intro-bar" role="progressbar" aria-label="Intro progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><span></span></div>
      <nav class="intro-dots" aria-label="Scenes"><ol>${S.scenes.map((sc, i) => `<li><button type="button" data-i="go" data-n="${i}" aria-label="Scene ${i + 1} of ${n}: ${esc(cleanTitle(sc.title))}"><span aria-hidden="true">${i + 1}</span></button></li>`).join("")}</ol></nav>
      <div class="intro-controls">
        <button type="button" data-i="prev" id="intro-prev"><span aria-hidden="true">◀</span> Back</button>
        <button type="button" class="primary" data-i="toggle" id="intro-toggle"></button>
        <button type="button" data-i="next" id="intro-next"></button>
        <span class="intro-spacer"></span>
        ${synthOK() ? `<button type="button" data-i="read" id="intro-read" aria-pressed="false">Read aloud <span class="state" aria-hidden="true">Off</span></button>` : `<span class="intro-small">Read aloud isn't available in this browser. The captions have the whole story.</span>`}
        <button type="button" data-i="slow" id="intro-slow" aria-pressed="false">Slower pace <span class="state" aria-hidden="true">Off</span></button>
      </div>
      <p class="intro-small intro-stillnote" hidden>Motion is turned off, so each scene is a still picture with all its words. Use Next and Back to move through the story.</p>
      <details class="intro-transcript"><summary>${esc(I.transcriptLabel)}</summary><ol>${transcript}</ol></details>
    </div>`;
  }

  const q = (s) => S.root.querySelector(s);

  function updateControls() {
    const last = S.scene === lastScene();
    const tog = q("#intro-toggle");
    tog.hidden = S.still;
    tog.innerHTML = S.ended ? `<span aria-hidden="true">↻</span> Replay` : S.playing ? `<span aria-hidden="true">❚❚</span> Pause` : `<span aria-hidden="true">▶</span> Play`;
    const next = q("#intro-next");
    next.innerHTML = last ? "Go to the slides" : `Next <span aria-hidden="true">▶</span>`;
    next.classList.toggle("primary", last);
    q("#intro-prev").setAttribute("aria-disabled", S.scene === 0 ? "true" : "false");
    q(".intro-stillnote").hidden = !S.still;
    S.root.classList.toggle("paused", !S.playing);
    S.root.classList.toggle("still", S.still);
    S.root.dataset.playing = S.playing ? "1" : "0";
    S.root.querySelectorAll(".intro-dots button").forEach((b, i) => {
      if (i === S.scene) b.setAttribute("aria-current", "step");
      else b.removeAttribute("aria-current");
      b.classList.toggle("seen", i < S.scene);
    });
    const read = q("#intro-read");
    if (read) {
      read.setAttribute("aria-pressed", S.read ? "true" : "false");
      read.querySelector(".state").textContent = S.read ? "On" : "Off";
    }
    const slow = q("#intro-slow");
    slow.setAttribute("aria-pressed", S.slow ? "true" : "false");
    slow.querySelector(".state").textContent = S.slow ? "On" : "Off";
  }

  function updateBar() {
    const beats = (i) => S.scenes[i].beats.map((t) => beatMs(t, S.slow));
    let total = 0, before = 0;
    S.scenes.forEach((sc, i) => {
      const t = beats(i).reduce((a, b) => a + b, 0);
      if (i < S.scene) before += t;
      total += t;
    });
    const bs = beats(S.scene);
    for (let b = 0; b < S.beat; b++) before += bs[b];
    const within = S.still ? bs[S.beat] || 0 : Math.min(S.elapsed, bs[S.beat] || 0);
    const pct = Math.max(0, Math.min(100, ((before + within) / total) * 100));
    q(".intro-bar span").style.transform = `scaleX(${(pct / 100).toFixed(4)})`;
    q(".intro-bar").setAttribute("aria-valuenow", String(Math.round(pct)));
  }

  // ---- speech
  function cancelSpeech() {
    S.speaking = false;
    S.speechDone = true;
    S.speechId++;
    try {
      if (synthOK()) window.speechSynthesis.cancel();
    } catch (e) { /* no speech: fine */ }
  }
  function speak(text) {
    cancelSpeech();
    if (!S.read || !synthOK() || S.still) return;
    try {
      const u = new window.SpeechSynthesisUtterance(text);
      u.lang = "en-US";
      u.rate = S.slow ? 0.88 : 1;
      const id = S.speechId;
      S.speaking = true;
      S.speechDone = false;
      u.onend = u.onerror = () => { if (S && S.speechId === id) S.speechDone = true; };
      window.speechSynthesis.speak(u);
    } catch (e) {
      S.speaking = false;
      S.speechDone = true;
    }
  }

  // ---- captions and beats
  function setBeat(b) {
    const sc = scene();
    S.beat = b;
    S.elapsed = 0;
    [...S.root.classList].filter((c) => /^r\d+$/.test(c)).forEach((c) => S.root.classList.remove(c));
    for (let i = 0; i <= b; i++) S.root.classList.add("r" + i);
    S.root.dataset.beat = String(b);
    const text = S.still ? sc.beats.join(" ") : sc.beats[b];
    S.beatDur = beatMs(sc.beats[b], S.slow);
    const prefix = b === 0 || S.still ? `<span class="sr-only">Scene ${S.scene + 1} of ${S.scenes.length}: ${esc(cleanTitle(sc.title))}. </span>` : "";
    S.el.caption.innerHTML = prefix + esc(text);
    const a = sc.activity;
    if (a) {
      const on = S.still || b >= a.at;
      S.el.act.hidden = !on;
      S.el.hot.hidden = !on || a.kind !== "hotspots";
      if (on && S.actApi && S.actApi.start) S.actApi.start();
    }
    if (S.playing) speak(text);
    updateBar();
  }

  // Feedback after the player does something. It stays up for a reading time before the intro moves on.
  function say(text, kind) {
    S.el.feedback.textContent = text;
    S.el.feedback.dataset.kind = kind || "";
    S.elapsed = 0;
    S.beatDur = feedbackMs(text, S.slow);
    if (S.playing) speak(text);
  }

  function goScene(i, o = {}) {
    S.scene = Math.max(0, Math.min(lastScene(), i));
    const sc = scene();
    const id = sc.id;
    cancelSpeech();
    const wasInside = S.root.contains(document.activeElement) && S.el.stage.contains(document.activeElement) || S.el.act.contains(document.activeElement);
    // fresh containers, so nothing from the last scene (listeners, buttons) is left behind
    for (const k of ["hot", "act"]) {
      const fresh = S.el[k].cloneNode(false);
      S.el[k].replaceWith(fresh);
      S.el[k] = fresh;
    }
    S.el.feedback.textContent = "";
    S.el.feedback.dataset.kind = "";
    S.root.dataset.scene = String(S.scene);
    S.root.dataset.id = id;
    S.root.dataset.fixed = "0";
    S.el.art.innerHTML = `<svg class="art-svg art-${id}" viewBox="0 0 640 360" role="img" aria-label="${esc(sc.alt)}" focusable="false">${ART[id]()}</svg>`;
    S.svg = S.el.art.firstChild;
    S.el.title.textContent = sc.title;
    S.el.count.textContent = `Scene ${S.scene + 1} of ${S.scenes.length}`;
    S.el.note.textContent = sc.note || "";
    S.el.note.hidden = !sc.note;
    S.actApi = null;
    S.mem[id] = S.mem[id] || {};
    S.hold = false;
    if (sc.activity) {
      const ctx = {
        sc, mem: S.mem[id], area: S.el.act, hot: S.el.hot, svg: S.svg, root: S.root,
        say, done: () => !!S.actDone[id], live: () => !!S && S.scene === S.scenes.indexOf(sc),
        complete: () => { S.actDone[id] = true; S.hold = false; },
      };
      S.actApi = ACT[sc.activity.kind].mount(ctx) || {};
      S.hold = !S.actDone[id];
    } else {
      S.el.act.hidden = true;
      S.el.hot.hidden = true;
    }
    S.ended = false;
    if (o.play !== undefined) S.playing = o.play;
    if (S.still) S.playing = false;
    // moving to a scene while paused shows its finished picture; Play then starts the scene from the top
    S.settled = !S.playing && !S.still;
    S.root.classList.toggle("settled", S.settled);
    // a control that just left the page must not take the keyboard's place with it
    if (wasInside) S.el.title.focus({ preventScroll: true });
    setBeat(S.still ? sc.beats.length - 1 : 0);
    if (S.scene === lastScene() && !S.seen) {
      S.seen = true;
      if (S.opts.onSeen) S.opts.onSeen();
    }
    updateControls();
  }

  function advance() {
    const sc = scene();
    if (S.beat < sc.beats.length - 1) return setBeat(S.beat + 1);
    if (S.hold) return; // waiting for the player to finish what they're trying
    if (S.scene < lastScene()) return goScene(S.scene + 1);
    S.playing = false;
    S.ended = true;
    cancelSpeech();
    updateControls();
  }

  function tick() {
    if (!S) return;
    if (!S.root.isConnected) return stop();
    const now = performance.now();
    const dt = Math.min(250, now - S.last);
    S.last = now;
    if (!S.playing || S.still || document.hidden) return;
    S.elapsed += dt;
    updateBar();
    if (S.elapsed < S.beatDur) return;
    // with Read aloud on, wait for the voice to finish (but not forever: some computers have no voice)
    if (S.speaking && !S.speechDone && S.elapsed < S.beatDur + 6000) return;
    advance();
  }

  // ---- what the buttons do
  function next() {
    if (S.scene < lastScene()) goScene(S.scene + 1);
    else exit("done");
  }
  function prev() {
    if (S.scene > 0) goScene(S.scene - 1);
  }
  function pause() {
    if (!S.playing) return;
    S.playing = false;
    cancelSpeech();
    updateControls();
  }
  function play() {
    if (S.still) return;
    if (S.ended) return goScene(0, { play: true });
    if (S.settled) return goScene(S.scene, { play: true });
    S.playing = true;
    S.last = performance.now();
    speak(S.el.feedback.textContent && S.hold ? S.el.feedback.textContent : scene().beats[S.beat]);
    updateControls();
  }
  function toggle() {
    if (S.playing) pause();
    else play();
  }
  function exit(kind) {
    const cb = S.opts.onExit;
    if (kind === "skip" && S.opts.onSeen && !S.seen) S.opts.onSeen();
    if (cb) cb(kind);
    else stop();
  }

  function onClick(e) {
    const b = e.target.closest("[data-i]");
    if (!b || !S.root.contains(b)) return;
    const k = b.dataset.i;
    if (k === "prev") prev();
    else if (k === "next") next();
    else if (k === "toggle") toggle();
    else if (k === "skip") exit("skip");
    else if (k === "go") goScene(+b.dataset.n);
    else if (k === "read") {
      S.read = !S.read;
      if (!S.read) cancelSpeech();
      else if (S.playing) speak(scene().beats[S.beat]);
      updateControls();
    } else if (k === "slow") {
      S.slow = !S.slow;
      S.beatDur = beatMs(scene().beats[S.beat], S.slow);
      updateControls();
      updateBar();
    }
  }

  function onKey(e) {
    if (!S || !S.root.isConnected) return;
    if (e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
    const t = e.target, tag = (t && t.tagName) || "";
    const typing = tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA";
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      if (typing) return; // the slider uses its own arrows
      e.preventDefault();
      if (e.key === "ArrowRight") { if (S.scene < lastScene()) next(); } else prev();
    } else if ((e.key === " " || e.code === "Space") && !S.still && !typing && tag !== "BUTTON" && tag !== "SUMMARY" && tag !== "A") {
      e.preventDefault();
      toggle();
    }
  }
  function onVisibility() {
    if (S && document.hidden) pause();
  }

  // ---- open and close
  function mount(host, opts = {}) {
    stop();
    const I = AI.INTRO;
    if (!I || !I.scenes || !I.scenes.length) return null;
    S = {
      host, opts, scenes: I.scenes, scene: 0, beat: 0, playing: false, ended: false, elapsed: 0, beatDur: 0,
      last: performance.now(), read: false, slow: false, still: isStill(), mem: {}, actDone: {}, hold: false,
      speaking: false, speechDone: true, speechId: 0, seen: false, actApi: null, svg: null, timer: 0, settled: false,
    };
    host.innerHTML = frameHTML(I, opts);
    S.root = host.querySelector(".intro");
    S.el = {
      stage: q(".intro-stage"), art: q(".intro-art"), hot: q(".intro-hot"), act: q(".intro-act"),
      caption: q(".intro-caption"), feedback: q(".intro-feedback"), title: q(".intro-title"),
      count: q(".intro-count"), note: q(".intro-note"),
    };
    S.root.addEventListener("click", onClick);
    document.addEventListener("keydown", onKey);
    document.addEventListener("visibilitychange", onVisibility);
    S.timer = setInterval(tick, 100);
    const h = q("h1");
    h.tabIndex = -1;
    goScene(0, { play: !S.still });
    h.focus({ preventScroll: true });
    return api;
  }

  function stop() {
    if (!S) return;
    clearInterval(S.timer);
    cancelSpeech();
    document.removeEventListener("keydown", onKey);
    document.removeEventListener("visibilitychange", onVisibility);
    S = null;
  }

  const api = {
    mount,
    stop,
    active: () => !!S && S.root.isConnected,
    next: () => S && next(),
    prev: () => S && prev(),
    skip: () => S && exit("skip"),
    play: () => S && play(),
    pause: () => S && pause(),
    go: (i) => S && goScene(i),
    beat: (b) => S && setBeat(Math.max(0, Math.min(scene().beats.length - 1, b))),
    state: () => S && { scene: S.scene, beat: S.beat, elapsed: Math.round(S.elapsed), beatDur: S.beatDur, playing: S.playing, ended: S.ended, still: S.still, read: S.read, slow: S.slow, hold: S.hold, done: { ...S.actDone }, scenes: S.scenes.length, id: scene().id },
    beatMs,
    CPS,
  };
  AI.Intro = api;

  // Turning "Reduce motion" on or off while the intro is open.
  if (AI.onSetting)
    AI.onSetting((k) => {
      if (S && k === "reduceMotion") {
        S.still = isStill();
        if (S.still) S.playing = false;
        goScene(S.scene);
      }
    });
})();
