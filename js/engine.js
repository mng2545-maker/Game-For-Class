"use strict";
/*
  The 3D engine: renderer, first-person player, collisions, clicking,
  trigger zones and lighting. The game screens (app.js) drive it.
*/
(function () {
  const AI = window.AI;
  const World = AI.World;

  // How each way of moving fits through the world.
  // r: half the body's width. step: highest ledge you can get over.
  // A manual wheelchair is about 26 inches wide; with hands on the rims
  // it needs about 31 inches, so a 30-inch door stops it and 32 inches fits.
  const MODES = {
    walk: { label: "Walking", r: 0.25, eye: 1.62, speed: 3.0, step: 0.22, down: 99, body: 1.75 },
    chair: { label: "Wheelchair", r: 0.39, eye: 1.2, speed: 2.1, step: 0.0135, down: 0.0135, body: 1.35, maxSlope: 1 / 12 + 0.004 },
    lowvision: { label: "Low vision", r: 0.25, eye: 1.58, speed: 2.2, step: 0.22, down: 99, body: 1.75 },
  };
  AI.MODES = MODES;

  const tmpV = new THREE.Vector3();
  const nearList = [];

  class Engine {
    constructor(canvas) {
      this.canvas = canvas;
      const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" }));
      r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      r.shadowMap.enabled = true;
      r.shadowMap.type = THREE.PCFSoftShadowMap;
      r.toneMapping = THREE.ACESFilmicToneMapping;
      r.toneMappingExposure = 1;
      this.scene = new THREE.Scene();
      // a blurred sky for glass and metal to reflect
      const pm = new THREE.PMREMGenerator(r);
      const envScene = new THREE.Scene();
      envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.MeshBasicMaterial({ map: AI.skyTexture(), side: THREE.BackSide })));
      const envGround = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshBasicMaterial({ color: "#77715f" }));
      envGround.rotation.x = -Math.PI / 2;
      envGround.position.y = -1.2;
      envScene.add(envGround);
      AI.envMap = pm.fromScene(envScene, 0.03).texture;
      pm.dispose();
      this.camera = new THREE.PerspectiveCamera(70, 1, 0.05, 500);
      this.rig = new THREE.Group();
      this.head = new THREE.Group();
      this.rig.add(this.head);
      this.head.add(this.camera);
      this.scene.add(this.rig);

      // light
      this.hemi = new THREE.HemisphereLight("#cfe3ff", "#6b5f4f", 1.0);
      this.scene.add(this.hemi);
      this.sun = new THREE.DirectionalLight("#fff1dc", 2.6);
      this.sun.castShadow = true;
      this.sun.shadow.mapSize.set(2048, 2048);
      const sc = this.sun.shadow.camera;
      sc.left = -32; sc.right = 32; sc.top = 32; sc.bottom = -32; sc.near = 1; sc.far = 160;
      this.sun.shadow.bias = -0.0004;
      this.sun.shadow.normalBias = 0.03;
      this.scene.add(this.sun, this.sun.target);
      this.pool = [];
      for (let i = 0; i < 6; i++) {
        const p = new THREE.PointLight("#fff1dc", 0, 12, 2);
        this.scene.add(p);
        this.pool.push(p);
      }
      this.sunOffset = new THREE.Vector3(28, 46, 18);

      // sky
      const sky = new THREE.Mesh(
        new THREE.SphereGeometry(400, 24, 12),
        new THREE.MeshBasicMaterial({ map: AI.skyTexture(), side: THREE.BackSide, fog: false, depthWrite: false })
      );
      this.skyMesh = sky;
      this.scene.add(sky);
      this.scene.fog = new THREE.Fog("#d9e3e8", 70, 320);

      this.player = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, vx: 0, vz: 0, vy: 0, eyeY: 1.6, mode: "walk", bob: 0 };
      this.keys = {};
      this.locked = false;
      this.paused = true;
      this.world = null;
      this.levels = { hemi: 1, exposure: 1, sun: 1, lux: 1000 };
      this.zoneInside = new Set();
      this.hover = null;
      this.msgCooldown = {};
      this.handlers = {};
      this.markers = new THREE.Group();
      this.scene.add(this.markers);
      this.measureGroup = new THREE.Group();
      this.scene.add(this.measureGroup);
      this.beacons = new THREE.Group();
      this.scene.add(this.beacons);
      this.buildBody();
      this.bindInput();
      this.resize();
      window.addEventListener("resize", () => this.resize());
      this.last = performance.now();
      this.fpsTime = 0;
      this.frames = 0;
      const loop = (t) => {
        const dt = Math.min(0.05, (t - this.last) / 1000);
        this.last = t;
        this.tick(dt);
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    }

    on(name, fn) {
      this.handlers[name] = fn;
    }
    emit(name, ...a) {
      if (this.handlers[name]) return this.handlers[name](...a);
    }

    resize() {
      const w = window.innerWidth, h = window.innerHeight;
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    }

    // ------------------------------------------------------------ body models
    buildBody() {
      // Wheelchair: you see your lap, the footrest and the tops of the wheels.
      const chair = (this.chairModel = new THREE.Group());
      const black = AI.mat("#1f2124", { rough: 0.6 });
      const frame = AI.mat("#3a6ea5", { rough: 0.35, metal: 0.5 });
      const rim = AI.mat("#c9ced3", { rough: 0.25, metal: 0.8 });
      const pants = AI.mat("#2f3e57", { rough: 0.9 });
      const shoe = AI.mat("#d9d4cc", { rough: 0.8 });
      const add = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => {
        const mesh = new THREE.Mesh(geo, m);
        mesh.position.set(x, y, z);
        mesh.rotation.set(rx, ry, rz);
        chair.add(mesh);
        return mesh;
      };
      for (const s of [-1, 1]) {
        add(new THREE.TorusGeometry(0.3, 0.025, 8, 40), black, s * 0.33, 0.31, 0.02, 0, Math.PI / 2);
        add(new THREE.TorusGeometry(0.27, 0.01, 6, 40), rim, s * 0.37, 0.31, 0.02, 0, Math.PI / 2);
        for (let k = 0; k < 6; k++) add(new THREE.BoxGeometry(0.006, 0.56, 0.006), rim, s * 0.33, 0.31, 0.02, (k / 6) * Math.PI);
        add(new THREE.BoxGeometry(0.03, 0.03, 0.62), frame, s * 0.24, 0.5, -0.15);
        add(new THREE.BoxGeometry(0.03, 0.4, 0.03), frame, s * 0.2, 0.3, -0.45);
        add(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 12), black, s * 0.2, 0.06, -0.5, 0, 0, Math.PI / 2);
        add(new THREE.BoxGeometry(0.15, 0.13, 0.42), pants, s * 0.1, 0.62, -0.18); // thighs
        add(new THREE.BoxGeometry(0.12, 0.45, 0.13), pants, s * 0.1, 0.35, -0.42); // shins
        add(new THREE.BoxGeometry(0.11, 0.08, 0.26), shoe, s * 0.1, 0.12, -0.5);
      }
      add(new THREE.BoxGeometry(0.44, 0.03, 0.2), frame, 0, 0.08, -0.5);
      chair.visible = false;
      this.rig.add(chair);

      // White cane for low vision: sweeps side to side as you walk.
      const cane = (this.cane = new THREE.Group());
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1.3, 8), AI.mat("#f4f4f4", { rough: 0.4 }));
      stick.position.y = -0.65;
      cane.add(stick);
      const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.18, 8), AI.mat("#c62828", { rough: 0.5 }));
      tip.position.y = -0.5;
      stick.add(tip);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 8), AI.mat("#f4f4f4", { rough: 0.4 }));
      ball.position.y = -0.66;
      stick.add(ball);
      cane.position.set(0.22, 0.85, -0.25);
      cane.rotation.x = -1.05;
      cane.visible = false;
      this.rig.add(cane);
    }

    // ------------------------------------------------------------ world
    load(loc, ctx) {
      const doorInit = {};
      if (this.world && ctx.keepDoors) for (const [k, d] of Object.entries(this.world.doors)) doorInit[k] = d.isOpen;
      if (this.world) {
        this.scene.remove(this.world.root);
        this.world.dispose();
      }
      const W = new World({ doorInit });
      loc.build(W, ctx.fixes || {}, ctx);
      W.finish();
      this.world = W;
      this.scene.add(W.root);
      this.zoneInside.clear();
      this.skyMesh.visible = W.sky;
      this.scene.fog.color.set(W.fogColor || "#d9e3e8");
      this.renderer.setClearColor(W.fogColor || "#d9e3e8");
      this.refreshMeasures(ctx.showMeasures || []);
      this.markers.clear();
      this.beacons.clear();
      return W;
    }

    setMode(mode) {
      const P = this.player;
      P.mode = mode;
      this.chairModel.visible = mode === "chair";
      this.cane.visible = mode === "lowvision";
      this.updateFilter(true);
      this.emit("mode", mode);
      this.unstick();
    }

    // If a new mode is wider than the old one, step out of any wall.
    unstick() {
      const P = this.player, M = MODES[P.mode];
      this.collide(P, M);
    }

    place(x, z, yaw, y) {
      const P = this.player;
      P.x = x;
      P.z = z;
      if (yaw != null) P.yaw = yaw;
      P.pitch = 0;
      P.vx = P.vz = P.vy = 0;
      // land on the floor, not on a roof
      P.y = this.groundAt(x, z, (y ?? 0) + 2).y;
      P.eyeY = P.y + MODES[P.mode].eye;
      // zones you land in fire on the next frame
      this.zoneInside.clear();
    }

    // Fade to black, move, fade back.
    teleport(x, z, yaw, after) {
      const fade = document.getElementById("fade");
      fade.classList.add("on");
      setTimeout(() => {
        this.place(x, z, yaw);
        if (after) after();
        setTimeout(() => fade.classList.remove("on"), 120);
      }, 380);
    }

    // ------------------------------------------------------------ collision
    groundAt(x, z, maxY) {
      const W = this.world;
      let best = -50, bestS = null;
      W.near(x, z, x, z, nearList);
      for (const s of nearList) {
        if (!s.on || x < s.x0 || x > s.x1 || z < s.z0 || z > s.z1) continue;
        const t = World.topAt(s, x, z);
        if (t <= maxY + 1e-4 && t > best) {
          best = t;
          bestS = s;
        }
      }
      return { y: best, s: bestS };
    }

    // Is solid s too tall to get over at contact point (cx, cz)?
    // On a ramp, the floor ahead keeps rising, so compare with the ramp's height there.
    blocks(s, P, M, cx, cz, gs) {
      const top = World.topAt(s, cx, cz);
      let base = P.y;
      if (gs && gs.ramp && s !== gs) base = Math.max(base, World.topAt(gs, cx, cz));
      return top > base + M.step ? top : null;
    }

    // How far the player's circle overlaps anything it can't get over.
    penetration(P, M) {
      const r = M.r, gs = this.groundAt(P.x, P.z, P.y + 0.01).s;
      let worst = 0;
      this.world.near(P.x - r - 0.1, P.z - r - 0.1, P.x + r + 0.1, P.z + r + 0.1, nearList);
      for (const s of nearList) {
        if (!s.on || s.y0 >= P.y + M.body) continue;
        const cx = Math.max(s.x0, Math.min(P.x, s.x1)), cz = Math.max(s.z0, Math.min(P.z, s.z1));
        const d = Math.hypot(P.x - cx, P.z - cz);
        if (d >= r || this.blocks(s, P, M, cx, cz, gs) == null) continue;
        worst = Math.max(worst, r - d);
      }
      return worst;
    }

    // Push the player's circle out of anything too tall to step over.
    collide(P, M) {
      const W = this.world;
      const r = M.r;
      let pushes = 0, blocker = null;
      const normals = [];
      const gs = this.groundAt(P.x, P.z, P.y + 0.01).s;
      for (let it = 0; it < 6; it++) {
        let moved = false;
        W.near(P.x - r - 0.1, P.z - r - 0.1, P.x + r + 0.1, P.z + r + 0.1, nearList);
        for (const s of nearList) {
          if (!s.on) continue;
          if (s.y0 >= P.y + M.body) continue;
          const cx = Math.max(s.x0, Math.min(P.x, s.x1));
          const cz = Math.max(s.z0, Math.min(P.z, s.z1));
          const dx = P.x - cx, dz = P.z - cz;
          const d2 = dx * dx + dz * dz;
          if (d2 >= r * r) continue;
          const top = this.blocks(s, P, M, cx, cz, gs);
          if (top == null) continue;
          let nx, nz, pen;
          if (d2 > 1e-10) {
            const d = Math.sqrt(d2);
            nx = dx / d;
            nz = dz / d;
            pen = r - d;
          } else {
            const l = P.x - s.x0, rr = s.x1 - P.x, u = P.z - s.z0, b = s.z1 - P.z;
            const m = Math.min(l, rr, u, b);
            if (m === l) { nx = -1; nz = 0; pen = l + r; }
            else if (m === rr) { nx = 1; nz = 0; pen = rr + r; }
            else if (m === u) { nx = 0; nz = -1; pen = u + r; }
            else { nx = 0; nz = 1; pen = b + r; }
          }
          P.x += nx * (pen + 1e-4);
          P.z += nz * (pen + 1e-4);
          normals.push([nx, nz]);
          blocker = { s, top };
          pushes++;
          moved = true;
        }
        if (!moved) break;
      }
      let narrow = false;
      for (let i = 0; i < normals.length; i++)
        for (let j = i + 1; j < normals.length; j++)
          if (normals[i][0] * normals[j][0] + normals[i][1] * normals[j][1] < -0.5) narrow = true;
      return { pushes, blocker, narrow };
    }

    inZone(zn, P) {
      return P.x >= zn.x0 && P.x <= zn.x1 && P.z >= zn.z0 && P.z <= zn.z1 && (zn.y == null || Math.abs(P.y - zn.y) < 1.5);
    }

    say(key, text, wait = 2.5) {
      const now = performance.now() / 1000;
      if (this.msgCooldown[key] && now - this.msgCooldown[key] < wait) return;
      this.msgCooldown[key] = now;
      this.emit("message", text, key);
    }

    move(dt) {
      const P = this.player, M = MODES[P.mode], W = this.world;
      const k = this.keys;
      let f = 0, s = 0, turn = 0;
      if (k.KeyW || k.ArrowUp) f += 1;
      if (k.KeyS || k.ArrowDown) f -= 1;
      if (k.KeyA || k.ArrowLeft) s -= 1;
      if (k.KeyD || k.ArrowRight) s += 1;
      if (k.KeyQ) turn += 1;
      if (k.KeyE) turn -= 1;
      if (k.KeyR) P.pitch = Math.min(1.45, P.pitch + dt * 1.6);
      if (k.KeyF) P.pitch = Math.max(-1.45, P.pitch - dt * 1.6);
      P.yaw += turn * dt * 2.2;
      const len = Math.hypot(f, s) || 1;
      let speed = M.speed * (k.ShiftLeft || k.ShiftRight ? 1.6 : 1);
      // surface under you
      const under = this.groundAt(P.x, P.z, P.y + 0.05);
      if (P.mode === "chair" && under.s && under.s.kind === "gravel") {
        speed *= 0.35;
        if (f || s) this.say("gravel", "Your front casters sink into the loose gravel. Pushing is slow and hard work.", 6);
      }
      const sin = Math.sin(P.yaw), cos = Math.cos(P.yaw);
      const wx = (-sin * f + cos * s) / len, wz = (-cos * f - sin * s) / len;
      const accel = P.mode === "chair" ? 5 : 12;
      P.vx += (wx * speed - P.vx) * Math.min(1, accel * dt);
      P.vz += (wz * speed - P.vz) * Math.min(1, accel * dt);
      const moving = Math.hypot(P.vx, P.vz) > 0.05;
      // doorway assist: center the player in narrow doorways they are moving through
      if (moving) {
        for (const d of W.doorways) {
          const along = d.axis === "x" ? P.z - d.z : P.x - d.x;
          const lat = d.axis === "x" ? P.x - d.x : P.z - d.z;
          if (Math.abs(along) < 1.1 && Math.abs(lat) < d.width / 2 + 0.3) {
            const vAlong = d.axis === "x" ? P.vz : P.vx;
            if (Math.abs(vAlong) > 0.2) {
              const pull = -lat * Math.min(1, dt * 5);
              if (d.axis === "x") P.x += pull;
              else P.z += pull;
            }
          }
        }
      }
      const total = Math.hypot(P.vx * dt, P.vz * dt);
      const n = Math.max(1, Math.ceil(total / (M.r * 0.5)));
      for (let i = 0; i < n; i++) this.substep(P, M, (P.vx * dt) / n, (P.vz * dt) / n);
      // vertical
      const g = this.groundAt(P.x, P.z, P.y + M.step);
      if (g.y < P.y - 0.001) {
        P.vy += 9.8 * dt;
        P.y = Math.max(g.y, P.y - P.vy * dt);
      } else {
        P.y = g.y;
        P.vy = 0;
      }
      const wantEye = P.y + M.eye;
      P.eyeY += (wantEye - P.eyeY) * Math.min(1, dt * (wantEye > P.eyeY ? 14 : 20));
      if (moving) P.bob += dt * (P.mode === "chair" ? 4 : 9) * Math.min(1, Math.hypot(P.vx, P.vz) / 2);
      return moving;
    }

    substep(P, M, dx, dz) {
      const ox = P.x, oz = P.z, oy = P.y;
      const before = this.penetration(P, M);
      P.x += dx;
      P.z += dz;
      const res = this.collide(P, M);
      // squeezed into a gap narrower than you are: you can't go that way
      const after = this.penetration(P, M);
      if (after > 0.003 && after >= before - 1e-4) {
        P.x = ox;
        P.z = oz;
        res.narrow = true;
        if (!res.blocker) res.blocker = { s: {}, top: 99 };
      }
      const g = this.groundAt(P.x, P.z, P.y + M.step);
      if (P.mode === "chair") {
        // can't roll off a drop
        if (g.y < oy - M.down) {
          P.x = ox;
          P.z = oz;
          const drop = (oy - g.y) / AI.IN;
          this.say("drop", drop > 3 ? `A drop of about ${Math.round(drop)} inches. Rolling off it would tip your wheelchair.` : `A drop of about ${Math.round(drop)} inch${Math.round(drop) === 1 ? "" : "es"}. Your front casters would catch and tip you forward.`);
          P.vx *= 0.2;
          P.vz *= 0.2;
          return;
        }
        // too steep to push up
        if (g.s && g.s.slope > M.maxSlope && g.y > oy + 1e-5) {
          P.x = ox;
          P.z = oz;
          const ratio = Math.round(1 / g.s.slope);
          this.say("steep", `This slope is about 1:${ratio}. That's steeper than 1:12, too steep to push up. You roll back.`);
          P.vx *= -0.3;
          P.vz *= -0.3;
          return;
        }
        if (res.blocker) {
          const h = res.blocker.top - P.y;
          if (res.narrow) this.say("narrow", "Too narrow. Your wheelchair doesn't fit through here.");
          else if (res.blocker.s.msg) this.say("bmsg", res.blocker.s.msg);
          else if (res.blocker.s.kind === "stair") this.say("stairs", "Steps. Your wheelchair can't go up stairs.");
          else if (h > M.step && h < 0.2) {
            const inch = h / AI.IN;
            const txt = inch < 1.5 ? "about 1 inch" : `about ${Math.round(inch)} inches`;
            this.say("ledge", `A ledge ${txt} high. Your front casters can't get over it.`);
          }
        }
      } else if (res.blocker && res.blocker.s.msg) this.say("bmsg", res.blocker.s.msg);
    }

    // ------------------------------------------------------------ picking
    pickRay() {
      const W = this.world;
      const o = new THREE.Vector3(), d = new THREE.Vector3();
      this.camera.getWorldPosition(o);
      this.camera.getWorldDirection(d);
      const maxD = 4;
      const slab = (b) => {
        let t0 = 0, t1 = maxD;
        for (const [oa, da, a0, a1] of [[o.x, d.x, b.x0, b.x1], [o.y, d.y, b.y0, b.y1], [o.z, d.z, b.z0, b.z1]]) {
          if (Math.abs(da) < 1e-9) {
            if (oa < a0 || oa > a1) return null;
          } else {
            let ta = (a0 - oa) / da, tb = (a1 - oa) / da;
            if (ta > tb) [ta, tb] = [tb, ta];
            t0 = Math.max(t0, ta);
            t1 = Math.min(t1, tb);
            if (t0 > t1) return null;
          }
        }
        return t0;
      };
      let best = null, bestT = maxD, bestScore = Infinity;
      for (const p of W.picks) {
        if (p.enabled && !p.enabled()) continue;
        const t = slab(p);
        if (t == null) continue;
        const score = t - (typeof p.bias === "function" ? p.bias() : p.bias || 0);
        if (score < bestScore) {
          bestScore = score;
          bestT = t;
          best = p;
        }
      }
      if (!best) return null;
      // anything solid in front of it?
      W.near(Math.min(o.x, o.x + d.x * bestT), Math.min(o.z, o.z + d.z * bestT), Math.max(o.x, o.x + d.x * bestT), Math.max(o.z, o.z + d.z * bestT), nearList);
      for (const s of nearList) {
        if (!s.on || s.ramp) continue;
        if (best.type === "door" && s.name && s.name.startsWith(best.id + ":")) continue;
        if (best.ignore && s.name && best.ignore.some((n) => s.name.startsWith(n))) continue;
        const t = slab(s);
        if (t != null && t > 0.02 && t < bestT - 0.06) return null;
      }
      return best;
    }

    // ------------------------------------------------------------ lighting
    areaAt(x, z, y) {
      const W = this.world;
      let a = null;
      for (const ar of W.areas) if (x >= ar.x0 && x <= ar.x1 && z >= ar.z0 && z <= ar.z1 && (ar.y == null || Math.abs(y - ar.y) < 2)) a = ar;
      return a;
    }

    updateLights(dt) {
      const P = this.player, W = this.world;
      const a = this.areaAt(P.x, P.z, P.y) || W.defaultArea || { hemi: 1, exposure: 1, sun: 1, lux: 1000 };
      const L = this.levels;
      const k = Math.min(1, dt * 2.5);
      const val = (v, d) => (typeof v === "function" ? v() : v ?? d);
      L.hemi += (val(a.hemi, 1) - L.hemi) * k;
      L.exposure += (val(a.exposure, 1) - L.exposure) * k;
      L.sun += (val(a.sun, 1) - L.sun) * k;
      L.lux = val(a.lux, 1000);
      L.area = a;
      this.hemi.intensity = L.hemi;
      this.sun.intensity = 2.6 * L.sun * (W.sunMul ?? 1);
      this.renderer.toneMappingExposure = L.exposure;
      // sun shadow follows the player, snapped to texels to avoid shimmer
      const snap = 64 / 2048;
      const cx = Math.round(P.x / snap) * snap, cz = Math.round(P.z / snap) * snap;
      this.sun.target.position.set(cx, P.y, cz);
      this.sun.position.set(cx + this.sunOffset.x, P.y + this.sunOffset.y, cz + this.sunOffset.z);
      // nearest fixtures get the real lights
      this._lightT = (this._lightT || 0) - dt;
      if (this._lightT <= 0) {
        this._lightT = 0.2;
        const fx = W.fixtures
          .map((f) => ({ f, d: (f.x - P.x) ** 2 + (f.z - P.z) ** 2 + ((f.y - P.y - 2) * 3) ** 2 }))
          .sort((p, q) => p.d - q.d);
        this._assigned = fx.slice(0, this.pool.length);
      }
      const as = this._assigned || [];
      this.pool.forEach((p, i) => {
        const e = as[i];
        if (!e) { p.intensity = 0; return; }
        const d = Math.sqrt(e.d);
        const fade = Math.max(0, Math.min(1, 1 - (d - 12) / 8));
        p.position.set(e.f.x, e.f.y, e.f.z);
        p.color.copy(e.f.color);
        p.distance = e.f.dist;
        const target = (typeof e.f.intensity === "function" ? e.f.intensity() : e.f.intensity) * fade;
        p.intensity = p.userData.f === e.f ? p.intensity + (target - p.intensity) * Math.min(1, dt * 8) : target;
        p.userData.f = e.f;
      });
    }

    // Low vision: blur and low contrast, worse in dim light.
    updateFilter(force) {
      const P = this.player;
      let f = "none";
      if (P.mode === "lowvision") {
        const lux = this.levels.lux || 300;
        const dim = lux < 300 ? Math.min(1, (300 - lux) / 250) : 0;
        // glare from shiny floors and bright windows washes everything out
        const a = this.levels.area || {};
        const glare = Math.min(1, (typeof a.glare === "function" ? a.glare() : a.glare) || 0);
        const blur = 3.2 + dim * 2.5 + glare * 1.2;
        f = `blur(${blur.toFixed(1)}px) contrast(${(0.72 - dim * 0.15 - glare * 0.25).toFixed(2)}) brightness(${(0.95 - dim * 0.2 + glare * 0.5).toFixed(2)}) saturate(0.75)`;
      }
      if (force || f !== this._filter) {
        this.canvas.style.filter = f;
        this._filter = f;
        document.body.classList.toggle("lowvision", P.mode === "lowvision");
      }
    }

    // ------------------------------------------------------------ markers
    setMarkers(list) {
      // list: [{ id, x, y, z, state: "new" | "done" | "barrier" }]
      this.markers.clear();
      for (const m of list) {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: markerTexture(m.state), depthTest: true, transparent: true, fog: false }));
        sp.position.set(m.x, m.y, m.z);
        sp.scale.set(0.34, 0.34, 0.34);
        sp.userData = m;
        sp.renderOrder = 10;
        this.markers.add(sp);
      }
    }

    setBeacon(pos) {
      this.beacons.clear();
      if (!pos) return;
      const g = new THREE.CylinderGeometry(0.35, 0.35, 6, 24, 1, true);
      const m = new THREE.MeshBasicMaterial({ color: "#ffd54a", transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false, fog: false });
      const c = new THREE.Mesh(g, m);
      c.position.set(pos[0], (pos[2] || 0) + 3, pos[1]);
      this.beacons.add(c);
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.55, 32), new THREE.MeshBasicMaterial({ color: "#ffd54a", transparent: true, opacity: 0.8, side: THREE.DoubleSide, fog: false }));
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(pos[0], (pos[2] || 0) + 0.03, pos[1]);
      this.beacons.add(ring);
    }

    refreshMeasures(list) {
      this.measureGroup.clear();
      if (!this.world) return;
      for (const m of list) {
        if (!m) continue;
        const a = new THREE.Vector3(...m.a), b = new THREE.Vector3(...m.b);
        const geo = new THREE.BufferGeometry().setFromPoints([a, b]);
        const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: "#ffcf26", depthTest: false, fog: false }));
        line.renderOrder = 11;
        this.measureGroup.add(line);
        for (const p of [a, b]) {
          const dot = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), new THREE.MeshBasicMaterial({ color: "#ffcf26", depthTest: false, fog: false }));
          dot.position.copy(p);
          dot.renderOrder = 11;
          this.measureGroup.add(dot);
        }
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTexture(m.label), depthTest: false, transparent: true, fog: false }));
        sp.position.copy(a).add(b).multiplyScalar(0.5);
        sp.position.y += 0.12;
        const w = 0.09 * Math.max(4, m.label.length * 0.62);
        sp.scale.set(w, 0.13, 1);
        sp.renderOrder = 12;
        this.measureGroup.add(sp);
      }
    }

    // ------------------------------------------------------------ input
    bindInput() {
      const c = this.canvas;
      document.addEventListener("keydown", (e) => {
        if (this.paused) return;
        if (e.target && /INPUT|TEXTAREA|SELECT|BUTTON/.test(e.target.tagName) && !this.locked) {
          if (!/^(Key[WASDQERF]|Arrow)/.test(e.code)) return;
        }
        if (/^(Arrow|Space)/.test(e.code)) e.preventDefault();
        this.keys[e.code] = true;
        this.emit("key", e);
        // Space or Enter does what a click does, so the game works without a mouse.
        if ((e.code === "Space" || e.code === "Enter" || e.code === "NumpadEnter") && !e.repeat) {
          e.preventDefault();
          this.click();
        }
      });
      document.addEventListener("keyup", (e) => (this.keys[e.code] = false));
      window.addEventListener("blur", () => (this.keys = {}));
      c.addEventListener("mousedown", (e) => {
        if (this.paused) return;
        if (!this.locked) {
          this.dragging = true;
          this.dragMoved = 0;
          this.requestLock();
          return;
        }
        if (e.button === 0) this.click();
      });
      window.addEventListener("mouseup", () => {
        if (this.dragging && !this.locked && this.dragMoved < 4 && !this.lockAvailable) this.click();
        this.dragging = false;
      });
      document.addEventListener("mousemove", (e) => {
        if (this.paused) return;
        if (this.locked) this.look(e.movementX, e.movementY);
        else if (this.dragging) {
          this.dragMoved += Math.abs(e.movementX) + Math.abs(e.movementY);
          this.look(e.movementX * 1.4, e.movementY * 1.4);
        }
      });
      document.addEventListener("pointerlockchange", () => {
        this.locked = document.pointerLockElement === c;
        if (this.locked) this.lockAvailable = true;
        this.emit("lock", this.locked);
      });
      document.addEventListener("pointerlockerror", () => {
        this.lockAvailable = false;
        this.emit("lock", false);
      });
      // touch: drag to look
      let lt = null;
      c.addEventListener("touchstart", (e) => { lt = e.touches[0]; }, { passive: true });
      c.addEventListener("touchmove", (e) => {
        const t = e.touches[0];
        if (lt) this.look((t.clientX - lt.clientX) * 2, (t.clientY - lt.clientY) * 2);
        lt = t;
      }, { passive: true });
    }

    requestLock() {
      if (this.paused) return;
      try {
        const p = this.canvas.requestPointerLock();
        if (p && p.catch) p.catch(() => { this.lockAvailable = false; });
      } catch (err) {
        this.lockAvailable = false;
      }
    }
    releaseLock() {
      if (document.pointerLockElement) document.exitPointerLock();
    }

    look(dx, dy) {
      const P = this.player;
      const sens = (AI.settings && AI.settings.sens) || 0.0022;
      P.yaw -= dx * sens;
      P.pitch = Math.max(-1.45, Math.min(1.45, P.pitch - dy * sens));
    }

    click() {
      if (this.paused) return;
      const t = this.pickRay();
      this.emit("click", t);
    }

    // Run the movement for a while without drawing (used by automated tests).
    simulate(seconds) {
      const step = 1 / 60;
      for (let t = 0; t < seconds; t += step) {
        this.move(step);
        for (const fn of this.world.tickers) fn(step, this);
        for (const zn of this.world.zones) {
          const inside = this.inZone(zn, this.player), was = this.zoneInside.has(zn);
          if (inside && !was) { this.zoneInside.add(zn); this.emit("zone", zn); }
          else if (!inside && was) { this.zoneInside.delete(zn); this.emit("zoneExit", zn); }
        }
        if (this.paused) break;
      }
    }

    // ------------------------------------------------------------ frame
    tick(dt) {
      const P = this.player;
      if (this.world) {
        let moving = false;
        if (!this.paused) moving = this.move(dt);
        if (this.attract) {
          const a = this.attract;
          a.t += dt;
          const ang = a.a0 + Math.sin(a.t * 0.06) * (a.span || 0.5);
          P.x = a.cx + Math.cos(ang) * a.r;
          P.z = a.cz + Math.sin(ang) * a.r;
          P.yaw = Math.atan2(P.x - a.lx, P.z - a.lz);
          P.pitch = a.pitch ?? -0.08;
          P.y = 0;
          P.eyeY = a.h;
        }
        this.skyMesh.position.set(P.x, 0, P.z);
        for (const fn of this.world.tickers) fn(dt, this);
        this.updateLights(dt);
        this.updateFilter();
        // zones
        if (!this.paused) {
          for (const zn of this.world.zones) {
            const inside = this.inZone(zn, P);
            const was = this.zoneInside.has(zn);
            if (inside && !was) {
              this.zoneInside.add(zn);
              this.emit("zone", zn);
            } else if (!inside && was) {
              this.zoneInside.delete(zn);
              this.emit("zoneExit", zn);
            }
          }
          this._pickT = (this._pickT || 0) - dt;
          if (this._pickT <= 0) {
            this._pickT = 0.08;
            const h = this.pickRay();
            if (h !== this.hover) {
              this.hover = h;
              this.emit("hover", h);
            }
          }
        }
        // camera
        const bob = P.mode === "chair" ? Math.sin(P.bob) * 0.006 : Math.sin(P.bob) * 0.025;
        this.rig.position.set(P.x, P.y, P.z);
        this.rig.rotation.y = P.yaw;
        this.head.position.set(0, P.eyeY - P.y + (moving ? bob : 0), 0);
        this.camera.rotation.set(P.pitch, 0, 0);
        if (this.cane.visible) {
          const sway = Math.sin(P.bob * 0.5) * 0.35;
          this.cane.rotation.set(-1.05 + Math.min(0, P.pitch) * 0.3, sway, 0.15);
        }
        if (P.mode === "chair") {
          // wheels turn as you roll
          const spin = (this._spin = (this._spin || 0) + Math.hypot(P.vx, P.vz) * dt / 0.3);
          this.chairModel.children.forEach((ch, i) => { if (i < 30 && ch.geometry.type === "BoxGeometry" && ch.geometry.parameters.height > 0.5) ch.rotation.x = spin + (i % 6) * (Math.PI / 6); });
        }
        const tt = performance.now() / 1000;
        this.markers.children.forEach((m) => {
          m.position.y = m.userData.y + Math.sin(tt * 2 + m.userData.x) * 0.04;
          const d = Math.hypot(m.position.x - P.x, m.position.z - P.z);
          m.material.opacity = Math.max(0, Math.min(1, 1.6 - d / 14, (d - 0.6) / 1.2));
        });
        this.beacons.children.forEach((b) => { if (b.material.opacity < 0.5) b.material.opacity = 0.16 + Math.sin(tt * 2.5) * 0.06; });
        this.renderer.render(this.scene, this.camera);
      } else {
        this.renderer.clear();
      }
      this.frames++;
      this.fpsTime += dt;
      if (this.fpsTime > 1) {
        this.fps = this.frames / this.fpsTime;
        this.frames = 0;
        this.fpsTime = 0;
      }
    }
  }

  const texCache = {};
  function markerTexture(state) {
    if (texCache[state]) return texCache[state];
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const x = c.getContext("2d");
    const colors = { new: ["#ffd54a", "#1a1a1a", "?"], done: ["#2e7d32", "#ffffff", "✓"], barrier: ["#c62828", "#ffffff", "!"] };
    const [bg, fg, ch] = colors[state] || colors.new;
    x.fillStyle = "rgba(0,0,0,0.55)";
    x.beginPath();
    x.arc(64, 64, 60, 0, Math.PI * 2);
    x.fill();
    x.fillStyle = bg;
    x.beginPath();
    x.arc(64, 64, 52, 0, Math.PI * 2);
    x.fill();
    x.lineWidth = 6;
    x.strokeStyle = "#ffffff";
    x.stroke();
    x.fillStyle = fg;
    x.font = "bold 76px Arial, sans-serif";
    x.textAlign = "center";
    x.textBaseline = "middle";
    x.fillText(ch, 64, 70);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    texCache[state] = t;
    return t;
  }

  function labelTexture(text) {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 96;
    const x = c.getContext("2d");
    x.fillStyle = "#ffcf26";
    x.fillRect(0, 0, 512, 96);
    x.strokeStyle = "#1a1a1a";
    x.lineWidth = 6;
    x.strokeRect(3, 3, 506, 90);
    x.fillStyle = "#1a1a1a";
    x.font = "bold 60px Arial, sans-serif";
    x.textAlign = "center";
    x.textBaseline = "middle";
    x.fillText(text, 256, 52, 490);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  AI.Engine = Engine;
})();
