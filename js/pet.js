/*
  The pet you earn by scoring 50% or more on an inspection.
  A small dog or cat built from simple shapes. It trots after you, sits when you stop,
  wags its tail, and hops when you pet it (point at it and click).
*/
(function () {
  const AI = window.AI;

  AI.PET_COATS = {
    dog: [
      { id: "golden", label: "Golden", body: "#d9a15b", light: "#f3dcb4", ear: "#b8783a" },
      { id: "black", label: "Black and tan", body: "#2b2622", light: "#c58a4a", ear: "#1c1815" },
      { id: "spotted", label: "White with brown ears", body: "#f1ece4", light: "#ffffff", ear: "#7a4a2a" },
    ],
    cat: [
      { id: "orange", label: "Orange tabby", body: "#e08a3c", light: "#f7d3a8", ear: "#c4702a" },
      { id: "gray", label: "Gray", body: "#8a8f96", light: "#d9dce0", ear: "#6d7278" },
      { id: "tuxedo", label: "Black and white", body: "#232325", light: "#f4f4f2", ear: "#161617" },
    ],
  };
  AI.PET_NAMES = { dog: ["Biscuit", "Scout", "Pepper", "Waffles"], cat: ["Miso", "Juniper", "Pickle", "Noodle"] };

  const M = (c, o = {}) => AI.mat(c, { rough: o.rough ?? 0.75, ...(o.metal ? { metal: o.metal } : {}) });
  const SPEC = { dog: { r: 0.18, step: 0.22, down: 99, body: 0.6 }, cat: { r: 0.14, step: 0.22, down: 99, body: 0.45 } };

  function mesh(geo, mat, x, y, z, parent) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    parent.add(m);
    return m;
  }

  // Facing +z. Returns the parts that move.
  function buildModel(kind, coatId, vest) {
    const coat = (AI.PET_COATS[kind] || AI.PET_COATS.dog).find((c) => c.id === coatId) || AI.PET_COATS[kind][0];
    const dog = kind !== "cat";
    const root = new THREE.Group();
    const torso = new THREE.Group(); // tilts back when sitting
    root.add(torso);
    const body = M(coat.body), light = M(coat.light), ear = M(coat.ear);
    const dark = M("#141414", { rough: 0.25 });
    const s = dog ? 1 : 0.8; // cats are smaller
    const hip = 0.2 * s;
    torso.position.set(0, hip, -0.12 * s);
    // body: a rounded capsule lying along z
    const b = mesh(new THREE.CapsuleGeometry(0.115 * s, 0.26 * s, 6, 12), body, 0, 0.1 * s, 0.12 * s, torso);
    b.rotation.x = Math.PI / 2;
    mesh(new THREE.SphereGeometry(0.085 * s, 12, 8), light, 0, 0.06 * s, 0.22 * s, torso).scale.set(1, 0.8, 1.2); // chest
    // head
    const head = new THREE.Group();
    head.position.set(0, 0.25 * s, 0.32 * s);
    torso.add(head);
    mesh(new THREE.SphereGeometry(0.105 * s, 16, 12), body, 0, 0, 0, head).scale.set(1, 0.95, 1);
    if (dog) {
      const snout = mesh(new THREE.CapsuleGeometry(0.05, 0.05, 4, 10), light, 0, -0.035, 0.1, head);
      snout.rotation.x = Math.PI / 2;
      mesh(new THREE.SphereGeometry(0.024, 10, 8), dark, 0, -0.015, 0.165, head); // nose
      for (const sx of [-1, 1]) {
        const e = mesh(new THREE.SphereGeometry(0.06, 10, 8), ear, sx * 0.085, 0.02, -0.01, head);
        e.scale.set(0.45, 1.1, 0.8);
        e.rotation.z = sx * 0.35;
      }
    } else {
      mesh(new THREE.SphereGeometry(0.045, 10, 8), light, 0, -0.03 * s, 0.075 * s, head).scale.set(1.2, 0.7, 0.8); // muzzle
      mesh(new THREE.SphereGeometry(0.013, 8, 6), M("#e8a0a8"), 0, -0.015 * s, 0.11 * s, head); // nose
      for (const sx of [-1, 1]) {
        const e = mesh(new THREE.ConeGeometry(0.035, 0.07, 4), ear, sx * 0.05, 0.09, 0, head);
        e.rotation.z = -sx * 0.25;
      }
    }
    for (const sx of [-1, 1]) {
      mesh(new THREE.SphereGeometry(0.019 * (dog ? 1 : 1.15), 10, 8), dark, sx * 0.042 * s, 0.025 * s, 0.088 * s, head);
      mesh(new THREE.SphereGeometry(0.006, 6, 4), M("#ffffff", { rough: 0.2 }), sx * 0.042 * s + 0.006, 0.033 * s, 0.103 * s, head);
    }
    // collar
    const collar = mesh(new THREE.TorusGeometry(0.075 * s, 0.014, 6, 18), M(vest ? "#f2c230" : "#c0392b", { rough: 0.5 }), 0, 0.17 * s, 0.27 * s, torso);
    collar.rotation.x = Math.PI / 2 - 0.5;
    // the inspector vest from the pro kit: bright yellow with a reflective stripe
    if (vest) {
      const v = mesh(new THREE.CylinderGeometry(0.122 * s, 0.122 * s, 0.2 * s, 14, 1, true, Math.PI * 0.5, Math.PI), M("#e8ff3a", { rough: 0.6 }), 0, 0.1 * s, 0.1 * s, torso);
      v.rotation.x = Math.PI / 2;
      v.rotation.y = Math.PI;
      const st = mesh(new THREE.CylinderGeometry(0.124 * s, 0.124 * s, 0.03 * s, 14, 1, true, Math.PI * 0.5, Math.PI), M("#d9dde0", { rough: 0.2, metal: 0.6 }), 0, 0.1 * s, 0.1 * s, torso);
      st.rotation.x = Math.PI / 2;
      st.rotation.y = Math.PI;
    }
    // legs hang from hips and shoulders so they can swing
    const legs = [];
    const legGeo = new THREE.CapsuleGeometry((dog ? 0.032 : 0.024) * s, 0.13 * s, 4, 8);
    for (const [lx, lz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
      const pivot = new THREE.Group();
      pivot.position.set(lx * 0.07 * s, 0.03 * s, (lz > 0 ? 0.24 : -0.01) * s);
      torso.add(pivot);
      mesh(legGeo, body, 0, -0.1 * s, 0, pivot);
      mesh(new THREE.SphereGeometry((dog ? 0.036 : 0.027) * s, 8, 6), light, 0, -0.19 * s, 0.012, pivot).scale.set(1, 0.6, 1.25); // paw
      legs.push(pivot);
    }
    // tail
    const tail = new THREE.Group();
    tail.position.set(0, 0.14 * s, -0.04 * s);
    torso.add(tail);
    const tl = dog ? 0.18 : 0.3;
    const tg = new THREE.CylinderGeometry(0.012, dog ? 0.028 : 0.02, tl, 8);
    tg.translate(0, tl / 2, 0);
    mesh(tg, body, 0, 0, 0, tail);
    tail.rotation.x = dog ? -0.9 : -0.35;
    return { root, torso, head, legs, tail, s, dog };
  }

  class Pet {
    constructor(info) {
      this.info = info; // { kind, coat, name, vest }
      this.kind = info.kind === "cat" ? "cat" : "dog";
      this.spec = SPEC[this.kind];
      this.parts = buildModel(this.kind, info.coat, info.vest);
      this.p = { x: 0, z: 0, y: 0, vx: 0, vz: 0, vy: 0, mode: "pet" };
      this.yaw = 0;
      this.sit = 0;
      this.still = 0;
      this.phase = 0;
      this.happy = 0;
      this.hop = 0;
      this.stuck = 0;
      this.pick = { type: "pet", id: "pet", prompt: `Pet ${info.name}`, x0: 0, x1: 0, y0: 0, y1: 0, z0: 0, z1: 0, bias: -0.4 };
      this.lastPlayer = null;
    }

    // Put the pet into a freshly built place. It keeps its spot if the place is only being rebuilt.
    attach(E, W) {
      this.E = E;
      W.root.add(this.parts.root);
      W.picks.push(this.pick);
      W.tickers.push((dt) => this.update(dt));
      const P = E.player;
      if (!this.lastPlayer || Math.hypot(P.x - this.lastPlayer[0], P.z - this.lastPlayer[1]) > 3) this.heel();
      this.update(0);
      return this;
    }

    // Where I'd like to be. Trailing behind you on a loose leash while you move; when you
    // stop, a spot ahead and to your right where you can see me.
    spots() {
      const P = this.E.player;
      const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), rx = Math.cos(P.yaw), rz = -Math.sin(P.yaw);
      const at = (f, r) => [P.x + fx * f + rx * r, P.z + fz * f + rz * r];
      return [at(1.8, 1.0), at(1.2, 1.0), at(0.7, 0.9), at(1.2, -1.0), at(-0.6, 0.9), at(-0.9, 0), at(0, -0.8), at(0, 0)];
    }

    // The first of those spots that isn't inside a wall or up on a ledge.
    sideSpot() {
      const E = this.E, P = E.player;
      const tmp = { x: 0, z: 0, y: 0 };
      const list = this.spots();
      for (const [x, z] of list) {
        tmp.x = x;
        tmp.z = z;
        tmp.y = E.groundAt(x, z, P.y + 0.5).y;
        if (Math.abs(tmp.y - P.y) < 0.6 && E.penetration(tmp, this.spec) < 0.01) return [x, z];
      }
      return list[list.length - 1];
    }

    heel() {
      const E = this.E, p = this.p, P = E.player;
      const [x, z] = this.sideSpot();
      p.x = x;
      p.z = z;
      p.y = E.groundAt(x, z, P.y + 0.5).y;
      p.vx = p.vz = 0;
      this.yaw = Math.atan2(P.x - p.x, P.z - p.z);
      this.stuck = 0;
      this.chasing = false;
    }

    petted() {
      this.happy = 3;
      this.hop = 1;
    }

    update(dt) {
      const E = this.E, P = E.player, p = this.p, parts = this.parts;
      if (!E || !E.world) return;
      const still = !!(AI.settings && AI.settings.reduceMotion);
      // you jumped somewhere (a teleport, "Go there", a new floor): catch up at once
      if (this.lastPlayer && Math.hypot(P.x - this.lastPlayer[0], P.z - this.lastPlayer[1]) > 2.5) this.heel();
      this.lastPlayer = [P.x, P.z];
      const toYou = Math.hypot(P.x - p.x, P.z - p.z);
      // are you standing still?
      if (dt > 0) {
        const lp = this._lp || [P.x, P.z];
        this.pStill = Math.hypot(P.x - lp[0], P.z - lp[1]) / dt < 0.15 ? (this.pStill || 0) + dt : 0;
        this._lp = [P.x, P.z];
      }
      let tx = p.x, tz = p.z;
      if ((this.pStill || 0) > 1 && toYou < 4) {
        [tx, tz] = this.sideSpot();
      } else if (toYou > 2.3 || (this.chasing && toYou > 1.4)) {
        this.chasing = true;
        const ux = (p.x - P.x) / (toYou || 1), uz = (p.z - P.z) / (toYou || 1);
        tx = P.x + ux * 1.3;
        tz = P.z + uz * 1.3;
      } else this.chasing = false;
      const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
      let speed = 0;
      if (dt > 0 && !E.paused) {
        if (d > 0.25 && (toYou > 0.55 || (this.pStill || 0) > 1)) {
          speed = Math.min(6.5, 1.2 + d * 2.2);
          const vx = (dx / d) * speed, vz = (dz / d) * speed;
          p.vx += (vx - p.vx) * Math.min(1, dt * 8);
          p.vz += (vz - p.vz) * Math.min(1, dt * 8);
        } else {
          p.vx *= Math.max(0, 1 - dt * 10);
          p.vz *= Math.max(0, 1 - dt * 10);
        }
        const ox = p.x, oz = p.z;
        const steps = Math.max(1, Math.ceil(Math.hypot(p.vx, p.vz) * dt / 0.08));
        for (let i = 0; i < steps; i++) {
          p.x += (p.vx * dt) / steps;
          p.z += (p.vz * dt) / steps;
          E.collide(p, this.spec);
        }
        const g = E.groundAt(p.x, p.z, p.y + this.spec.step);
        p.y += (g.y - p.y) * Math.min(1, dt * 14);
        // blocked by a wall for a while, or left far behind: trot back to your side
        const moved = Math.hypot(p.x - ox, p.z - oz);
        this.stuck = d > 1 && moved < 0.2 * speed * dt ? this.stuck + dt : 0;
        if (this.stuck > 1.2 || toYou > 9 || Math.abs(p.y - P.y) > 1.5) this.heel();
        speed = Math.hypot(p.vx, p.vz);
      }
      // face where it's going, or you
      const want = speed > 0.25 ? Math.atan2(p.vx, p.vz) : Math.atan2(P.x - p.x, P.z - p.z);
      let dy = want - this.yaw;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      this.yaw += dy * Math.min(1, dt * 6);
      // sit after standing still a moment
      this.still = speed < 0.2 ? this.still + dt : 0;
      const sitWant = this.still > 1.2 ? 1 : 0;
      this.sit += (sitWant - this.sit) * Math.min(1, dt * 4);
      this.happy = Math.max(0, this.happy - dt);
      this.hop = Math.max(0, this.hop - dt * 2.2);
      // animate
      this.phase += dt * (still ? 0 : speed * 9);
      const swing = Math.min(0.75, speed * 0.25) * (still ? 0 : 1);
      const L = parts.legs;
      L[0].rotation.x = Math.sin(this.phase) * swing;
      L[3].rotation.x = Math.sin(this.phase) * swing - this.sit * 1.25;
      L[1].rotation.x = -Math.sin(this.phase) * swing;
      L[2].rotation.x = -Math.sin(this.phase) * swing - this.sit * 1.25;
      parts.torso.rotation.x = -this.sit * 0.5;
      parts.torso.position.y = parts.s * (0.2 - this.sit * 0.05) + (still ? 0 : Math.abs(Math.sin(this.phase)) * swing * 0.03);
      const t = performance.now() / 1000;
      const wag = still ? 0 : Math.sin(t * (this.happy > 0 ? 22 : toYou < 2.5 ? 11 : 5)) * (this.happy > 0 ? 0.7 : 0.35);
      parts.tail.rotation.z = wag;
      parts.head.rotation.x = this.sit > 0.5 ? -0.25 : 0; // looks up at you
      parts.head.rotation.z = still ? 0 : Math.sin(t * 1.3) * 0.08 * this.sit;
      const hopY = Math.sin(this.hop * Math.PI) * 0.18;
      parts.root.position.set(p.x, p.y + hopY, p.z);
      parts.root.rotation.y = this.yaw;
      // click target follows the pet
      const r = this.spec.r + 0.05, k = this.pick;
      k.x0 = p.x - r; k.x1 = p.x + r; k.z0 = p.z - r; k.z1 = p.z + r; k.y0 = p.y; k.y1 = p.y + this.spec.body;
    }
  }

  AI.Pet = Pet;
})();
