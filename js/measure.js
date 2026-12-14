/*
  Measuring in the world. After you pick the right tool in the inspection panel, you use it on the
  thing itself, with the mouse (or the crosshair and E):
  - Tape measure: click one end, then the other. The tape stretches between them and reads out as you go.
  - Laser measure (pro kit): one click. The laser finds the other side.
  - Angle finder, light meter, force gauge, stopwatch, look closely: click the spot. The tool sits
    there and its reading counts up.
  Players who can't aim can press "Measure for me" instead.
*/
(function () {
  const AI = window.AI;
  const IN = 0.0254;
  const YELLOW = "#ffcf26", RED = "#ff3b30";

  const STEPS = {
    tape: ["Tape measure: click one end of what you're measuring.", "Now click the other end."],
    laser: ["Laser measure: click one side. The laser finds the other."],
    angle: ["Angle finder: click the slope to set it down."],
    light: ["Light meter: click the floor where people walk."],
    force: ["Force gauge: click the door to pull it with the gauge."],
    timer: ["Stopwatch: click the door to time it as it closes."],
    look: ["Look closely: click it."],
  };

  // Where a ray first enters a box, or null.
  function rayBox(o, d, b, max = 6) {
    let t0 = 0, t1 = max;
    for (const [lo, hi, oo, dd] of [[b.x0, b.x1, o.x, d.x], [b.y0, b.y1, o.y, d.y], [b.z0, b.z1, o.z, d.z]]) {
      if (Math.abs(dd) < 1e-9) {
        if (oo < lo || oo > hi) return null;
        continue;
      }
      let a = (lo - oo) / dd, c = (hi - oo) / dd;
      if (a > c) [a, c] = [c, a];
      t0 = Math.max(t0, a);
      t1 = Math.min(t1, c);
      if (t0 > t1) return null;
    }
    return t0;
  }

  const firstNumber = (s) => {
    const m = String(s).match(/(\d+(?:\.\d+)?)/);
    return m ? parseFloat(m[1]) : null;
  };
  const inches = (m) => {
    const i = m / IN;
    return i < 10 ? `${(Math.round(i * 4) / 4).toFixed(2).replace(/\.?0+$/, "")} in` : `${Math.round(i)} in`;
  };

  class Measure {
    constructor(E) {
      this.E = E;
      this.group = new THREE.Group();
      this.group.renderOrder = 11;
      E.scene.add(this.group);
      this.active = null;
      this.lineMat = new THREE.MeshBasicMaterial({ color: YELLOW, depthTest: false, fog: false });
      this.laserMat = new THREE.MeshBasicMaterial({ color: RED, depthTest: false, fog: false, transparent: true, opacity: 0.9 });
      this.dotGeo = new THREE.SphereGeometry(0.022, 10, 8);
      this.barGeo = new THREE.CylinderGeometry(0.008, 0.008, 1, 6, 1, true);
      this.barGeo.rotateX(Math.PI / 2); // along z, length 1
    }

    // spot: the spot being inspected; tool: its tool id; o.laser: use the laser; o.done(): called when the reading is in.
    start(spot, tool, o = {}) {
      this.clear();
      const h = spot.hit;
      const pad = 0.35;
      const box = { x0: Math.min(h[0], h[3]) - pad, x1: Math.max(h[0], h[3]) + pad, y0: Math.min(h[1], h[4]) - pad, y1: Math.max(h[1], h[4]) + pad, z0: Math.min(h[2], h[5]) - pad, z1: Math.max(h[2], h[5]) + pad };
      const kind = tool === "tape" && o.laser ? "laser" : tool;
      this.active = { spot, tool, kind, box, points: [], done: o.done, onStep: o.onStep, t: 0, finishing: 0, value: null, label: null };
      this.step();
      return this;
    }

    get hint() {
      const A = this.active;
      if (!A) return "";
      const s = STEPS[A.kind] || STEPS.look;
      return A.finishing ? "" : s[Math.min(A.points.length, s.length - 1)];
    }

    step() {
      if (this.active && this.active.onStep) this.active.onStep(this.hint);
    }

    cancel() {
      this.clear();
    }

    clear() {
      this.active = null;
      for (const c of [...this.group.children]) {
        this.group.remove(c);
        if (c.material && c.material.map) c.material.map.dispose();
        if (c.isSprite && c.material) c.material.dispose();
      }
    }

    // The point on the target that the crosshair (or the mouse) is over, or null.
    aim(ndc) {
      const E = this.E, A = this.active;
      const o = new THREE.Vector3(), d = new THREE.Vector3();
      E.camera.getWorldPosition(o);
      if (ndc) d.set(ndc[0], ndc[1], 0.5).unproject(E.camera).sub(o).normalize();
      else E.camera.getWorldDirection(d);
      const t = rayBox(o, d, A.box);
      return t == null ? null : o.clone().addScaledVector(d, t + 0.001);
    }

    // A click while measuring. Returns a message if the click missed.
    click(ndc) {
      const A = this.active;
      if (!A || A.finishing) return null;
      const p = this.aim(ndc);
      const name = A.spot.name.toLowerCase();
      if (!p) return `Point at the ${name} to measure it.`;
      const m = A.spot.measure;
      const ends = m ? [new THREE.Vector3(...m.a), new THREE.Vector3(...m.b)] : null;
      if (A.kind === "tape") {
        if (!A.points.length) {
          // hook the tape on the nearest end, if there is a marked one close by
          let q = p;
          if (ends) {
            const k = ends[0].distanceTo(p) <= ends[1].distanceTo(p) ? 0 : 1;
            if (ends[k].distanceTo(p) < 0.6) { q = ends[k].clone(); A.hook = k; }
          }
          A.points.push(q);
          this.dot(q, YELLOW);
          if (AI.audio) AI.audio.ui("click");
          this.step();
          return null;
        }
        const a = A.points[0];
        let b = p;
        if (p.distanceTo(a) < 0.08) return "Pull the tape farther: click the other end.";
        if (ends && A.hook != null) b = ends[1 - A.hook].clone();
        else if (ends) {
          // not hooked on a marked end: measure the marked span anyway
          A.points[0] = ends[0].clone();
          b = ends[1].clone();
        }
        A.points.push(b);
        this.finish(A.spot.reading);
        return null;
      }
      if (A.kind === "laser") {
        let a = p, b = null;
        if (ends) {
          const k = ends[0].distanceTo(p) <= ends[1].distanceTo(p) ? 0 : 1;
          a = ends[k].clone();
          b = ends[1 - k].clone();
        } else b = p.clone().add(new THREE.Vector3(0.6, 0, 0));
        A.points.push(a, b);
        this.dot(a, RED);
        A.laserT = 0;
        this.finish(A.spot.reading);
        if (AI.audio) AI.audio.ui("click");
        return null;
      }
      // one-click tools: set the tool down where you clicked
      A.points.push(p);
      this.prop(A.kind, p);
      this.finish(A.spot.reading);
      if (AI.audio) AI.audio.ui("click");
      return null;
    }

    // Skip the aiming: measure the spot directly. instant: no animation (for tests).
    auto(instant) {
      const A = this.active;
      if (!A || A.finishing) return;
      const h = A.spot.hit;
      const c = new THREE.Vector3((h[0] + h[3]) / 2, (h[1] + h[4]) / 2, (h[2] + h[5]) / 2);
      const m = A.spot.measure;
      if (A.kind === "tape" || A.kind === "laser") {
        A.points = m ? [new THREE.Vector3(...m.a), new THREE.Vector3(...m.b)] : [c.clone().add(new THREE.Vector3(-0.3, 0, 0)), c.clone().add(new THREE.Vector3(0.3, 0, 0))];
        this.dot(A.points[0], A.kind === "laser" ? RED : YELLOW);
      } else {
        A.points = [c];
        this.prop(A.kind, c);
      }
      this.finish(A.spot.reading);
      if (instant) {
        A.finishing = 2;
        this.update(0);
      }
    }

    finish(reading) {
      const A = this.active;
      A.finishing = 0.001;
      A.reading = reading;
      A.target = firstNumber(reading);
      this.step();
    }

    dot(p, color) {
      const d = new THREE.Mesh(this.dotGeo, color === RED ? this.laserMat : this.lineMat);
      d.position.copy(p);
      d.renderOrder = 11;
      this.group.add(d);
      return d;
    }

    bar(a, b, mat) {
      let m = this.group.children.find((c) => c.userData.bar === mat);
      if (!m) {
        m = new THREE.Mesh(this.barGeo, mat);
        m.userData.bar = mat;
        m.renderOrder = 11;
        this.group.add(m);
      }
      const len = a.distanceTo(b);
      m.visible = len > 0.005;
      m.position.copy(a).add(b).multiplyScalar(0.5);
      m.lookAt(b);
      m.scale.set(1, 1, Math.max(0.001, len));
      return m;
    }

    label(text, at) {
      const A = this.active;
      if (A.labelText === text && A.label) {
        A.label.position.copy(at);
        return;
      }
      A.labelText = text;
      if (A.label) {
        A.label.material.map.dispose();
        A.label.material.dispose();
        this.group.remove(A.label);
      }
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: AI.labelTexture(text), depthTest: false, transparent: true, fog: false }));
      const w = 0.09 * Math.max(4, text.length * 0.62);
      sp.scale.set(w, 0.13, 1);
      sp.renderOrder = 12;
      sp.position.copy(at);
      this.group.add(sp);
      A.label = sp;
    }

    // A small model of the tool, set down at p.
    prop(kind, p) {
      const g = new THREE.Group();
      const M = (c, o) => AI.mat(c, o || { rough: 0.5 });
      const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
      if (kind === "angle") {
        add(new THREE.BoxGeometry(0.6, 0.035, 0.05), M("#f28c28"), 0, 0.02, 0);
        add(new THREE.BoxGeometry(0.08, 0.02, 0.03), M("#9be36a", { rough: 0.2 }), 0, 0.045, 0);
      } else if (kind === "light") {
        add(new THREE.BoxGeometry(0.09, 0.03, 0.16), M("#3a3d42"), 0, 0.015, 0);
        add(new THREE.BoxGeometry(0.07, 0.005, 0.07), M("#c9e8ff", { rough: 0.2 }), 0, 0.032, -0.03);
        add(new THREE.SphereGeometry(0.025, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), M("#f4f4f4", { rough: 0.3 }), 0, 0.03, 0.045);
      } else if (kind === "force") {
        add(new THREE.CylinderGeometry(0.035, 0.035, 0.16, 12), M("#2f6fd6"), 0, 0, 0).rotation.z = Math.PI / 2;
        add(new THREE.TorusGeometry(0.03, 0.007, 6, 12), M("#c0c4c8", { rough: 0.3, metal: 0.6 }), 0.1, 0, 0);
      } else if (kind === "timer") {
        add(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 18), M("#d33a2c"), 0, 0, 0).rotation.x = Math.PI / 2;
        add(new THREE.CylinderGeometry(0.04, 0.04, 0.022, 18), M("#f6f3ea", { rough: 0.3 }), 0, 0, 0.002).rotation.x = Math.PI / 2;
      } else {
        add(new THREE.TorusGeometry(0.06, 0.01, 8, 20), M("#2b2b2b", { rough: 0.4 }), 0, 0, 0);
        add(new THREE.CircleGeometry(0.06, 20), AI.mat("glass", { opacity: 0.25 }), 0, 0, 0);
      }
      g.position.copy(p);
      if (kind === "angle" || kind === "light") {
        // lie flat on the surface you clicked
        g.position.y -= 0.01;
        g.rotation.y = this.E.player.yaw;
      } else g.lookAt(this.E.camera.getWorldPosition(new THREE.Vector3()));
      g.traverse((c) => (c.renderOrder = 10));
      this.group.add(g);
      return g;
    }

    update(dt) {
      const A = this.active;
      if (!A) return;
      A.t += dt;
      const E = this.E;
      if (A.kind === "tape" && A.points.length === 1 && !A.finishing) {
        // the tape follows your aim and reads out as it goes
        const a = A.points[0];
        let p = this.aim(E.lastNdc);
        if (!p) {
          const o = new THREE.Vector3(), d = new THREE.Vector3();
          E.camera.getWorldPosition(o);
          E.camera.getWorldDirection(d);
          p = o.addScaledVector(d, Math.max(0.3, a.distanceTo(o)));
        }
        this.bar(a, p, this.lineMat);
        this.label(inches(a.distanceTo(p)), a.clone().add(p).multiplyScalar(0.5).add(new THREE.Vector3(0, 0.1, 0)));
        return;
      }
      if (!A.finishing) return;
      A.finishing += dt;
      const k = Math.min(1, A.finishing / 1.1);
      const ease = 1 - Math.pow(1 - k, 3);
      let at;
      if (A.kind === "tape" || A.kind === "laser") {
        const [a, b] = A.points;
        const end = a.clone().lerp(b, A.kind === "laser" ? Math.min(1, A.finishing / 0.25) : 1);
        this.bar(a, end, A.kind === "laser" ? this.laserMat : this.lineMat);
        if (k >= 1 && !A.endDot) A.endDot = this.dot(b, A.kind === "laser" ? RED : YELLOW);
        at = a.clone().add(b).multiplyScalar(0.5).add(new THREE.Vector3(0, 0.12, 0));
      } else at = A.points[0].clone().add(new THREE.Vector3(0, 0.16, 0));
      // the number climbs to the reading, then the full reading shows
      const n = A.target;
      const shown = k >= 1 || n == null ? A.reading : (n % 1 ? (n * ease).toFixed(1) : String(Math.round(n * ease)));
      this.label(shown, at);
      if (A.finishing > 1.6) {
        const done = A.done;
        this.active = null;
        // keep the props up a moment longer, then clear them (the spot's own measure line stays)
        const keep = [...this.group.children];
        setTimeout(() => {
          if (this.active) return;
          for (const c of keep) {
            if (c.parent !== this.group) continue;
            this.group.remove(c);
            if (c.isSprite) { c.material.map.dispose(); c.material.dispose(); }
          }
        }, 1800);
        if (done) done();
      }
    }
  }

  AI.Measure = Measure;
  AI.measureInches = inches;
})();
