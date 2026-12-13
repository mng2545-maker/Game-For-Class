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
    sky() {
      const [c, x] = makeCanvas(16, 256);
      const g = x.createLinearGradient(0, 0, 0, 256);
      g.addColorStop(0, "#3f78b8");
      g.addColorStop(0.45, "#8fbbe3");
      g.addColorStop(0.62, "#dfe9ee");
      g.addColorStop(1, "#cfd6d4");
      x.fillStyle = g;
      x.fillRect(0, 0, 16, 256);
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
