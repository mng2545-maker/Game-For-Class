"use strict";
/*
  Procedural textures and materials.
  Every surface texture is drawn in code on a <canvas>, so the game needs no
  image files and works offline. Each texture knows how many meters one tile
  covers (userData.size), and the builder scales UVs so bricks, tiles and
  planks show up at their real-world size.
*/
(function () {
  const AI = (window.AI = window.AI || {});

  function rng(seed) {
    let s = seed >>> 0 || 1;
    return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  }
  function makeCanvas(w, h) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h || w;
    return [c, c.getContext("2d")];
  }
  function hexToRgb(hex) {
    const n = parseInt(hex.replace("#", ""), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function shade(hex, f) {
    const [r, g, b] = hexToRgb(hex);
    const c = (v) => Math.max(0, Math.min(255, Math.round(v * f)));
    return `rgb(${c(r)},${c(g)},${c(b)})`;
  }
  function noise(ctx, w, h, amount, r, mono = true) {
    const img = ctx.getImageData(0, 0, w, h);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (r() - 0.5) * amount;
      d[i] += n;
      d[i + 1] += mono ? n : (r() - 0.5) * amount;
      d[i + 2] += mono ? n : (r() - 0.5) * amount;
    }
    ctx.putImageData(img, 0, 0);
  }
  function speckle(ctx, w, h, count, colors, r, maxSize = 2) {
    for (let i = 0; i < count; i++) {
      ctx.fillStyle = colors[Math.floor(r() * colors.length)];
      const s = 0.5 + r() * maxSize;
      ctx.fillRect(r() * w, r() * h, s, s);
    }
  }

  // The color grid behind the "palette" materials. Names go with AI.paletteUV(name).
  const PAL_COLS = 8, PAL_CELL = 16;
  const PAL = [
    ["leafDk", "#2f5a26"], ["leaf", "#3f6b2f"], ["leafMd", "#4b7a35"], ["leafLt", "#5a8a3c"], ["leafYel", "#8aa63e"], ["pine", "#25472b"], ["pineLt", "#32603a"], ["stem", "#3a5a2a"],
    ["fRed", "#d13b4a"], ["fPink", "#e46b94"], ["fYellow", "#f2c230"], ["fOrange", "#ee7d2c"], ["fPurple", "#7b52b0"], ["fWhite", "#f4f0e6"], ["fBlue", "#4f7fd0"], ["fMagenta", "#c13f9a"],
    ["soil", "#4a3322"], ["mulch", "#5a3b26"], ["clay", "#b4623f"], ["clayDk", "#8f4a2e"], ["wood", "#8a5b36"], ["woodLt", "#b98d62"], ["woodDk", "#4a3322"], ["trunk", "#5b4636"],
    ["stone", "#bdb3a2"], ["stoneLt", "#d9cfbd"], ["stoneDk", "#8f877a"], ["slate", "#4b5058"], ["cream", "#efe6d2"], ["white", "#f4f1ea"], ["brick", "#9c4a32"], ["sand", "#d8c9a3"],
    ["gold", "#c9a227"], ["brass", "#a8812c"], ["bronze", "#7a5a32"], ["iron", "#23272b"], ["ironLt", "#4a5057"], ["steel", "#c4c9ce"], ["copper", "#b87333"], ["silver", "#e1e4e8"],
    ["velvet", "#7a1f2b"], ["velvetDk", "#4f1220"], ["navy", "#1f3350"], ["forest", "#1f3d2d"], ["ropeGold", "#c8a24a"], ["bannerRed", "#b5302a"], ["bannerBlue", "#2b5f9e"], ["bannerGreen", "#2f6d4c"],
    ["bannerYellow", "#e0a526"], ["bannerTeal", "#2b7f86"], ["binGreen", "#2f5d3a"], ["binGray", "#6a7076"], ["black", "#15171a"], ["blackSoft", "#24272b"], ["ceramic", "#e9e4d8"], ["marbleGreen", "#2f4a3c"],
    ["elephant", "#8a8f96"], ["giraffe", "#d6a548"], ["giraffeSpot", "#8a5a2a"], ["penguinW", "#f2f2ee"], ["beak", "#e8892a"], ["flamingo", "#ee7a8a"], ["lionMane", "#a8672a"], ["zebra", "#eeeeea"],
    ["lavender", "#a493d8"], ["rose", "#c9a89a"], ["plum", "#5a2a4a"], ["teal", "#2f7a7a"], ["ink", "#101820"], ["posterA", "#e8b04a"], ["posterB", "#3d7ea6"], ["posterC", "#c4543f"],
    ["grassG", ["#2f5a26", "#8cbc4c"]], ["grassG2", ["#3f6b2f", "#a8cc5a"]], ["reedG", ["#4a5a2a", "#c2b56a"]], ["petalG", ["#c25a7a", "#f2b4c8"]], ["flameG", ["#e8892a", "#fff0b0"]], ["trunkG", ["#3a2a1e", "#7a5a3c"]], ["steelG", ["#8a9096", "#e8ecf0"]], ["goldG", ["#8a6a1a", "#f0d878"]],
    ["waterL", "#a6d9ea"], ["foam", "#f4fbff"], ["waterD", "#3f8299"], ["lily", "#4f8a3a"], ["hay", "#d9b85a"], ["boardGreen", "#0f3b2a"], ["boardCream", "#f1ead6"], ["pondG", ["#2f7088", "#8ac6d8"]],
  ];
  const PAL_INDEX = {};
  PAL.forEach(([n], i) => (PAL_INDEX[n] = i));
  // The [u, v] that points at a palette color. For gradient cells, t (0..1) slides along the gradient.
  AI.paletteUV = function (name, t = 0.5) {
    const i = PAL_INDEX[name];
    if (i == null) throw new Error("unknown palette color " + name);
    const rows = Math.ceil(PAL.length / PAL_COLS), col = i % PAL_COLS, row = Math.floor(i / PAL_COLS);
    const u = (col * PAL_CELL + 1 + Math.max(0, Math.min(1, t)) * (PAL_CELL - 2)) / (PAL_COLS * PAL_CELL);
    const v = 1 - (row + 0.5) / rows;
    return [u, v];
  };
  AI.paletteHas = (name) => PAL_INDEX[name] != null;

  const GEN = {
    // truncated domes: the bumpy warning strip at the bottom of a curb ramp
    domes({ base = "#d9a514", n = 12 }) {
      const W = 256, [c, x] = makeCanvas(W);
      x.fillStyle = base;
      x.fillRect(0, 0, W, W);
      const s = W / n;
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          const cx = (i + 0.5) * s, cy = (j + 0.5) * s, rr = s * 0.33;
          const g = x.createRadialGradient(cx - rr * 0.35, cy - rr * 0.35, rr * 0.1, cx, cy, rr);
          g.addColorStop(0, shade(base, 1.35));
          g.addColorStop(1, shade(base, 0.7));
          x.fillStyle = g;
          x.beginPath();
          x.arc(cx, cy, rr, 0, Math.PI * 2);
          x.fill();
        }
      return c;
    },
    brick({ base = "#9c4a32", mortar = "#b9ada0", seed = 3 }) {
      const W = 512, [c, x] = makeCanvas(W), r = rng(seed);
      x.fillStyle = mortar;
      x.fillRect(0, 0, W, W);
      const cols = 6, rows = 18, bw = W / cols, bh = W / rows, m = 3;
      for (let row = 0; row < rows; row++) {
        const off = row % 2 ? bw / 2 : 0;
        for (let col = -1; col <= cols; col++) {
          x.fillStyle = shade(base, 0.78 + r() * 0.36);
          x.fillRect(col * bw + off + m / 2, row * bh + m / 2, bw - m, bh - m);
        }
      }
      noise(x, W, W, 26, r);
      return c;
    },
    concrete({ base = "#b8b4ac", seed = 5, joints = 0 }) {
      const W = 512, [c, x] = makeCanvas(W), r = rng(seed);
      x.fillStyle = base;
      x.fillRect(0, 0, W, W);
      for (let i = 0; i < 40; i++) {
        x.fillStyle = `rgba(0,0,0,${r() * 0.04})`;
        x.beginPath();
        x.arc(r() * W, r() * W, 20 + r() * 80, 0, Math.PI * 2);
        x.fill();
      }
      speckle(x, W, W, 2500, ["#8d8a84", "#d2cec6", "#a19d96"], r, 1.5);
      noise(x, W, W, 18, r);
      if (joints) {
        x.fillStyle = "rgba(60,58,54,0.55)";
        x.fillRect(0, 0, W, joints);
        x.fillRect(0, 0, joints, W);
      }
      return c;
    },
    asphalt({ base = "#3d3f43", seed = 7 }) {
      const W = 512, [c, x] = makeCanvas(W), r = rng(seed);
      x.fillStyle = base;
      x.fillRect(0, 0, W, W);
      speckle(x, W, W, 9000, ["#2b2c2f", "#55575c", "#6b6c70", "#47494d"], r, 2);
      noise(x, W, W, 22, r);
      return c;
    },
    planks({ base = "#a97a4e", seed = 11, rows = 8, vertical = false }) {
      const W = 512, [c, x] = makeCanvas(W), r = rng(seed);
      const ph = W / rows;
      for (let i = 0; i < rows; i++) {
        let start = -r() * W;
        while (start < W) {
          const len = W * (0.45 + r() * 0.6);
          x.fillStyle = shade(base, 0.82 + r() * 0.3);
          x.fillRect(start, i * ph, len, ph);
          x.strokeStyle = "rgba(40,24,10,0.12)";
          for (let g = 0; g < 6; g++) {
            const y = i * ph + r() * ph;
            x.beginPath();
            x.moveTo(start, y);
            x.bezierCurveTo(start + len * 0.3, y + (r() - 0.5) * 8, start + len * 0.6, y + (r() - 0.5) * 8, start + len, y);
            x.stroke();
          }
          x.fillStyle = "rgba(30,18,8,0.5)";
          x.fillRect(start, i * ph, 2, ph);
          start += len;
        }
        x.fillStyle = "rgba(30,18,8,0.45)";
        x.fillRect(0, i * ph, W, 2);
      }
      noise(x, W, W, 14, r);
      if (vertical) {
        const [c2, x2] = makeCanvas(W);
        x2.translate(W / 2, W / 2);
        x2.rotate(Math.PI / 2);
        x2.drawImage(c, -W / 2, -W / 2);
        return c2;
      }
      return c;
    },
    tile({ base = "#e9e6df", grout = "#b9b4aa", n = 4, seed = 13, jitter = 0.06 }) {
      const W = 512, [c, x] = makeCanvas(W), r = rng(seed);
      x.fillStyle = grout;
      x.fillRect(0, 0, W, W);
      const s = W / n, g = 3;
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          x.fillStyle = shade(base, 1 - jitter + r() * jitter * 2);
          x.fillRect(i * s + g / 2, j * s + g / 2, s - g, s - g);
        }
      noise(x, W, W, 10, r);
      return c;
    },
    pavers({ base = "#b39a80", seed = 17 }) {
      const W = 512, [c, x] = makeCanvas(W), r = rng(seed);
      x.fillStyle = "#7d7064";
      x.fillRect(0, 0, W, W);
      const bw = W / 4, bh = W / 8;
      for (let row = 0; row < 8; row++)
        for (let col = -1; col < 5; col++) {
          const off = row % 2 ? bw / 2 : 0;
          x.fillStyle = shade(base, 0.8 + r() * 0.35);
          x.fillRect(col * bw + off + 2, row * bh + 2, bw - 4, bh - 4);
        }
      noise(x, W, W, 20, r);
      return c;
    },
    marble({ base = "#ece7df", vein = "rgba(120,110,100,0.35)", seed = 19, tiles = 2 }) {
      const W = 512, [c, x] = makeCanvas(W), r = rng(seed);
      x.fillStyle = base;
      x.fillRect(0, 0, W, W);
      x.strokeStyle = vein;
      for (let v = 0; v < 14; v++) {
        x.lineWidth = 0.5 + r() * 2;
        x.beginPath();
        let px = r() * W, py = r() * W;
        x.moveTo(px, py);
        for (let k = 0; k < 6; k++) {
          px += (r() - 0.3) * 140;
          py += (r() - 0.5) * 140;
          x.lineTo(px, py);
        }
        x.stroke();
      }
      noise(x, W, W, 8, r);
      x.fillStyle = "rgba(90,84,76,0.5)";
      const s = W / tiles;
      for (let i = 0; i < tiles; i++) {
        x.fillRect(i * s, 0, 1.5, W);
        x.fillRect(0, i * s, W, 1.5);
      }
      return c;
    },
    carpet({ base = "#5b4a5e", seed = 23 }) {
      const W = 256, [c, x] = makeCanvas(W), r = rng(seed);
      x.fillStyle = base;
      x.fillRect(0, 0, W, W);
      noise(x, W, W, 40, r, false);
      x.strokeStyle = "rgba(255,255,255,0.05)";
      for (let i = 0; i < W; i += 16) {
        x.beginPath();
        x.moveTo(0, i);
        x.lineTo(W, i);
        x.stroke();
      }
      return c;
    },
    paint({ base = "#e8e2d6", seed = 29 }) {
      const W = 256, [c, x] = makeCanvas(W), r = rng(seed);
      x.fillStyle = base;
      x.fillRect(0, 0, W, W);
      noise(x, W, W, 7, r);
      return c;
    },
    grass({ base = "#4f7a35", seed = 31 }) {
      const W = 512, [c, x] = makeCanvas(W), r = rng(seed);
      x.fillStyle = base;
      x.fillRect(0, 0, W, W);
      for (let i = 0; i < 14000; i++) {
        x.strokeStyle = shade(base, 0.6 + r() * 0.8);
        const px = r() * W, py = r() * W;
        x.beginPath();
        x.moveTo(px, py);
        x.lineTo(px + (r() - 0.5) * 4, py - 3 - r() * 5);
        x.stroke();
      }
      return c;
    },
    gravel({ base = "#a39a8c", seed = 37 }) {
      const W = 512, [c, x] = makeCanvas(W), r = rng(seed);
      x.fillStyle = shade(base, 0.7);
      x.fillRect(0, 0, W, W);
      for (let i = 0; i < 5000; i++) {
        x.fillStyle = shade(base, 0.65 + r() * 0.6);
        x.beginPath();
        x.ellipse(r() * W, r() * W, 2 + r() * 4, 1.5 + r() * 3, r() * 3, 0, Math.PI * 2);
        x.fill();
      }
      return c;
    },
    mulch({ base = "#5a3b26", seed = 41 }) {
      const W = 256, [c, x] = makeCanvas(W), r = rng(seed);
      x.fillStyle = base;
      x.fillRect(0, 0, W, W);
      for (let i = 0; i < 2500; i++) {
        x.fillStyle = shade(base, 0.6 + r() * 0.8);
        x.fillRect(r() * W, r() * W, 1 + r() * 5, 1 + r() * 2);
      }
      return c;
    },
    brushed({ base = "#a9b0b7", seed = 43 }) {
      const W = 256, [c, x] = makeCanvas(W), r = rng(seed);
      x.fillStyle = base;
      x.fillRect(0, 0, W, W);
      for (let i = 0; i < 600; i++) {
        x.strokeStyle = `rgba(${r() > 0.5 ? "255,255,255" : "0,0,0"},${r() * 0.08})`;
        const y = r() * W;
        x.beginPath();
        x.moveTo(0, y);
        x.lineTo(W, y + (r() - 0.5) * 2);
        x.stroke();
      }
      return c;
    },
    water({ base = "#2f6f86", seed = 47 }) {
      const W = 256, [c, x] = makeCanvas(W), r = rng(seed);
      x.fillStyle = base;
      x.fillRect(0, 0, W, W);
      for (let i = 0; i < 300; i++) {
        x.strokeStyle = `rgba(255,255,255,${0.05 + r() * 0.12})`;
        const px = r() * W, py = r() * W;
        x.beginPath();
        x.moveTo(px, py);
        x.quadraticCurveTo(px + 10, py - 3, px + 20, py);
        x.stroke();
      }
      return c;
    },

    // ---- decoration textures (zoo, museum and practice room scenery) ----
    // A grid of flat colors and two-color gradients. Small pieces of scenery take their color
    // from one cell (their UVs point at it), so hundreds of differently colored parts share one
    // material and are drawn together.
    palette() {
      const C = PAL_CELL, [c, x] = makeCanvas(PAL_COLS * C, Math.ceil(PAL.length / PAL_COLS) * C);
      PAL.forEach(([, col], i) => {
        const px = (i % PAL_COLS) * C, py = Math.floor(i / PAL_COLS) * C;
        if (Array.isArray(col)) {
          const g = x.createLinearGradient(px, 0, px + C, 0);
          g.addColorStop(0, col[0]);
          g.addColorStop(1, col[1]);
          x.fillStyle = g;
        } else x.fillStyle = col;
        x.fillRect(px, py, C, C);
      });
      return c;
    },
    // clumps of leaves: tileable, so a tree's lobes can show it at any scale
    foliage({ seed = 51, base = "#74ac48" }) {
      const W = 256, [c, x] = makeCanvas(W), r = rng(seed);
      x.fillStyle = base;
      x.fillRect(0, 0, W, W);
      const blobs = (n, col, r0, r1) => {
        x.fillStyle = col;
        for (let i = 0; i < n; i++) {
          const px = r() * W, py = r() * W, rx = r0 + r() * (r1 - r0), ry = rx * (0.55 + r() * 0.5), rot = r() * 3;
          for (const ox of [-W, 0, W]) for (const oy of [-W, 0, W]) {
            if ((ox && px + rx < W && px - rx > 0) || (oy && py + rx < W && py - rx > 0)) continue;
            x.beginPath();
            x.ellipse(px + ox, py + oy, rx, ry, rot, 0, Math.PI * 2);
            x.fill();
          }
        }
      };
      blobs(200, "rgba(36,78,32,0.42)", 7, 17);
      blobs(300, "rgba(78,132,50,0.6)", 5, 13);
      blobs(260, "rgba(132,186,72,0.65)", 3, 9);
      blobs(170, "rgba(176,210,104,0.6)", 2, 5);
      blobs(140, "rgba(20,48,20,0.5)", 1.5, 4);
      noise(x, W, W, 12, r, false);
      return c;
    },
    bark({ base = "#5b4636", seed = 53 }) {
      const W = 128, [c, x] = makeCanvas(W), r = rng(seed);
      x.fillStyle = base;
      x.fillRect(0, 0, W, W);
      for (let i = 0; i < 70; i++) {
        const x0 = r() * W, amp = 1 + r() * 3, k = 1 + Math.floor(r() * 2), ph = r() * 6;
        x.strokeStyle = r() > 0.35 ? `rgba(24,14,8,${0.25 + r() * 0.4})` : `rgba(160,130,100,${0.15 + r() * 0.2})`;
        x.lineWidth = 0.8 + r() * 2.2;
        x.beginPath();
        for (let y = 0; y <= W; y += 8) {
          const px = x0 + amp * Math.sin((y / W) * Math.PI * 2 * k + ph);
          y ? x.lineTo(px, y) : x.moveTo(px, y);
        }
        x.stroke();
      }
      noise(x, W, W, 22, r);
      return c;
    },
    // weathered stone with sloping layers, for rock work
    rock({ base = "#9a9080", seed = 57 }) {
      const W = 256, [c, x] = makeCanvas(W), r = rng(seed);
      x.fillStyle = base;
      x.fillRect(0, 0, W, W);
      for (let i = 0; i < 50; i++) {
        x.fillStyle = `rgba(${r() > 0.5 ? "30,26,22" : "200,190,175"},${0.05 + r() * 0.1})`;
        x.beginPath();
        x.ellipse(r() * W, r() * W, 20 + r() * 50, 10 + r() * 30, r() * 3, 0, Math.PI * 2);
        x.fill();
      }
      for (let i = 0; i < 26; i++) {
        const y0 = r() * W, amp = 1 + r() * 4, k = 1 + Math.floor(r() * 2), ph = r() * 6;
        x.strokeStyle = r() > 0.4 ? `rgba(35,30,26,${0.25 + r() * 0.3})` : `rgba(215,205,190,${0.15 + r() * 0.2})`;
        x.lineWidth = 0.8 + r() * 2.6;
        x.beginPath();
        for (let px = 0; px <= W; px += 8) {
          const py = y0 + amp * Math.sin((px / W) * Math.PI * 2 * k + ph) + (px / W) * 14;
          px ? x.lineTo(px, py) : x.moveTo(px, py);
        }
        x.stroke();
      }
      speckle(x, W, W, 500, ["#6f8a4f", "#8fa66a", "#4c463e", "#b9b0a2"], r, 2.5);
      noise(x, W, W, 20, r);
      return c;
    },
    // cut stone blocks in courses, with a lit top edge and a shaded bottom edge on each block
    ashlar({ base = "#cfc5b0", mortar = "#a39a88", seed = 61 }) {
      const W = 256, [c, x] = makeCanvas(W), r = rng(seed);
      x.fillStyle = mortar;
      x.fillRect(0, 0, W, W);
      const courses = 4, ch = W / courses;
      for (let row = 0; row < courses; row++) {
        let px = -r() * 60;
        const widths = [];
        let total = 0;
        while (total < W - 30) { const bw = 55 + r() * 45; widths.push(bw); total += bw; }
        widths.push(W - total);
        let xx = 0;
        for (const bw of widths) {
          x.fillStyle = shade(base, 0.9 + r() * 0.2);
          x.fillRect(xx + 1.5, row * ch + 1.5, bw - 3, ch - 3);
          x.fillStyle = "rgba(255,255,255,0.22)";
          x.fillRect(xx + 1.5, row * ch + 1.5, bw - 3, 2);
          x.fillStyle = "rgba(0,0,0,0.16)";
          x.fillRect(xx + 1.5, row * ch + ch - 4.5, bw - 3, 3);
          xx += bw;
        }
        void px;
      }
      noise(x, W, W, 16, r);
      return c;
    },
    // checkerboard of veined marble squares
    marbleCheck({ light = "#efe9df", dark = "#a39b8b", seed = 63, n = 4 }) {
      const W = 512, [c, x] = makeCanvas(W), r = rng(seed), s = W / n;
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          const isLight = (i + j) % 2 === 0;
          x.save();
          x.beginPath();
          x.rect(i * s, j * s, s, s);
          x.clip();
          x.fillStyle = isLight ? light : dark;
          x.fillRect(i * s, j * s, s, s);
          const g = x.createRadialGradient(i * s + s * (0.3 + r() * 0.4), j * s + s * (0.3 + r() * 0.4), 5, i * s + s / 2, j * s + s / 2, s * 0.75);
          g.addColorStop(0, isLight ? "rgba(255,255,255,0.3)" : "rgba(255,255,255,0.07)");
          g.addColorStop(1, "rgba(0,0,0,0.1)");
          x.fillStyle = g;
          x.fillRect(i * s, j * s, s, s);
          for (let v = 0; v < 3; v++) {
            x.strokeStyle = isLight ? `rgba(120,108,100,${0.1 + r() * 0.14})` : `rgba(235,232,226,${0.05 + r() * 0.1})`;
            x.lineWidth = 0.6 + r() * 1.2;
            x.beginPath();
            let px = i * s + r() * s, py = j * s + r() * s;
            x.moveTo(px, py);
            for (let k = 0; k < 2; k++) {
              const cx = px + (r() - 0.4) * s * 0.6, cy = py + (r() - 0.5) * s * 0.6;
              px += (r() - 0.35) * s * 0.7;
              py += (r() - 0.5) * s * 0.6;
              x.quadraticCurveTo(cx, cy, px, py);
            }
            x.stroke();
          }
          x.restore();
        }
      noise(x, W, W, 6, r);
      x.fillStyle = "rgba(70,64,58,0.5)";
      for (let i = 0; i < n; i++) {
        x.fillRect(i * s - 1, 0, 2, W);
        x.fillRect(0, i * s - 1, W, 2);
      }
      return c;
    },
    // a round floor inlay: sunburst, rings and a compass star. UVs are the disc itself.
    medallion({ seed = 65 }) {
      const W = 512, [c, x] = makeCanvas(W), r = rng(seed), m = W / 2;
      x.fillStyle = "#e9e3d8";
      x.fillRect(0, 0, W, W);
      x.translate(m, m);
      const ring = (r0, r1, col) => { x.fillStyle = col; x.beginPath(); x.arc(0, 0, r1, 0, Math.PI * 2); x.arc(0, 0, r0, 0, Math.PI * 2, true); x.fill(); };
      ring(0, m, "#2b3d33");
      ring(m * 0.9, m * 0.93, "#c9a227");
      ring(m * 0.6, m * 0.9, "#ece6da");
      const rays = 24;
      for (let i = 0; i < rays; i++) {
        const a0 = (i / rays) * Math.PI * 2, a1 = ((i + 1) / rays) * Math.PI * 2;
        x.fillStyle = i % 2 ? "#2b3d33" : "#b9ad98";
        x.beginPath();
        x.moveTo(Math.cos(a0) * m * 0.6, Math.sin(a0) * m * 0.6);
        x.lineTo(Math.cos((a0 + a1) / 2) * m * 0.88, Math.sin((a0 + a1) / 2) * m * 0.88);
        x.lineTo(Math.cos(a1) * m * 0.6, Math.sin(a1) * m * 0.6);
        x.closePath();
        x.fill();
      }
      ring(m * 0.58, m * 0.62, "#c9a227");
      ring(0, m * 0.58, "#e9e3d8");
      ring(m * 0.5, m * 0.53, "#2b3d33");
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2, L = i % 2 ? m * 0.3 : m * 0.48;
        x.fillStyle = i % 2 ? "#8a7a56" : "#c9a227";
        x.beginPath();
        x.moveTo(Math.cos(a - 0.16) * m * 0.07, Math.sin(a - 0.16) * m * 0.07);
        x.lineTo(Math.cos(a) * L, Math.sin(a) * L);
        x.lineTo(Math.cos(a + 0.16) * m * 0.07, Math.sin(a + 0.16) * m * 0.07);
        x.closePath();
        x.fill();
      }
      ring(0, m * 0.1, "#2b3d33");
      ring(0, m * 0.06, "#c9a227");
      x.setTransform(1, 0, 0, 1, 0, 0);
      noise(x, W, W, 8, r);
      return c;
    },
    // a woven rug: border bands, a field with a center lozenge, and fringe at both ends
    rug({ base = "#7a1f2b", accent = "#1f3350", trim = "#c8a24a", cream = "#e8dcc0", seed = 67 }) {
      const W = 512, H = 768, [c, x] = makeCanvas(W, H), r = rng(seed);
      x.fillStyle = cream;
      x.fillRect(0, 0, W, H);
      const F = 26;
      x.fillStyle = base;
      x.fillRect(0, F, W, H - 2 * F);
      const band = (inset, wd, col) => { x.fillStyle = col; x.fillRect(inset, F + inset, W - 2 * inset, H - 2 * F - 2 * inset); x.fillStyle = base; x.fillRect(inset + wd, F + inset + wd, W - 2 * (inset + wd), H - 2 * F - 2 * (inset + wd)); };
      x.fillStyle = base;
      x.fillRect(0, F, W, H - 2 * F);
      band(8, 6, trim);
      band(20, 46, accent);
      band(24, 3, trim);
      band(60, 3, trim);
      band(68, 4, trim);
      x.fillStyle = cream;
      for (let t = 0; t < 2; t++) {
        for (let i = 40; i < W - 40; i += 26) for (const yy of [F + 43, H - F - 43]) { x.beginPath(); x.moveTo(i, yy - 8); x.lineTo(i + 8, yy); x.lineTo(i, yy + 8); x.lineTo(i - 8, yy); x.closePath(); x.fill(); }
        for (let j = F + 70; j < H - F - 60; j += 26) for (const xx of [43, W - 43]) { x.beginPath(); x.moveTo(xx, j - 8); x.lineTo(xx + 8, j); x.lineTo(xx, j + 8); x.lineTo(xx - 8, j); x.closePath(); x.fill(); }
      }
      const cx = W / 2, cy = H / 2;
      const diamond = (rx, ry, col) => { x.fillStyle = col; x.beginPath(); x.moveTo(cx, cy - ry); x.lineTo(cx + rx, cy); x.lineTo(cx, cy + ry); x.lineTo(cx - rx, cy); x.closePath(); x.fill(); };
      diamond(190, 270, trim);
      diamond(184, 262, accent);
      diamond(150, 216, base);
      diamond(146, 210, trim);
      diamond(140, 200, cream);
      diamond(104, 150, accent);
      diamond(56, 80, base);
      diamond(22, 32, trim);
      x.strokeStyle = "rgba(40,20,20,0.25)";
      x.lineWidth = 1;
      for (let i = 0; i < 70; i++) {
        const px = 80 + r() * (W - 160), py = F + 90 + r() * (H - 2 * F - 180);
        x.fillStyle = r() > 0.5 ? trim : cream;
        x.fillRect(px, py, 5, 5);
      }
      x.strokeStyle = shade(cream, 0.85);
      x.lineWidth = 2;
      for (let i = 4; i < W; i += 8) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + (r() - 0.5) * 3, F - 2); x.stroke(); x.beginPath(); x.moveTo(i, H); x.lineTo(i + (r() - 0.5) * 3, H - F + 2); x.stroke(); }
      noise(x, W, H, 26, r, false);
      return c;
    },
    // lower wall paneling: rails and raised panels. One tile is 1 m wide and 1 m tall.
    wainscot({ base = "#6b4a32", seed = 69 }) {
      const W = 256, [c, x] = makeCanvas(W), r = rng(seed);
      x.fillStyle = shade(base, 0.9);
      x.fillRect(0, 0, W, W);
      noise(x, W, W, 12, r);
      const rail = (y, h) => { x.fillStyle = shade(base, 1.05); x.fillRect(0, y, W, h); x.fillStyle = "rgba(255,255,255,0.15)"; x.fillRect(0, y, W, 2); x.fillStyle = "rgba(0,0,0,0.3)"; x.fillRect(0, y + h - 2, W, 2); };
      const panel = (x0, y0, x1, y1) => {
        x.fillStyle = "rgba(0,0,0,0.38)"; x.fillRect(x0, y0, x1 - x0, y1 - y0);
        x.fillStyle = shade(base, 1.0); x.fillRect(x0 + 3, y0 + 3, x1 - x0 - 6, y1 - y0 - 6);
        x.fillStyle = "rgba(255,255,255,0.14)"; x.fillRect(x0 + 3, y0 + 3, x1 - x0 - 6, 2); x.fillRect(x0 + 3, y0 + 3, 2, y1 - y0 - 6);
        x.fillStyle = "rgba(0,0,0,0.25)"; x.fillRect(x0 + 3, y1 - 5, x1 - x0 - 6, 2); x.fillRect(x1 - 5, y0 + 3, 2, y1 - y0 - 6);
        const g = x.createLinearGradient(x0, y0, x1, y1);
        g.addColorStop(0, "rgba(255,255,255,0.06)");
        g.addColorStop(1, "rgba(0,0,0,0.08)");
        x.fillStyle = g;
        x.fillRect(x0 + 5, y0 + 5, x1 - x0 - 10, y1 - y0 - 10);
      };
      rail(0, 22);
      rail(W - 22, 22);
      panel(26, 40, W - 26, W - 40);
      return c;
    },
    // basketweave parquet: squares of four planks, turned a quarter each time
    parquet({ base = "#9c6e44", seed = 71 }) {
      const W = 512, [c, x] = makeCanvas(W), r = rng(seed), n = 4, s = W / n;
      x.fillStyle = "#2c1a0e";
      x.fillRect(0, 0, W, W);
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          const horiz = (i + j) % 2 === 0;
          for (let k = 0; k < 4; k++) {
            x.fillStyle = shade(base, 0.78 + r() * 0.4);
            if (horiz) x.fillRect(i * s + 1.5, j * s + (k * s) / 4 + 1.5, s - 3, s / 4 - 3);
            else x.fillRect(i * s + (k * s) / 4 + 1.5, j * s + 1.5, s / 4 - 3, s - 3);
            x.strokeStyle = "rgba(40,22,10,0.16)";
            x.lineWidth = 1;
            for (let g = 0; g < 3; g++) {
              x.beginPath();
              if (horiz) { const yy = j * s + (k * s) / 4 + 4 + r() * (s / 4 - 8); x.moveTo(i * s + 3, yy); x.lineTo(i * s + s - 3, yy + (r() - 0.5) * 3); }
              else { const xx = i * s + (k * s) / 4 + 4 + r() * (s / 4 - 8); x.moveTo(xx, j * s + 3); x.lineTo(xx + (r() - 0.5) * 3, j * s + s - 3); }
              x.stroke();
            }
          }
        }
      noise(x, W, W, 12, r);
      return c;
    },
    sky() {
      const W = 1024, H = 256, [c, x] = makeCanvas(W, H), r = rng(77);
      const g = x.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, "#3f78b8");
      g.addColorStop(0.45, "#8fbbe3");
      g.addColorStop(0.62, "#dfe9ee");
      g.addColorStop(1, "#cfd6d4");
      x.fillStyle = g;
      x.fillRect(0, 0, W, H);
      // soft clouds in the band you look up at; they wrap around the sides
      for (let k = 0; k < 20; k++) {
        const cx = r() * W, cy = H * (0.24 + r() * 0.2), sc = 0.7 + r() * 0.8;
        for (let i = 0; i < 9; i++) {
          const px = cx + (r() - 0.5) * 120 * sc, py = cy + (r() - 0.5) * 12 * sc, rr = (14 + r() * 26) * sc;
          for (const ox of [-W, 0, W]) {
            const gr = x.createRadialGradient(px + ox, py, 1, px + ox, py, rr);
            gr.addColorStop(0, "rgba(255,255,255,0.42)");
            gr.addColorStop(1, "rgba(255,255,255,0)");
            x.fillStyle = gr;
            x.save();
            x.translate(px + ox, py);
            x.scale(1, 0.38);
            x.translate(-(px + ox), -py);
            x.fillRect(px + ox - rr, py - rr, rr * 2, rr * 2);
            x.restore();
          }
        }
      }
      return c;
    },
  };

  // name -> [generator, params, meters per tile, material props]
  const LIB = {
    brick: ["brick", {}, 1.22, { roughness: 0.9 }],
    brickTan: ["brick", { base: "#b98d62", mortar: "#d6ccbd", seed: 4 }, 1.22, { roughness: 0.9 }],
    limestone: ["tile", { base: "#d9cfbd", grout: "#bdb19c", n: 2, seed: 9, jitter: 0.04 }, 1.6, { roughness: 0.85 }],
    concrete: ["concrete", {}, 2.0, { roughness: 0.95 }],
    sidewalk: ["concrete", { base: "#c3bfb6", joints: 3, seed: 6 }, 1.5, { roughness: 0.95 }],
    sidewalkNew: ["concrete", { base: "#d6d2c9", joints: 3, seed: 8 }, 1.5, { roughness: 0.9 }],
    curb: ["concrete", { base: "#aaa69e", seed: 10 }, 1.0, { roughness: 0.95 }],
    asphalt: ["asphalt", {}, 3.0, { roughness: 0.97 }],
    wood: ["planks", {}, 1.6, { roughness: 0.6 }],
    woodDark: ["planks", { base: "#6b4a30", seed: 12 }, 1.6, { roughness: 0.55 }],
    doorWood: ["planks", { base: "#8a5b36", seed: 14, rows: 3, vertical: true }, 1.0, { roughness: 0.6 }],
    tileWhite: ["tile", { base: "#f1efe9", grout: "#cfcac0", n: 6 }, 0.9, { roughness: 0.35 }],
    tileFloor: ["tile", { base: "#c8c1b3", grout: "#8f887c", n: 4, seed: 15 }, 1.2, { roughness: 0.6 }],
    lobbyTile: ["tile", { base: "#3f4146", grout: "#2a2b2e", n: 2, seed: 16, jitter: 0.03 }, 1.2, { roughness: 0.45 }],
    pavers: ["pavers", {}, 1.6, { roughness: 0.9 }],
    marble: ["marble", {}, 2.4, { roughness: 0.08, metalness: 0.0 }],
    carpet: ["carpet", {}, 1.0, { roughness: 1 }],
    carpetBlue: ["carpet", { base: "#3d4a63", seed: 24 }, 1.0, { roughness: 1 }],
    paintWhite: ["paint", { base: "#ece8e0" }, 2.0, { roughness: 0.9 }],
    paintBeige: ["paint", { base: "#d8ccb6", seed: 30 }, 2.0, { roughness: 0.9 }],
    paintDark: ["paint", { base: "#4b4448", seed: 31 }, 2.0, { roughness: 0.9 }],
    paintGallery: ["paint", { base: "#f3f0ea", seed: 32 }, 2.0, { roughness: 0.95 }],
    paintSage: ["paint", { base: "#8d9b84", seed: 33 }, 2.0, { roughness: 0.9 }],
    paintRed: ["paint", { base: "#7d2f2a", seed: 34 }, 2.0, { roughness: 0.9 }],
    grass: ["grass", {}, 2.0, { roughness: 1 }],
    gravel: ["gravel", {}, 1.0, { roughness: 1 }],
    mulch: ["mulch", {}, 1.0, { roughness: 1 }],
    metal: ["brushed", {}, 1.0, { roughness: 0.35, metalness: 0.7 }],
    steel: ["brushed", { base: "#c4c9ce", seed: 44 }, 1.0, { roughness: 0.3, metalness: 0.8 }],
    water: ["water", {}, 3.0, { roughness: 0.15, metalness: 0.1 }],
    tactile: ["domes", {}, 0.6, { roughness: 0.7 }],
    // decoration (zoo, museum, practice room)
    palette: ["palette", {}, 1, { roughness: 0.85 }],
    paletteMetal: ["palette", {}, 1, { roughness: 0.3, metalness: 0.8 }],
    foliage: ["foliage", {}, 1.1, { roughness: 0.92 }],
    bark: ["bark", {}, 0.8, { roughness: 0.95 }],
    rockface: ["rock", {}, 2.2, { roughness: 0.95 }],
    ashlar: ["ashlar", {}, 1.2, { roughness: 0.9 }],
    ashlarWarm: ["ashlar", { base: "#c9b896", mortar: "#9d8f74", seed: 62 }, 1.2, { roughness: 0.9 }],
    marbleCheck: ["marbleCheck", {}, 2.4, { roughness: 0.08, metalness: 0.0 }],
    marbleDark: ["marble", { base: "#2b3a31", vein: "rgba(215,225,205,0.3)", seed: 21, tiles: 0 }, 2.4, { roughness: 0.1, metalness: 0.0 }],
    medallion: ["medallion", {}, 1, { roughness: 0.1, metalness: 0.0 }],
    rugRed: ["rug", {}, 1, { roughness: 1 }],
    rugBlue: ["rug", { base: "#1f3350", accent: "#7a1f2b", seed: 68 }, 1, { roughness: 1 }],
    wainscot: ["wainscot", {}, 1.0, { roughness: 0.6 }],
    wainscotGreen: ["wainscot", { base: "#2f4a3c", seed: 70 }, 1.0, { roughness: 0.6 }],
    parquet: ["parquet", {}, 1.6, { roughness: 0.45 }],
  };

  const texCache = {};
  const matCache = {};
  AI._matCache = matCache; // the engine swaps reflections here after a graphics reset

  function texture(name) {
    if (texCache[name]) return texCache[name];
    const [gen, params, size] = LIB[name];
    const tex = new THREE.CanvasTexture(GEN[gen](params));
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    if (gen === "palette") {
      tex.generateMipmaps = false;
      tex.minFilter = THREE.LinearFilter;
      tex.anisotropy = 1;
    }
    tex.userData.size = size;
    texCache[name] = tex;
    return tex;
  }

  // AI.mat("brick") -> textured material. AI.mat("#ff0000") -> plain color.
  // Options: { rough, metal, emissive, opacity }.
  AI.mat = function (name, o = {}) {
    const key = name + JSON.stringify(o);
    if (matCache[key]) return matCache[key];
    let m;
    if (name === "glass") {
      m = new THREE.MeshPhysicalMaterial({
        color: o.color || "#cfe6ee", roughness: 0.05, metalness: 0, transparent: true,
        opacity: o.opacity ?? 0.28, depthWrite: false, side: THREE.DoubleSide, envMap: AI.envMap || null,
      });
      m.userData.size = 1;
    } else if (LIB[name]) {
      const props = LIB[name][3];
      m = new THREE.MeshStandardMaterial({
        map: texture(name), roughness: o.rough ?? props.roughness, metalness: o.metal ?? props.metalness ?? 0,
        color: o.tint || "#ffffff",
      });
      m.userData.size = LIB[name][2];
      if (m.metalness >= 0.3 && AI.envMap) m.envMap = AI.envMap;
    } else {
      m = new THREE.MeshStandardMaterial({
        color: name, roughness: o.rough ?? 0.7, metalness: o.metal ?? 0,
      });
      if (m.metalness >= 0.3 && AI.envMap) m.envMap = AI.envMap;
      if (o.emissive) {
        m.emissive = new THREE.Color(o.emissive);
        m.emissiveIntensity = o.emissiveIntensity ?? 1;
      }
      if (o.opacity != null) {
        m.transparent = true;
        m.opacity = o.opacity;
      }
      m.userData.size = 1;
    }
    matCache[key] = m;
    return m;
  };

  AI.skyTexture = function () {
    const t = new THREE.CanvasTexture(GEN.sky());
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };

  // Draw text on a canvas for signs. lines: [{ text, size (0..1 of height), bold, color }]
  AI.signTexture = function (wM, hM, o) {
    const ppm = o.ppm || 400;
    const W = Math.min(2048, Math.max(64, Math.round(wM * ppm)));
    const H = Math.min(2048, Math.max(32, Math.round(hM * ppm)));
    const [c, x] = makeCanvas(W, H);
    x.fillStyle = o.bg || "#ffffff";
    x.fillRect(0, 0, W, H);
    if (o.border) {
      x.strokeStyle = o.border;
      x.lineWidth = Math.max(2, H * 0.04);
      x.strokeRect(x.lineWidth / 2, x.lineWidth / 2, W - x.lineWidth, H - x.lineWidth);
    }
    const lines = o.lines || [];
    const total = lines.reduce((s, l) => s + l.size * 1.25, 0);
    let y = (H - total * H) / 2;
    for (const l of lines) {
      const px = l.size * H;
      x.font = `${l.bold ? "700" : l.weight || "400"} ${px}px ${l.font || "Arial, Helvetica, sans-serif"}`;
      x.fillStyle = l.color || o.fg || "#000";
      x.textAlign = l.align || "center";
      x.textBaseline = "top";
      const tx = l.align === "left" ? W * 0.06 : W / 2;
      x.fillText(l.text, tx, y + px * 0.12, W * 0.92);
      y += px * 1.25;
    }
    if (o.glare) {
      const g = x.createLinearGradient(0, 0, W, H);
      g.addColorStop(0.25, "rgba(255,255,255,0)");
      g.addColorStop(0.45, "rgba(255,255,255,0.55)");
      g.addColorStop(0.6, "rgba(255,255,255,0)");
      x.fillStyle = g;
      x.fillRect(0, 0, W, H);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  };

  // Paintings for the museum, drawn as simple abstract/landscape canvases.
  AI.paintingTexture = function (seed, style) {
    const W = 512, H = 384, [c, x] = makeCanvas(W, H), r = rng(seed);
    if (style === "landscape") {
      const g = x.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, "#e9c58f");
      g.addColorStop(0.5, "#c98d5c");
      g.addColorStop(0.55, "#4e6b4a");
      g.addColorStop(1, "#2e3f2b");
      x.fillStyle = g;
      x.fillRect(0, 0, W, H);
      x.fillStyle = "rgba(255,240,200,0.8)";
      x.beginPath();
      x.arc(W * 0.7, H * 0.32, 30, 0, Math.PI * 2);
      x.fill();
      for (let i = 0; i < 9; i++) {
        x.fillStyle = `rgba(30,45,28,${0.5 + r() * 0.4})`;
        x.beginPath();
        x.ellipse(r() * W, H * 0.58 + r() * 40, 30 + r() * 50, 50 + r() * 40, 0, 0, Math.PI * 2);
        x.fill();
      }
    } else if (style === "portrait") {
      const g = x.createRadialGradient(W / 2, H * 0.4, 20, W / 2, H / 2, W * 0.7);
      g.addColorStop(0, "#5a4632");
      g.addColorStop(1, "#1d1510");
      x.fillStyle = g;
      x.fillRect(0, 0, W, H);
      x.fillStyle = "#2a2f3a";
      x.beginPath();
      x.ellipse(W / 2, H * 0.98, 150, 120, 0, 0, Math.PI * 2);
      x.fill();
      x.fillStyle = "#d9b08c";
      x.beginPath();
      x.ellipse(W / 2, H * 0.42, 62, 80, 0, 0, Math.PI * 2);
      x.fill();
      x.fillStyle = "#3b2a1e";
      x.beginPath();
      x.ellipse(W / 2, H * 0.3, 70, 45, 0, Math.PI, Math.PI * 2);
      x.fill();
    } else if (style === "sea") {
      const g = x.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, "#b8cde0");
      g.addColorStop(0.45, "#e8dcc4");
      g.addColorStop(0.5, "#3d6b8c");
      g.addColorStop(1, "#1d3a52");
      x.fillStyle = g;
      x.fillRect(0, 0, W, H);
      for (let i = 0; i < 40; i++) {
        x.strokeStyle = `rgba(235,240,245,${0.2 + r() * 0.5})`;
        x.lineWidth = 2 + r() * 3;
        const y = H * 0.52 + r() * H * 0.45, x0 = r() * W;
        x.beginPath();
        x.moveTo(x0, y);
        x.quadraticCurveTo(x0 + 20, y - 6, x0 + 40 + r() * 40, y);
        x.stroke();
      }
      x.fillStyle = "#f4efe6";
      x.beginPath();
      x.moveTo(W * 0.3, H * 0.48);
      x.lineTo(W * 0.36, H * 0.2);
      x.lineTo(W * 0.37, H * 0.48);
      x.fill();
    } else if (style === "dabs") {
      x.fillStyle = "#4f7a6a";
      x.fillRect(0, 0, W, H);
      const pal = ["#7fb3a0", "#2f5d55", "#c9d9a8", "#e8b4c8", "#f4e3a1", "#6b8fb8", "#3a6b4f"];
      for (let i = 0; i < 900; i++) {
        x.fillStyle = pal[Math.floor(r() * pal.length)];
        x.globalAlpha = 0.55 + r() * 0.45;
        x.beginPath();
        x.ellipse(r() * W, r() * H, 4 + r() * 9, 2 + r() * 4, r() * 3, 0, Math.PI * 2);
        x.fill();
      }
      x.globalAlpha = 1;
    } else {
      x.fillStyle = "#efe7d6";
      x.fillRect(0, 0, W, H);
      const pal = ["#c0392b", "#1f3c88", "#f2b705", "#1b1b1f", "#2e7d5b", "#e67e22"];
      for (let i = 0; i < 14; i++) {
        x.fillStyle = pal[Math.floor(r() * pal.length)];
        x.globalAlpha = 0.7 + r() * 0.3;
        if (r() > 0.5) x.fillRect(r() * W, r() * H, 40 + r() * 180, 30 + r() * 140);
        else {
          x.beginPath();
          x.arc(r() * W, r() * H, 20 + r() * 80, 0, Math.PI * 2);
          x.fill();
        }
      }
      x.globalAlpha = 1;
    }
    noise(x, W, H, 16, r);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
})();
