"use strict";
/*
  People.
  AI.buildPerson(opts) makes one stylized, friendly character out of simple shapes: a slightly
  large head with a warm face, clothes with details, and things that say who they are (an apron,
  a bike helmet, a straw hat, a backpack, a parcel, a stroller, a cane...). Everything is built from
  primitives in code; there are no pictures or models to load.

  Cheap by design:
  - All people share ONE material. Colour comes from a tiny palette texture (a row per colour, and
    a few darker-to-lighter shades along the row for soft shading), so every person that stands
    still is merged into a single draw call for the whole place.
  - A person is made of three merged pieces (body, head, eyes), so a person that moves
    (named, or one of the few "hero" people near the start) costs 3 draw calls, not 60.
  - A person is about 1,200 to 1,800 triangles; the ones with a bike, stroller or rollator, up to about 2,300.

  Options (all optional): skin, shirt, pants, hair (hex colours); kind ("casual", "student", "elder",
  "kid", "apron", "barista", "cyclist", "gardener", "courier", "stroller", "docent", "guard",
  "coffee", "friend", "agent"); seed (any string or number, picks the look); age ("kid", "adult",
  "elder"); aid ("cane", "rollator", "bag", "none") for elders; hat, hairStyle, glasses, beard.
  The person stands at the origin facing +z, feet on y = 0.
*/
(function () {
  const AI = window.AI;
  const PI = Math.PI;

  // ------------------------------------------------------------------ small helpers
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, v) => {
    const t = clamp((v - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
  function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }
  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function rgb(hex) {
    let h = String(hex || "#808080").replace("#", "");
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    const n = parseInt(h, 16) || 0;
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const to2 = (v) => (clamp(Math.round(v), 0, 255) | 0).toString(16).padStart(2, "0");
  const fromRgb = (c) => "#" + to2(c[0]) + to2(c[1]) + to2(c[2]);
  // Round a colour so that near-identical colours share one palette row.
  function quant(hex) {
    const c = rgb(hex);
    return fromRgb(c.map((v) => Math.round(v / 6) * 6));
  }
  function mix(a, b, t) {
    const x = rgb(a), y = rgb(b);
    return fromRgb([lerp(x[0], y[0], t), lerp(x[1], y[1], t), lerp(x[2], y[2], t)]);
  }
  // f < 1 makes a colour darker (a little cooler and richer, like a shadow), f > 1 lighter.
  function shade(hex, f) {
    const c = rgb(hex);
    if (f >= 1) {
      const t = (f - 1) * 1.8;
      return fromRgb(c.map((v) => v + (255 - v) * t));
    }
    return fromRgb([c[0] * Math.pow(f, 0.84), c[1] * Math.pow(f, 1.0), c[2] * Math.pow(f, 1.18)]);
  }
  const pick = (r, list) => list[Math.floor(r() * list.length) % list.length];
  function pickW(r, list, weights) {
    let t = 0;
    for (const w of weights) t += w;
    let v = r() * t;
    for (let i = 0; i < list.length; i++) {
      v -= weights[i];
      if (v <= 0) return list[i];
    }
    return list[list.length - 1];
  }

  // ------------------------------------------------------------------ the one shared material
  // A small canvas, one row per colour, PW shades across each row. A vertex picks its colour and
  // shade through its UV. It is a plain textured standard material, so the graphics card needs no
  // new shader for it.
  const PW = 16, PH = 1024, FLO = 0.5, FHI = 1.14;
  let pal = null;
  function palette() {
    if (pal) return pal;
    const canvas = document.createElement("canvas");
    canvas.width = PW;
    canvas.height = PH;
    const ctx = canvas.getContext("2d");
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.generateMipmaps = false;
    tex.minFilter = tex.magFilter = THREE.LinearFilter;
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.userData.size = 1; // shared between places: World.dispose leaves it alone
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.82, metalness: 0 });
    pal = { canvas, ctx, tex, mat, rows: new Map(), n: 0 };
    return pal;
  }
  function rowOf(hex) {
    const p = palette();
    hex = quant(hex);
    let r = p.rows.get(hex);
    if (r !== undefined) return r;
    if (p.n >= PH) {
      // out of rows (not expected): borrow the closest colour already there
      const c = rgb(hex);
      let best = 0, bd = Infinity;
      for (const [k, row] of p.rows) {
        const d = rgb(k).reduce((t, v, i) => t + (v - c[i]) * (v - c[i]), 0);
        if (d < bd) { bd = d; best = row; }
      }
      return best;
    }
    r = p.n++;
    p.rows.set(hex, r);
    for (let k = 0; k < PW; k++) {
      p.ctx.fillStyle = shade(hex, FLO + ((FHI - FLO) * k) / (PW - 1));
      p.ctx.fillRect(k, r, 1, 1);
    }
    p.tex.needsUpdate = true;
    return r;
  }
  const uOf = (f) => (0.5 + clamp((f - FLO) / (FHI - FLO), 0, 1) * (PW - 1)) / PW;

  // ------------------------------------------------------------------ colours to pick from
  const SKIN = ["#f6d6c0", "#eebf99", "#d9a074", "#c0865a", "#a06840", "#7d4d30", "#5e3a28"];
  const SKIN_W = [2, 3, 3, 3, 3, 2.4, 2];
  const HAIRC = {
    black: "#1d1713", dark: "#34241a", brown: "#5a3b26", chestnut: "#7a4b2b", auburn: "#8c3f23",
    ginger: "#b8571f", blond: "#d3ab5f", pale: "#e6d6a6", grey: "#a8a5a0", white: "#e9e7e2",
  };
  const EYEC = ["#4a2c1a", "#3b2a20", "#5d3a1e", "#2f5170", "#35603f", "#6b4a22"];
  const SHIRTS = ["#d9534f", "#e8913a", "#e6c24a", "#6bb26f", "#2f9e8f", "#4f8ad6", "#6a63c9", "#b05fb0", "#e87a9a", "#c0504a", "#3c7fb0", "#3c4a63"];
  const PANTS = ["#2f3b52", "#3f5f8a", "#454545", "#5a4636", "#6e6a4e", "#8b7d66", "#2a2f38", "#6a3d3d"];
  const SHOES = ["#f2efe9", "#2b2b2e", "#5c4332", "#c9453a", "#3e6bb0", "#e8e0d0"];
  const WOOD = "#8a5b34";
  const METAL = "#a8b0b8";
  const INK = "#2a2420";

  // ------------------------------------------------------------------ builder
  // Collects pieces (position, normal, uv) into three buckets that become three meshes.
  const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _nm = new THREE.Matrix3();
  const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _m = new THREE.Matrix4();
  const _p = new THREE.Vector3(), _s = new THREE.Vector3(), _y = new THREE.Vector3(0, 1, 0), _d = new THREE.Vector3();
  const IDENT = new THREE.Matrix4();

  class Build {
    constructor() {
      this.parts = { body: [], head: [], eyes: [] };
      this.region = "body";
      this.off = new THREE.Vector3();
      this.tris = 0;
    }
    // A matrix from position, Euler rotation (YXZ) and scale, shifted by the current offset.
    X(px, py, pz, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
      _p.set(px + this.off.x, py + this.off.y, pz + this.off.z);
      _e.set(rx, ry, rz, "YXZ");
      _q.setFromEuler(_e);
      _s.set(sx, sy, sz);
      return _m.compose(_p, _q, _s);
    }
    put(geo, hex, m, lo = 0.84, hi = 1.0, post) {
      const pa = geo.attributes.position, na = geo.attributes.normal, n = pa.count;
      const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2);
      _nm.getNormalMatrix(m);
      let y0 = Infinity, y1 = -Infinity;
      for (let i = 0; i < n; i++) {
        _v.fromBufferAttribute(pa, i).applyMatrix4(m);
        _n.fromBufferAttribute(na, i).applyMatrix3(_nm).normalize();
        if (post) post(_v, _n);
        P[i * 3] = _v.x; P[i * 3 + 1] = _v.y; P[i * 3 + 2] = _v.z;
        N[i * 3] = _n.x; N[i * 3 + 1] = _n.y; N[i * 3 + 2] = _n.z;
        if (_v.y < y0) y0 = _v.y;
        if (_v.y > y1) y1 = _v.y;
      }
      const v = 1 - (rowOf(hex) + 0.5) / PH;
      const span = y1 - y0;
      for (let i = 0; i < n; i++) {
        const t = span > 1e-6 ? (P[i * 3 + 1] - y0) / span : 1;
        U[i * 2] = uOf(lo + (hi - lo) * t);
        U[i * 2 + 1] = v;
      }
      let I = geo.index ? geo.index.array : null;
      if (!I) {
        I = new Uint16Array(n);
        for (let i = 0; i < n; i++) I[i] = i;
      }
      this.parts[this.region].push({ P, N, U, I, n });
      this.tris += I.length / 3;
    }
    // Sphere / ellipsoid.
    ball(hex, px, py, pz, rx, ry = rx, rz = rx, o = {}) {
      this.put(sphereG(o.w || 8, o.h || 6), hex, this.X(px, py, pz, o.rx || 0, o.ry || 0, o.rz || 0, rx, ry, rz), o.lo ?? 0.84, o.hi ?? 1.0);
    }
    // A limb: a tapered capsule from point a to point b.
    tube(hex, a, b, r0, r1 = r0, o = {}) {
      _d.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      const L = _d.length();
      if (L < 1e-5) return;
      _d.multiplyScalar(1 / L);
      _q.setFromUnitVectors(_y, _d);
      _p.set(a[0] + this.off.x, a[1] + this.off.y, a[2] + this.off.z);
      _s.set(o.sx || 1, 1, o.sz || 1);
      _m.compose(_p, _q, _s);
      const g = capsuleG(r0, r1, L, o.radial || Q.radial, o.cap ?? Q.cap, o.flat);
      this.put(g, hex, _m, o.lo ?? 0.84, o.hi ?? 1.0);
      g.dispose();
    }
    // A plain box (hard edges), or a softly rounded pillow.
    box(hex, px, py, pz, w, h, d, o = {}) {
      this.put(boxG(), hex, this.X(px, py, pz, o.rx || 0, o.ry || 0, o.rz || 0, w, h, d), o.lo ?? 0.86, o.hi ?? 1.0);
    }
    pillow(hex, px, py, pz, w, h, d, o = {}) {
      this.put(pillowG(o.r ?? 0.3), hex, this.X(px, py, pz, o.rx || 0, o.ry || 0, o.rz || 0, w, h, d), o.lo ?? 0.82, o.hi ?? 1.02);
    }
    // A cylinder along y (radius r), optionally with a different top radius.
    cyl(hex, px, py, pz, r, h, o = {}) {
      this.put(cylG(o.top ?? 1, o.radial || 10, o.open), hex, this.X(px, py, pz, o.rx || 0, o.ry || 0, o.rz || 0, r, h, o.rz2 ?? r), o.lo ?? 0.84, o.hi ?? 1.0);
    }
    lathe(hex, pts, o = {}) {
      const g = new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), o.seg || 12, o.phi0 || 0, o.phiLen || PI * 2);
      this.put(g, hex, this.X(o.x || 0, o.y || 0, o.z || 0, 0, o.ry || 0, 0, o.sx ?? 1, o.sy ?? 1, o.sz ?? 1), o.lo ?? 0.8, o.hi ?? 1.02);
      g.dispose();
    }
  }

  // Shared quality knobs (lower these to make people cheaper).
  const Q = { radial: 6, cap: 1 };

  // Cached source shapes (never changed; each use copies them through a matrix).
  const gcache = {};
  function sphereG(w, h) {
    const k = "s" + w + "x" + h;
    return gcache[k] || (gcache[k] = new THREE.SphereGeometry(1, w, h));
  }
  function boxG() {
    return gcache.box || (gcache.box = new THREE.BoxGeometry(1, 1, 1));
  }
  function cylG(top, radial, open) {
    const k = "c" + top + "," + radial + (open ? "o" : "");
    return gcache[k] || (gcache[k] = new THREE.CylinderGeometry(top, 1, 1, radial, 1, !!open));
  }
  // A box with its edges and corners rounded off and smooth shading (pillow-like). Unit size.
  function pillowG(r) {
    const k = "p" + r;
    if (gcache[k]) return gcache[k];
    const g = new THREE.BoxGeometry(1, 1, 1, 2, 2, 2);
    const p = g.attributes.position, n = g.attributes.normal;
    const inner = 0.5 - r, v = new THREE.Vector3(), c = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      c.set(clamp(v.x, -inner, inner), clamp(v.y, -inner, inner), clamp(v.z, -inner, inner));
      v.sub(c);
      const len = v.length();
      if (len > 1e-6) {
        v.multiplyScalar(1 / len);
        n.setXYZ(i, v.x, v.y, v.z);
        v.multiplyScalar(r).add(c);
        p.setXYZ(i, v.x, v.y, v.z);
      }
    }
    return (gcache[k] = g);
  }
  // A capsule along +y from 0 to len: radius r0 at the bottom, r1 at the top, round ends.
  function capsuleG(r0, r1, len, radial, cap, flat) {
    const pts = [];
    if (flat === "bottom" || flat === "both") pts.push(new THREE.Vector2(0, 0), new THREE.Vector2(r0, 0));
    else {
      for (let k = 0; k <= cap; k++) {
        const a = -PI / 2 + (k * (PI / 2)) / cap;
        pts.push(new THREE.Vector2(Math.max(0, r0 * Math.cos(a)), r0 * Math.sin(a)));
      }
    }
    if (flat === "top" || flat === "both") pts.push(new THREE.Vector2(r1, len), new THREE.Vector2(0, len));
    else {
      for (let k = 1; k <= cap; k++) {
        const a = (k * (PI / 2)) / cap;
        pts.push(new THREE.Vector2(Math.max(0, r1 * Math.cos(a)), len + r1 * Math.sin(a)));
      }
    }
    return new THREE.LatheGeometry(pts, radial);
  }
  // A flat disc (z = 0, a little domed if bulge > 0) with `rings` rings of `segs` points.
  function discG(segs, rings, bulge) {
    const k = "d" + segs + "," + rings + "," + bulge;
    if (gcache[k]) return gcache[k];
    const pos = [0, 0, bulge], idx = [];
    for (let j = 1; j <= rings; j++) {
      const r = j / rings;
      for (let i = 0; i < segs; i++) {
        const a = (i / segs) * PI * 2;
        pos.push(Math.cos(a) * r, Math.sin(a) * r, bulge * (1 - r * r));
      }
    }
    for (let i = 0; i < segs; i++) idx.push(0, 1 + i, 1 + ((i + 1) % segs));
    for (let j = 1; j < rings; j++) {
      const a0 = 1 + (j - 1) * segs, a1 = 1 + j * segs;
      for (let i = 0; i < segs; i++) {
        const i2 = (i + 1) % segs;
        idx.push(a0 + i, a1 + i, a1 + i2, a0 + i, a1 + i2, a0 + i2);
      }
    }
    return (gcache[k] = flatGeo(pos, idx));
  }
  // A band between an upper and a lower curve, sampled at xs (z = 0).
  function bandG(xs, ups, los) {
    const pos = [], idx = [];
    for (let i = 0; i < xs.length; i++) pos.push(xs[i], ups[i], 0, xs[i], los[i], 0);
    for (let i = 0; i < xs.length - 1; i++) {
      const a = i * 2, b = a + 1, c = a + 3, d = a + 2;
      idx.push(a, b, c, a, c, d);
    }
    return flatGeo(pos, idx);
  }
  function flatGeo(pos, idx) {
    const g = new THREE.BufferGeometry();
    const n = pos.length / 3;
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    const nor = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) nor[i * 3 + 2] = 1;
    g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
    g.setIndex(idx);
    return g;
  }

  // ------------------------------------------------------------------ the head
  // The head is a rounded, slightly wide ball with a narrower jaw. surf() finds the face surface
  // at any (x, y) so the eyes, brows and mouth can lie right on it.
  function jawK(h, oy) {
    return 1 - h.jaw * Math.pow(Math.max(0, -oy), 1.25);
  }
  function headGeo(h) {
    const g = new THREE.SphereGeometry(1, 12, 8);
    const p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = jawK(h, y);
      p.setXYZ(i, x * h.R * h.rx * k, y * h.R * h.ry, z * h.R * h.rz * k);
      _n.set(x / (h.rx * k), y / h.ry, z / (h.rz * k)).normalize();
      n.setXYZ(i, _n.x, _n.y, _n.z);
    }
    return g;
  }
  const SURF = { z: 0, nx: 0, ny: 0, nz: 1 };
  function surf(h, x, y) {
    let oy = y / (h.R * h.ry);
    oy = clamp(oy, -0.97, 0.97);
    const k = jawK(h, oy);
    let ox = x / (h.R * h.rx * k);
    ox = clamp(ox, -0.97, 0.97);
    const t = Math.max(0.02, 1 - ox * ox - oy * oy), oz = Math.sqrt(t);
    SURF.z = oz * h.R * h.rz * k;
    _n.set(ox / h.rx, oy / h.ry, oz / h.rz).normalize();
    SURF.nx = _n.x; SURF.ny = _n.y; SURF.nz = _n.z;
    return SURF;
  }
  // Lay a flat piece (built in the XY plane) onto the face at (cx, cy), `lift` metres off the skin.
  // `dome` can add a rounded bump (used by the eyes) around (bx, by).
  function decal(B, h, geo, hex, m, cx, cy, lift, lo = 0.9, hi = 1.0, dome) {
    B.put(geo, hex, m, lo, hi, (v, n) => {
      const X = v.x + cx, Y = v.y + cy;
      surf(h, X, Y);
      let z = SURF.z + lift + v.z;
      if (dome) {
        const dx = (X - dome.x) / dome.rx, dy = (Y - dome.y) / dome.ry, d2 = dx * dx + dy * dy;
        if (d2 < 1) z += dome.h * (1 - d2);
      }
      v.set(X, Y + 0, z);
      n.set(SURF.nx, SURF.ny, SURF.nz);
      v.x += B.off.x; v.y += B.off.y; v.z += B.off.z;
    });
  }
  const S2 = (sx, sy, sz = 1, rz = 0, tx = 0, ty = 0) => _m.compose(_p.set(tx, ty, 0), _q.setFromEuler(_e.set(0, 0, rz)), _s.set(sx, sy, sz));

  // ------------------------------------------------------------------ hair and hats
  // A hair shell: the top of a sphere, with the front cut back to a hairline, so the forehead,
  // brows and eyes stay clear. hl(x) is the hairline height (in head radii) across the face.
  function shellGeo(thetaLen, hl, o = {}) {
    const g = new THREE.SphereGeometry(1, o.w || 11, o.h || 6, 0, PI * 2, 0, thetaLen);
    const p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const th = Math.acos(clamp(y, -1, 1));
      // pull the rim in so it meets the head instead of floating off it
      const shrink = 1 - (o.rim ?? 0.06) * smooth(thetaLen * 0.72, thetaLen, th);
      if (hl && z > -0.1) {
        const w = smooth(-0.1, 0.35, z);
        const ny = Math.max(y, hl(x, z));
        const yy = lerp(y, ny, w);
        if (yy !== y) {
          const r2 = Math.max(0.0001, 1 - yy * yy), r = Math.sqrt(r2 / Math.max(0.0001, x * x + z * z));
          x *= r; z *= r; y = yy;
        }
      }
      if (o.top != null) {
        // keep only a band around the head (a balding crown): flatten the top down
        const ty = o.top(x, z);
        if (y > ty) {
          const r2 = Math.max(0.0001, 1 - ty * ty), r = Math.sqrt(r2 / Math.max(0.0001, x * x + z * z));
          x *= r; z *= r; y = ty;
        }
      }
      p.setXYZ(i, x * shrink, y * shrink, z * shrink);
      _n.set(x, y, z).normalize();
      n.setXYZ(i, _n.x, _n.y, _n.z);
    }
    return g;
  }
  const HL = {
    short: (x) => 0.6 - 0.7 * smooth(0.55, 0.98, Math.abs(x)),
    fringe: (x) => 0.34 - 0.3 * smooth(0.6, 1, Math.abs(x)),
    side: (x) => 0.2 + 0.4 * smooth(-0.9, 0.9, x) - 0.5 * smooth(0.65, 1, Math.abs(x)),
    high: (x) => 0.7 - 0.5 * smooth(0.5, 0.95, Math.abs(x)),
    back: (x) => 0.78 - 0.55 * smooth(0.5, 0.95, Math.abs(x)),
  };

  function buildHair(B, L, h) {
    const R = h.R, col = L.hair, st = L.hairStyle, hy = h.cy;
    B.region = "head";
    B.off.set(0, hy, 0);
    const sc = (f) => B.X(0, 0, 0, 0, 0, 0, R * h.rx * f, R * h.ry * f, R * h.rz * f);
    const dk = shade(col, 0.74);
    const shell = (len, hl, f, o, lo = 0.74, hi = 1.12) => {
      const g = shellGeo(len, hl, o);
      B.put(g, col, sc(f), lo, hi);
      g.dispose();
    };
    switch (st) {
      case "bald":
        break;
      case "ring": // balding: hair around the sides and back only
        shell(PI * 0.66, HL.back, 1.045, { top: (x, z) => 0.22 + 0.25 * (z > 0 ? 1 : 0) }, 0.8, 1.0);
        break;
      case "short":
        shell(PI * 0.64, HL.short, 1.06, {}, 0.7, 1.15);
        B.ball(col, 0.12 * R, 0.82 * R, 0.62 * R, 0.4 * R, 0.2 * R, 0.3 * R, { rz: -0.4, w: 6, h: 4, lo: 0.9, hi: 1.1 });
        break;
      case "side": // swept to one side
        shell(PI * 0.64, HL.side, 1.065, {}, 0.7, 1.15);
        B.ball(col, -0.28 * R, 0.78 * R, 0.62 * R, 0.55 * R, 0.24 * R, 0.34 * R, { rz: 0.28, w: 6, h: 4, lo: 0.9, hi: 1.1 });
        break;
      case "fringe": // bangs
        shell(PI * 0.66, HL.fringe, 1.07, {}, 0.7, 1.12);
        break;
      case "bun":
        shell(PI * 0.64, HL.high, 1.06, {}, 0.7, 1.12);
        B.ball(col, 0, 1.0 * R, -0.5 * R, 0.4 * R, 0.4 * R, 0.4 * R, { w: 8, h: 6, lo: 0.8, hi: 1.12 });
        B.cyl(dk, 0, 0.88 * R, -0.51 * R, 0.43 * R, 0.14 * R, { open: true, radial: 8, rx: 0.1 });
        break;
      case "pony":
        shell(PI * 0.64, HL.high, 1.06, {}, 0.7, 1.12);
        B.tube(col, [0, 0.35 * R, -1.02 * R], [0, -0.95 * R, -1.18 * R], 0.3 * R, 0.2 * R, { radial: 7, cap: 1, lo: 0.7, hi: 1.1 });
        B.ball(L.accent, 0, 0.38 * R, -1.04 * R, 0.2 * R, 0.14 * R, 0.2 * R, { w: 6, h: 4 });
        break;
      case "long":
        shell(PI * 0.7, HL.side, 1.07, {}, 0.7, 1.12);
        B.tube(col, [0, 0.15 * R, -0.62 * R], [0, -2.3 * R, -0.9 * R], 0.82 * R, 0.7 * R, { radial: 8, cap: 1, sz: 0.55, lo: 0.7, hi: 1.05 });
        for (const sd of [-1, 1]) B.tube(col, [sd * 0.97 * R, 0.1 * R, 0.0], [sd * 1.02 * R, -1.9 * R, 0.12 * R], 0.3 * R, 0.24 * R, { radial: 7, cap: 1, lo: 0.7, hi: 1.05 });
        break;
      case "bob":
        shell(PI * 0.72, HL.side, 1.08, {}, 0.7, 1.12);
        B.tube(col, [0, 0.0, -0.62 * R], [0, -1.15 * R, -0.85 * R], 0.85 * R, 0.78 * R, { radial: 8, cap: 1, sz: 0.62, lo: 0.7, hi: 1.05 });
        for (const sd of [-1, 1]) B.tube(col, [sd * 0.98 * R, 0.1 * R, 0.05 * R], [sd * 1.0 * R, -0.85 * R, 0.1 * R], 0.3 * R, 0.28 * R, { radial: 7, cap: 1, lo: 0.7, hi: 1.05 });
        break;
      case "curly": // a soft, big, bumpy cloud
      case "afro": {
        const big = st === "afro" ? 1.32 : 1.2;
        const g = new THREE.SphereGeometry(1, 12, 8, 0, PI * 2, 0, PI * 0.74);
        const p = g.attributes.position, n = g.attributes.normal;
        for (let i = 0; i < p.count; i++) {
          let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
          // clear the face
          if (z > -0.1) {
            const w = smooth(-0.1, 0.35, z), ny = Math.max(y, 0.5 - 0.45 * smooth(0.55, 1, Math.abs(x)));
            const yy = lerp(y, ny, w), r = Math.sqrt(Math.max(0.0001, 1 - yy * yy) / Math.max(0.0001, x * x + z * z));
            if (yy !== y) { x *= r; z *= r; y = yy; }
          }
          const bump = 1 + 0.06 * Math.cos(x * 8) * Math.sin(y * 9 + 0.6) * Math.cos(z * 8);
          const th = Math.acos(clamp(y, -1, 1)), shrink = 1 - 0.1 * smooth(PI * 0.5, PI * 0.74, th);
          p.setXYZ(i, x * bump * shrink, y * bump * shrink, z * bump * shrink);
          _n.set(x, y, z).normalize();
          n.setXYZ(i, _n.x, _n.y, _n.z);
        }
        B.put(g, col, B.X(0, 0.03 * R, -0.06 * R, 0, 0, 0, R * h.rx * big, R * h.ry * big * 0.96, R * h.rz * big), 0.68, 1.14);
        g.dispose();
        break;
      }
      case "pigtails":
        shell(PI * 0.64, HL.fringe, 1.06, {}, 0.7, 1.12);
        for (const sd of [-1, 1]) {
          B.tube(col, [sd * 0.98 * R, 0.25 * R, -0.25 * R], [sd * 1.28 * R, -0.9 * R, -0.1 * R], 0.28 * R, 0.2 * R, { radial: 7, cap: 1, lo: 0.7, hi: 1.1 });
          B.ball(L.accent, sd * 1.05 * R, 0.3 * R, -0.22 * R, 0.17 * R, 0.17 * R, 0.17 * R, { w: 6, h: 4 });
        }
        break;
      case "buzz":
        shell(PI * 0.6, HL.high, 1.03, {}, 0.78, 1.04);
        break;
      default:
        shell(PI * 0.64, HL.short, 1.06);
    }
  }

  function buildHat(B, L, h) {
    const R = h.R, hy = h.cy, t = L.hat, c = L.hatCol;
    if (!t || t === "none") return;
    B.region = "head";
    B.off.set(0, hy, 0);
    const sc = (f, ty = 0, tz = 0, rx = 0) => B.X(0, ty * R, tz * R, rx, 0, 0, R * h.rx * f, R * h.ry * f, R * h.rz * f);
    const dk = shade(c, 0.78);
    if (t === "cap" || t === "peaked") {
      const g = shellGeo(PI * 0.54, (x) => (t === "peaked" ? 0.34 : 0.28), { rim: 0.0, h: 8 });
      B.put(g, c, sc(t === "peaked" ? 1.1 : 1.085, 0.04, 0.0), 0.72, 1.12);
      g.dispose();
      // band, brim and button
      B.cyl(dk, 0, 0.3 * R, 0, 1.08 * R * h.rx, 0.12 * R, { open: true, radial: 12, rz2: 1.08 * R * h.rz, lo: 0.8, hi: 1.0 });
      B.ball(dk, 0, 1.12 * R, 0, 0.1 * R, 0.07 * R, 0.1 * R, { w: 6, h: 4 });
      const bw = t === "peaked" ? 0.8 : 0.78;
      B.ball(dk, 0, 0.3 * R, 1.0 * R, bw * R, 0.065 * R, 0.62 * R, { rx: -0.14, w: 10, h: 4, lo: 0.8, hi: 1.0 });
      if (t === "peaked") {
        B.ball("#e5c04a", 0, 0.62 * R, 1.08 * R, 0.17 * R, 0.17 * R, 0.05 * R, { w: 8, h: 4 });
      }
    } else if (t === "straw") {
      const g = shellGeo(PI * 0.5, null, { rim: 0.0, h: 7 });
      B.put(g, c, sc(1.12, 0.05, 0, 0), 0.76, 1.12);
      g.dispose();
      const brim = [[0, 0], [1.0, 0], [1.55, 0.03], [2.15, -0.1], [2.25, -0.16], [2.22, -0.13], [1.5, -0.04], [0.95, -0.03], [0, -0.03]];
      B.lathe(c, brim.map((p) => [p[0] * R, p[1] * R]), { seg: 12, y: 0.36 * R, sx: 1, sz: 1, lo: 0.78, hi: 1.1 });
      B.cyl(L.hatBand, 0, 0.45 * R, 0, 1.14 * R * h.rx, 0.2 * R, { open: true, radial: 12, rz2: 1.14 * R * h.rz });
    } else if (t === "helmet") {
      const g = shellGeo(PI * 0.58, (x) => 0.36, { rim: 0.02, h: 6 });
      B.put(g, c, B.X(0, 0.03 * R, -0.1 * R, -0.12, 0, 0, R * h.rx * 1.13, R * h.ry * 1.16, R * h.rz * 1.2), 0.78, 1.14);
      g.dispose();
      // vents, a peak and straps
      for (const sx of [-0.34, 0.34]) B.ball(shade(c, 0.62), sx * R, 0.98 * R, 0.1 * R, 0.1 * R, 0.1 * R, 0.62 * R, { rx: -0.35, w: 5, h: 3 });
      B.ball(shade(c, 0.85), 0, 0.42 * R, 1.12 * R, 0.78 * R, 0.05 * R, 0.4 * R, { rx: -0.2, w: 8, h: 4 });
      for (const sd of [-1, 1]) B.tube("#2a2d31", [sd * 0.99 * R, 0.3 * R, 0.05 * R], [sd * 0.45 * R, -0.95 * R, 0.55 * R], 0.045 * R, 0.045 * R, { radial: 4, cap: 1 });
    } else if (t === "beanie") {
      const g = shellGeo(PI * 0.62, (x) => 0.38, { rim: 0.0, h: 8 });
      B.put(g, c, sc(1.1, 0.04, 0), 0.74, 1.12);
      g.dispose();
      B.cyl(dk, 0, 0.36 * R, 0, 1.1 * R * h.rx, 0.14 * R, { open: true, radial: 12, rz2: 1.1 * R * h.rz });
      B.ball(L.accent, 0, 1.12 * R, 0, 0.2 * R, 0.2 * R, 0.2 * R, { w: 7, h: 5 });
    } else if (t === "beret") {
      B.ball(c, 0.1 * R, 0.78 * R, -0.02 * R, 1.12 * R, 0.34 * R, 1.1 * R, { rz: 0.16, w: 12, h: 6, lo: 0.72, hi: 1.12 });
      B.ball(dk, 0.12 * R, 1.1 * R, -0.02 * R, 0.07 * R, 0.1 * R, 0.07 * R, { w: 5, h: 3 });
    }
  }

  function buildHeadwear(B, L, h) {
    // glasses, headphones
    const R = h.R, hy = h.cy;
    B.region = "head";
    B.off.set(0, hy, 0);
    if (L.glasses) {
      const fr = L.glassCol, es = h.es * R, ey = h.ey * R, rr = 0.235 * R * h.esz;
      for (const sd of [-1, 1]) {
        const x = sd * es;
        surf(h, x, ey);
        const z = SURF.z + 0.012;
        const g = new THREE.TorusGeometry(rr, 0.016 * R, 3, 10);
        B.put(g, fr, B.X(x, ey, z, 0, 0, 0, 1, 1.1, 1), 0.9, 1.0);
        g.dispose();
        if (L.sunglasses) B.put(discG(10, 1, 0), "#1c2229", B.X(x, ey, z - 0.002, 0, 0, 0, rr, rr * 1.1, 1), 0.9, 1.0);
        B.tube(fr, [sd * (es + rr), ey + 0.02 * R, z - 0.004], [sd * 1.0 * R, ey + 0.02 * R, -0.04 * R], 0.014 * R, 0.014 * R, { radial: 4, cap: 1 });
      }
      B.tube(fr, [-es + rr, ey + 0.04 * R, SURF.z + 0.012], [es - rr, ey + 0.04 * R, SURF.z + 0.012], 0.015 * R, 0.015 * R, { radial: 4, cap: 1 });
    }
    if (L.headphones) {
      const g = new THREE.TorusGeometry(1.03 * R, 0.05 * R, 3, 10, PI);
      B.put(g, L.hpCol, B.X(0, 0.0, 0, 0, 0, 0, h.rx, h.ry * 1.0, 1), 0.8, 1.05);
      g.dispose();
      for (const sd of [-1, 1]) B.ball(L.hpCol, sd * 1.06 * R * h.rx, 0.02 * R, -0.02 * R, 0.2 * R, 0.3 * R, 0.3 * R, { w: 6, h: 4 });
    }
  }

  // ------------------------------------------------------------------ the face
  function buildFace(B, L, h) {
    const R = h.R, skin = L.skin;
    B.region = "head";
    B.off.set(0, h.cy, 0);
    // head, ears, nose
    B.put(headGeo(h), skin, B.X(0, 0, 0), 0.96, 1.1);
    for (const sd of [-1, 1]) B.ball(shade(skin, 0.94), sd * 0.97 * R * h.rx, -0.04 * R, -0.06 * R, 0.1 * R, 0.19 * R, 0.14 * R, { w: 5, h: 3, rz: sd * 0.12, lo: 0.9, hi: 1.0 });
    surf(h, 0, h.ny * R);
    B.ball(shade(skin, 0.93), 0, h.ny * R, SURF.z + 0.012 * (R / 0.15), 0.1 * R * h.nw, 0.085 * R * h.nw, 0.1 * R * h.nw, { w: 6, h: 4, lo: 0.9, hi: 1.02 });
    const lift = 0.0035 * (R / 0.15);
    // cheeks
    const blush = mix(skin, "#e7707a", L.dark ? 0.16 : 0.3);
    for (const sd of [-1, 1]) decal(B, h, discG(8, 1, 0), blush, S2(0.15 * R, 0.1 * R), sd * 0.56 * R, -0.18 * R, lift * 0.8, 1, 1);
    // brows
    const bx = h.es * R, by = (h.ey + 0.31 * h.esz) * R;
    for (const sd of [-1, 1]) {
      const ang = -sd * h.browA;
      decal(B, h, bandG([-1, -0.5, 0, 0.5, 1].map((u) => u * 0.2 * R * h.esz), [0.0, 0.015, 0.02, 0.014, -0.004].map((v) => v * R + 0.014 * R * 0.5), [0.0, 0.015, 0.02, 0.014, -0.004].map((v) => v * R - 0.014 * R * 0.5)), L.brow, S2(1, 1, 1, ang), sd * bx, by, lift * 1.1, 0.9, 1.0);
    }
    // eyes (their own mesh so they can blink)
    B.region = "eyes";
    const ex = h.es * R, ey = h.ey * R, rx = 0.17 * R * h.esz, ry = 0.205 * R * h.esz;
    const gaze = h.gaze;
    for (const sd of [-1, 1]) {
      const cx = sd * ex, dome = { x: cx, y: ey, rx, ry, h: 0.011 * R * h.esz };
      const eyeM = (sx, sy, tx = 0, ty = 0) => S2(sx, sy, 1, 0, tx, ty);
      decal(B, h, discG(8, 2, 0), "#fbf8f2", eyeM(rx, ry), cx, ey, lift, 0.97, 1.0, dome);
      const ir = rx * 0.94, iry = ry * 0.9, ix = gaze * 0.03 * R, iy = -ry * 0.02;
      decal(B, h, discG(8, 1, 0), L.eye, eyeM(ir, iry, ix, iy), cx, ey, lift + 0.0012, 0.86, 1.08, dome);
      decal(B, h, discG(6, 1, 0), "#17110e", eyeM(ir * 0.5, iry * 0.5, ix, iy), cx, ey, lift + 0.0024, 1, 1, dome);
      decal(B, h, discG(5, 1, 0), "#ffffff", eyeM(ir * 0.3, ir * 0.3, ix + ir * 0.34, iy + iry * 0.38), cx, ey, lift + 0.0036, 1, 1, dome);
      decal(B, h, discG(4, 1, 0), "#ffffff", eyeM(ir * 0.14, ir * 0.14, ix - ir * 0.4, iy - iry * 0.4), cx, ey, lift + 0.0036, 1, 1, dome);
      // upper lid: a skin-coloured cap over the top of the eye (a calm, friendly look), edged with a lash line
      const xs = [-1, -0.5, 0, 0.5, 1].map((u) => u * rx * 1.04);
      const arc = xs.map((x) => Math.sqrt(Math.max(0, 1 - (x / (rx * 1.04)) ** 2)) * ry * 1.02);
      const chord = ry * (1 - 2 * h.lid);
      const edge = arc.map((v) => Math.min(v, chord));
      if (h.lid > 0.03) decal(B, h, bandG(xs, arc.map((v) => v + 0.016 * R), edge), shade(L.skin, 0.97), _m.identity(), cx, ey, lift + 0.0042, 1, 1, dome);
      decal(B, h, bandG(xs, edge.map((v) => v + 0.01 * R), edge.map((v) => v - 0.03 * R * h.esz)), L.lash, _m.identity(), cx, ey, lift + 0.0048, 1, 1, dome);
    }
    // mouth
    B.region = "head";
    buildMouth(B, L, h, lift);
  }

  function buildMouth(B, L, h, lift) {
    const R = h.R, my = h.my * R, w = h.mw * R, lipC = mix(L.skin, "#5e1f1c", L.dark ? 0.78 : 0.62);
    const n = 9, xs = [], ups = [], los = [];
    for (let i = 0; i < n; i++) {
      const u = (i / (n - 1)) * 2 - 1;
      xs.push(u * w);
    }
    if (h.mouth === "open") {
      const upF = (u) => -0.025 * R + 0.06 * R * u * u + 0.05 * R * (1 - u * u) * (h.mouthTilt || 0);
      const loF = (u) => upF(u) - h.mh * R * Math.pow(Math.max(0, 1 - u * u), 0.85);
      for (const x of xs) { const u = x / w; ups.push(upF(u)); los.push(loF(u)); }
      decal(B, h, bandG(xs, ups, los), "#6e2623", _m.identity(), 0, my, lift * 0.9, 1, 1);
      const t = xs.map((x) => { const u = x / w; return upF(u) - 0.055 * R * Math.pow(Math.max(0, 1 - u * u), 0.5) * 1.0; });
      decal(B, h, bandG(xs, ups, t.map((v, i) => Math.max(v, los[i]))), "#f7f2ea", _m.identity(), 0, my, lift * 0.9 + 0.0009, 1, 1);
      decal(B, h, discG(8, 1, 0), "#d9646c", S2(w * 0.5, h.mh * R * 0.32), 0, my - h.mh * R * 0.55, lift * 0.9 + 0.0009, 1, 1);
      // lip line
      const lineLo = ups.map((v) => v - 0.014 * R);
      decal(B, h, bandG(xs, ups.map((v) => v + 0.006 * R), lineLo), lipC, _m.identity(), 0, my, lift * 0.9 + 0.002, 1, 1);
    } else {
      const upF = (u) => -0.05 * R * (1 - u * u) * (h.smile || 1);
      const th = (u) => 0.026 * R * (1 - 0.55 * u * u);
      for (const x of xs) { const u = x / w; ups.push(upF(u) + th(u) * 0.5); los.push(upF(u) - th(u) * 0.5); }
      decal(B, h, bandG(xs, ups, los), lipC, _m.identity(), 0, my, lift, 1, 1);
    }
  }

  // ------------------------------------------------------------------ the body
  const SH = (D, v) => v * D.s;

  function solveArm(S, H, l1, l2, pole) {
    const d = Math.min(Math.hypot(H[0] - S[0], H[1] - S[1], H[2] - S[2]), (l1 + l2) * 0.995);
    const ux = (H[0] - S[0]), uy = (H[1] - S[1]), uz = (H[2] - S[2]), ul = Math.hypot(ux, uy, uz) || 1;
    const dx = ux / ul, dy = uy / ul, dz = uz / ul;
    const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), hh = Math.sqrt(Math.max(0, l1 * l1 - a * a));
    // pole component perpendicular to the S->H line
    const pd = pole[0] * dx + pole[1] * dy + pole[2] * dz;
    let px = pole[0] - pd * dx, py = pole[1] - pd * dy, pz = pole[2] - pd * dz;
    const pl = Math.hypot(px, py, pz) || 1;
    px /= pl; py /= pl; pz /= pl;
    const E = [S[0] + dx * a + px * hh, S[1] + dy * a + py * hh, S[2] + dz * a + pz * hh];
    const W = [S[0] + dx * d, S[1] + dy * d, S[2] + dz * d];
    return { E, W };
  }

  function buildArms(B, L, D) {
    B.region = "body";
    B.off.set(0, 0, 0);
    for (const sd of [-1, 1]) {
      const S = [sd * D.sw, D.shY, 0];
      const T = L.hands[sd] || [sd * (D.sw + 0.03 * D.s), D.shY - 0.53 * D.s, 0.03 * D.s];
      const pole = L.poles && L.poles[sd] ? L.poles[sd] : [sd * 0.55, -0.1, -1];
      const { E, W } = solveArm(S, T, D.upper, D.fore, pole);
      const pt = (u) => {
        const t = u <= 1 ? u : u - 1, A = u <= 1 ? S : E, C = u <= 1 ? E : W;
        return [lerp(A[0], C[0], t), lerp(A[1], C[1], t), lerp(A[2], C[2], t)];
      };
      const rad = (u) => (u <= 1 ? lerp(D.ar0, D.ar1, u) : lerp(D.ar1, D.ar2, u - 1));
      const seg = (u0, u1, hex, o) => {
        if (u1 - u0 < 0.02) return;
        if (u0 < 1 && u1 > 1) { seg(u0, 1, hex, o); seg(1, u1, hex, o); return; }
        B.tube(hex, pt(u0), pt(u1), rad(u0) + (o && o.pad || 0), rad(u1) + (o && o.pad || 0), { radial: 6, cap: u0 < 0.01 ? 2 : 1, flat: o && o.flat, lo: 0.8, hi: 1.02 });
      };
      const sl = L.sleeve; // 0 none, 1 to the elbow, 2 to the wrist
      if (sl > 0) {
        seg(0, sl, L.shirt, { pad: 0.004 * D.s, flat: "top" });
        if (L.cuff && sl < 2) seg(sl - 0.12, sl, shade(L.shirt, 0.88), { pad: 0.01 * D.s, flat: "both" });
        else if (L.cuff) seg(1.88, 2, shade(L.shirt, 0.88), { pad: 0.008 * D.s, flat: "both" });
        seg(sl, 2, L.glove || L.skin);
      } else seg(0, 2, L.glove || L.skin);
      // a rounded shoulder blends the sleeve into the body
      const dir = [W[0] - E[0], W[1] - E[1], W[2] - E[2]], dl = Math.hypot(dir[0], dir[1], dir[2]) || 1;
      const hp = [W[0] + (dir[0] / dl) * 0.035 * D.s, W[1] + (dir[1] / dl) * 0.035 * D.s, W[2] + (dir[2] / dl) * 0.035 * D.s];
      _q.setFromUnitVectors(_y, _d.set(dir[0] / dl, dir[1] / dl, dir[2] / dl));
      _m.compose(_p.set(hp[0], hp[1], hp[2]), _q, _s.set(0.042 * D.s * D.hand, 0.056 * D.s * D.hand, 0.036 * D.s * D.hand));
      B.put(sphereG(6, 4), L.glove || L.skin, _m, 0.86, 1.0);
      D.wrist[sd] = hp;
    }
  }

  // The whole body, from the shoes up to the neck.
  function buildBody(B, L, D) {
    const s = D.s, bw = D.bw, dp = D.dp;
    B.region = "body";
    B.off.set(0, 0, 0);
    // ---- legs and shoes
    const legCol = L.pants;
    for (const sd of [-1, 1]) {
      const hx = sd * 0.088 * s * bw, ax = sd * 0.1 * s;
      const hip = [hx, 0.83 * s, 0], knee = [sd * 0.094 * s, 0.46 * s, 0.012 * s], ank = [ax, 0.095 * s, -0.005 * s];
      const rT = 0.07 * s * D.lk, rB = 0.052 * s * D.lk;
      if (L.bottoms === "shorts") {
        const mid = [lerp(hip[0], ank[0], 0.46), lerp(hip[1], ank[1], 0.46), 0.006 * s];
        B.tube(legCol, hip, mid, rT, rT * 0.92, { radial: Q.radial + 1, cap: 1, lo: 0.78 });
        B.tube(L.skin, [mid[0], mid[1] - 0.01 * s, mid[2]], ank, rT * 0.78, rB * 0.95, { radial: Q.radial + 1, cap: 1, lo: 0.8 });
        B.tube(L.sock, [ank[0], 0.1 * s, ank[2]], [ank[0], 0.17 * s, ank[2]], rB * 1.0, rB * 1.0, { radial: Q.radial, cap: 1, lo: 0.9 });
      } else if (L.bottoms === "skirt") {
        B.tube(L.skin, [hip[0], 0.6 * s, hip[2]], ank, rT * 0.78, rB * 0.95, { radial: Q.radial + 1, cap: 1, lo: 0.8 });
        B.tube(L.sock, [ank[0], 0.1 * s, ank[2]], [ank[0], 0.2 * s, ank[2]], rB * 1.0, rB * 1.0, { radial: Q.radial, cap: 1, lo: 0.9 });
        B.tube(legCol, hip, [hip[0], 0.7 * s, 0], rT, rT, { radial: Q.radial, cap: 2 });
      } else {
        B.tube(legCol, hip, ank, rT, rB, { radial: Q.radial + 1, cap: 1, lo: 0.74, hi: 1.0 });
      }
      // shoe: an ellipsoid upper over a flat sole, toes turned out a little
      const fy = sd * 0.12;
      const shoeUp = L.boots ? 0.07 : 0.0;
      B.put(sphereG(6, 4), L.shoe, B.X(ax, 0.046 * s, 0.04 * s, 0, fy, 0, 0.056 * s, 0.044 * s, 0.125 * s), 0.8, 1.04);
      B.put(cylG(1, 6), L.sole, B.X(ax, 0.011 * s, 0.038 * s, 0, fy, 0, 0.058 * s, 0.024 * s, 0.132 * s), 0.9, 1.0);
      if (L.boots) B.tube(L.shoe, [ax, 0.06 * s, -0.005 * s], [ax, 0.21 * s, -0.005 * s], rB * 1.18, rB * 1.2, { radial: Q.radial, cap: 1, lo: 0.8 });
      void shoeUp;
    }
    // ---- hips and torso
    const sw = D.sw;
    // pelvis (trouser or skirt colour)
    const pelvis = [[0, 0.74], [0.135, 0.78], [0.157, 0.88], [0.148, 0.97], [0, 0.98]].map((p) => [p[0] * s, p[1] * s]);
    B.lathe(L.bottoms === "skirt" ? L.shirt : legCol, pelvis.map((p) => p), { seg: L.bottoms === "skirt" ? 10 : 8, sx: bw * D.hipW, sz: dp * 1.08, lo: 0.74, hi: 1.0 });
    if (L.bottoms === "skirt") {
      const sk = [[0.0, 1.0], [0.15, 0.98], [0.2, 0.84], [0.255, 0.62], [0.262, 0.58], [0.25, 0.575], [0.0, 0.58]].map((p) => [p[0] * s, p[1] * s]);
      B.lathe(L.skirtCol, sk, { seg: 14, sx: bw, sz: dp * 1.08, lo: 0.7, hi: 1.02 });
    }
    // belt
    if (L.belt && L.tucked) {
      B.lathe(L.belt, [[0.152 * s, 0.925 * s], [0.156 * s, 0.925 * s], [0.157 * s, 0.965 * s], [0.152 * s, 0.965 * s]].map((p) => [p[0], p[1]]), { seg: 12, sx: bw * D.hipW, sz: dp * 1.1, lo: 0.9, hi: 1.0 });
      B.box("#d8c27a", 0, 0.945 * s, 0.172 * s * dp * 1.06, 0.035 * s, 0.032 * s, 0.01 * s);
    }
    // shirt / jacket body
    const topR = L.top === "jacket" ? 1.06 : L.top === "hoodie" ? 1.07 : 1.0;
    const hemY = L.tucked ? 0.955 : L.top === "jacket" || L.top === "hoodie" ? 0.84 : 0.86;
    const belly = D.belly;
    const torso = [
      [0.152 * topR, hemY], [(0.143 + belly * 0.012) * topR, 1.0], [(0.153 + belly * 0.02) * topR, 1.13],
      [0.172 * topR, 1.28], [0.158 * topR, 1.362], [0.075, 1.425], [0.056, 1.448],
    ].map((p) => [p[0] * s, p[1] * s]);
    B.lathe(L.shirt, torso, { seg: 10, sx: bw * D.chestW, sz: dp * (1 + belly * 0.1), lo: 0.78, hi: 1.04 });
    // neck
    B.tube(L.skin, [0, 1.38 * s, 0.004 * s], [0, 1.47 * s, 0.01 * s], 0.047 * s, 0.044 * s, { radial: 6, cap: 1, lo: 0.82, hi: 1.0 });
    // collar and details by clothing type
    const collar = L.collarCol || shade(L.shirt, 0.9);
    if (L.top === "polo" || L.top === "shirt") {
      for (const sd of [-1, 1]) B.ball(collar, sd * 0.052 * s, 1.425 * s, 0.056 * s * dp, 0.062 * s, 0.024 * s, 0.05 * s, { rz: sd * -0.5, rx: -0.5, w: 6, h: 4 });
      B.box(shade(L.shirt, 0.82), 0, 1.33 * s, 0.112 * s * dp, 0.016 * s, 0.14 * s, 0.01 * s);
    } else if (L.top === "tee" || L.top === "dress") {
      B.lathe(shade(L.shirt, 0.86), [[0.075 * s, 1.41 * s], [0.082 * s, 1.416 * s], [0.074 * s, 1.435 * s], [0.062 * s, 1.43 * s]], { seg: 10, sz: 0.85, lo: 0.9, hi: 1.0 });
    } else if (L.top === "jacket") {
      B.lathe(collar, [[0.07 * s, 1.4 * s], [0.095 * s, 1.41 * s], [0.088 * s, 1.46 * s], [0.07 * s, 1.455 * s]], { seg: 10, sz: 0.88, lo: 0.8, hi: 1.0 });
      B.box(shade(L.shirt, 0.62), 0, 1.15 * s, 0.114 * s * dp * 1.06, 0.01 * s, 0.5 * s, 0.01 * s, { lo: 1, hi: 1 });
      for (const sd of [-1, 1]) B.box(shade(L.shirt, 0.86), sd * 0.1 * s, 0.98 * s, 0.108 * s * dp, 0.07 * s, 0.022 * s, 0.014 * s);
    } else if (L.top === "hoodie") {
      B.ball(shade(L.shirt, 0.92), 0, 1.4 * s, -0.07 * s, 0.1 * s, 0.062 * s, 0.085 * s, { w: 8, h: 5 });
      B.lathe(shade(L.shirt, 0.86), [[0.066 * s, 1.4 * s], [0.088 * s, 1.41 * s], [0.082 * s, 1.445 * s], [0.062 * s, 1.44 * s]], { seg: 10, sz: 0.9, lo: 0.8, hi: 1.0 });
      B.box(shade(L.shirt, 0.9), 0, 0.99 * s, 0.1 * s * dp * 1.08, 0.2 * s, 0.1 * s, 0.03 * s, { rx: -0.1, lo: 0.95 });
      for (const sd of [-1, 1]) B.tube(L.skin === L.shirt ? "#fff" : "#efe9de", [sd * 0.025 * s, 1.4 * s, 0.108 * s], [sd * 0.03 * s, 1.22 * s, 0.14 * s], 0.006 * s, 0.006 * s, { radial: 4, cap: 1 });
    }
  }

  // ------------------------------------------------------------------ extras for each kind
  // Each takes the builder, the look and the dimensions. Positions are in metres, person space.
  const EXTRA = {};

  EXTRA.backpack = (B, L, D) => {
    const s = D.s, c = L.packCol;
    B.region = "body";
    B.pillow(c, 0, 1.15 * s, -0.17 * s * D.dp, 0.3 * s, 0.4 * s, 0.14 * s, { r: 0.32 });
    B.pillow(shade(c, 0.88), 0, 1.04 * s, -0.255 * s * D.dp, 0.22 * s, 0.2 * s, 0.05 * s, { r: 0.3 });
    B.ball(shade(c, 0.78), 0, 1.38 * s, -0.17 * s * D.dp, 0.04 * s, 0.025 * s, 0.015 * s, { w: 6, h: 4 });
    for (const sd of [-1, 1]) {
      B.tube(shade(c, 0.8), [sd * 0.1 * s, 1.34 * s, -0.12 * s * D.dp], [sd * 0.115 * s, 1.37 * s, 0.03 * s * D.dp], 0.017 * s, 0.017 * s, { radial: 4, cap: 1, lo: 0.9 });
      B.tube(shade(c, 0.8), [sd * 0.115 * s, 1.37 * s, 0.03 * s * D.dp], [sd * 0.135 * s, 1.1 * s, 0.1 * s * D.dp], 0.017 * s, 0.017 * s, { radial: 4, cap: 1, lo: 0.9 });
    }
  };
  EXTRA.cup = (B, L, D, p) => {
    const s = D.s, [x, y, z] = p;
    B.region = "body";
    B.cyl("#f4f1ea", x, y, z, 0.034 * s, 0.1 * s, { top: 1.22, radial: 9, lo: 0.9 });
    B.cyl(L.cupSleeve || "#b98a58", x, y - 0.005 * s, z, 0.035 * s, 0.05 * s, { top: 1.12, radial: 9, lo: 0.9 });
    B.cyl("#3b3330", x, y + 0.055 * s, z, 0.042 * s, 0.014 * s, { radial: 9, lo: 0.9 });
  };
  EXTRA.bag = (B, L, D, p) => {
    const s = D.s, [x, y, z] = p;
    B.region = "body";
    B.pillow(L.bagCol, x, y - 0.17 * s, z, 0.25 * s, 0.3 * s, 0.13 * s, { r: 0.3, ry: 0 });
    for (const sd of [-1, 1]) B.tube(shade(L.bagCol, 0.8), [x + sd * 0.06 * s, y - 0.04 * s, z], [x + sd * 0.012 * s, y + 0.05 * s, z], 0.007 * s, 0.007 * s, { radial: 4, cap: 1 });
  };
  EXTRA.cane = (B, L, D, p) => {
    const s = D.s, [x, y, z] = p;
    B.region = "body";
    B.tube(L.caneCol, [x, 0.012 * s, z], [x, y - 0.03 * s, z], 0.012 * s, 0.013 * s, { radial: 5, cap: 1, lo: 0.8 });
    B.ball("#262626", x, 0.012 * s, z, 0.016 * s, 0.014 * s, 0.016 * s, { w: 5, h: 3 });
    B.ball(L.caneCol, x, y - 0.015 * s, z, 0.02 * s, 0.02 * s, 0.02 * s, { w: 6, h: 4 });
  };
  EXTRA.rollator = (B, L, D) => {
    const s = D.s, c = "#8fa3b5", dk = "#2a2d31";
    B.region = "body";
    const z0 = 0.4 * s, z1 = 0.78 * s, hx = 0.25 * s, hy = 0.87 * s;
    for (const sd of [-1, 1]) {
      B.tube(c, [sd * hx, hy, z0], [sd * hx, 0.13 * s, z0 + 0.02 * s], 0.014 * s, 0.014 * s, { radial: 5, cap: 1 });
      B.tube(c, [sd * hx, 0.45 * s, z0 + 0.01 * s], [sd * hx, 0.13 * s, z1], 0.012 * s, 0.012 * s, { radial: 5, cap: 1 });
      B.tube(c, [sd * hx, hy, z0], [sd * hx, 0.47 * s, z1 - 0.04 * s], 0.012 * s, 0.012 * s, { radial: 5, cap: 1 });
      for (const zz of [z0 + 0.02 * s, z1]) B.cyl(dk, sd * hx, 0.085 * s, zz, 0.085 * s, 0.03 * s, { rz: PI / 2, radial: 10, rz2: 0.085 * s });
      B.tube(dk, [sd * (hx + 0.005 * s), hy, z0 - 0.02 * s], [sd * (hx + 0.005 * s), hy, z0 + 0.06 * s], 0.019 * s, 0.019 * s, { radial: 5, cap: 1 });
    }
    B.tube(c, [-hx, hy - 0.02 * s, z0], [hx, hy - 0.02 * s, z0], 0.012 * s, 0.012 * s, { radial: 5, cap: 1 });
    B.pillow("#5d7fa6", 0, 0.46 * s, z0 + 0.19 * s, 0.4 * s, 0.03 * s, 0.17 * s, { r: 0.3 });
    B.pillow("#7c5a8f", 0, 0.36 * s, z0 + 0.2 * s, 0.34 * s, 0.17 * s, 0.14 * s, { r: 0.3 });
  };
  EXTRA.parcel = (B, L, D, p) => {
    const s = D.s, [x, y, z] = p;
    B.region = "body";
    B.box("#c9a06a", x, y, z, 0.36 * s, 0.24 * s, 0.28 * s, { lo: 0.9, hi: 1.0 });
    B.box("#e6d3a8", x, y + 0.121 * s, z, 0.07 * s, 0.003 * s, 0.285 * s, { lo: 1, hi: 1 });
    B.box("#e6d3a8", x, y, z + 0.141 * s, 0.07 * s, 0.245 * s, 0.003 * s, { lo: 1, hi: 1 });
    B.box("#ffffff", x - 0.09 * s, y + 0.02 * s, z + 0.142 * s, 0.1 * s, 0.07 * s, 0.003 * s, { lo: 1, hi: 1 });
  };
  EXTRA.pot = (B, L, D, p) => {
    const s = D.s, [x, y, z] = p;
    B.region = "body";
    B.cyl("#b8643c", x, y - 0.03 * s, z, 0.07 * s, 0.1 * s, { top: 1.28, radial: 9, lo: 0.85 });
    B.ball("#7a4a2c", x, y + 0.02 * s, z, 0.075 * s, 0.02 * s, 0.075 * s, { w: 7, h: 3 });
    B.ball("#4d9a4e", x, y + 0.1 * s, z, 0.09 * s, 0.075 * s, 0.09 * s, { w: 7, h: 5, lo: 0.8, hi: 1.12 });
    B.ball("#5fb35c", x + 0.045 * s, y + 0.15 * s, z + 0.02 * s, 0.06 * s, 0.055 * s, 0.06 * s, { w: 6, h: 4, lo: 0.85, hi: 1.12 });
    B.ball("#e86a8c", x - 0.03 * s, y + 0.18 * s, z - 0.01 * s, 0.032 * s, 0.032 * s, 0.032 * s, { w: 5, h: 4 });
  };
  EXTRA.book = (B, L, D, p) => {
    const s = D.s, [x, y, z] = p;
    B.region = "body";
    B.box(L.bookCol, x, y, z, 0.2 * s, 0.26 * s, 0.045 * s, { rx: -0.12, lo: 0.9 });
    B.box("#f4eee0", x + 0.002 * s, y, z + 0.0 * s, 0.18 * s, 0.24 * s, 0.05 * s, { rx: -0.12, lo: 1, hi: 1 });
    B.box(shade(L.bookCol, 0.9), x, y, z, 0.205 * s, 0.265 * s, 0.01 * s, { rx: -0.12, lo: 0.9 });
  };
  EXTRA.lanyard = (B, L, D) => {
    const s = D.s;
    B.region = "body";
    for (const sd of [-1, 1]) B.tube(L.lanCol, [sd * 0.06 * s, 1.43 * s, 0.05 * s], [sd * 0.0, 1.17 * s, 0.13 * s * D.dp], 0.006 * s, 0.006 * s, { radial: 4, cap: 1, lo: 0.9 });
    B.box("#ffffff", 0, 1.13 * s, 0.135 * s * D.dp, 0.07 * s, 0.09 * s, 0.006 * s, { lo: 1, hi: 1 });
    B.box(L.lanCol, 0, 1.15 * s, 0.139 * s * D.dp, 0.07 * s, 0.025 * s, 0.003 * s, { lo: 1, hi: 1 });
  };
  EXTRA.tablet = (B, L, D, p) => {
    const s = D.s, [x, y, z] = p;
    B.region = "body";
    B.box("#2c3138", x, y, z, 0.16 * s, 0.22 * s, 0.014 * s, { rx: -0.6, lo: 0.9 });
    B.box("#9fd0e8", x, y, z + 0.0 * s, 0.14 * s, 0.2 * s, 0.016 * s, { rx: -0.6, lo: 1, hi: 1.05 });
  };
  EXTRA.apron = (B, L, D) => {
    const s = D.s, c = L.apronCol, dp = D.dp;
    B.region = "body";
    // a front panel that wraps the front of the torso, from the chest to the knees
    const prof = [[0.165, 0.56], [0.178, 0.66], [0.17, 0.84], [0.164, 0.98], [0.172, 1.12], [0.186, 1.25], [0.18, 1.3], [0.0, 1.3]].map((p) => [p[0] * s, p[1] * s]);
    B.lathe(c, prof, { seg: 10, phi0: -PI * 0.29, phiLen: PI * 0.58, sx: D.bw * 0.97, sz: dp * 1.12, lo: 0.82, hi: 1.04 });
    // straps over the shoulders, a tie at the waist, a pocket
    for (const sd of [-1, 1]) {
      B.tube(shade(c, 0.88), [sd * 0.085 * s, 1.29 * s, 0.1 * s * dp], [sd * 0.058 * s, 1.43 * s, 0.045 * s], 0.012 * s, 0.012 * s, { radial: 4, cap: 1 });
      B.tube(shade(c, 0.88), [sd * 0.058 * s, 1.43 * s, 0.045 * s], [sd * 0.052 * s, 1.425 * s, -0.045 * s], 0.012 * s, 0.012 * s, { radial: 4, cap: 1 });
    }
    B.tube(shade(c, 0.9), [-0.16 * s, 1.0 * s, 0.06 * s], [0.16 * s, 1.0 * s, 0.06 * s], 0.012 * s, 0.012 * s, { radial: 4, cap: 1, lo: 1 });
    B.tube(shade(c, 0.9), [-0.15 * s, 1.0 * s, 0.05 * s], [-0.15 * s, 1.0 * s, -0.1 * s], 0.014 * s, 0.014 * s, { radial: 4, cap: 1 });
    B.ball(shade(c, 0.9), 0, 1.0 * s, -0.148 * s, 0.05 * s, 0.025 * s, 0.018 * s, { w: 5, h: 3 });
    B.box(shade(c, 0.9), 0, 0.82 * s, 0.17 * s * dp * 1.0, 0.17 * s, 0.11 * s, 0.014 * s, { lo: 0.95 });
    if (L.badge) B.cyl("#f2efe6", -0.08 * s, 1.19 * s, 0.19 * s * dp, 0.032 * s, 0.01 * s, { rx: PI / 2, radial: 8, rz2: 0.02 * s });
  };
  EXTRA.vest = (B, L, D) => {
    const s = D.s, dp = D.dp;
    B.region = "body";
    const prof = [[0.0, 0.93], [0.162, 0.93], [0.165, 1.0], [0.158, 1.12], [0.174, 1.25], [0.178, 1.32], [0.15, 1.375], [0.0, 1.38]].map((p) => [p[0] * s, p[1] * s]);
    B.lathe(L.vestCol, prof, { seg: 12, sx: D.bw * D.chestW * 1.02, sz: dp * 1.06, lo: 0.82, hi: 1.05 });
    for (const y of [1.06, 1.2]) B.lathe("#e9edf0", [[0.16 * s, y * s], [0.163 * s, y * s], [0.163 * s, (y + 0.03) * s], [0.16 * s, (y + 0.03) * s]].map((p) => [p[0] * 1.0, p[1]]), { seg: 12, sx: D.bw * D.chestW * 1.04, sz: dp * 1.07, lo: 1, hi: 1 });
  };
  EXTRA.badge = (B, L, D) => {
    const s = D.s;
    B.region = "body";
    B.cyl("#e0c050", 0.075 * s, 1.2 * s, 0.1 * s * D.dp * 1.2, 0.028 * s, 0.01 * s, { rx: PI / 2, radial: 8, rz2: 0.03 * s });
    for (const sd of [-1, 1]) B.box(shade(L.shirt, 0.7), sd * 0.165 * s, 1.355 * s, 0.0, 0.07 * s, 0.014 * s, 0.1 * s, { rz: sd * -0.25, lo: 0.95 });
    // radio at the belt
    B.box("#26282b", -0.15 * s, 0.95 * s, 0.04 * s, 0.05 * s, 0.1 * s, 0.035 * s);
  };
  EXTRA.scarf = (B, L, D) => {
    const s = D.s;
    B.region = "body";
    B.lathe(L.scarfCol, [[0.066 * s, 1.37 * s], [0.098 * s, 1.385 * s], [0.1 * s, 1.43 * s], [0.07 * s, 1.44 * s]], { seg: 10, sz: 0.92, lo: 0.8, hi: 1.05 });
    B.tube(L.scarfCol, [0.03 * s, 1.38 * s, 0.085 * s], [0.07 * s, 1.15 * s, 0.14 * s], 0.026 * s, 0.022 * s, { radial: 5, cap: 1 });
  };
  EXTRA.bike = (B, L, D, p) => {
    const s = D.s, side = p.side, c = L.bikeCol, dk = "#26292d";
    B.region = "body";
    const bx = side * 0.5 * s, wr = 0.33 * s, zf = 0.55 * s, zr = -0.55 * s;
    for (const z of [zf, zr]) {
      const g = new THREE.TorusGeometry(wr, 0.022 * s, 3, 14);
      B.put(g, dk, B.X(bx, wr + 0.01 * s, z, 0, PI / 2, 0, 1, 1, 1), 0.7, 1.0);
      g.dispose();
      for (let i = 0; i < 2; i++) B.box("#c9ced3", bx, wr + 0.01 * s, z, 0.004 * s, wr * 1.9, 0.004 * s, { rx: (i * PI) / 2, lo: 1, hi: 1 });
    }
    const hub = (z) => [bx, wr + 0.01 * s, z];
    const bb = [bx, 0.3 * s, -0.02 * s], seatTop = [bx, 0.93 * s, -0.2 * s], head = [bx, 0.9 * s, 0.4 * s];
    const T = (a, b, r = 0.016) => B.tube(c, a, b, r * s, r * s, { radial: 5, cap: 1, lo: 0.8 });
    T(bb, seatTop); T(bb, head, 0.02); T(seatTop, head); T(seatTop, hub(zr)); T(bb, hub(zr)); T(head, hub(zf), 0.014);
    B.tube(dk, [bx, 0.9 * s, 0.4 * s], [bx, 1.05 * s, 0.37 * s], 0.014 * s, 0.014 * s, { radial: 5, cap: 1 });
    B.tube(dk, [bx - 0.21 * s, 1.07 * s, 0.37 * s], [bx + 0.21 * s, 1.07 * s, 0.37 * s], 0.014 * s, 0.014 * s, { radial: 5, cap: 1 });
    B.tube("#26292d", [bx, 0.93 * s, -0.2 * s], [bx, 1.0 * s, -0.22 * s], 0.012 * s, 0.012 * s, { radial: 4, cap: 1 });
    B.ball("#1f2124", bx, 1.015 * s, -0.2 * s, 0.07 * s, 0.025 * s, 0.13 * s, { w: 6, h: 3 });
    B.tube(dk, [bx + 0.04 * s * side, 0.3 * s, -0.02 * s], [bx + 0.04 * s * side, 0.19 * s, -0.12 * s], 0.01 * s, 0.01 * s, { radial: 4, cap: 1 });
    B.box("#c0392b", bx, 0.41 * s, zr, 0.02 * s, 0.03 * s, 0.1 * s);
  };
  EXTRA.stroller = (B, L, D) => {
    const s = D.s, c = L.strollCol, dk = "#2b2e33", fr = "#8f98a3";
    B.region = "body";
    const hy = 0.98 * s, zh = 0.4 * s, zf = 1.2 * s, zb = 0.62 * s;
    for (const sd of [-1, 1]) {
      const x = sd * 0.2 * s;
      B.tube(fr, [x, hy, zh], [x, 0.58 * s, zb + 0.08 * s], 0.013 * s, 0.013 * s, { radial: 5, cap: 1 });
      B.tube(fr, [x, 0.58 * s, zb + 0.08 * s], [x, 0.17 * s, zb], 0.012 * s, 0.012 * s, { radial: 5, cap: 1 });
      B.tube(fr, [x, 0.58 * s, zb + 0.08 * s], [x, 0.17 * s, zf], 0.012 * s, 0.012 * s, { radial: 5, cap: 1 });
      B.cyl(dk, sd * 0.215 * s, 0.1 * s, zb, 0.1 * s, 0.035 * s, { rz: PI / 2, radial: 10, rz2: 0.1 * s });
      B.cyl(dk, sd * 0.215 * s, 0.075 * s, zf, 0.075 * s, 0.03 * s, { rz: PI / 2, radial: 10, rz2: 0.075 * s });
    }
    B.tube(dk, [-0.22 * s, hy, zh], [0.22 * s, hy, zh], 0.017 * s, 0.017 * s, { radial: 6, cap: 1 });
    // seat, canopy, and a bundled-up baby
    B.pillow(c, 0, 0.62 * s, 0.9 * s, 0.34 * s, 0.17 * s, 0.6 * s, { r: 0.3 });
    B.pillow("#f3efe6", 0, 0.7 * s, 0.84 * s, 0.26 * s, 0.1 * s, 0.4 * s, { r: 0.3 });
    B.ball(L.babySkin, 0, 0.8 * s, 0.7 * s, 0.07 * s, 0.07 * s, 0.07 * s, { w: 7, h: 5 });
    B.ball(L.babyHat, 0, 0.835 * s, 0.695 * s, 0.075 * s, 0.05 * s, 0.075 * s, { w: 7, h: 4 });
    const g = new THREE.SphereGeometry(1, 10, 6, 0, PI, 0, PI / 2);
    B.put(g, shade(c, 0.9), B.X(0, 0.78 * s, 0.7 * s, PI / 2, PI / 2, 0, 0.19 * s, 0.17 * s, 0.17 * s), 0.8, 1.05);
    g.dispose();
    B.box(shade(c, 0.78), 0, 0.77 * s, 0.7 * s, 0.4 * s, 0.01 * s, 0.01 * s);
  };

  // ------------------------------------------------------------------ deciding who someone is
  const KINDS = ["casual", "student", "elder", "kid", "apron", "barista", "cyclist", "gardener", "courier", "stroller", "docent", "guard", "coffee", "friend", "agent"];

  // Who stands where in the places that exist today (so each person has a reason to be there).
  // Any other spot gets a kind from its place's list by a hash of its position.
  const CAST = [
    ["university", 422.6, -1.2, "agent"],
    ["university", 312.7, -20.4, "friend"],
    ["zoo", -3.3, -43.1, "coffee"],
    ["zoo", -5.0, -41.9, "kid"],
    ["zoo", 12.6, -36.2, "elder"],
    ["zoo", 12.7, -37.1, "kid"],
    ["zoo", -3.2, 5.4, "stroller"],
    ["zoo", -8.8, -2.2, "student"],
    ["zoo", -8.2, -2.6, "coffee"],
    ["zoo", 9.5, -31.5, "gardener"],
    ["museum", -7.4, 4.2, "student"],
    ["museum", 7.2, 2.4, "cyclist"],
    ["museum", -2.4, -24.2, "casual"],
    ["museum", 8.4, -15.4, "elder"],
    ["museum", 0.3, -15.1, "docent"],
    ["museum", -23.0, -24.6, "guard"],
    ["museum", -29.6, -12.2, "casual"],
  ];
  const MIX = {
    university: ["casual", "student", "student", "courier", "cyclist", "barista", "elder", "kid", "friend"],
    zoo: ["casual", "kid", "stroller", "elder", "student", "gardener", "coffee", "casual"],
    museum: ["casual", "student", "elder", "docent", "guard", "coffee", "casual", "barista"],
    _: ["casual", "student", "elder", "coffee", "kid", "casual", "barista", "stroller"],
  };
  function castKind(place, x, z) {
    for (const c of CAST) if ((!place || c[0] === place) && Math.abs(c[1] - x) < 0.6 && Math.abs(c[2] - z) < 0.6) return c[3];
    return null;
  }

  // Decide everything about one person.
  function resolveLook(o) {
    const seed = hash(String(o.seed ?? (o.shirt || "") + "|" + (o.kind || "")));
    const r = rng(seed);
    const kind = o.kind && KINDS.includes(o.kind) ? o.kind : pick(r, MIX._);
    const age = o.age || (kind === "kid" ? "kid" : kind === "elder" ? "elder" : "adult");
    const L = { kind, age, r };
    // body
    const kid = age === "kid", elder = age === "elder";
    L.scale = kid ? 0.63 + r() * 0.05 : elder ? 0.93 + r() * 0.05 : 0.95 + r() * 0.08;
    L.build = r(); // 0 slim .. 1 sturdy
    // skin
    L.skin = o.skin ? quant(o.skin) : pickW(r, SKIN, SKIN_W);
    L.dark = rgb(L.skin)[0] < 150;
    // hair
    const hairPool = L.dark ? ["black", "black", "black", "dark", "dark", "brown"] : ["black", "dark", "brown", "brown", "chestnut", "auburn", "ginger", "blond", "blond", "pale"];
    let hairKey = pick(r, hairPool);
    L.hair = o.hair ? quant(o.hair) : HAIRC[hairKey];
    if (elder) L.hair = mix(L.hair, r() < 0.5 ? "#e9e7e2" : "#a8a5a0", o.hair ? 0.7 : 0.85);
    L.brow = shade(mix(L.hair, "#2a2018", 0.35), 0.82);
    L.lash = shade(mix(L.hair, "#1a120e", 0.5), 0.6);
    L.eye = pick(r, L.dark ? EYEC.slice(0, 3) : EYEC);
    // clothes
    L.shirt = quant(o.shirt || pick(r, SHIRTS));
    L.pants = quant(o.pants || pick(r, PANTS));
    // keep trousers readable against the shirt
    if (!o.pants && Math.abs(lum(L.shirt) - lum(L.pants)) < 40) L.pants = lum(L.shirt) > 120 ? "#2f3b52" : "#8b7d66";
    L.shoe = pick(r, SHOES);
    L.sole = L.shoe === "#f2efe9" || L.shoe === "#e8e0d0" ? "#cfc9bd" : "#f1ede4";
    L.sock = "#f4f1ea";
    L.accent = pick(r, ["#e8586d", "#4f8ad6", "#f2b84b", "#5dbb8a", "#9b6fd0"]);
    L.top = "tee";
    L.sleeve = 1; // short
    L.cuff = false;
    L.tucked = false;
    L.bottoms = "long";
    L.belt = r() < 0.5 ? "#3a2c22" : null;
    L.hat = o.hat || "none";
    L.hatCol = pick(r, ["#c0504a", "#3c4a63", "#2f7d6a", "#e0a43a", "#5a5f66"]);
    L.hatBand = "#c0504a";
    L.hairStyle = o.hairStyle || null;
    L.glasses = o.glasses ?? r() < 0.16;
    L.glassCol = pick(r, ["#2b2b30", "#7a4b2b", "#b6403a", "#3b5a86"]);
    L.sunglasses = false;
    L.beard = o.beard ?? false;
    L.hands = {};
    L.extras = [];
    L.packCol = pick(r, ["#d9534f", "#3a78c2", "#2f9e8f", "#e2a23a", "#6a63c9"]);
    L.bagCol = pick(r, ["#e2a23a", "#4f8ad6", "#d9534f", "#5dbb8a", "#f0ece4"]);
    L.bookCol = pick(r, ["#3a78c2", "#c0504a", "#2f9e8f", "#e2a23a"]);
    L.caneCol = pick(r, [WOOD, "#3d5a73", "#3a3a3d", "#b98a58"]);
    L.apronCol = pick(r, ["#f1ede2", "#2f5d4a", "#8a3a34", "#3d5a86", "#d9cdb4"]);
    L.vestCol = "#f4c430";
    L.hpCol = pick(r, ["#e8586d", "#2b2b30", "#4f8ad6"]);
    L.lanCol = pick(r, ["#c0504a", "#2f7d6a", "#3a78c2"]);
    L.scarfCol = pick(r, ["#c0504a", "#e0a43a", "#4f8ad6", "#6a63c9"]);
    L.bikeCol = pick(r, ["#d9534f", "#2f9e8f", "#3a78c2", "#e2a23a"]);
    L.strollCol = pick(r, ["#3a5f86", "#6a8f6a", "#8a5a6a", "#4a4f57"]);
    L.babySkin = pick(r, SKIN);
    L.babyHat = pick(r, ["#f2b84b", "#e8586d", "#8fc7e8"]);
    L.mouth = r() < 0.5 ? "open" : "smile";
    // features
    const rf = (a, b) => a + r() * (b - a);
    L.face = {
      es: rf(0.34, 0.39), ey: rf(0.03, 0.08), esz: kid ? rf(1.12, 1.22) : rf(0.98, 1.1), browA: rf(-0.08, 0.2),
      ny: rf(-0.13, -0.09), nw: rf(0.85, 1.15), my: rf(-0.4, -0.37), mw: rf(0.26, 0.31), mh: rf(0.07, 0.11), smile: rf(0.9, 1.3),
      gaze: rf(-0.3, 0.3), lid: kid ? rf(0, 0.1) : rf(0.04, 0.24),
    };
    if (kid) { L.face.ey = 0.0; L.face.my = -0.4; L.face.mw = 0.24; L.face.mh = 0.09; }
    // hair style by age
    if (!L.hairStyle) {
      const styles = kid ? ["short", "pigtails", "bun", "curly", "fringe", "short"] : elder ? ["short", "ring", "bald", "side", "bob", "bun", "short"] : ["short", "short", "side", "fringe", "long", "bob", "bun", "pony", "curly", "afro", "buzz", "long", "short", "side"];
      L.hairStyle = pick(r, styles);
      if (L.dark && L.hairStyle === "afro" && r() < 0.3) L.hairStyle = "curly";
    }
    // per kind
    const aid = o.aid || (kind === "elder" ? pick(r, ["cane", "bag", "rollator", "cane", "bag", "none"]) : "none");
    L.aid = aid;
    L.top = pick(r, ["tee", "tee", "polo", "hoodie", "jacket", "shirt"]);
    if (L.top === "jacket" || L.top === "hoodie" || L.top === "shirt") { L.sleeve = 2; L.cuff = true; }
    L.bottoms = r() < 0.12 ? "skirt" : r() < 0.12 ? "shorts" : "long";
    if (L.bottoms === "skirt") { L.skirtCol = L.pants; }
    const handChoice = r() < 0.5 ? -1 : 1;
    L.side = handChoice;
    switch (kind) {
      case "student":
        L.top = pick(r, ["tee", "hoodie", "tee", "polo"]);
        L.sleeve = L.top === "hoodie" ? 2 : 1;
        L.extras.push("backpack");
        if (r() < 0.45) L.headphones = true;
        if (r() < 0.4) L.extras.push("book");
        if (r() < 0.2) { L.hat = "cap"; }
        break;
      case "kid":
        L.top = "tee";
        L.sleeve = 1;
        L.bottoms = r() < 0.5 ? "shorts" : "long";
        L.belt = null;
        L.glasses = r() < 0.12;
        if (r() < 0.6) L.extras.push("backpack");
        if (r() < 0.2) { L.hat = "beanie"; }
        break;
      case "elder":
        L.top = pick(r, ["jacket", "shirt", "polo"]);
        L.sleeve = L.top === "polo" ? 1 : 2;
        L.cuff = L.sleeve === 2;
        L.glasses = r() < 0.55;
        L.bottoms = r() < 0.25 ? "skirt" : "long";
        if (L.bottoms === "skirt") L.skirtCol = pick(r, ["#6a4a6a", "#3f5f8a", "#6e6a4e", "#7a3d3d"]);
        L.shirt = quant(o.shirt || pick(r, ["#c47a8a", "#7aa0b5", "#a8b08a", "#d8c9a0", "#8a7ab0", "#b5a28a"]));
        if (aid === "cane") L.extras.push("cane");
        else if (aid === "rollator") L.extras.push("rollator");
        else if (aid === "bag") L.extras.push("bag");
        if (r() < 0.2) L.hat = "beret";
        break;
      case "apron":
      case "barista":
        L.top = "tee";
        L.sleeve = 1;
        L.bottoms = "long";
        L.belt = null;
        L.extras.push("apron");
        L.badge = true;
        if (kind === "barista") { L.extras.push("cup"); if (r() < 0.5) L.hairStyle = pick(r, ["bun", "pony", "short"]); }
        else if (r() < 0.55) L.beard = true;
        if (!o.hairStyle && kind === "apron" && r() < 0.35) L.hat = "cap";
        break;
      case "cyclist":
        L.top = "shirt";
        L.sleeve = 1;
        L.cuff = false;
        L.collarCol = L.shirt;
        L.bottoms = "shorts";
        L.belt = null;
        L.hat = "helmet";
        L.hatCol = pick(r, ["#e8586d", "#4f8ad6", "#f2b84b", "#5dbb8a", "#ffffff"]);
        L.glove = pick(r, ["#2b2b30", "#e8e3da"]);
        L.sunglasses = r() < 0.4;
        L.glasses = L.sunglasses || r() < 0.2;
        L.hairStyle = pick(r, ["short", "pony", "bob", "buzz"]);
        L.extras.push("bike");
        break;
      case "gardener":
        L.top = "shirt";
        L.sleeve = 2;
        L.cuff = false;
        L.hat = "straw";
        L.hatCol = "#e2c377";
        L.hatBand = pick(r, ["#c0504a", "#3f7a58", "#3a78c2"]);
        L.glove = pick(r, ["#e0b94a", "#6fae5a"]);
        L.pants = quant(o.pants || "#8a7a5a");
        L.bottoms = "long";
        L.boots = true;
        L.shoe = "#5c4332";
        L.belt = "#3a2c22";
        L.extras.push("pot");
        if (r() < 0.4) L.beard = true;
        break;
      case "courier":
        L.top = "tee";
        L.sleeve = 1;
        L.bottoms = "long";
        L.hat = "cap";
        L.hatCol = pick(r, ["#2c4a7a", "#2f5d4a", "#3a3d44"]);
        L.extras.push("vest", "parcel");
        L.vestCol = pick(r, ["#f4c430", "#f08a2c"]);
        break;
      case "stroller":
        L.top = pick(r, ["jacket", "hoodie", "tee"]);
        if (L.top !== "tee") { L.sleeve = 2; L.cuff = true; }
        L.extras.push("stroller");
        L.glasses = r() < 0.2;
        break;
      case "docent":
      case "agent":
        L.top = pick(r, ["shirt", "polo"]);
        L.sleeve = L.top === "shirt" ? 2 : 1;
        L.cuff = L.sleeve === 2;
        L.tucked = true;
        L.belt = "#2a2420";
        L.extras.push("lanyard", "tablet");
        L.glasses = r() < 0.4;
        if (kind === "agent") { L.top = "shirt"; L.sleeve = 2; L.cuff = true; }
        break;
      case "guard":
        L.top = "shirt";
        L.sleeve = 1;
        L.cuff = false;
        L.tucked = true;
        L.belt = "#17181a";
        if (!o.shirt) L.shirt = "#2b3a55";
        if (!o.pants) L.pants = "#1f2733";
        L.hat = r() < 0.5 ? "peaked" : "none";
        L.hatCol = shade(L.shirt, 0.85);
        L.extras.push("badge");
        break;
      case "coffee":
        L.extras.push("cup");
        if (r() < 0.35) L.extras.push("scarf");
        break;
      case "friend":
        L.top = "hoodie";
        L.sleeve = 2;
        L.hairStyle = L.hairStyle === "bald" ? "short" : L.hairStyle;
        if (r() < 0.5) L.extras.push("cup");
        break;
      default: // casual
        if (r() < 0.25) L.extras.push("cup");
        else if (r() < 0.25) L.extras.push("bag");
        else if (r() < 0.2) L.extras.push("scarf");
        else if (r() < 0.2) L.headphones = true;
        if (r() < 0.18) L.hat = pick(r, ["cap", "beanie"]);
    }
    if (o.hat) L.hat = o.hat;
    if (L.hat !== "none" && (L.hairStyle === "afro" || L.hairStyle === "curly" || L.hairStyle === "bun" || L.hairStyle === "long")) {
      if (L.hat === "helmet" || L.hat === "cap" || L.hat === "peaked" || L.hat === "straw" || L.hat === "beanie") L.hairStyle = L.hairStyle === "long" ? "pony" : "short";
    }
    if (L.hat === "beret" && L.hairStyle === "bald") L.hairStyle = "ring";
    if (L.top === "tee" || L.top === "polo") L.collarCol = shade(L.shirt, 0.9);
    // face shape by age
    L.head = {
      hk: kid ? 1.34 : elder ? 1.06 : 1.06 + r() * 0.06,
      rx: kid ? 1.06 : 1.03, ry: kid ? 0.96 : 1.0, rz: kid ? 1.0 : 0.97, jaw: kid ? 0.12 : 0.17 + r() * 0.04,
    };
    return L;
  }
  function lum(hex) {
    const c = rgb(hex);
    return 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
  }

  // ------------------------------------------------------------------ putting it together
  function dims(L) {
    const s = L.scale, kid = L.age === "kid", elder = L.age === "elder";
    const bw = kid ? 1.08 : 1.04 + L.build * 0.2;
    const D = {
      s, bw, dp: kid ? 0.82 : 0.7 + L.build * 0.06, hipW: L.top === "dress" || L.bottoms === "skirt" ? 1.05 : 1.0, chestW: 1.0,
      belly: elder ? 0.6 + L.build * 0.5 : L.build > 0.75 ? (L.build - 0.75) * 3 : 0,
      lk: kid ? 1.25 : 1.12 + L.build * 0.16, hand: kid ? 1.1 : 1,
      sw: 0.172 * s * bw, shY: 1.335 * s, upper: 0.275 * s * (kid ? 0.97 : 1), fore: 0.25 * s * (kid ? 0.97 : 1),
      ar0: 0.057 * s * (0.95 + L.build * 0.14) * (kid ? 1.1 : 1), ar1: 0.049 * s * (0.95 + L.build * 0.14) * (kid ? 1.1 : 1), ar2: 0.039 * s * (kid ? 1.1 : 1),
      wrist: {},
    };
    return D;
  }

  // Where the hands go for the things a person holds.
  function plan(L, D) {
    const s = D.s, side = L.side; // the hand that carries things
    const has = (n) => L.extras.includes(n);
    const P = {};
    if (has("cup")) {
      L.hands[side] = [side * 0.12 * s, 1.1 * s, 0.25 * s];
      L.poles = L.poles || {};
      L.poles[side] = [side * 0.5, -1, -0.2];
      P.cup = [side * 0.12 * s, 1.14 * s, 0.27 * s];
    }
    if (has("bag")) {
      const sd = has("cup") ? -side : side;
      L.hands[sd] = [sd * (D.sw + 0.02 * s), 0.78 * s, 0.05 * s];
      P.bag = [sd * (D.sw + 0.025 * s), 0.78 * s + 0.03 * s, 0.05 * s];
    }
    if (has("book") && !has("cup")) {
      L.hands[side] = [side * (D.sw - 0.02 * s), 1.02 * s, 0.17 * s];
      P.book = [side * (D.sw - 0.045 * s), 1.06 * s, 0.185 * s];
    }
    if (has("cane")) {
      const sd = -L.side;
      L.hands[sd] = [sd * (D.sw + 0.03 * s), 0.86 * s, 0.1 * s];
      P.cane = [sd * (D.sw + 0.035 * s), 0.9 * s, 0.1 * s];
    }
    if (has("rollator")) {
      for (const sd of [-1, 1]) L.hands[sd] = [sd * 0.25 * s, 0.86 * s, 0.41 * s];
      L.poles = { [-1]: [-0.6, -0.4, -1], [1]: [0.6, -0.4, -1] };
    }
    if (has("parcel")) {
      for (const sd of [-1, 1]) L.hands[sd] = [sd * 0.17 * s, 1.0 * s, 0.3 * s];
      L.poles = { [-1]: [-1, -0.5, -0.4], [1]: [1, -0.5, -0.4] };
      P.parcel = [0, 1.02 * s, 0.31 * s];
    }
    if (has("pot")) {
      for (const sd of [-1, 1]) L.hands[sd] = [sd * 0.09 * s, 1.08 * s, 0.27 * s];
      L.poles = { [-1]: [-1, -0.6, -0.3], [1]: [1, -0.6, -0.3] };
      P.pot = [0, 1.15 * s, 0.28 * s];
    }
    if (has("tablet")) {
      const sd = -L.side;
      L.hands[sd] = [sd * 0.09 * s, 1.12 * s, 0.24 * s];
      L.poles = L.poles || {};
      L.poles[sd] = [sd * 0.4, -1, -0.3];
      P.tablet = [sd * 0.09 * s, 1.17 * s, 0.25 * s];
    }
    if (has("stroller")) {
      for (const sd of [-1, 1]) L.hands[sd] = [sd * 0.2 * s, 0.98 * s, 0.4 * s];
      L.poles = { [-1]: [-0.4, -1, -0.5], [1]: [0.4, -1, -0.5] };
    }
    if (has("bike")) {
      const sd = L.side;
      P.bike = { side: sd };
      L.hands[sd] = [sd * 0.43 * s, 0.98 * s, -0.12 * s];
      L.poles = L.poles || {};
      L.poles[sd] = [sd * 0.3, -0.6, -1];
    }
    return P;
  }

  function merge(list, dx = 0, dy = 0, dz = 0) {
    let nv = 0, ni = 0;
    for (const p of list) { nv += p.n; ni += p.I.length; }
    if (!nv) return null;
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2);
    const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    let vo = 0, io = 0;
    for (const p of list) {
      for (let i = 0; i < p.n; i++) {
        pos[(vo + i) * 3] = p.P[i * 3] - dx;
        pos[(vo + i) * 3 + 1] = p.P[i * 3 + 1] - dy;
        pos[(vo + i) * 3 + 2] = p.P[i * 3 + 2] - dz;
      }
      nor.set(p.N, vo * 3);
      uv.set(p.U, vo * 2);
      for (let k = 0; k < p.I.length; k++) idx[io + k] = p.I[k] + vo;
      io += p.I.length;
      vo += p.n;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
    g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }

  // Build one person. Returns a Group: group > rig > [body, head pivot > [head, eyes]].
  AI.buildPerson = function (o = {}) {
    const L = resolveLook(o);
    const D = dims(L);
    const B = new Build();
    const kid = L.age === "kid", elder = L.age === "elder";
    // head size and place
    const hk = L.head.hk;
    const h = {
      R: 0.15 * D.s * hk, rx: L.head.rx, ry: L.head.ry, rz: L.head.rz, jaw: L.head.jaw,
      es: L.face.es, ey: L.face.ey, esz: L.face.esz, browA: L.face.browA, ny: L.face.ny, nw: L.face.nw, my: L.face.my, mw: L.face.mw, mh: L.face.mh,
      smile: L.face.smile, gaze: L.face.gaze, mouth: L.mouth, lid: L.face.lid,
    };
    const neckTop = 1.47 * D.s;
    h.cy = neckTop + h.R * 0.8 * h.ry;
    if (elder) h.cy -= 0.012;
    // plan holds, then build
    const P = plan(L, D);
    buildBody(B, L, D);
    buildArms(B, L, D);
    for (const e of L.extras) if (EXTRA[e]) EXTRA[e](B, L, D, P[e] || (e === "bike" ? P.bike : null));
    if (L.beard) {
      B.region = "head";
      B.off.set(0, h.cy, 0);
      const R = h.R, g = new THREE.SphereGeometry(1, 12, 5, 0, PI * 2, PI * 0.66, PI * 0.3);
      const bc = L.hair;
      B.put(g, bc, B.X(0, 0, 0.0, 0, 0, 0, R * h.rx * 1.045, R * h.ry * 1.04, R * h.rz * 1.045), 0.7, 1.05);
      g.dispose();
      B.ball(bc, 0, h.my * R + 0.1 * R, 0.0 + surf(h, 0, h.my * R + 0.1 * R).z + 0.004, 0.24 * R, 0.05 * R, 0.07 * R, { w: 6, h: 4, lo: 0.7, hi: 1.05 });
    }
    buildFace(B, L, h);
    buildHair(B, L, h);
    buildHat(B, L, h);
    buildHeadwear(B, L, h);

    // meshes
    const mat = palette().mat;
    const g = new THREE.Group();
    const rig = new THREE.Group();
    g.add(rig);
    const body = new THREE.Mesh(merge(B.parts.body), mat);
    body.castShadow = true;
    rig.add(body);
    const pivot = new THREE.Group();
    const py = 1.43 * D.s;
    pivot.position.set(0, py, 0.004);
    rig.add(pivot);
    const head = new THREE.Mesh(merge(B.parts.head, 0, py, 0.004), mat);
    head.castShadow = true;
    pivot.add(head);
    // eyes: their own mesh, centred on the eye line so scaling it in y blinks
    const ecy = h.cy + h.ey * h.R;
    const eg = merge(B.parts.eyes, 0, ecy, 0.004 * 0);
    const eyes = new THREE.Mesh(eg, mat);
    eyes.castShadow = false;
    eyes.position.set(0, ecy - py, 0);
    // eye pieces are placed with their z in head space; keep them in the head frame
    eg.translate(0, 0, -0.004);
    pivot.add(eyes);
    // person-space pose of the head (some kinds look down at a phone or lean in)
    g.userData = {
      tris: Math.round(B.tris), kind: L.kind, rig, body, pivot, head, eyes, pivotY: py, eyeCenterY: ecy, look: L,
      height: h.cy + h.R * 1.0, headR: h.R,
    };
    if (L.age === "elder") pivot.rotation.x = 0.05;
    return g;
  };

  // ------------------------------------------------------------------ idle life
  // A gentle breath and sway, now and then a glance (sometimes at the player), and a blink.
  function makeIdler(g, seed, spec) {
    const u = g.userData, r = rng(hash("idle" + seed)), ph = r() * 20;
    const st = { g, u, t: ph, lookT: 1 + r() * 4, tgtYaw: 0, tgtPitch: 0, yaw: 0, pitch: 0, blinkT: 1 + r() * 4, blink: -1, base: u.pivot.rotation.x, ph, r, rotY: spec.rotY, still: false };
    return st;
  }
  function stepIdler(st, dt, E) {
    const u = st.u;
    const still = !!(AI.settings && AI.settings.reduceMotion);
    if (still) {
      if (!st.still) {
        st.still = true;
        u.rig.rotation.set(0, 0, 0);
        u.body.scale.set(1, 1, 1);
        u.pivot.position.y = u.pivotY;
        u.pivot.rotation.set(st.base, 0, 0);
        u.eyes.scale.y = 1;
      }
      return;
    }
    st.still = false;
    const P = E && E.player;
    let dist2 = 0, dx = 0, dz = 0;
    if (P) {
      const gp = st.g.position;
      dx = P.x - gp.x; dz = P.z - gp.z;
      dist2 = dx * dx + dz * dz;
      if (dist2 > 40 * 40) return; // too far to matter
    }
    st.t += dt;
    const t = st.t, ph = st.ph;
    const b = Math.sin(t * 1.9 + ph);
    u.body.scale.set(1 + 0.004 * b, 1 + 0.0035 * b, 1 + 0.008 * b);
    u.pivot.position.y = u.pivotY + 0.0045 * b;
    u.rig.rotation.z = 0.012 * Math.sin(t * 0.55 + ph) + 0.005 * Math.sin(t * 1.3 + ph * 2);
    u.rig.rotation.x = 0.005 * Math.sin(t * 0.8 + ph * 3);
    // glance: choose a new direction now and then, hold, then return
    st.lookT -= dt;
    if (st.lookT <= 0) {
      const r = st.r;
      if (st.tgtYaw !== 0 || st.tgtPitch !== 0) {
        st.tgtYaw = 0; st.tgtPitch = 0;
        st.lookT = 1.5 + r() * 4;
      } else {
        let yaw = (r() - 0.5) * 1.3, pitch = (r() - 0.5) * 0.25;
        if (P && dist2 < 8 * 8 && r() < 0.5) {
          let a = Math.atan2(dx, dz) - st.rotY;
          while (a > PI) a -= PI * 2;
          while (a < -PI) a += PI * 2;
          if (Math.abs(a) < 2.0) { yaw = clamp(a, -0.85, 0.85); pitch = 0.02; }
        }
        st.tgtYaw = yaw; st.tgtPitch = pitch;
        st.lookT = 1.0 + r() * 1.8;
      }
    }
    const k = 1 - Math.exp(-dt * 5);
    st.yaw += (st.tgtYaw - st.yaw) * k;
    st.pitch += (st.tgtPitch - st.pitch) * k;
    u.pivot.rotation.y = st.yaw;
    u.pivot.rotation.x = st.base + st.pitch + 0.01 * Math.sin(t * 0.9 + ph);
    // blink
    st.blinkT -= dt;
    if (st.blink < 0 && st.blinkT <= 0) st.blink = 0;
    if (st.blink >= 0) {
      st.blink += dt / 0.16;
      if (st.blink >= 1) { st.blink = -1; st.blinkT = 2.2 + st.r() * 4.5; u.eyes.scale.y = 1; }
      else u.eyes.scale.y = 1 - 0.92 * Math.sin(st.blink * PI);
    }
  }

  // ------------------------------------------------------------------ World integration
  const seedFor = (W, x, z, o) => (W.place || "") + "|" + Math.round(x * 10) + "," + Math.round(z * 10) + "|" + (o.shirt || "");
  const MAX_HEROES = 4;

  function make(W, x, z, rotY, o) {
    const so = Object.assign({}, o);
    if (!so.kind) so.kind = castKind(W.place, x, z) || undefined;
    if (so.seed === undefined) so.seed = seedFor(W, x, z, o);
    if (!so.kind) {
      const r = rng(hash(String(so.seed) + "kind"));
      so.kind = pick(r, MIX[W.place] || MIX._);
    }
    const g = AI.buildPerson(so);
    g.position.set(x, o.y || 0, z);
    g.rotation.y = rotY;
    return g;
  }
  function animate(W, g, rotY) {
    if (!W._idlers) {
      W._idlers = [];
      W.tickers.push((dt, E) => { for (const st of W._idlers) stepIdler(st, dt, E); });
    }
    W._idlers.push(makeIdler(g, g.position.x + "," + g.position.z, { rotY }));
  }

  AI.people = {
    KINDS,
    // A person you can move or hide by name (or hide until needed). Always animated.
    add(W, x, z, rotY, o) {
      const g = make(W, x, z, rotY, o);
      for (const m of [g.userData.body, g.userData.head]) m.castShadow = true;
      animate(W, g, rotY);
      return g;
    },
    // Queue someone who just stands there. They are built when the place is finished.
    queue(W, x, z, rotY, o) {
      (W._crowd || (W._crowd = [])).push({ x, z, rotY, o });
    },
    // Build the queued people: the few nearest the start get a little life (own meshes),
    // everyone else is merged into the static scenery (one draw call for all of them).
    settle(W) {
      const crowd = W._crowd;
      if (!crowd || !crowd.length) return;
      W._crowd = null;
      const still = !!(AI.settings && AI.settings.reduceMotion);
      let sx = 0, sz = 0;
      const loc = AI.LOCATIONS && W.place ? AI.LOCATIONS[W.place] : null;
      if (loc && loc.start && loc.start.inspector) { sx = loc.start.inspector.x; sz = loc.start.inspector.z; }
      const order = crowd.map((c, i) => ({ c, i, d: Math.hypot(c.x - sx, c.z - sz) })).sort((a, b) => a.d - b.d || a.i - b.i);
      const heroes = new Set();
      if (!still) for (let k = 0; k < Math.min(MAX_HEROES, order.length); k++) heroes.add(order[k].c);
      for (const c of crowd) {
        const g = make(W, c.x, c.z, c.rotY, c.o);
        if (heroes.has(c)) {
          W.root.add(g);
          animate(W, g, c.rotY);
        } else {
          g.userData.eyes.castShadow = true; // one merged mesh for every person who stands still
          W.flatten(g);
        }
      }
    },
    cast: castKind,
    palette,
    stats() {
      const p = palette();
      return { colours: p.n, capacity: PH };
    },
  };
})();
