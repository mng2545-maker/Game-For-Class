"use strict";
/*
  Scenery helpers for the zoo, the museum and the practice room.
  They add methods to World.prototype: fuller trees, shrubs, hedges, flower beds, grass tufts, pots,
  rocks, lamps, fences, statues, chandeliers, frames and so on.

  Everything here is built from small shapes that are merged with the rest of the place when it
  finishes, so the scenery costs a few draw calls however much of it there is:
    - the "palette" materials are one color grid (see textures.js). A shape takes its color from a
      cell, so hundreds of differently colored parts are drawn together.
    - leaves, bark, rock and stone use one texture each.
  Nothing here is solid unless a function says so (tree trunks and hedges keep the collision boxes
  they always had). Nothing here adds a light: lamps and chandeliers glow, but the lighting is
  still done by W.fixture.
*/
(function () {
  const AI = window.AI;
  const World = AI.World;
  const P = World.prototype;
  const PI = Math.PI;

  // ---------------------------------------------------------------- small helpers
  const rand = (seed) => {
    let s = seed >>> 0 || 1;
    return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  };
  const hash2 = (x, z) => Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1;
  AI.decorHash = hash2;

  const M4 = new THREE.Matrix4(), QT = new THREE.Quaternion(), EU = new THREE.Euler(), V1 = new THREE.Vector3(), V2 = new THREE.Vector3();

  // Cached unit shapes. Pieces are always cloned from these, never added directly.
  const cache = {};
  const tpl = (key, make) => cache[key] || (cache[key] = make());
  const T = {
    box: () => tpl("box", () => new THREE.BoxGeometry(1, 1, 1)),
    // a cylinder from y=0 to y=1, radius 1 at the bottom and `top` at the top
    cyl: (seg = 8, top = 1, open = false) => tpl(`cyl${seg}_${top}_${open}`, () => { const g = new THREE.CylinderGeometry(top, 1, 1, seg, 1, open); g.translate(0, 0.5, 0); return g; }),
    sph: (w = 10, h = 7) => tpl(`sph${w}_${h}`, () => new THREE.SphereGeometry(1, w, h)),
    ico: (d = 0) => tpl(`ico${d}`, () => new THREE.IcosahedronGeometry(1, d)),
    oct: () => tpl("oct", () => new THREE.OctahedronGeometry(1, 0)),
    cone: (seg = 8, open = false) => tpl(`cone${seg}_${open}`, () => { const g = new THREE.ConeGeometry(1, 1, seg, 1, open); g.translate(0, 0.5, 0); return g; }),
  };

  // A copy of a shape, scaled, turned (rx, ry, rz in YXZ order) and moved.
  function xf(g, x, y, z, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) {
    g = g.clone();
    EU.set(rx, ry, rz, "YXZ");
    QT.setFromEuler(EU);
    M4.compose(V1.set(x, y, z), QT, V2.set(sx, sy, sz));
    g.applyMatrix4(M4);
    return g;
  }
  AI.decorXf = xf;

  // Point every vertex at one palette color (or, with grad, slide along the cell's gradient by height).
  function paint(g, name, grad) {
    const uv = g.attributes.uv, pos = g.attributes.position;
    if (!grad) {
      const [u, v] = AI.paletteUV(name);
      for (let i = 0; i < uv.count; i++) uv.setXY(i, u, v);
    } else {
      g.computeBoundingBox();
      const y0 = g.boundingBox.min.y, h = g.boundingBox.max.y - y0 || 1;
      for (let i = 0; i < uv.count; i++) {
        const [u, v] = AI.paletteUV(name, (pos.getY(i) - y0) / h);
        uv.setXY(i, u, v);
      }
    }
    uv.needsUpdate = true;
    return g;
  }

  // Join shapes (position, normal, uv) into one geometry. For things that move as a unit.
  function mergeG(list) {
    let nv = 0, ni = 0;
    for (const g of list) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2);
    const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    let vo = 0, io = 0;
    for (const g of list) {
      const c = g.attributes.position.count;
      pos.set(g.attributes.position.array, vo * 3);
      nor.set(g.attributes.normal.array, vo * 3);
      uv.set(g.attributes.uv.array, vo * 2);
      if (g.index) { const a = g.index.array; for (let k = 0; k < a.length; k++) idx[io + k] = a[k] + vo; io += a.length; }
      else { for (let k = 0; k < c; k++) idx[io + k] = vo + k; io += c; }
      vo += c;
      g.dispose();
    }
    const m = new THREE.BufferGeometry();
    m.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    m.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
    m.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    m.setIndex(new THREE.BufferAttribute(idx, 1));
    m.computeBoundingSphere();
    m.computeBoundingBox();
    return m;
  }
  AI.decorMerge = mergeG;

  // ---------------------------------------------------------------- palette parts
  // Add a finished shape in a palette color. o: { metal, shadow, grad }
  P.pg = function (g, name, o = {}) {
    paint(g, name, o.grad);
    this.addGeom(g, o.metal ? "paletteMetal" : "palette", { worldUV: false, shadow: o.shadow !== false });
  };
  // Add a shape that has its own textured material (worldUV by default).
  P.tg = function (g, mat, o = {}) {
    this.addGeom(g, mat, { worldUV: o.worldUV !== false, shadow: o.shadow !== false });
  };

  // box from two corners, in a palette color. Not solid unless o.solid.
  P.pb = function (x0, y0, z0, x1, y1, z1, name, o = {}) {
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2;
    this.pg(xf(T.box(), cx, cy, cz, Math.abs(x1 - x0) || 0.001, Math.abs(y1 - y0) || 0.001, Math.abs(z1 - z0) || 0.001, o.rx || 0, o.ry || 0, o.rz || 0), name, o);
    if (o.solid) this.solid(Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1), Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1), { surf: o.surf });
  };
  // upright cylinder (or cone, with rTop 0) standing on y0
  P.pc = function (x, y0, z, r, h, name, o = {}) {
    const top = o.rTop != null ? o.rTop / r : 1;
    this.pg(xf(T.cyl(o.seg || 10, top, !!o.open), x, y0, z, r, h, r, o.rx || 0, o.ry || 0, o.rz || 0), name, o);
  };
  // ellipsoid
  P.ps = function (x, y, z, rx, ry, rz, name, o = {}) {
    this.pg(xf(T.sph(o.w || 10, o.h || 7), x, y, z, rx, ry == null ? rx : ry, rz == null ? rx : rz, o.rx || 0, o.ry || 0, o.rz || 0), name, o);
  };
  // a rod from point a to point b
  P.rod = function (a, b, r, name, o = {}) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    const len = Math.hypot(dx, dy, dz);
    if (len < 1e-5) return;
    const g = T.cyl(o.seg || 6, o.rTop != null ? o.rTop / r : 1, false).clone();
    // cylinder axis is +y; turn it onto (dx, dy, dz)
    QT.setFromUnitVectors(V1.set(0, 1, 0), V2.set(dx / len, dy / len, dz / len));
    M4.compose(V1.set(a[0], a[1], a[2]), QT, V2.set(r, len, r));
    g.applyMatrix4(M4);
    this.pg(g, name, o);
  };
  AI.decorTpl = T;

  // ---------------------------------------------------------------- foliage materials
  const FOL = {
    dk: () => AI.mat("foliage", { tint: "#c8dcb4" }),
    md: () => AI.mat("foliage"),
    lt: () => AI.mat("foliage", { tint: "#f6ffd0" }),
    pine: () => AI.mat("foliage", { tint: "#8fb09e" }),
  };

  // A lumpy ball of leaves: an icosahedron with its points pushed in and out by smooth waves,
  // so every ball is a little different. Normals point outward, so it shades like a soft blob.
  function lobeTpl(detail, k) {
    return tpl(`lobe${detail}_${k}`, () => {
      const g = new THREE.IcosahedronGeometry(1, detail);
      const p = g.attributes.position, n = g.attributes.normal, r = rand(k * 977 + detail * 13 + 5);
      const a = r() * 6, b = r() * 6, c = r() * 6;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i), len = Math.hypot(x, y, z) || 1;
        const d = 1 + 0.15 * Math.sin(x * 2.9 + a) * Math.cos(y * 2.4 + b) + 0.1 * Math.sin(z * 3.3 + c) * Math.sin(x * 1.9 + a);
        p.setXYZ(i, (x / len) * d, (y / len) * d, (z / len) * d);
        n.setXYZ(i, x / len, y / len, z / len);
      }
      return g;
    });
  }

  // Put a leafy ball at (x, y, z). mat: "dk" | "md" | "lt" | "pine".
  P.lobe = function (x, y, z, r, mat, detail, rnd, squash = 0.85) {
    const g = lobeTpl(detail, Math.floor(rnd() * 6));
    this.tg(xf(g, x, y, z, r, r * squash, r, 0, rnd() * 6.28, 0), FOL[mat](), { shadow: true });
  };

  // ---------------------------------------------------------------- trees
  // A fuller tree than World.tree: a flared trunk with branches, and a canopy of lumpy balls in
  // three shades of green. kind: "oak" | "maple" | "pine" | "spruce" (default: picked from where it stands;
  // o.conifers is the share of conifers, 0..1). lod: 1 gives a cheaper far-away tree.
  // The trunk collides exactly as World.tree's trunk always did.
  P.treeX = function (x, z, s = 1, y = 0, o = {}) {
    const h = hash2(x, z), rnd = rand(Math.floor(h * 1e6) + 17);
    const conif = o.conifers != null ? o.conifers : 0.18;
    const kind = o.kind || (h < conif ? (h < conif * 0.55 ? "pine" : "spruce") : rnd() < 0.62 ? "oak" : "maple");
    const k = s * (0.92 + rnd() * 0.2);
    const lod = o.lod || 0;
    this.solid(x - 0.16 * s, y, z - 0.16 * s, x + 0.16 * s, y + 3.4 * s, z + 0.16 * s);
    const bark = "bark";
    if (kind === "pine" || kind === "spruce") {
      const tall = kind === "spruce";
      const tiers = tall ? 6 : 5, R0 = (tall ? 1.35 : 1.6) * k, H = (tall ? 1.35 : 1.5) * k;
      const trunkH = (tall ? 8.6 : 6.8) * k * 0.5;
      this.tg(xf(T.cyl(8, 0.35), x, y, z, 0.2 * k, trunkH, 0.2 * k), bark);
      this.tg(xf(T.cyl(8, 0.55), x, y, z, 0.34 * k, 0.55 * k, 0.34 * k), bark);
      for (let i = 0; i < tiers; i++) {
        const t = i / (tiers - 1), R = R0 * (1 - t * 0.78), by = y + (1.55 + i * (tall ? 1.0 : 0.95)) * k;
        const ti = tpl(`tier${i % 3}${lod}`, () => {
          const seg = lod ? 6 : 9, g = new THREE.ConeGeometry(1, 1, seg, 1, i > 0);
          g.translate(0, 0.5, 0);
          const p = g.attributes.position;
          const rr = rand(i * 31 + 7);
          for (let q = 0; q < p.count; q++) if (p.getY(q) < 0.01) { const a = Math.atan2(p.getZ(q), p.getX(q)), d = 0.82 + 0.28 * ((Math.sin(a * 3 + i) + 1) / 2) + rr() * 0.06; p.setX(q, p.getX(q) * d); p.setZ(q, p.getZ(q) * d); p.setY(q, -0.06 * ((Math.sin(a * 5) + 1) / 2)); }
          g.computeVertexNormals();
          return g;
        });
        this.tg(xf(ti, x, by, z, R, H * (1.25 - t * 0.2), R, 0, rnd() * 6.28, 0), FOL.pine(), { shadow: true });
      }
      return;
    }
    // broadleaf trunk: flare at the foot, a taper, and three branches reaching into the canopy
    const th = (kind === "maple" ? 3.3 : 2.7) * k;
    this.tg(xf(T.cyl(8, 0.55), x, y, z, 0.36 * k, 0.7 * k, 0.36 * k), bark);
    this.tg(xf(T.cyl(8, 0.55), x, y + 0.5 * k, z, 0.22 * k, th, 0.22 * k, (rnd() - 0.5) * 0.06, 0, (rnd() - 0.5) * 0.06), bark);
    const a0 = rnd() * 6.28;
    if (!lod)
      for (let i = 0; i < 3; i++) {
        const a = a0 + i * 2.1 + rnd() * 0.5, by = y + (2.1 + rnd() * 0.7) * k;
        this.tg(xf(T.cyl(5, 0.45), x, by, z, 0.09 * k, 1.35 * k, 0.09 * k, 0.75 + rnd() * 0.25, a, 0), bark);
      }
    const c = (dx, dy, dz, r, m, d) => this.lobe(x + dx * k, y + dy * k, z + dz * k, r * k, m, lod ? 0 : d, rnd, kind === "maple" ? 1.05 : 0.85);
    if (kind === "maple") {
      c(0, 4.7, 0, 1.2, "md", 1);
      c(0, 6.0, 0, 0.9, "lt", lod ? 0 : 1);
      for (let i = 0; i < 4; i++) {
        const a = a0 + (i * PI) / 2 + rnd() * 0.6, rr = 0.85 + rnd() * 0.25;
        c(Math.cos(a) * rr, 4.0 + rnd() * 1.4, Math.sin(a) * rr, 0.75 + rnd() * 0.25, i % 2 ? "dk" : "md", 0);
      }
      c(Math.cos(a0) * 0.4, 3.3, Math.sin(a0) * 0.4, 0.7, "dk", 0);
      return;
    }
    // oak: a broad round crown
    c(0, 4.2, 0, 1.55, "md", 1);
    c(0.15, 5.25, -0.1, 1.1, "lt", lod ? 0 : 1);
    const ring = lod ? 4 : 5;
    for (let i = 0; i < ring; i++) {
      const a = a0 + (i / ring) * PI * 2 + rnd() * 0.5, rr = 1.3 + rnd() * 0.3, yy = 3.55 + rnd() * 0.8;
      c(Math.cos(a) * rr, yy, Math.sin(a) * rr, 0.95 + rnd() * 0.3, yy > 4 ? "md" : i % 2 ? "dk" : "md", i < 2 ? 1 : 0);
    }
    if (!lod) {
      c(Math.cos(a0 + 1) * 0.7, 3.05, Math.sin(a0 + 1) * 0.7, 0.8, "dk", 0);
      c(Math.cos(a0 + 4) * 0.8, 3.1, Math.sin(a0 + 4) * 0.8, 0.75, "dk", 0);
    }
  };

  // A shrub: three overlapping leafy lumps. Not solid.
  P.shrubX = function (x, z, s = 1, y = 0, tone) {
    const rnd = rand(Math.floor(hash2(x, z) * 1e6) + 3);
    const m = tone || ["md", "dk", "lt"][Math.floor(rnd() * 3)];
    this.lobe(x, y + 0.36 * s, z, 0.58 * s, m, 1, rnd, 0.78);
    const a = rnd() * 6.28;
    this.lobe(x + Math.cos(a) * 0.45 * s, y + 0.26 * s, z + Math.sin(a) * 0.45 * s, 0.4 * s, tone ? m : "dk", 0, rnd, 0.8);
    this.lobe(x - Math.cos(a) * 0.4 * s, y + 0.3 * s, z - Math.sin(a) * 0.4 * s, 0.38 * s, "lt", 0, rnd, 0.8);
  };

  // A clipped hedge. The solid box is the same as World.hedge's; only the look changes.
  P.hedgeX = function (x0, z0, x1, z1, h = 1, y = 0) {
    this.box(x0, y, z0, x1, y + h, z1, AI.mat("foliage", { tint: "#c8dcb4" }));
    this.box(x0 + 0.05, y + h - 0.05, z0 + 0.05, x1 - 0.05, y + h + 0.1, z1 - 0.05, AI.mat("foliage"), { solid: false });
    const rnd = rand(Math.floor(hash2(x0, z0) * 1e6)), len = Math.max(x1 - x0, z1 - z0), alongX = x1 - x0 >= z1 - z0;
    const wd = alongX ? z1 - z0 : x1 - x0;
    for (let a = 0.5; a < len - 0.3; a += 1.1 + rnd() * 0.8) {
      const px = alongX ? x0 + a : (x0 + x1) / 2, pz = alongX ? (z0 + z1) / 2 : z0 + a;
      this.lobe(px, y + h + 0.05, pz, wd * 0.62, rnd() > 0.5 ? "lt" : "md", 0, rnd, 0.45);
    }
  };

  // Tufts of tall grass. Each blade is a thin three-sided cone shaded dark at the foot and light at the tip.
  const bladeTpl = (name) => tpl("blade" + name, () => { const g = new THREE.ConeGeometry(0.022, 1, 3, 1, true); g.translate(0, 0.5, 0); return paint(g, name, true); });
  P.tuft = function (x, z, y = 0, s = 1, name = "grassG", rnd) {
    const r = rnd || rand(Math.floor(hash2(x, z) * 1e6) + 9);
    const g = bladeTpl(name), n = 5;
    for (let i = 0; i < n; i++) {
      const a = r() * 6.28, d = r() * 0.07 * s, hh = (0.22 + r() * 0.32) * s, lean = 0.15 + r() * 0.45;
      this.addGeom(xf(g, x + Math.cos(a) * d, y, z + Math.sin(a) * d, s, hh, s, Math.cos(a) * lean, 0, Math.sin(a) * lean), "palette", { worldUV: false, shadow: false });
    }
  };
  // Scatter tufts over a rectangle.
  P.tufts = function (x0, z0, x1, z1, n, y = 0, o = {}) {
    const r = rand(Math.floor(hash2(x0 + z1, z0 + x1) * 1e6) + 21);
    for (let i = 0; i < n; i++) this.tuft(x0 + r() * (x1 - x0), z0 + r() * (z1 - z0), y, (o.s || 1) * (0.8 + r() * 0.5), o.name || (r() > 0.5 ? "grassG" : "grassG2"), r);
  };
  // Cattails and reeds along water: thin tall blades, some with a brown head.
  P.reeds = function (x, z, y, n = 6, spread = 0.5) {
    const r = rand(Math.floor(hash2(x, z) * 1e6) + 5);
    const g = bladeTpl("reedG");
    for (let i = 0; i < n; i++) {
      const a = r() * 6.28, d = r() * spread, hh = 0.7 + r() * 0.7, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, lean = r() * 0.18;
      this.addGeom(xf(g, px, y, pz, 1.3, hh, 1.3, Math.cos(a) * lean, 0, Math.sin(a) * lean), "palette", { worldUV: false, shadow: false });
      if (r() > 0.65) this.pg(xf(T.cyl(5, 0.9), px, y + hh * 0.78, pz, 0.026, 0.12, 0.026), "woodDk", { shadow: false });
    }
  };

  // ---------------------------------------------------------------- flower beds
  // A raised bed: stone sides (the same solid box as before), dark soil, leafy mounds and drifts of flowers.
  P.flowerbedX = function (x0, z0, x1, z1, y = 0, o = {}) {
    const rnd = rand(Math.floor(hash2(x0, z0) * 1e6) + 31), H = 0.35;
    this.box(x0, y, z0, x1, y + H, z1, "ashlarWarm", o.solid === false ? { solid: false } : {});
    this.pb(x0 - 0.04, y + H, z0 - 0.04, x1 + 0.04, y + H + 0.05, z1 + 0.04, "stoneLt");
    this.pb(x0 + 0.08, y + H + 0.04, z0 + 0.08, x1 - 0.08, y + H + 0.07, z1 - 0.08, "soil", { shadow: false });
    const cols = o.colors || ["fRed", "fYellow", "fPink", "fPurple", "fOrange", "fWhite", "fMagenta", "fBlue"];
    let col = cols[0];
    const top = y + H + 0.07;
    for (let cx = x0 + 0.4; cx < x1 - 0.3; cx += 0.78)
      for (let cz = z0 + 0.4; cz < z1 - 0.3; cz += 0.78) {
        const px = cx + (rnd() - 0.5) * 0.3, pz = cz + (rnd() - 0.5) * 0.3;
        this.lobe(px, top + 0.08, pz, 0.34 + rnd() * 0.1, rnd() > 0.5 ? "md" : "dk", 0, rnd, 0.62);
        if (rnd() > 0.45) col = cols[Math.floor(rnd() * cols.length)];
        for (let k = 0; k < 4; k++)
          this.pg(xf(T.oct(), px + (rnd() - 0.5) * 0.5, top + 0.17 + rnd() * 0.14, pz + (rnd() - 0.5) * 0.5, 0.075, 0.05, 0.075), col, { shadow: false });
      }
  };

  // ---------------------------------------------------------------- rock work
  // A faceted boulder: an icosahedron pushed in and out, flat on the bottom, with flat-shaded faces.
  function rockTpl(k) {
    return tpl("rock" + k, () => {
      const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position, r = rand(k * 53 + 11);
      const a = r() * 6, b = r() * 6, c = r() * 6;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        const d = 1 + 0.24 * Math.sin(x * 3.1 + a) * Math.cos(z * 2.7 + b) + 0.15 * Math.sin(y * 4.1 + c);
        p.setXYZ(i, x * d, Math.max(-0.6, y * d), z * d);
      }
      g.computeVertexNormals();
      return g;
    });
  }
  // sy flattens it, tint (optional) darkens or warms the stone
  P.rockX = function (x, y, z, s, sy = 0.6, tint) {
    const k = Math.floor(hash2(x, z) * 4);
    this.tg(xf(rockTpl(k), x, y + 0.6 * s * sy, z, s, s * sy, s * 0.88, 0, ((x * 7.3 + z * 3.1) % PI) * 2, 0), tint ? AI.mat("rockface", { tint }) : "rockface");
  };
  // a pile of rocks: a big one with smaller ones around it
  P.rockPile = function (x, y, z, s, n = 4, sy = 0.62) {
    const r = rand(Math.floor(hash2(x, z) * 1e6) + 77);
    this.rockX(x, y, z, s, sy);
    for (let i = 0; i < n; i++) {
      const a = r() * 6.28, d = s * (0.7 + r() * 0.7);
      this.rockX(x + Math.cos(a) * d, y, z + Math.sin(a) * d, s * (0.35 + r() * 0.4), 0.5 + r() * 0.35);
    }
  };

  // ---------------------------------------------------------------- pots, urns and planters
  const glowMat = () => AI.mat("#fff6e0", { emissive: "#fff6e0", emissiveIntensity: 1.2 }); // the same key W.fixture uses, so they batch
  function lathe(key, pts, seg) {
    return tpl(key, () => {
      const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
      return g;
    });
  }
  // A stone urn on a base, with something growing in it. plant: "flowers" | "topiary" | "shrub" | "palm" | "none"
  P.urn = function (x, y, z, s = 1, plant = "flowers", name = "stoneLt") {
    const g = lathe("urn", [[0.001, 0], [0.34, 0], [0.34, 0.06], [0.24, 0.1], [0.14, 0.22], [0.12, 0.32], [0.3, 0.46], [0.38, 0.62], [0.4, 0.76], [0.34, 0.84], [0.36, 0.9], [0.001, 0.9]], 10);
    this.pg(xf(g, x, y, z, s, s, s), name);
    this.plantIn(x, y + 0.86 * s, z, 0.34 * s, plant, s);
  };
  // A round pot (clay) or square box planter, with a plant.
  P.pot = function (x, y, z, s = 1, plant = "shrub", name = "clay") {
    const g = lathe("pot", [[0.001, 0], [0.22, 0], [0.3, 0.05], [0.38, 0.5], [0.42, 0.52], [0.42, 0.6], [0.37, 0.6], [0.001, 0.56]], 10);
    this.pg(xf(g, x, y, z, s, s, s), name);
    this.plantIn(x, y + 0.56 * s, z, 0.37 * s, plant, s);
  };
  // What grows in a pot of radius r, whose soil is at height y.
  P.plantIn = function (x, y, z, r, plant, s = 1) {
    const rnd = rand(Math.floor(hash2(x, z) * 1e6) + 41);
    if (plant === "none") return;
    this.pc(x, y - 0.03, z, r, 0.03, "soil", { seg: 10, shadow: false });
    if (plant === "topiary") {
      this.pc(x, y, z, 0.03 * s, 0.7 * s, "trunk", { seg: 5 });
      this.lobe(x, y + 1.0 * s, z, 0.4 * s, "md", 1, rnd, 1);
      this.lobe(x, y + 0.55 * s, z, 0.25 * s, "dk", 0, rnd, 1);
    } else if (plant === "palm") {
      this.pc(x, y, z, 0.05 * s, 0.8 * s, "trunk", { seg: 6 });
      const g = leafTpl();
      const n = 11;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * PI * 2 + rnd() * 0.4, L = (0.9 + rnd() * 0.5) * s;
        this.tg(xf(g, x + Math.cos(a) * 0.02, y + (0.5 + rnd() * 0.5) * s, z + Math.sin(a) * 0.02, 0.16 * s, L, 0.1 * s, 0.9 + rnd() * 0.5, -a + PI / 2, 0), i % 2 ? FOL.md() : FOL.dk(), { shadow: false });
      }
    } else if (plant === "flowers") {
      const cols = ["fPink", "fRed", "fYellow", "fWhite", "fPurple"], c1 = cols[Math.floor(rnd() * cols.length)], c2 = cols[Math.floor(rnd() * cols.length)];
      this.lobe(x, y + 0.14 * s, z, r * 1.05, "md", 0, rnd, 0.55);
      for (let i = 0; i < 9; i++) {
        const a = rnd() * 6.28, d = rnd() * r * 0.9;
        this.pg(xf(T.oct(), x + Math.cos(a) * d, y + 0.22 * s + rnd() * 0.12 * s, z + Math.sin(a) * d, 0.07 * s, 0.05 * s, 0.07 * s), i % 3 ? c1 : c2, { shadow: false });
      }
    } else {
      this.lobe(x, y + 0.2 * s, z, r * 1.2, "md", 1, rnd, 0.8);
      this.lobe(x + r * 0.5, y + 0.14 * s, z - r * 0.3, r * 0.7, "dk", 0, rnd, 0.8);
    }
  };
  // one arching leaf: a squashed three-sided cone, bent over toward +z
  function leafTpl() {
    return tpl("leaf", () => {
      const g = new THREE.ConeGeometry(1, 1, 3, 3, true);
      g.translate(0, 0.5, 0);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const t = p.getY(i); p.setZ(i, p.getZ(i) + t * t * 0.55); }
      g.computeVertexNormals();
      return g;
    });
  }

  // ---------------------------------------------------------------- street furniture
  // An ornamental lamp post. Collides exactly like World.lamp's pole. A light is added only if o.intensity > 0.
  P.lampX = function (x, z, y = 0, o = {}) {
    const h = o.h || 4.5, name = o.color || "iron";
    this.solid(x - 0.09, y, z - 0.09, x + 0.09, y + h, z + 0.09);
    this.pc(x, y, z, 0.2, 0.18, name, { seg: 8 });
    this.pc(x, y + 0.16, z, 0.13, 0.2, name, { seg: 8, rTop: 0.09 });
    this.pc(x, y + 0.3, z, 0.075, h - 0.3, name, { seg: 8, rTop: 0.052 });
    this.pc(x, y + 0.9, z, 0.1, 0.07, name, { seg: 8 });
    this.pc(x, y + h - 0.7, z, 0.1, 0.07, name, { seg: 8 });
    // lantern: glowing glass in an iron cage, a cap and a finial
    this.pc(x, y + h - 0.62, z, 0.17, 0.05, name, { seg: 6 });
    this.pc(x, y + h - 0.58, z, 0.14, 0.46, "cream", { seg: 6, rTop: 0.18, shadow: false });
    this.addGeom(xf(T.cyl(6, 1.28), x, y + h - 0.57, z, 0.115, 0.44, 0.115), glowMat(), { worldUV: false, shadow: false });
    for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2 + 0.52; this.rod([x + Math.cos(a) * 0.14, y + h - 0.58, z + Math.sin(a) * 0.14], [x + Math.cos(a) * 0.18, y + h - 0.12, z + Math.sin(a) * 0.18], 0.012, name, { seg: 4, shadow: false }); }
    this.pc(x, y + h - 0.13, z, 0.23, 0.1, name, { seg: 6, rTop: 0.03 });
    this.ps(x, y + h + 0.02, z, 0.04, 0.04, 0.04, name, { w: 6, h: 4 });
    if (o.intensity > 0) this.fixtures.push({ x, y: y + h - 0.55, z, intensity: o.intensity, color: new THREE.Color("#fff1dc"), dist: o.dist || 12 });
  };

  // A trash bin with a domed lid. Collides like the plain cylinder it replaces (r 0.28, 0.95 high).
  P.binX = function (x, z, y = 0, o = {}) {
    const body = o.color || "binGreen";
    this.solid(x - 0.28, y, z - 0.28, x + 0.28, y + 0.95, z + 0.28);
    this.pc(x, y, z, 0.27, 0.06, "iron", { seg: 12 });
    this.pc(x, y + 0.05, z, 0.27, 0.78, body, { seg: 12, rTop: 0.3 });
    this.pc(x, y + 0.36, z, 0.285, 0.05, "iron", { seg: 12, rTop: 0.285 });
    this.pc(x, y + 0.82, z, 0.31, 0.05, "iron", { seg: 12, rTop: 0.31 });
    this.pc(x, y + 0.86, z, 0.31, 0.09, body, { seg: 12, rTop: 0.2 });
    this.pc(x, y + 0.94, z, 0.06, 0.03, "iron", { seg: 6 });
    // an opening and a light stripe on the side facing out
    const a = o.rot || 0, sx = Math.sin(a) * 0.3, sz = Math.cos(a) * 0.3;
    this.pb(x + sx - 0.07, y + 0.62, z + sz - 0.07, x + sx + 0.07, y + 0.7, z + sz + 0.07, "black", { shadow: false, ry: a });
    this.pc(x, y + 0.5, z, 0.292, 0.05, o.stripe || "cream", { seg: 12, rTop: 0.292, shadow: false });
  };

  // A picnic table with two benches. rot turns it. umbrella: add a striped market umbrella.
  P.picnic = function (x, z, y = 0, rot = 0, umbrella = true) {
    const c = Math.cos(rot), s = Math.sin(rot);
    const at = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
    const box = (lx0, ly0, lz0, lx1, ly1, lz1, name, o = {}) => {
      const [cx, cz] = at((lx0 + lx1) / 2, (lz0 + lz1) / 2);
      this.pg(xf(T.box(), cx, y + (ly0 + ly1) / 2, cz, lx1 - lx0, ly1 - ly0, lz1 - lz0, 0, rot, 0), name, o);
    };
    box(-0.95, 0.72, -0.4, 0.95, 0.77, 0.4, "woodLt");
    for (const sz of [-1, 1]) {
      box(-0.95, 0.42, sz * 0.62 - 0.14, 0.95, 0.46, sz * 0.62 + 0.14, "woodLt");
      for (const sx of [-0.7, 0.7]) {
        box(sx - 0.04, 0, sz * 0.62 - 0.04, sx + 0.04, 0.42, sz * 0.62 + 0.04, "woodDk");
      }
    }
    for (const sx of [-0.7, 0.7]) box(sx - 0.04, 0.3, -0.52, sx + 0.04, 0.72, 0.52, "woodDk");
    if (umbrella) {
      this.pc(x, y, z, 0.025, 2.3, "ironLt", { seg: 6 });
      const top = y + 2.25;
      for (let i = 0; i < 8; i++) {
        const a0 = (i / 8) * PI * 2, a1 = ((i + 1) / 8) * PI * 2;
        const g = new THREE.BufferGeometry();
        const v = [x, top + 0.38, z, x + Math.cos(a0) * 1.3, top, z + Math.sin(a0) * 1.3, x + Math.cos(a1) * 1.3, top, z + Math.sin(a1) * 1.3];
        g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
        g.setAttribute("uv", new THREE.Float32BufferAttribute(new Array(6).fill(0), 2));
        g.computeVertexNormals();
        // one face up, and a second one (wound the other way) so it is seen from below
        this.pg(g, i % 2 ? "cream" : "bannerRed", { shadow: true });
        const gb = new THREE.BufferGeometry();
        gb.setAttribute("position", new THREE.Float32BufferAttribute([v[0], v[1] - 0.02, v[2], v[6], v[7] - 0.02, v[8], v[3], v[4] - 0.02, v[5]], 3));
        gb.setAttribute("uv", new THREE.Float32BufferAttribute(new Array(6).fill(0), 2));
        gb.computeVertexNormals();
        this.pg(gb, i % 2 ? "cream" : "bannerRed", { shadow: false });
      }
    }
  };

  // A banner that hangs from a short arm, a plain cloth in one color with a stripe and a swallow tail.
  P.banner = function (x, y, z, w, h, rot, name = "bannerGreen", stripe = "cream") {
    const c = Math.cos(rot), s = Math.sin(rot);
    const at = (lx, ly, lz) => [x + lx * c + lz * s, y + ly, z - lx * s + lz * c];
    this.rod(at(-w / 2 - 0.05, 0, 0), at(w / 2 + 0.05, 0, 0), 0.015, "iron", { seg: 5 });
    const mk = (lx0, ly0, lx1, ly1, nm) => {
      const [cx, cy, cz] = at((lx0 + lx1) / 2, (ly0 + ly1) / 2, 0.015);
      this.pg(xf(T.box(), cx, cy, cz, lx1 - lx0, ly1 - ly0, 0.012, 0, rot, 0), nm, { shadow: false });
    };
    mk(-w / 2, -h + 0.12, w / 2, -0.02, name);
    mk(-w / 2 + 0.05, -0.28, w / 2 - 0.05, -0.2, stripe);
    mk(-w / 2 + 0.05, -h + 0.2, w / 2 - 0.05, -h + 0.26, stripe);
    // the swallow tail: two triangles hanging below
    for (const sx of [-1, 1]) {
      const g = new THREE.BufferGeometry();
      const a = at(sx * (w / 2), -h + 0.12, 0.015), b = at(0, -h + 0.12, 0.015), d = at(sx * (w / 4), -h - 0.06, 0.015);
      g.setAttribute("position", new THREE.Float32BufferAttribute([...a, ...b, ...d, ...a, ...d, ...b], 3));
      g.setAttribute("uv", new THREE.Float32BufferAttribute(new Array(12).fill(0), 2));
      g.computeVertexNormals();
      this.pg(g, name, { shadow: false });
    }
  };

  // A flag on a tall pole.
  P.flagpole = function (x, y, z, h = 3.2, name = "bannerGreen", rot = 0) {
    this.pc(x, y, z, 0.035, h, "ironLt", { seg: 6, rTop: 0.02 });
    this.ps(x, y + h + 0.03, z, 0.05, 0.05, 0.05, "gold", { w: 6, h: 4, metal: true, shadow: false });
    const c = Math.cos(rot), s = Math.sin(rot);
    const cx = x + c * 0.65, cz = z - s * 0.65;
    this.pg(xf(T.box(), cx, y + h - 0.5, cz, 1.2, 0.75, 0.012, 0, rot, 0), name, { shadow: false });
    this.pg(xf(T.box(), cx, y + h - 0.5, cz, 1.2, 0.14, 0.016, 0, rot, 0), "cream", { shadow: false });
  };

  // ---------------------------------------------------------------- an iron fence
  // Same collision as the plain fence: one thin solid along the whole run. Pointed pickets, two rails,
  // posts with ball tops and a low stone curb.
  const picketGeo = () => tpl("picket", () => {
    const shaft = new THREE.CylinderGeometry(0.5, 0.5, 1, 4, 1, true);
    shaft.rotateY(PI / 4);
    shaft.translate(0, 0.5, 0);
    return shaft;
  });
  const tipGeo = () => tpl("picketTip", () => { const g = new THREE.ConeGeometry(0.5, 1, 4, 1, true); g.rotateY(PI / 4); g.translate(0, 0.5, 0); return g; });
  P.fenceX = function (axis, c, a0, a1, h = 1.8) {
    const name = "iron";
    const at = (a, y, d = 0) => (axis === "x" ? [a, y, c + d] : [c + d, y, a]);
    const ang = axis === "x" ? 0 : PI / 2;
    const rail = (y0, y1, d, th) => {
      const [x0, yy, z0] = at(a0, 0), [x1, , z1] = at(a1, 0);
      this.pg(xf(T.box(), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, axis === "x" ? a1 - a0 : th, y1 - y0, axis === "x" ? th : a1 - a0), name, { metal: false });
      void yy; void d;
    };
    rail(0.14, 0.2, 0, 0.05);
    rail(h * 0.55, h * 0.59, 0, 0.035);
    rail(h - 0.16, h - 0.1, 0, 0.05);
    const n = Math.max(1, Math.round((a1 - a0) / 0.17)), step = (a1 - a0) / n;
    const pg = picketGeo(), tg = tipGeo();
    for (let i = 0; i <= n; i++) {
      const a = a0 + i * step, [px, , pz] = at(a, 0);
      this.pg(xf(pg, px, 0, pz, 0.026, h, 0.026), name);
      this.pg(xf(tg, px, h, pz, 0.04, 0.12, 0.04), name, { shadow: false });
    }
    for (let a = a0; a <= a1 + 1e-6; a += 2.4) {
      const [px, , pz] = at(a, 0);
      this.pg(xf(T.box(), px, (h + 0.18) / 2, pz, 0.12, h + 0.18, 0.12), name);
      this.pg(xf(T.box(), px, h + 0.2, pz, 0.17, 0.05, 0.17), "ironLt");
      this.ps(px, h + 0.3, pz, 0.08, 0.08, 0.08, "ironLt", { w: 8, h: 5, shadow: false });
    }
    // stone curb under the fence
    const [x0, , z0] = at(a0 - 0.06, 0), [x1, , z1] = at(a1 + 0.06, 0);
    this.pg(xf(T.box(), (x0 + x1) / 2, 0.04, (z0 + z1) / 2, axis === "x" ? a1 - a0 + 0.12 : 0.22, 0.1, axis === "x" ? 0.22 : a1 - a0 + 0.12), "stoneDk");
    if (axis === "x") this.solid(a0, 0, c - 0.06, a1, h, c + 0.06);
    else this.solid(c - 0.06, 0, a0, c + 0.06, h, a1);
    void ang;
  };

  // ---------------------------------------------------------------- animal statues
  // Simple bronze animals on stone plinths, built from a few ovals and cylinders. Not solid.
  P.plinth = function (x, y, z, w = 1.0, h = 0.5, name = "stoneLt") {
    this.pb(x - w / 2 - 0.08, y, z - w / 2 - 0.08, x + w / 2 + 0.08, y + 0.1, z + w / 2 + 0.08, "stoneDk");
    this.pb(x - w / 2, y + 0.1, z - w / 2, x + w / 2, y + h - 0.07, z + w / 2, name);
    this.pb(x - w / 2 - 0.06, y + h - 0.07, z - w / 2 - 0.06, x + w / 2 + 0.06, y + h, z + w / 2 + 0.06, "stoneDk");
  };
  P.elephant = function (x, y, z, rot = 0, s = 1) {
    const at = (lx, ly, lz) => { const c = Math.cos(rot), sn = Math.sin(rot); return [x + (lx * c + lz * sn) * s, y + ly * s, z + (-lx * sn + lz * c) * s]; };
    const part = (lx, ly, lz, rx, ry, rz, ax = 0, ay = 0, az = 0, seg) => { const [px, py, pz] = at(lx, ly, lz); this.ps(px, py, pz, rx * s, ry * s, rz * s, "bronze", { metal: true, w: (seg && seg[0]) || 10, h: (seg && seg[1]) || 7, rx: ax, ry: rot + ay, rz: az }); };
    part(0, 0.82, 0, 0.42, 0.42, 0.7);
    part(0, 0.9, 0.62, 0.3, 0.32, 0.3);
    part(0, 0.98, 0.9, 0.26, 0.28, 0.26);
    for (const sx of [-1, 1]) {
      part(sx * 0.3, 0.9, 0.9, 0.04, 0.24, 0.2, 0, 0, 0, [6, 5]);
      part(sx * 0.2, 0.9, 1.0, 0.025, 0.03, 0.16, 0.3, 0, 0, [5, 4]);
      for (const lz of [-0.38, 0.4]) { const [px, py, pz] = at(sx * 0.24, 0, lz); this.pc(px, py, pz, 0.12 * s, 0.5 * s, "bronze", { metal: true, seg: 7, rTop: 0.1 * s }); }
    }
    for (let i = 0; i < 4; i++) part(0, 0.8 - i * 0.2, 1.1 + i * 0.12, 0.09 - i * 0.012, 0.12, 0.09 - i * 0.012, 0.4 + i * 0.25, 0, 0, [6, 4]);
    part(0, 0.62, 1.55, 0.065, 0.065, 0.09, 0, 0, 0, [6, 4]);
    part(0, 0.8, -0.7, 0.02, 0.2, 0.02, -0.3, 0, 0, [4, 3]);
  };
  P.giraffe = function (x, y, z, rot = 0, s = 1) {
    const at = (lx, ly, lz) => { const c = Math.cos(rot), sn = Math.sin(rot); return [x + (lx * c + lz * sn) * s, y + ly * s, z + (-lx * sn + lz * c) * s]; };
    const part = (lx, ly, lz, rx, ry, rz, ax = 0, seg) => { const [px, py, pz] = at(lx, ly, lz); this.ps(px, py, pz, rx * s, ry * s, rz * s, "bronze", { metal: true, w: (seg && seg[0]) || 10, h: (seg && seg[1]) || 7, rx: ax, ry: rot }); };
    part(0, 1.15, 0, 0.28, 0.3, 0.55);
    for (const sx of [-1, 1]) for (const lz of [-0.4, 0.38]) { const [px, py, pz] = at(sx * 0.14, 0, lz); this.pc(px, py, pz, 0.055 * s, 1.0 * s, "bronze", { metal: true, seg: 6, rTop: 0.04 * s }); }
    const [nx, ny, nz] = at(0, 1.25, 0.4), [hx, hy, hz] = at(0, 2.45, 0.85);
    this.rod([nx, ny, nz], [hx, hy, hz], 0.07 * s, "bronze", { metal: true, seg: 7, rTop: 0.045 * s });
    part(0, 2.55, 0.97, 0.09, 0.11, 0.17, 1.2);
    for (const sx of [-1, 1]) { const [px, py, pz] = at(sx * 0.05, 2.62, 0.88); this.pc(px, py, pz, 0.012 * s, 0.14 * s, "bronze", { metal: true, seg: 4 }); }
    part(0, 1.1, -0.62, 0.02, 0.3, 0.02, 0.2, [4, 3]);
  };
  P.penguin = function (x, y, z, rot = 0, s = 1) {
    const at = (lx, ly, lz) => { const c = Math.cos(rot), sn = Math.sin(rot); return [x + (lx * c + lz * sn) * s, y + ly * s, z + (-lx * sn + lz * c) * s]; };
    const part = (lx, ly, lz, rx, ry, rz, name, ax = 0, az = 0, seg) => { const [px, py, pz] = at(lx, ly, lz); this.ps(px, py, pz, rx * s, ry * s, rz * s, name, { w: (seg && seg[0]) || 8, h: (seg && seg[1]) || 6, rx: ax, ry: rot, rz: az }); };
    part(0, 0.32, 0, 0.17, 0.3, 0.14, "blackSoft");
    part(0, 0.3, 0.06, 0.12, 0.24, 0.09, "penguinW");
    part(0, 0.66, 0.01, 0.1, 0.1, 0.1, "blackSoft");
    part(0, 0.64, 0.1, 0.03, 0.02, 0.06, "beak", 0, 0, [5, 4]);
    for (const sx of [-1, 1]) { part(sx * 0.18, 0.34, 0, 0.03, 0.2, 0.07, "blackSoft", 0, sx * -0.3, [5, 4]); part(sx * 0.07, 0.015, 0.06, 0.06, 0.02, 0.09, "beak", 0, 0, [5, 4]); }
  };

  // ---------------------------------------------------------------- flat paving inlays
  // A flat ring (or disc, with r0 = 0) a few millimetres above the floor. Not solid.
  P.ring = function (x, y, z, r0, r1, name, o = {}) {
    const g = r0 > 0 ? new THREE.RingGeometry(r0, r1, o.seg || 48) : new THREE.CircleGeometry(r1, o.seg || 48);
    g.rotateX(-PI / 2);
    g.translate(x, y, z);
    this.pg(g, name, { shadow: false });
  };

  // ---------------------------------------------------------------- wall trim, columns, pilasters
  // A strip along a wall. axis "x": the wall runs along x at z = c; "z": along z at x = c.
  // side: +1 sticks out toward +c, -1 toward -c. gaps: [[a, b], ...] left open (doorways).
  P.band = function (axis, c, a0, a1, y0, y1, depth, side, name, o = {}) {
    const cuts = [[a0, a1]];
    let segs = cuts;
    for (const [g0, g1] of o.gaps || []) {
      const next = [];
      for (const [s0, s1] of segs) {
        if (g1 <= s0 || g0 >= s1) next.push([s0, s1]);
        else { if (g0 > s0) next.push([s0, g0]); if (g1 < s1) next.push([g1, s1]); }
      }
      segs = next;
    }
    const c0 = side > 0 ? c : c - depth, c1 = side > 0 ? c + depth : c;
    for (const [s0, s1] of segs) {
      if (axis === "x") this.pb(s0, y0, c0, s1, y1, c1, name, o);
      else this.pb(c0, y0, s0, c1, y1, s1, name, o);
    }
  };

  // Paneled wall lining (textured, so the panels line up with the rails). h is its height above y0.
  P.wainscotX = function (axis, c, a0, a1, y0, h, side, mat = "wainscot", gaps = []) {
    const tile = h, th = 0.03;
    const cuts = [[a0, a1]];
    let segs = cuts;
    for (const [g0, g1] of gaps) {
      const next = [];
      for (const [s0, s1] of segs) {
        if (g1 <= s0 || g0 >= s1) next.push([s0, s1]);
        else { if (g0 > s0) next.push([s0, g0]); if (g1 < s1) next.push([g1, s1]); }
      }
      segs = next;
    }
    const c0 = side > 0 ? c : c - th, c1 = side > 0 ? c + th : c;
    for (const [s0, s1] of segs) {
      const g = new THREE.BoxGeometry(axis === "x" ? s1 - s0 : th, h, axis === "x" ? th : s1 - s0);
      g.translate(axis === "x" ? (s0 + s1) / 2 : (c0 + c1) / 2, y0 + h / 2, axis === "x" ? (c0 + c1) / 2 : (s0 + s1) / 2);
      const p = g.attributes.position, uv = g.attributes.uv;
      for (let i = 0; i < p.count; i++) uv.setXY(i, ((axis === "x" ? p.getX(i) : p.getZ(i)) - a0) / tile, (p.getY(i) - y0) / h);
      this.addGeom(g, mat, { worldUV: false, shadow: false });
    }
  };

  // Crown molding around a rectangular room: three stepped strips just under the ceiling.
  // x0..x1, z0..z1 are the room's inner faces. gaps: { n: [[a,b]], s, w, e } (in x for n/s, in z for w/e).
  P.crown = function (x0, z0, x1, z1, yTop, name = "cream", gaps = {}) {
    let y = yTop;
    for (const [dy, d] of [[0.14, 0.3], [0.12, 0.2], [0.12, 0.1]]) {
      y -= dy;
      this.band("x", z0, x0, x1, y, y + dy, d, 1, name, { shadow: false, gaps: gaps.n });
      this.band("x", z1, x0, x1, y, y + dy, d, -1, name, { shadow: false, gaps: gaps.s });
      this.band("z", x0, z0, z1, y, y + dy, d, 1, name, { shadow: false, gaps: gaps.w });
      this.band("z", x1, z0, z1, y, y + dy, d, -1, name, { shadow: false, gaps: gaps.e });
    }
  };
  // A baseboard around a rectangular room.
  P.baseboards = function (x0, z0, x1, z1, y, name = "stoneLt", gaps = {}, h = 0.16) {
    this.band("x", z0, x0, x1, y, y + h, 0.035, 1, name, { shadow: false, gaps: gaps.n });
    this.band("x", z1, x0, x1, y, y + h, 0.035, -1, name, { shadow: false, gaps: gaps.s });
    this.band("z", x0, z0, z1, y, y + h, 0.035, 1, name, { shadow: false, gaps: gaps.w });
    this.band("z", x1, z0, z1, y, y + h, 0.035, -1, name, { shadow: false, gaps: gaps.e });
  };

  // A flat column against a wall, with a base and a capital. axis/c as in band(); a is the position along the wall.
  P.pilaster = function (axis, c, a, side, y0, y1, w = 0.5, name = "cream") {
    const d = 0.14;
    const b = (aw, yy0, yy1, dd, nm) => {
      const a0 = a - aw / 2, a1 = a + aw / 2, c0 = side > 0 ? c : c - dd, c1 = side > 0 ? c + dd : c;
      if (axis === "x") this.pb(a0, yy0, c0, a1, yy1, c1, nm, { shadow: false });
      else this.pb(c0, yy0, a0, c1, yy1, a1, nm, { shadow: false });
    };
    b(w + 0.18, y0, y0 + 0.28, d + 0.06, "stoneLt");
    b(w + 0.08, y0 + 0.28, y0 + 0.4, d + 0.03, name);
    b(w, y0 + 0.4, y1 - 0.5, d, name);
    b(w + 0.08, y1 - 0.5, y1 - 0.38, d + 0.03, name);
    b(w + 0.2, y1 - 0.38, y1 - 0.2, d + 0.07, "stoneLt");
    b(w + 0.3, y1 - 0.2, y1, d + 0.1, "stoneLt");
  };

  // A fluted stone column with a base and a simple scroll capital. Collides like the plain cylinder it replaces.
  const fluteTpl = (seg, flutes) => tpl(`flute${seg}_${flutes}`, () => {
    const g = new THREE.CylinderGeometry(1, 1, 1, seg, 1, true);
    g.translate(0, 0.5, 0);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const a = Math.atan2(p.getZ(i), p.getX(i)), d = 1 - 0.045 * (1 + Math.cos(a * flutes)) / 2;
      p.setX(i, p.getX(i) * d); p.setZ(i, p.getZ(i) * d);
    }
    g.computeVertexNormals();
    return g;
  });
  P.columnX = function (x, y0, z, r, h, rTop, name = "cream") {
    this.solid(x - r, y0, z - r, x + r, y0 + h, z + r);
    const rt = rTop || r * 0.9;
    const g = fluteTpl(36, 12).clone();
    // taper: scale radius with height
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const t = p.getY(i), k = r * (1 + (rt / r - 1) * t); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); p.setY(i, t * h); }
    g.computeVertexNormals();
    g.translate(x, y0, z);
    this.pg(g, name);
    this.pc(x, y0, z, r * 1.12, 0.1, "stoneLt", { seg: 16, rTop: r * 1.08 });
    this.pc(x, y0 + 0.1, z, r * 1.06, 0.08, name, { seg: 16, rTop: r * 1.02 });
    const top = y0 + h;
    this.pc(x, top - 0.04, z, rt * 1.02, 0.07, name, { seg: 16, rTop: rt * 1.08 });
    this.pc(x, top + 0.03, z, rt * 1.08, 0.12, "stoneLt", { seg: 16, rTop: rt * 1.34 });
  };

  // ---------------------------------------------------------------- chandelier
  // A gold chandelier of three tiers hung from (x, yTop, z). Only glow: the lighting is done by a fixture.
  P.chandelier = function (x, yTop, z, s = 1) {
    const gold = (g, o = {}) => this.pg(g, "gold", { metal: true, ...o });
    const rnd = rand(5);
    const chain = yTop - 2.3 * s;
    this.pc(x, yTop - 0.14, z, 0.3 * s, 0.14, "gold", { seg: 12, rTop: 0.1 * s, metal: true });
    this.rod([x, yTop - 0.1, z], [x, chain, z], 0.022 * s, "gold", { seg: 5, metal: true, shadow: false });
    const colY = [chain, chain - 0.5 * s, chain - 1.0 * s, chain - 1.5 * s];
    this.ps(x, colY[0], z, 0.12 * s, 0.1 * s, 0.12 * s, "gold", { metal: true, w: 8, h: 5 });
    this.ps(x, colY[1], z, 0.16 * s, 0.2 * s, 0.16 * s, "gold", { metal: true, w: 8, h: 5 });
    this.ps(x, colY[2], z, 0.11 * s, 0.14 * s, 0.11 * s, "gold", { metal: true, w: 8, h: 5 });
    this.pc(x, colY[3] - 0.4 * s, z, 0.05 * s, 0.5 * s, "gold", { seg: 6, rTop: 0.01, metal: true });
    this.ps(x, colY[3] - 0.45 * s, z, 0.07 * s, 0.07 * s, 0.07 * s, "silver", { metal: true, w: 6, h: 4 });
    const tiers = [[0.6, 6, 0.55], [1.05, 9, 1.05], [1.5, 12, 1.5]];
    tiers.forEach(([R, n, dy], ti) => {
      const y = chain - dy * s - 0.05 * s, r = R * s;
      // the ring
      const ring = new THREE.TorusGeometry(r, 0.03 * s, 5, 24);
      ring.rotateX(PI / 2);
      ring.translate(x, y, z);
      gold(ring);
      for (let i = 0; i < 4; i++) { const a = (i / 4) * PI * 2 + ti * 0.4; this.rod([x, colY[1 + (ti > 1 ? 1 : 0)] , z], [x + Math.cos(a) * r, y, z + Math.sin(a) * r], 0.016 * s, "gold", { seg: 4, metal: true, shadow: false }); }
      for (let i = 0; i < n; i++) {
        const a = (i / n) * PI * 2 + ti * 0.3, bx = x + Math.cos(a) * r, bz = z + Math.sin(a) * r;
        // candle: a cup, a stem and a glowing flame bulb
        this.pc(bx, y, bz, 0.035 * s, 0.07 * s, "gold", { seg: 6, rTop: 0.05 * s, metal: true, shadow: false });
        this.pc(bx, y + 0.07 * s, bz, 0.02 * s, 0.14 * s, "cream", { seg: 5, shadow: false });
        this.addGeom(xf(T.oct(), bx, y + 0.27 * s, bz, 0.035 * s, 0.07 * s, 0.035 * s), glowMat(), { worldUV: false, shadow: false });
        // a hanging crystal drop under the ring
        this.pg(xf(T.oct(), bx, y - 0.14 * s - rnd() * 0.08 * s, bz, 0.03 * s, 0.1 * s, 0.03 * s), "silver", { metal: true, shadow: false });
      }
      // a swag of small drops between the candles
      for (let i = 0; i < n; i++) {
        const a = ((i + 0.5) / n) * PI * 2 + ti * 0.3;
        this.pg(xf(T.oct(), x + Math.cos(a) * r, y - 0.07 * s, z + Math.sin(a) * r, 0.022 * s, 0.05 * s, 0.022 * s), "silver", { metal: true, shadow: false });
      }
    });
  };

  // ---------------------------------------------------------------- velvet ropes and stanchions
  P.stanchion = function (x, y, z) {
    this.pc(x, y, z, 0.17, 0.03, "brass", { seg: 12, metal: true, shadow: false });
    this.pc(x, y + 0.03, z, 0.025, 0.86, "brass", { seg: 6, metal: true, shadow: false });
    this.ps(x, y + 0.92, z, 0.05, 0.05, 0.05, "brass", { metal: true, w: 8, h: 5, shadow: false });
  };
  // A sagging velvet rope between two points (x, z) at height y.
  P.rope = function (a, b, y = 0) {
    const n = 4;
    let prev = [a[0], y + 0.86, a[1]];
    for (let i = 1; i <= n; i++) {
      const t = i / n, sag = 0.1 * Math.sin(t * PI);
      const cur = [a[0] + (b[0] - a[0]) * t, y + 0.86 - sag, a[1] + (b[1] - a[1]) * t];
      this.rod(prev, cur, 0.022, "velvet", { seg: 5, shadow: false });
      prev = cur;
    }
  };
  // Stanchions and ropes around a rectangle on the floor.
  P.roped = function (x0, z0, x1, z1, y = 0) {
    const pts = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
    pts.forEach((p, i) => { this.stanchion(p[0], y, p[1]); this.rope(p, pts[(i + 1) % 4], y); });
  };

  // ---------------------------------------------------------------- paintings: one picture sheet, frames and lights
  const PAINTS = [[7, "landscape"], [3, "portrait"], [11, "sea"], [5, "dabs"], [9, "abstract"], [13, "abstract"], [21, "portrait"], [17, "landscape"], [23, "sea"]];
  let sheet = null;
  function paintSheet() {
    if (sheet) return sheet;
    const cw = 512, ch = 384, cols = 3, rows = 3;
    const c = document.createElement("canvas");
    c.width = cols * cw;
    c.height = rows * ch;
    const x = c.getContext("2d");
    PAINTS.forEach(([seed, style], i) => {
      const t = AI.paintingTexture(seed, style);
      x.drawImage(t.image, (i % cols) * cw, Math.floor(i / cols) * ch);
      t.dispose();
    });
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    tex.userData.size = 1; // marks it as shared: a place being unloaded leaves it alone
    sheet = { tex, mat: new THREE.MeshStandardMaterial({ map: tex, roughness: 0.75 }), cols, rows };
    return sheet;
  }
  const paintIndex = (seed, style) => Math.max(0, PAINTS.findIndex((p) => p[0] === seed && p[1] === style));

  // A framed painting on a wall. (x, y, z) is the middle of the picture on the wall face; rotY: 0 faces +z, PI faces -z,
  // PI/2 faces +x, -PI/2 faces -x. The frame stays within 0.08 m of the picture all round, like the plain frame it replaces.
  P.paintingX = function (x, y, z, w, h, rotY, seed, style, o = {}) {
    const sh = paintSheet(), i = paintIndex(seed, style), col = i % sh.cols, row = Math.floor(i / sh.cols);
    const cs = Math.cos(rotY), sn = Math.sin(rotY);
    const at = (u, v, n) => [x + cs * u + sn * n, y + v, z - sn * u + cs * n];
    const box = (u0, v0, u1, v1, n0, n1, name, metal) => {
      const [cx, cy, cz] = at((u0 + u1) / 2, (v0 + v1) / 2, (n0 + n1) / 2);
      this.pg(xf(T.box(), cx, cy, cz, Math.abs(u1 - u0), Math.abs(v1 - v0), Math.abs(n1 - n0), 0, rotY, 0), name, { metal, shadow: false });
    };
    // the picture, set back a little inside the frame
    const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, (col + 0.003 + uv.getX(k) * 0.994) / sh.cols, 1 - (row + 1) / sh.rows + (0.003 + uv.getY(k) * 0.994) / sh.rows);
    g.rotateY(rotY);
    const [px, py, pz] = at(0, 0, 0.03);
    g.translate(px, py, pz);
    this.addGeom(g, sh.mat, { worldUV: false, shadow: false });
    const W2 = w / 2 + 0.08, H2 = h / 2 + 0.08;
    // outer molding (gold), then a narrow cream liner and a gold lip against the picture
    box(-W2, H2 - 0.05, W2, H2, 0, 0.075, "gold", true);
    box(-W2, -H2, W2, -H2 + 0.05, 0, 0.075, "gold", true);
    box(-W2, -H2 + 0.05, -W2 + 0.05, H2 - 0.05, 0, 0.075, "gold", true);
    box(W2 - 0.05, -H2 + 0.05, W2, H2 - 0.05, 0, 0.075, "gold", true);
    box(-W2 + 0.05, H2 - 0.075, W2 - 0.05, H2 - 0.05, 0, 0.05, "cream");
    box(-W2 + 0.05, -H2 + 0.05, W2 - 0.05, -H2 + 0.075, 0, 0.05, "cream");
    box(-W2 + 0.05, -H2 + 0.075, -W2 + 0.075, H2 - 0.075, 0, 0.05, "cream");
    box(W2 - 0.075, -H2 + 0.075, W2 - 0.05, H2 - 0.075, 0, 0.05, "cream");
    for (const su of [-1, 1]) for (const sv of [-1, 1]) box(su * (W2 - 0.045) - 0.045, sv * (H2 - 0.045) - 0.045, su * (W2 - 0.045) + 0.045, sv * (H2 - 0.045) + 0.045, 0, 0.09, "brass", true);
    if (o.light) {
      // a brass picture light above: a bar on two arms, with a glow underneath
      const top = H2 + 0.1;
      box(-0.35, top, 0.35, top + 0.05, 0.22, 0.27, "brass", true);
      box(-0.02, H2, 0.02, top, 0, 0.07, "brass", true);
      const [gx, gy, gz] = at(0, top - 0.005, 0.2);
      this.addGeom(xf(T.box(), gx, gy, gz, 0.6, 0.012, 0.1, 0, rotY, 0), glowMat(), { worldUV: false, shadow: false });
    }
  };

  // ---------------------------------------------------------------- floor and furniture bits
  // A rug (flat, a few millimeters above the floor). turn: put the rug's long side along x instead of z.
  P.rugX = function (x0, z0, x1, z1, y, mat = "rugRed", turn = false) {
    const g = new THREE.PlaneGeometry(Math.abs(x1 - x0), Math.abs(z1 - z0));
    g.rotateX(-PI / 2);
    if (turn) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), 1 - uv.getX(i)); }
    g.translate((x0 + x1) / 2, y, (z0 + z1) / 2);
    this.addGeom(g, mat, { worldUV: false, shadow: false });
  };
  // A round inlay (the "medallion" texture) in a floor.
  P.medallionX = function (x, y, z, r, mat = "medallion") {
    const g = new THREE.CircleGeometry(r, 64);
    g.rotateX(-PI / 2);
    g.translate(x, y, z);
    this.addGeom(g, mat, { worldUV: false, shadow: false });
  };
  // A cushion on a bench (the bench is at (x, z), turned rotY, len long, standing on y).
  P.cushion = function (x, y, z, rotY, len, name = "velvet") {
    this.pg(xf(T.box(), x, y + 0.505, z, len - 0.3, 0.07, 0.4, 0, rotY, 0), name, { shadow: false });
  };
  // A plinth with a molded base and cap around an existing solid block (w wide, h high).
  P.pedestalTrim = function (x, y, z, w, h) {
    this.pb(x - w / 2 - 0.1, y, z - w / 2 - 0.1, x + w / 2 + 0.1, y + 0.12, z + w / 2 + 0.1, "stoneLt", { shadow: false });
    this.pb(x - w / 2 - 0.04, y + 0.12, z - w / 2 - 0.04, x + w / 2 + 0.04, y + 0.18, z + w / 2 + 0.04, "stone", { shadow: false });
    this.pb(x - w / 2 - 0.08, y + h - 0.1, z - w / 2 - 0.08, x + w / 2 + 0.08, y + h, z + w / 2 + 0.08, "stoneLt", { shadow: false });
  };

  // ---------------------------------------------------------------- building details
  // A pediment: a triangular gable on a portico, from the beam at y with the given half width and rise.
  P.pediment = function (cx, y, zBack, zFront, halfW, rise) {
    const shape = new THREE.Shape();
    shape.moveTo(-halfW, 0);
    shape.lineTo(halfW, 0);
    shape.lineTo(0, rise);
    shape.closePath();
    const g = new THREE.ExtrudeGeometry(shape, { depth: zFront - zBack, bevelEnabled: false });
    g.translate(cx, y, zBack);
    this.addGeom(g, "limestone", {});
    const ang = Math.atan2(rise, halfW), len = Math.hypot(halfW, rise);
    for (const sx of [-1, 1]) {
      this.pg(xf(T.box(), cx + sx * halfW / 2, y + rise / 2 + 0.08, zFront + 0.04, len + 0.3, 0.26, 0.26, 0, 0, -sx * ang), "stoneLt");
      this.pg(xf(T.box(), cx + sx * halfW / 2, y + rise / 2 - 0.1, zFront + 0.02, len, 0.14, 0.14, 0, 0, -sx * ang), "stone");
    }
    this.pb(cx - halfW - 0.2, y - 0.02, zBack, cx + halfW + 0.2, y + 0.18, zFront + 0.25, "stoneLt");
    this.roundWindow(cx, y + rise * 0.38, zFront + 0.006, 0.55);
  };
  // a round window facing +z
  P.roundWindow = function (cx, cy, z, r) {
    const d = new THREE.CircleGeometry(r, 24);
    d.translate(cx, cy, z);
    this.pg(d, "navy", { shadow: false });
    const rg = new THREE.RingGeometry(r, r + 0.1, 24);
    rg.translate(cx, cy, z + 0.005);
    this.pg(rg, "gold", { metal: true, shadow: false });
  };
  // Stepped cornice under a roof edge, running along x at z = c (the wall's outer face), facing side.
  P.cornice = function (axis, c, a0, a1, y, side, gaps = []) {
    this.band(axis, c, a0, a1, y - 0.42, y - 0.3, 0.1, side, "stoneLt", { gaps });
    this.band(axis, c, a0, a1, y - 0.3, y - 0.15, 0.2, side, "stone", { gaps });
    this.band(axis, c, a0, a1, y - 0.15, y, 0.3, side, "stoneLt", { gaps });
  };
  // Lintel and sill for a window set in a wall: matches World.window's arguments.
  P.windowTrim = function (axis, c, a0, a1, b0, b1, dir) {
    this.band(axis, c, a0 - 0.12, a1 + 0.12, b1, b1 + 0.1, 0.12, dir, "stoneLt");
    this.band(axis, c, a0 - 0.06, a1 + 0.06, b1 + 0.1, b1 + 0.22, 0.16, dir, "stone");
    this.band(axis, c, a0 - 0.1, a1 + 0.1, b0 - 0.1, b0 - 0.04, 0.14, dir, "stoneLt");
  };

  // ---------------------------------------------------------------- ponds and waterfalls
  // A small pond: flat discs of water (not solid, a few millimeters high), a ring of rocks, reeds and lily pads.
  P.pondX = function (x, z, r, y = 0, o = {}) {
    const rnd = rand(Math.floor(hash2(x, z) * 1e6) + 61);
    this.ring(x, y + 0.012, z, 0, r, "waterD", { seg: 36 });
    this.ring(x + r * 0.08, y + 0.015, z - r * 0.05, 0, r * 0.82, "pondG", { seg: 36 });
    this.ring(x - r * 0.15, y + 0.018, z + r * 0.1, 0, r * 0.4, "waterL", { seg: 24 });
    const n = Math.round(r * 3.2);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * PI * 2 + rnd() * 0.3, d = r * (0.98 + rnd() * 0.1);
      this.rockX(x + Math.cos(a) * d, y, z + Math.sin(a) * d, 0.28 + rnd() * 0.32, 0.5 + rnd() * 0.4);
    }
    for (let i = 0; i < 4; i++) { const a = rnd() * 6.28; this.reeds(x + Math.cos(a) * r * 0.82, z + Math.sin(a) * r * 0.82, y, 7, 0.45); }
    for (let i = 0; i < 6; i++) {
      const a = rnd() * 6.28, d = rnd() * r * 0.6;
      this.ring(x + Math.cos(a) * d, y + 0.021, z + Math.sin(a) * d, 0, 0.16 + rnd() * 0.1, "lily", { seg: 8 });
      if (i % 3 === 0) this.pg(xf(T.oct(), x + Math.cos(a) * d, y + 0.06, z + Math.sin(a) * d, 0.06, 0.05, 0.06), i % 2 ? "fPink" : "fWhite", { shadow: false });
    }
  };
  // A small waterfall down a wall whose face looks toward -x (the face is at x), from yTop to yBot, zc the middle, wide across z.
  // Streaks of water and foam, a foam pool at the bottom. Flat colors, nothing solid.
  P.waterfallX = function (x, zc, wide, yTop, yBot) {
    const rnd = rand(77), h = yTop - yBot;
    const n = Math.max(3, Math.round(wide / 0.28));
    for (let i = 0; i < n; i++) {
      const u = -wide / 2 + ((i + 0.5) / n) * wide, w = wide / n * (0.5 + rnd() * 0.45), top = yTop - rnd() * 0.25, bot = yBot + 0.05;
      this.pb(x - 0.07 - rnd() * 0.06, bot, zc + u - w / 2, x, top, zc + u + w / 2, i % 3 === 1 ? "foam" : "waterL", { shadow: false });
      if (i % 2 === 0) this.pb(x - 0.12, bot + h * (0.15 + rnd() * 0.4), zc + u - w * 0.4, x - 0.05, bot + h * (0.5 + rnd() * 0.3), zc + u + w * 0.4, "foam", { shadow: false });
    }
    // the lip at the top and the foam where it lands
    this.pb(x - 0.2, yTop - 0.12, zc - wide / 2 - 0.05, x, yTop + 0.02, zc + wide / 2 + 0.05, "waterL", { shadow: false });
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * PI + 0.15 * rnd(), d = 0.35 + rnd() * 0.6;
      this.ps(x - 0.35 - Math.sin(a) * d, yBot + 0.03, zc + Math.cos(a) * wide * 0.5 * (0.4 + rnd() * 0.6), 0.28 + rnd() * 0.2, 0.06, 0.28 + rnd() * 0.2, "foam", { w: 8, h: 4, shadow: false });
    }
  };
  // Two posts with a backing board behind where a sign goes: (x, y, z) is on the ground in front of the board, the sign
  // faces rotY (0 = +z). The board's middle is at height y + 0.95 + h / 2.
  P.signPost = function (x, y, z, w, h, rotY = 0, name = "woodDk") {
    const cs = Math.cos(rotY), sn = Math.sin(rotY), bx = x - sn * 0.03, bz = z - cs * 0.03;
    for (const sx of [-1, 1]) this.pc(bx + cs * sx * (w / 2 - 0.05), y, bz - sn * sx * (w / 2 - 0.05), 0.04, 1.0 + h, name, { seg: 6 });
    this.pg(xf(T.box(), bx, y + 0.95 + h / 2, bz, w + 0.12, h + 0.12, 0.05, 0, rotY, 0), name, { shadow: false });
    this.pg(xf(T.box(), bx, y + 1.0 + h + 0.06, bz, w + 0.2, 0.06, 0.1, 0, rotY, 0), name, { shadow: false });
  };

  // ---------------------------------------------------------------- practice room posters
  // Four little teaching posters drawn on one canvas, so they all cost a single draw call.
  let pSheet = null;
  function posterSheet() {
    if (pSheet) return pSheet;
    const cw = 384, ch = 512, c = document.createElement("canvas");
    c.width = cw * 4;
    c.height = ch;
    const x = c.getContext("2d");
    const font = (px, bold = true) => { x.font = `${bold ? "700" : "400"} ${px}px Arial, Helvetica, sans-serif`; };
    const wrap = (text, cx, y, maxW, lh) => {
      const words = text.split(" ");
      let line = "";
      for (const w of words) {
        const t = line ? line + " " + w : w;
        if (x.measureText(t).width > maxW && line) { x.fillText(line, cx, y); y += lh; line = w; } else line = t;
      }
      x.fillText(line, cx, y);
    };
    const cell = (i, bg, fg, head, body, draw) => {
      x.save();
      x.translate(i * cw, 0);
      x.beginPath();
      x.rect(0, 0, cw, ch);
      x.clip();
      x.fillStyle = bg;
      x.fillRect(0, 0, cw, ch);
      x.strokeStyle = fg;
      x.lineWidth = 6;
      x.strokeRect(14, 14, cw - 28, ch - 28);
      x.fillStyle = fg;
      x.textAlign = "center";
      font(46);
      wrap(head, cw / 2, 84, cw - 70, 50);
      draw();
      x.fillStyle = fg;
      font(27, false);
      wrap(body, cw / 2, 400, cw - 80, 32);
      x.restore();
    };
    // 1: ramp slope
    cell(0, "#16324f", "#ffffff", "RAMP SLOPE", "1:12 means 1 inch of rise for every 12 inches of run.", () => {
      x.fillStyle = "#f2c230";
      x.beginPath(); x.moveTo(60, 330); x.lineTo(330, 330); x.lineTo(330, 250); x.closePath(); x.fill();
      x.strokeStyle = "#ffffff"; x.lineWidth = 4;
      x.beginPath(); x.moveTo(345, 250); x.lineTo(345, 330); x.moveTo(60, 345); x.lineTo(330, 345); x.stroke();
      x.fillStyle = "#ffffff"; font(26); x.textAlign = "center";
      x.fillText("run", 195, 372); x.fillText("rise", 296, 258);
    });
    // 2: door width
    cell(1, "#1f5d4a", "#ffffff", "DOOR WIDTH", "A door needs at least 32 inches of clear width.", () => {
      x.fillStyle = "#ffffff";
      x.fillRect(80, 170, 26, 180); x.fillRect(278, 170, 26, 180); x.fillRect(80, 150, 224, 24);
      x.fillStyle = "#143d31"; x.fillRect(106, 174, 172, 176);
      x.strokeStyle = "#f2c230"; x.lineWidth = 5;
      x.beginPath(); x.moveTo(112, 260); x.lineTo(272, 260); x.moveTo(124, 248); x.lineTo(112, 260); x.lineTo(124, 272); x.moveTo(260, 248); x.lineTo(272, 260); x.lineTo(260, 272); x.stroke();
      x.fillStyle = "#f2c230"; font(36); x.fillText("32 in", 192, 318);
    });
    // 3: contrast
    cell(2, "#f4f1ea", "#1d2430", "CONTRAST", "Dark on light, or light on dark. Strong contrast helps everyone read.", () => {
      x.fillStyle = "#111111"; x.fillRect(60, 150, 132, 190);
      x.fillStyle = "#ffffff"; x.fillRect(192, 150, 132, 190);
      x.strokeStyle = "#1d2430"; x.lineWidth = 3; x.strokeRect(60, 150, 264, 190);
      font(90); x.fillStyle = "#ffffff"; x.fillText("Aa", 126, 276);
      x.fillStyle = "#111111"; x.fillText("Aa", 258, 276);
      for (let i = 0; i < 6; i++) { x.fillStyle = i % 2 ? "#111111" : "#f2c230"; x.fillRect(60 + i * 44, 346, 44, 18); }
    });
    // 4: reach range
    cell(3, "#6e2b3a", "#ffffff", "REACH RANGE", "Buttons and handles belong between 15 and 48 inches high.", () => {
      x.fillStyle = "#ffffff";
      x.beginPath(); x.arc(150, 168, 24, 0, Math.PI * 2); x.fill();
      x.fillRect(138, 196, 24, 90); x.fillRect(138, 286, 10, 64); x.fillRect(152, 286, 10, 64);
      x.fillRect(86, 210, 128, 12);
      x.strokeStyle = "#f2c230"; x.lineWidth = 4;
      x.beginPath(); x.moveTo(250, 200); x.lineTo(320, 200); x.moveTo(250, 340); x.lineTo(320, 340); x.moveTo(285, 205); x.lineTo(285, 335); x.stroke();
      x.fillStyle = "#f2c230"; font(30); x.fillText("48", 296, 192); x.fillText("15", 296, 366);
    });
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    tex.userData.size = 1;
    pSheet = { tex, mat: new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }), n: 4 };
    return pSheet;
  }
  // A framed poster (i = 0..3) with its middle at (x, y, z) on a wall; rotY as for paintings. 0.9 m wide, 1.2 m high.
  P.posterX = function (x, y, z, rotY, i, w = 0.9, h = 1.2) {
    const sh = posterSheet(), cs = Math.cos(rotY), sn = Math.sin(rotY);
    const at = (u, v, n) => [x + cs * u + sn * n, y + v, z - sn * u + cs * n];
    const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, (i + uv.getX(k)) / sh.n, uv.getY(k));
    g.rotateY(rotY);
    const [px, py, pz] = at(0, 0, 0.018);
    g.translate(px, py, pz);
    this.addGeom(g, sh.mat, { worldUV: false, shadow: false });
    const e = 0.025, W2 = w / 2 + e, H2 = h / 2 + e;
    const box = (u0, v0, u1, v1) => {
      const [cx, cy, cz] = at((u0 + u1) / 2, (v0 + v1) / 2, 0.01);
      this.pg(xf(T.box(), cx, cy, cz, u1 - u0, v1 - v0, 0.02, 0, rotY, 0), "blackSoft", { shadow: false });
    };
    box(-W2, H2 - e, W2, H2); box(-W2, -H2, W2, -H2 + e); box(-W2, -H2 + e, -W2 + e, H2 - e); box(W2 - e, -H2 + e, W2, H2 - e);
  };
  // A wall clock facing +z (rotY 0): a white face, a dark rim and two hands.
  P.clockX = function (x, y, z, r = 0.22) {
    this.pc(x, y, z, r + 0.025, 0.03, "blackSoft", { seg: 20, rx: PI / 2 });
    this.pc(x, y, z + 0.03, r, 0.004, "white", { seg: 20, rx: PI / 2, shadow: false });
    this.pb(x - 0.008, y, z + 0.034, x + 0.008, y + r * 0.7, z + 0.04, "black", { shadow: false });
    this.pb(x, y - 0.008, z + 0.034, x + r * 0.55, y + 0.008, z + 0.04, "black", { shadow: false });
  };

  // ---------------------------------------------------------------- done: the rest lives below
  AI.decor = { rand, hash2, xf, paint, mergeG, tpl, T };
})();
