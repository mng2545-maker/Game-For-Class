"use strict";
/*
  World builder.
  A location file calls these helpers to build its 3D place. Measurements
  are in meters (1 inch = 0.0254 m). x runs east, z runs south, y is up.

  Everything solid is an axis-aligned box (or a ramp) that the player
  collides with. A box whose top is low enough to step onto acts as a floor;
  anything taller acts as a wall. So a 1-inch ledge stops a wheelchair
  but not someone walking, without any special code.
*/
(function () {
  const AI = window.AI;
  const IN = 0.0254;
  const FT = 0.3048;
  AI.IN = IN;
  AI.FT = FT;
  const J = 0.05; // door jamb thickness

  // Give a geometry (already in world space) UVs from its world position,
  // so textures show at real-world size and line up across pieces.
  function worldUV(g, size) {
    const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i));
      let u, v;
      if (ny > 0.5) { u = p.getX(i); v = p.getZ(i); }
      else if (nx > 0.5) { u = p.getZ(i); v = p.getY(i); }
      else { u = p.getX(i); v = p.getY(i); }
      uv.setXY(i, u / size, v / size);
    }
    uv.needsUpdate = true;
  }

  function mergeGeoms(list) {
    let nv = 0, ni = 0;
    for (const g of list) {
      nv += g.attributes.position.count;
      ni += g.index ? g.index.count : g.attributes.position.count;
    }
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2);
    const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    let vo = 0, io = 0;
    for (const g of list) {
      const c = g.attributes.position.count;
      pos.set(g.attributes.position.array, vo * 3);
      nor.set(g.attributes.normal.array, vo * 3);
      uv.set(g.attributes.uv.array, vo * 2);
      if (g.index) {
        const a = g.index.array;
        for (let k = 0; k < a.length; k++) idx[io + k] = a[k] + vo;
        io += a.length;
      } else {
        for (let k = 0; k < c; k++) idx[io + k] = vo + k;
        io += c;
      }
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

  const tmpObj = new THREE.Object3D();

  class World {
    // What a floor sounds like underfoot, from its material.
    static surfaceOf(m) {
      if (typeof m !== "string") return "hard";
      if (/^(grass|mulch)$/.test(m)) return "grass";
      if (m === "gravel") return "gravel";
      if (/^(wood|woodDark|doorWood)$/.test(m)) return "wood";
      if (/^carpet/.test(m)) return "soft";
      if (/^(tileWhite|tileFloor|lobbyTile|marble)$/.test(m)) return "tile";
      if (m === "water") return "soft";
      return "hard";
    }
    constructor(opts = {}) {
      this.root = new THREE.Group();
      this.solids = [];
      this.statics = new Map();
      this.picks = [];
      this.zones = [];
      this.areas = [];
      this.fixtures = [];
      this.doors = {};
      this.doorways = [];
      this.named = {};
      this.tickers = [];
      this.measures = {};
      this.doorInit = opts.doorInit || {};
      this.sky = opts.sky !== false;
    }

    mat(m) {
      return typeof m === "string" ? AI.mat(m) : m;
    }

    // ------------------------------------------------------------ geometry
    addGeom(g, material, o = {}) {
      const m = this.mat(material);
      if (o.worldUV !== false && m.userData.size && m.map) worldUV(g, m.userData.size);
      if (o.name || o.dyn || m.transparent) {
        const mesh = new THREE.Mesh(g, m);
        mesh.castShadow = o.shadow !== false && !m.transparent;
        mesh.receiveShadow = true;
        this.root.add(mesh);
        if (o.name) this.named[o.name] = mesh;
        return mesh;
      }
      if (!this.statics.has(m)) this.statics.set(m, { shadow: [], noshadow: [] });
      this.statics.get(m)[o.shadow === false ? "noshadow" : "shadow"].push(g);
      return null;
    }

    // Bake a finished group of parts that never moves (a parked car, a bench) into the static
    // batches, so its parts are drawn together with everything else of the same material
    // instead of one draw call each.
    flatten(g) {
      g.updateMatrixWorld(true);
      const parts = [];
      g.traverse((c) => { if (c.isMesh) parts.push(c); });
      for (const c of parts) {
        const geo = c.geometry.clone();
        geo.applyMatrix4(c.matrixWorld);
        c.geometry.dispose();
        this.addGeom(geo, c.material, { worldUV: false, shadow: c.castShadow });
      }
    }

    // Axis-aligned box from two corners.
    box(x0, y0, z0, x1, y1, z1, material, o = {}) {
      const w = Math.abs(x1 - x0), h = Math.abs(y1 - y0), d = Math.abs(z1 - z0);
      const g = new THREE.BoxGeometry(w || 0.001, h || 0.001, d || 0.001);
      g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
      const mesh = this.addGeom(g, material, o);
      let solid = null;
      if (o.solid !== false) {
        solid = this.solid(x0, y0, z0, x1, y1, z1, o);
        solid.surf = o.surf || World.surfaceOf(material);
        if (material === "glass") solid.glass = true; // you can see (and point at) a "?" through it
      }
      return { mesh, solid };
    }

    // Invisible collider.
    solid(x0, y0, z0, x1, y1, z1, o = {}) {
      const s = {
        x0: Math.min(x0, x1), x1: Math.max(x0, x1),
        y0: Math.min(y0, y1), y1: Math.max(y0, y1),
        z0: Math.min(z0, z1), z1: Math.max(z0, z1),
        on: true, kind: o.kind || null, name: o.solidName || o.name || null, msg: o.msg || null,
      };
      this.solids.push(s);
      return s;
    }

    // A flat floor whose top is at y.
    floor(x0, z0, x1, z1, y, material, o = {}) {
      return this.box(x0, y - (o.thick || 0.3), z0, x1, y, z1, material, o);
    }

    // A slab whose top slopes from yA (at the low end of the axis) to yB.
    ramp(x0, z0, x1, z1, axis, yA, yB, material, o = {}) {
      const ax0 = Math.min(x0, x1), ax1 = Math.max(x0, x1), az0 = Math.min(z0, z1), az1 = Math.max(z0, z1);
      const bottom = Math.min(yA, yB) - (o.thick || 0.3);
      const w = ax1 - ax0, d = az1 - az0;
      const g = new THREE.BoxGeometry(w, 1, d);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const lx = p.getX(i) + w / 2, lz = p.getZ(i) + d / 2;
        const t = axis === "x" ? lx / w : lz / d;
        p.setY(i, p.getY(i) > 0 ? yA + (yB - yA) * t : bottom);
      }
      g.translate(ax0 + w / 2, 0, az0 + d / 2);
      g.computeVertexNormals();
      this.addGeom(g, material, o);
      const s = this.solid(ax0, bottom, az0, ax1, Math.max(yA, yB), az1, o);
      s.surf = o.surf || World.surfaceOf(material);
      const len = axis === "x" ? w : d;
      s.ramp = { axis, a0: axis === "x" ? ax0 : az0, len, yA, yB };
      s.slope = Math.abs(yB - yA) / len;
      return s;
    }

    // Stairs rising toward dir (+1 = toward higher x/z) along axis.
    stairs(x0, z0, x1, z1, axis, dir, y0, y1, n, material, o = {}) {
      const ax0 = Math.min(x0, x1), ax1 = Math.max(x0, x1), az0 = Math.min(z0, z1), az1 = Math.max(z0, z1);
      const len = axis === "x" ? ax1 - ax0 : az1 - az0;
      const run = len / n, rise = (y1 - y0) / n;
      for (let i = 0; i < n; i++) {
        const top = y0 + rise * (i + 1);
        let a, b;
        if (dir > 0) { a = (axis === "x" ? ax0 : az0) + run * i; b = (axis === "x" ? ax0 : az0) + len; }
        else { a = (axis === "x" ? ax0 : az0); b = (axis === "x" ? ax1 : az1) - run * i; }
        if (axis === "x") this.box(a, y0 - 0.2, az0, b, top, az1, material, { ...o, kind: "stair" });
        else this.box(ax0, y0 - 0.2, a, ax1, top, b, material, { ...o, kind: "stair" });
        if (o.edge) {
          // contrast strip on the front edge of each step
          const e = dir > 0 ? (axis === "x" ? ax0 : az0) + run * i : (axis === "x" ? ax1 : az1) - run * i;
          const e2 = e + dir * (o.edgeW || 0.06);
          if (axis === "x") this.box(Math.min(e, e2), top, az0, Math.max(e, e2), top + 0.006, az1, o.edge, { solid: false, shadow: false });
          else this.box(ax0, top, Math.min(e, e2), ax1, top + 0.006, Math.max(e, e2), o.edge, { solid: false, shadow: false });
        }
      }
    }

    // A wall along an axis. axis "x": wall runs along x at z = c.
    // holes: [{a0, a1, b0, b1}] in absolute coordinates (a along the wall, b = height).
    // material may be [sideTowardLow, sideTowardHigh] to give each face its own finish.
    wall(axis, c, a0, a1, y0, y1, t, material, holes = [], o = {}) {
      const mats = Array.isArray(material) ? material : [material, material];
      const cuts = [a0, a1];
      for (const h of holes) cuts.push(Math.max(a0, Math.min(a1, h.a0)), Math.max(a0, Math.min(a1, h.a1)));
      const xs = [...new Set(cuts)].sort((p, q) => p - q);
      for (let i = 0; i < xs.length - 1; i++) {
        const sa = xs[i], sb = xs[i + 1];
        if (sb - sa < 1e-4) continue;
        const mid = (sa + sb) / 2;
        const hs = holes.filter((h) => h.a0 < mid && h.a1 > mid).sort((p, q) => p.b0 - q.b0);
        let y = y0;
        const spans = [];
        for (const h of hs) {
          if (h.b0 > y) spans.push([y, h.b0]);
          y = Math.max(y, h.b1);
        }
        if (y < y1) spans.push([y, y1]);
        for (const [b0, b1] of spans) this.wallPiece(axis, c, sa, sb, b0, b1, t, mats, o);
      }
    }

    wallPiece(axis, c, a0, a1, b0, b1, t, mats, o) {
      const half = t / 2;
      if (mats[0] === mats[1]) {
        if (axis === "x") this.box(a0, b0, c - half, a1, b1, c + half, mats[0], o);
        else this.box(c - half, b0, a0, c + half, b1, a1, mats[0], o);
        return;
      }
      if (axis === "x") {
        this.box(a0, b0, c - half, a1, b1, c, mats[0], { ...o, solid: false });
        this.box(a0, b0, c, a1, b1, c + half, mats[1], { ...o, solid: false });
        this.solid(a0, b0, c - half, a1, b1, c + half, o);
      } else {
        this.box(c - half, b0, a0, c, b1, a1, mats[0], { ...o, solid: false });
        this.box(c, b0, a0, c + half, b1, a1, mats[1], { ...o, solid: false });
        this.solid(c - half, b0, a0, c + half, b1, a1, o);
      }
    }

    // A room: four walls with holes, a floor and a ceiling.
    // holes: { n: [...], s: [...], w: [...], e: [...] } (north = low z).
    room(x0, z0, x1, z1, o) {
      const y = o.y || 0, h = o.h || 3, t = o.t || 0.2;
      const holes = o.holes || {};
      const inner = o.wall, outer = o.outer || o.wall;
      // a hair above whatever slab is under the room, so the two surfaces never fight over the same pixels
      if (o.floor) this.floor(x0, z0, x1, z1, y + 0.006, o.floor);
      if (o.ceil) this.box(x0, y + h, z0, x1, y + h + 0.15, z1, o.ceil, { solid: false, shadow: true });
      // A side you skip is where this room joins another wall. The walls that meet it stop at that wall's far
      // face (back to back with it), not at its near face, where the two would fight for the same pixels.
      const has = (k) => !o.skip || !o.skip.includes(k);
      const xa = has("w") ? x0 - t / 2 : x0 + t / 2, xb = has("e") ? x1 + t / 2 : x1 - t / 2;
      const za = z0 + t / 2, zb = z1 - t / 2;
      if (has("n")) this.wall("x", z0, xa, xb, y, y + h, t, [outer, inner], holes.n);
      if (has("s")) this.wall("x", z1, xa, xb, y, y + h, t, [inner, outer], holes.s);
      if (has("w")) this.wall("z", x0, za, zb, y, y + h, t, [outer, inner], holes.w);
      if (has("e")) this.wall("z", x1, za, zb, y, y + h, t, [inner, outer], holes.e);
      if (o.base) {
        // baseboards (none across a side that is open to another room)
        const b = 0.1, d = 0.015;
        if (has("n")) this.box(x0, y, z0 + t / 2, x1, y + b, z0 + t / 2 + d, o.base, { solid: false, shadow: false });
        if (has("s")) this.box(x0, y, z1 - t / 2 - d, x1, y + b, z1 - t / 2, o.base, { solid: false, shadow: false });
        if (has("w")) this.box(x0 + t / 2, y, z0, x0 + t / 2 + d, y + b, z1, o.base, { solid: false, shadow: false });
        if (has("e")) this.box(x1 - t / 2 - d, y, z0, x1 - t / 2, y + b, z1, o.base, { solid: false, shadow: false });
      }
    }

    // ------------------------------------------------------------ doors
    // The hole a door of clear width cw needs in a wall.
    hole(center, cw, h = 2.13, y = 0) {
      return { a0: center - cw / 2 - J, a1: center + cw / 2 + J, b0: y - 0.01, b1: y + h + J * 1.5 };
    }

    // A hinged door in a wall. o: { x, z, axis, width (clear), h, t (wall), y,
    // hinge (+1/-1 along the wall), swing (+1/-1 across the wall), name, glass,
    // panel, frame, sill (threshold height), open, handle, prompt }
    door(o) {
      const cw = o.width, h = o.h || 2.13, t = o.t || 0.2, y = o.y || 0;
      const g = new THREE.Group();
      g.position.set(o.x, y, o.z);
      const zAxis = o.axis === "z";
      if (zAxis) g.rotation.y = Math.PI / 2;
      this.root.add(g);
      const map = (lx, lz) => (zAxis ? [o.x + lz, o.z - lx] : [o.x + lx, o.z + lz]);
      const wbox = (lx0, ly0, lz0, lx1, ly1, lz1, so) => {
        const [ax, az] = map(lx0, lz0), [bx, bz] = map(lx1, lz1);
        return this.solid(ax, y + ly0, az, bx, y + ly1, bz, so || {});
      };
      const frameMat = this.mat(o.frame || "#e8e4dc");
      const mk = (w, hh, d, mat, px, py, pz, parent) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), this.mat(mat));
        m.position.set(px, py, pz);
        m.castShadow = !this.mat(mat).transparent;
        m.receiveShadow = true;
        (parent || g).add(m);
        return m;
      };
      // frame
      const ft = t + 0.04;
      mk(J, h + J * 1.5, ft, frameMat, -cw / 2 - J / 2, (h + J * 1.5) / 2, 0);
      mk(J, h + J * 1.5, ft, frameMat, cw / 2 + J / 2, (h + J * 1.5) / 2, 0);
      mk(cw + 2 * J, J * 1.5, ft, frameMat, 0, h + J * 0.75, 0);
      wbox(-cw / 2 - J, 0, -t / 2, -cw / 2, h, t / 2, { solidName: (o.name || "door") + ":jambL" });
      wbox(cw / 2, 0, -t / 2, cw / 2 + J, h, t / 2, { solidName: (o.name || "door") + ":jambR" });
      if (o.sill) {
        mk(cw, o.sill, t + 0.06, o.sillMat || "#8c8a86", 0, o.sill / 2, 0);
        wbox(-cw / 2, -0.05, -t / 2 - 0.03, cw / 2, o.sill, t / 2 + 0.03, { solidName: (o.name || "door") + ":sill" });
      }
      // panel
      let hingeL = o.hinge || -1, swingL = o.swing || 1;
      if (zAxis) hingeL = -hingeL;
      const pivot = new THREE.Group();
      pivot.position.set(hingeL * cw / 2, 0, swingL * (t / 2 - 0.03));
      g.add(pivot);
      const pw = cw + 0.01, pt = 0.045;
      const cx = -hingeL * pw / 2;
      if (o.glass) {
        const fr = o.panel || "#b9bec4";
        mk(pw, 0.12, pt, fr, cx, h - 0.06, 0, pivot);
        mk(pw, 0.25, pt, fr, cx, 0.125, 0, pivot);
        mk(0.08, h, pt, fr, cx - pw / 2 + 0.04, h / 2, 0, pivot);
        mk(0.08, h, pt, fr, cx + pw / 2 - 0.04, h / 2, 0, pivot);
        mk(pw - 0.16, h - 0.37, 0.012, "glass", cx, 0.25 + (h - 0.37) / 2, 0, pivot);
        if (o.decal) mk(pw - 0.16, 0.12, 0.016, o.decal, cx, 1.45, 0, pivot);
      } else {
        const pm = mk(pw, h - 0.01, pt, o.panel || "doorWood", cx, h / 2, 0, pivot);
        if (o.kick) mk(pw - 0.06, 0.25, pt + 0.004, "steel", cx, 0.14, 0, pivot);
        if (o.vision) mk(0.12, 0.6, pt + 0.006, "glass", cx, 1.35, 0, pivot);
        pm.userData.door = o.name;
      }
      // handle on the latch side, both faces
      const hx = -hingeL * (pw - 0.08);
      const hMat = o.handleMat || "steel";
      if (o.handle === "pull") {
        for (const s of [-1, 1]) {
          mk(0.03, 0.7, 0.03, hMat, hx, 1.05, s * 0.07, pivot);
          mk(0.03, 0.03, 0.06, hMat, hx, 1.38, s * 0.04, pivot);
          mk(0.03, 0.03, 0.06, hMat, hx, 0.72, s * 0.04, pivot);
        }
      } else if (o.handle !== "none") {
        for (const s of [-1, 1]) {
          mk(0.06, 0.06, 0.05, hMat, hx, 0.95, s * 0.045, pivot);
          mk(0.13, 0.022, 0.022, hMat, hx + hingeL * 0.05, 0.95, s * 0.075, pivot);
        }
      }
      if (o.opener) {
        // automatic opener arm box on top of the door
        mk(0.6, 0.12, 0.14, "#5c6166", -hingeL * 0.35, h + 0.15, swingL * (t / 2 + 0.08));
      }
      const name = o.name || "door" + Object.keys(this.doors).length;
      const panelSolid = wbox(-cw / 2, 0, -t / 2, cw / 2, h, t / 2, { solidName: name + ":panel" });
      const openAngle = (Math.PI / 2) * swingL * hingeL * (o.openAngle || 1);
      const door = {
        name, o, cw, pivot, solid: panelSolid, t: 0,
        isOpen: false,
        set(open, instant) {
          const was = this.isOpen;
          this.isOpen = open;
          this.solid.on = !open;
          if (!instant && was !== open && AI.audio) {
            AI.audio.door(open, [o.x, o.z]);
            if (open && o.opener) AI.audio.opener([o.x, o.z]);
          }
          if (instant) {
            this.t = open ? 1 : 0;
            this.pivot.rotation.y = openAngle * this.t;
          }
        },
      };
      this.tickers.push((dt) => {
        const target = door.isOpen ? 1 : 0;
        if (door.t !== target) {
          door.t += Math.sign(target - door.t) * Math.min(Math.abs(target - door.t), dt * (o.speed || 2));
          door.pivot.rotation.y = openAngle * (1 - Math.pow(1 - door.t, 2));
        }
      });
      const init = this.doorInit[name] != null ? this.doorInit[name] : !!o.open;
      door.set(init, true);
      this.doors[name] = door;
      // click target
      const [px0, pz0] = map(-cw / 2 - J, -t / 2 - 0.25), [px1, pz1] = map(cw / 2 + J, t / 2 + 0.25);
      this.pick([px0, y, pz0, px1, y + h, pz1], { type: "door", id: name, prompt: o.prompt, spot: o.spot });
      // helps the player line up with narrow doorways
      this.doorways.push({ x: o.x, z: o.z, axis: o.axis || "x", width: cw, depth: t });
      return door;
    }

    // Elevator-style sliding doors. o: { x, z, axis, width, h, t, name, y, time }
    slider(o) {
      const cw = o.width, h = o.h || 2.13, t = o.t || 0.2, y = o.y || 0;
      const g = new THREE.Group();
      g.position.set(o.x, y, o.z);
      const zAxis = o.axis === "z";
      if (zAxis) g.rotation.y = Math.PI / 2;
      this.root.add(g);
      const map = (lx, lz) => (zAxis ? [o.x + lz, o.z - lx] : [o.x + lx, o.z + lz]);
      const steel = this.mat("steel");
      const mk = (w, hh, d, mat, px, py, pz, parent) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), this.mat(mat));
        m.position.set(px, py, pz);
        m.castShadow = true;
        m.receiveShadow = true;
        (parent || g).add(m);
        return m;
      };
      mk(0.1, h + 0.1, t + 0.06, steel, -cw / 2 - 0.05, (h + 0.1) / 2, 0);
      mk(0.1, h + 0.1, t + 0.06, steel, cw / 2 + 0.05, (h + 0.1) / 2, 0);
      mk(cw + 0.2, 0.12, t + 0.06, steel, 0, h + 0.06, 0);
      const side = o.side || 1;
      const left = mk(cw / 2 + 0.01, h, 0.04, steel, -cw / 4, h / 2, side * (t / 2 - 0.04));
      const right = mk(cw / 2 + 0.01, h, 0.04, steel, cw / 4, h / 2, side * (t / 2 - 0.04));
      const [ax, az] = map(-cw / 2, -t / 2), [bx, bz] = map(cw / 2, t / 2);
      const solid = this.solid(ax, y, az, bx, y + h, bz, { solidName: (o.name || "slider") + ":panel" });
      const [jx0, jz0] = map(-cw / 2 - 0.1, -t / 2), [jx1, jz1] = map(-cw / 2, t / 2);
      this.solid(jx0, y, jz0, jx1, y + h, jz1);
      const [kx0, kz0] = map(cw / 2, -t / 2), [kx1, kz1] = map(cw / 2 + 0.1, t / 2);
      this.solid(kx0, y, kz0, kx1, y + h, kz1);
      const door = {
        name: o.name, o, cw, solid, t: 0, isOpen: false, timer: 0, slider: true,
        set(open, instant) {
          const was = this.isOpen;
          this.isOpen = open;
          this.solid.on = !open;
          if (!instant && was !== open && AI.audio) {
            AI.audio.door(open, [o.x, o.z]);
            if (open && o.opener) AI.audio.opener([o.x, o.z]);
          }
          if (instant) this.t = open ? 1 : 0;
        },
      };
      this.tickers.push((dt) => {
        const target = door.isOpen ? 1 : 0;
        if (door.t !== target) door.t += Math.sign(target - door.t) * Math.min(Math.abs(target - door.t), dt * 1.4);
        const s = (cw / 2) * 0.96 * door.t;
        left.position.x = -cw / 4 - s;
        right.position.x = cw / 4 + s;
      });
      door.set(this.doorInit[o.name] != null ? this.doorInit[o.name] : !!o.open, true);
      this.doors[o.name] = door;
      this.doorways.push({ x: o.x, z: o.z, axis: o.axis || "x", width: cw, depth: t });
      return door;
    }

    // ------------------------------------------------------------ details
    // A sign. rotY: 0 faces +z (south), PI faces -z, PI/2 faces +x, -PI/2 faces -x.
    sign(x, y, z, w, h, rotY, tex, o = {}) {
      const t = AI.signTexture(w, h, tex);
      const m = new THREE.MeshStandardMaterial({ map: t, roughness: tex.glare ? 0.15 : 0.6, metalness: 0 });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
      mesh.position.set(x, y, z);
      mesh.rotation.y = rotY;
      mesh.receiveShadow = true;
      this.root.add(mesh);
      if (o.backing !== false) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(w + 0.02, h + 0.02, o.depth || 0.02), this.mat(o.backMat || "#3a3a3a"));
        b.position.set(0, 0, -(o.depth || 0.02) / 2 - 0.001);
        mesh.add(b);
      }
      if (o.name) this.named[o.name] = mesh;
      return mesh;
    }

    // A ceiling or wall light. Registers a light fixture the engine lights up when the player is near.
    fixture(x, y, z, o = {}) {
      const type = o.type || "panel";
      const glow = AI.mat(o.glow || "#fff6e0", { emissive: o.glow || "#fff6e0", emissiveIntensity: o.on === false ? 0.05 : (o.glowI ?? 1.2) });
      if (type === "panel") this.box(x - 0.3, y - 0.03, z - 0.3, x + 0.3, y, z + 0.3, glow, { solid: false, shadow: false });
      else if (type === "strip") this.box(x - 0.6, y - 0.04, z - 0.1, x + 0.6, y, z + 0.1, glow, { solid: false, shadow: false });
      else if (type === "can") {
        const g = new THREE.CylinderGeometry(0.09, 0.09, 0.02, 16);
        g.translate(x, y - 0.01, z);
        this.addGeom(g, glow, { shadow: false });
      } else if (type === "sconce") this.box(x - 0.12, y - 0.15, z - 0.12, x + 0.12, y + 0.15, z + 0.12, glow, { solid: false, shadow: false });
      if (o.light !== false)
        this.fixtures.push({ x, y: y - (o.drop ?? 0.55), z, intensity: o.intensity ?? 6, color: new THREE.Color(o.color || "#fff1dc"), dist: o.dist || 12 });
    }

    // Lighting and comfort for a region. lux is what the light meter reads.
    area(x0, z0, x1, z1, o) {
      this.areas.push({ x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), ...o });
    }

    zone(x0, z0, x1, z1, id, o = {}) {
      this.zones.push({ x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), id, ...o });
    }

    // A click target. box: [x0, y0, z0, x1, y1, z1].
    pick(b, data) {
      this.picks.push({
        x0: Math.min(b[0], b[3]), y0: Math.min(b[1], b[4]), z0: Math.min(b[2], b[5]),
        x1: Math.max(b[0], b[3]), y1: Math.max(b[1], b[4]), z1: Math.max(b[2], b[5]),
        ...data,
      });
    }

    // A painted line or marking on the ground.
    paint(x0, z0, x1, z1, y, color) {
      this.box(x0, y, z0, x1, y + 0.004, z1, AI.mat(color, { rough: 0.8 }), { solid: false, shadow: false });
    }

    cyl(x, y0, z, r, h, material, o = {}) {
      const g = new THREE.CylinderGeometry(o.rTop ?? r, r, h, o.seg || 14);
      g.translate(x, y0 + h / 2, z);
      this.addGeom(g, material, { ...o, worldUV: false });
      if (o.solid !== false) this.solid(x - r, y0, z - r, x + r, y0 + h, z + r, o);
    }

    tree(x, z, s = 1, y = 0, o = {}) {
      const seed = Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1;
      const trunkH = 2.2 * s;
      this.cyl(x, y, z, 0.16 * s, trunkH + 1.2 * s, "#5b4636", { rTop: 0.1 * s, seg: 8 });
      const greens = o.greens || ["#3f6b2f", "#4b7a35", "#355f28", "#5a8a3c"];
      const n = 5;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + seed * 3;
        const r = (0.9 + ((seed * (i + 3) * 7.13) % 0.6)) * s;
        const g = new THREE.IcosahedronGeometry(r, 1);
        g.translate(x + Math.cos(a) * 0.9 * s, y + trunkH + 1.0 * s + ((i * 0.37 + seed) % 0.8) * s, z + Math.sin(a) * 0.9 * s);
        this.addGeom(g, AI.mat(greens[(i + Math.floor(seed * 4)) % greens.length], { rough: 0.95 }), { worldUV: false });
      }
      const top = new THREE.IcosahedronGeometry(1.25 * s, 1);
      top.translate(x, y + trunkH + 1.9 * s, z);
      this.addGeom(top, AI.mat(greens[Math.floor(seed * 4) % greens.length], { rough: 0.95 }), { worldUV: false });
    }

    shrub(x, z, s = 1, y = 0, color = "#3d6630") {
      const g = new THREE.IcosahedronGeometry(0.55 * s, 1);
      g.scale(1, 0.75, 1);
      g.translate(x, y + 0.35 * s, z);
      this.addGeom(g, AI.mat(color, { rough: 1 }), { worldUV: false });
    }

    hedge(x0, z0, x1, z1, h = 1, y = 0) {
      this.box(x0, y, z0, x1, y + h, z1, AI.mat("#3b6230", { rough: 1 }));
      this.box(x0 + 0.05, y + h - 0.05, z0 + 0.05, x1 - 0.05, y + h + 0.12, z1 - 0.05, AI.mat("#45703a", { rough: 1 }), { solid: false });
    }

    bench(x, z, rotY = 0, y = 0, o = {}) {
      const g = new THREE.Group();
      const wood = AI.mat(o.wood || "woodDark");
      const metal = AI.mat("#2f3236", { metal: 0.6, rough: 0.4 });
      const L = o.len || 1.8;
      const add = (geo, m, px, py, pz) => { const mesh = new THREE.Mesh(geo, m); mesh.position.set(px, py, pz); mesh.castShadow = true; mesh.receiveShadow = true; g.add(mesh); };
      for (let i = 0; i < 3; i++) add(new THREE.BoxGeometry(L, 0.04, 0.12), wood, 0, 0.45, -0.15 + i * 0.15);
      if (!o.noBack) for (let i = 0; i < 2; i++) add(new THREE.BoxGeometry(L, 0.1, 0.03), wood, 0, 0.62 + i * 0.16, -0.26);
      for (const sx of [-L / 2 + 0.15, L / 2 - 0.15]) {
        add(new THREE.BoxGeometry(0.05, 0.45, 0.45), metal, sx, 0.225, -0.05);
        if (!o.noBack) add(new THREE.BoxGeometry(0.05, 0.45, 0.05), metal, sx, 0.65, -0.27);
      }
      g.position.set(x, y, z);
      g.rotation.y = rotY;
      if (o.name) this.root.add(g); // a named bench can be moved by a fix
      else this.flatten(g);
      const c = Math.abs(Math.cos(rotY)) > 0.5;
      const hw = c ? L / 2 : 0.3, hd = c ? 0.3 : L / 2;
      const s = this.solid(x - hw, y, z - hd, x + hw, y + 0.5, z + hd, { solidName: o.name });
      if (o.name) this.named[o.name] = g;
      return s;
    }

    lamp(x, z, y = 0, o = {}) {
      const h = o.h || 4.5;
      this.cyl(x, y, z, 0.09, h, o.mat || "#2d3033", { seg: 10, rTop: 0.06 });
      if (o.band) this.cyl(x, y + 0.9, z, 0.1, 0.25, o.band, { seg: 10, solid: false });
      this.box(x - 0.25, y + h, z - 0.18, x + 0.25, y + h + 0.15, z + 0.18, o.mat || "#2d3033", { solid: false });
      this.fixture(x, y + h - 0.01, z, { type: "panel", intensity: o.intensity ?? 0, glow: "#fff3d6", glowI: 0.6, light: o.intensity > 0 });
    }

    car(x, z, rotY, color, y = 0) {
      const g = new THREE.Group();
      const body = AI.mat(color, { rough: 0.35, metal: 0.4 });
      const dark = AI.mat("#1d2024", { rough: 0.5 });
      const glass = AI.mat("#26313b", { rough: 0.1, metal: 0.6 });
      const add = (geo, m, px, py, pz, rx = 0, rz = 0) => {
        const mesh = new THREE.Mesh(geo, m);
        mesh.position.set(px, py, pz);
        mesh.rotation.set(rx, 0, rz);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        g.add(mesh);
      };
      add(new THREE.BoxGeometry(1.78, 0.62, 4.5), body, 0, 0.62, 0);
      add(new THREE.BoxGeometry(1.6, 0.5, 2.3), glass, 0, 1.15, 0.15);
      add(new THREE.BoxGeometry(1.62, 0.06, 2.0), body, 0, 1.42, 0.2);
      add(new THREE.BoxGeometry(1.8, 0.18, 0.12), dark, 0, 0.42, -2.25);
      add(new THREE.BoxGeometry(1.8, 0.18, 0.12), dark, 0, 0.42, 2.25);
      for (const [wx, wz] of [[-0.82, -1.45], [0.82, -1.45], [-0.82, 1.4], [0.82, 1.4]]) {
        const w = new THREE.CylinderGeometry(0.34, 0.34, 0.24, 18);
        add(w, dark, wx, 0.34, wz, 0, Math.PI / 2);
      }
      add(new THREE.BoxGeometry(0.3, 0.1, 0.04), AI.mat("#fff2c4", { emissive: "#fff2c4", emissiveIntensity: 0.4 }), -0.62, 0.72, -2.26);
      add(new THREE.BoxGeometry(0.3, 0.1, 0.04), AI.mat("#fff2c4", { emissive: "#fff2c4", emissiveIntensity: 0.4 }), 0.62, 0.72, -2.26);
      add(new THREE.BoxGeometry(0.3, 0.1, 0.04), AI.mat("#9e1b1b", { rough: 0.4 }), -0.62, 0.72, 2.26);
      add(new THREE.BoxGeometry(0.3, 0.1, 0.04), AI.mat("#9e1b1b", { rough: 0.4 }), 0.62, 0.72, 2.26);
      g.position.set(x, y, z);
      g.rotation.y = rotY;
      this.flatten(g); // parked cars never move
      const c = Math.abs(Math.cos(rotY)) > 0.5;
      const hw = c ? 0.92 : 2.3, hd = c ? 2.3 : 0.92;
      this.solid(x - hw, y, z - hd, x + hw, y + 1.45, z + hd);
    }

    // A window set into a wall that runs along `axis`. dir: which way it faces (+1/-1).
    window(axis, c, a0, a1, b0, b1, dir, o = {}) {
      const frame = o.frame || "#e9e6df";
      const f = 0.06;
      const glassMat = AI.mat(o.glass || "#2a3644", { rough: 0.08, metal: 0.7 });
      // d0..d1: how far out from the wall face
      const B = (p0, q0, p1, q1, m, d0, d1) => {
        const za = c + dir * d0, zb = c + dir * d1;
        const lo = Math.min(za, zb), hi = Math.max(za, zb);
        if (axis === "x") this.box(p0, q0, lo, p1, q1, hi, m, { solid: false, shadow: false });
        else this.box(lo, q0, p0, hi, q1, p1, m, { solid: false, shadow: false });
      };
      B(a0 + f, b0 + f, a1 - f, b1 - f, glassMat, 0.002, 0.008);
      B(a0, b0, a1, b0 + f, frame, 0, 0.05);
      B(a0, b1 - f, a1, b1, frame, 0, 0.05);
      B(a0, b0, a0 + f, b1, frame, 0, 0.05);
      B(a1 - f, b0, a1, b1, frame, 0, 0.05);
      if (o.mullion !== false) B((a0 + a1) / 2 - f / 3, b0, (a0 + a1) / 2 + f / 3, b1, frame, 0, 0.04);
      if (o.sill) B(a0 - 0.05, b0 - 0.06, a1 + 0.05, b0, o.sill, 0, 0.1);
    }

    // A person who faces +z when rotY is 0 (see js/people.js for the look and the options).
    // Someone with a name can be moved or hidden by the game, so they stay a Group. Everyone
    // else is built when the place is finished and merged into the static scenery.
    person(x, z, rotY = 0, o = {}) {
      if (!o.name && !o.hide) {
        AI.people.queue(this, x, z, rotY, o);
        return;
      }
      const g = AI.people.add(this, x, z, rotY, o);
      if (o.hide) g.visible = false;
      this.root.add(g);
      if (o.name) this.named[o.name] = g;
      return g;
    }

    // Take something away, e.g. when someone moves it for you.
    remove(name) {
      for (const [k, m] of Object.entries(this.named)) if (k === name || k.startsWith(name + "_")) m.visible = false;
      for (const s of this.solids) if (s.name === name) s.on = false;
    }

    // Railing from point to point (x, z) at height above y.
    railing(pts, y, o = {}) {
      const h = o.h || 0.9, r = o.r || 0.022, m = o.mat || "metal";
      const yA = Array.isArray(y) ? y : pts.map(() => y);
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
        const ay = yA[i], by = yA[i + 1];
        const len = Math.hypot(bx - ax, bz - az, by - ay);
        const g = new THREE.CylinderGeometry(r, r, len, 8);
        g.rotateZ(Math.PI / 2);
        const dir = new THREE.Vector3(bx - ax, by - ay, bz - az).normalize();
        const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir);
        tmpObj.position.set((ax + bx) / 2, (ay + by) / 2 + h, (az + bz) / 2);
        tmpObj.quaternion.copy(q);
        tmpObj.scale.set(1, 1, 1);
        tmpObj.updateMatrix();
        g.applyMatrix4(tmpObj.matrix);
        this.addGeom(g, m, { worldUV: false, shadow: true });
        // posts
        const steps = Math.max(1, Math.round(len / 1.5));
        for (let k = 0; k <= steps; k++) {
          if (k === steps && i < pts.length - 2) continue;
          const t = k / steps;
          const px = ax + (bx - ax) * t, pz = az + (bz - az) * t, py = ay + (by - ay) * t;
          this.cyl(px, py, pz, r, h, m, { seg: 6, solid: o.solid !== false });
        }
        if (o.mid !== false) {
          const g2 = g.clone();
          g2.translate(0, -h / 2, 0);
          this.addGeom(g2, m, { worldUV: false });
        }
        // a continuous invisible barrier along the whole run, so nobody squeezes between the posts,
        // steps through the gap under the rail, or hops over it and falls off a ramp or a stair
        if (o.solid !== false) {
          const flat = Math.abs(bx - ax) < 1e-3 || Math.abs(bz - az) < 1e-3;
          const run = Math.hypot(bx - ax, bz - az);
          const pieces = Math.max(1, Math.ceil(run / (flat ? 0.6 : 0.2)));
          const th = 0.07;
          for (let k = 0; k < pieces; k++) {
            const t0 = k / pieces, t1 = (k + 1) / pieces;
            const x0 = ax + (bx - ax) * t0, x1 = ax + (bx - ax) * t1;
            const z0 = az + (bz - az) * t0, z1 = az + (bz - az) * t1;
            const y0 = ay + (by - ay) * t0, y1 = ay + (by - ay) * t1;
            this.solid(Math.min(x0, x1) - th, Math.min(y0, y1) - 0.05, Math.min(z0, z1) - th, Math.max(x0, x1) + th, Math.max(y0, y1) + h + 0.1, Math.max(z0, z1) + th, { name: "railing" });
          }
        }
      }
    }

    // A yellow tape line with a label, shown after the inspector measures something.
    measure(id, a, b, label) {
      this.measures[id] = { a, b, label };
    }

    // ------------------------------------------------------------ finish
    finish() {
      AI.people.settle(this); // people who just stand there join the static batches
      for (const [m, lists] of this.statics) {
        for (const key of ["shadow", "noshadow"]) {
          const list = lists[key];
          if (!list.length) continue;
          const mesh = new THREE.Mesh(mergeGeoms(list), m);
          mesh.castShadow = key === "shadow";
          mesh.receiveShadow = true;
          mesh.matrixAutoUpdate = false;
          this.root.add(mesh);
        }
      }
      this.statics.clear();
      this.buildGrid();
    }

    buildGrid() {
      this.grid = new Map();
      this.solids.forEach((s, i) => this.addToGrid(s, i));
    }
    addToGrid(s, i) {
      const C = 4;
      for (let gx = Math.floor(s.x0 / C); gx <= Math.floor(s.x1 / C); gx++)
        for (let gz = Math.floor(s.z0 / C); gz <= Math.floor(s.z1 / C); gz++) {
          const k = gx * 100003 + gz;
          if (!this.grid.has(k)) this.grid.set(k, []);
          this.grid.get(k).push(s);
        }
    }
    near(x0, z0, x1, z1, out) {
      const C = 4;
      out.length = 0;
      const stamp = (this._stamp = (this._stamp || 0) + 1);
      for (let gx = Math.floor(x0 / C); gx <= Math.floor(x1 / C); gx++)
        for (let gz = Math.floor(z0 / C); gz <= Math.floor(z1 / C); gz++) {
          const list = this.grid.get(gx * 100003 + gz);
          if (!list) continue;
          for (const s of list) if (s._stamp !== stamp) { s._stamp = stamp; out.push(s); }
        }
      return out;
    }

    dispose() {
      this.root.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material && o.material.map && !o.material.map.userData.size) o.material.map.dispose();
      });
    }
  }

  // Height of a solid's top at (x, z).
  World.topAt = function (s, x, z) {
    if (!s.ramp) return s.y1;
    const r = s.ramp;
    const a = r.axis === "x" ? x : z;
    const t = Math.max(0, Math.min(1, (a - r.a0) / r.len));
    return r.yA + (r.yB - r.yA) * t;
  };

  AI.World = World;
})();
