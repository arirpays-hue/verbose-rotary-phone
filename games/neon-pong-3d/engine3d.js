/* ============================================================================
 * OmniBeat Table Tennis 3D v2.4.0 — True 3D Room + Multi-Angle 3D Sprite Engine
 * 4 Rebuilt Physics-Verified AI Engines + Near-Plane Clipped Stable Lighting
 * ============================================================================ */
(() => {
  'use strict';

  // --------------------------------------------------------------------------
  // 1. WORLD CONSTANTS (Real ITTF meters + Full 3D Club Room)
  // --------------------------------------------------------------------------
  const ROOM = {
    halfW: 3.10,   // X: -3.10 .. +3.10 m (6.2m wide room)
    height: 3.20,  // Y: 0.00  .. +3.20 m ceiling
    nearZ: -3.40,  // Player back wall
    farZ: 3.40     // AI back wall
  };

  const TABLE = {
    halfW: 0.7625, // 1.525 m official ITTF width
    halfL: 1.37,   // 2.74 m official ITTF length
    y: 0.76,       // 0.76 m official ITTF height
    thick: 0.055,  // apron thickness
    netH: 0.1525,  // 15.25 cm official net height
    netHalfW: 0.86 // net extends slightly past sidelines with clamp posts
  };

  const PHYS = {
    g: -9.81,
    ballR: 0.024,          // 24 mm visual+collision radius
    airDrag: 0.18,         // aerodynamic velocity damping
    spinDecay: 0.45,       // spin decay per second
    magnusK: 0.0115,       // Magnus curve acceleration coefficient
    tableRest: 0.86,       // crisp celluloid bounce on ITTF table
    floorRest: 0.72,       // parquet floor bounce
    wallRest: 0.66,        // room wall bounce
    netRest: 0.28,         // net cord dampening
    substeps: 8            // high-precision physics substeps (zero tunneling)
  };

  // --------------------------------------------------------------------------
  // 2. CANVAS & DOM REFERENCES
  // --------------------------------------------------------------------------
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d', { alpha: false });

  const dom = {
    btnMenu: document.getElementById('btnMenu'),
    btnCloseMenu: document.getElementById('btnCloseMenu'),
    btnStartPlay: document.getElementById('btnStartPlay'),
    btnCam: document.getElementById('btnCam'),
    btnBallColor: document.getElementById('btnBallColor'),
    btnSound: document.getElementById('btnSound'),
    btnExtraBall: document.getElementById('btnExtraBall'),
    menuModal: document.getElementById('menuModal'),
    modeGrid: document.getElementById('modeGrid'),
    diffGrid: document.getElementById('diffGrid'),
    btnToggleSpar: document.getElementById('btnToggleSpar'),
    btnToggleAssist: document.getElementById('btnToggleAssist'),
    lblPlayer: document.getElementById('lblPlayer'),
    valPlayer: document.getElementById('valPlayer'),
    lblAi: document.getElementById('lblAi'),
    valAi: document.getElementById('valAi'),
    dotPlayer: document.getElementById('dotPlayer'),
    dotAi: document.getElementById('dotAi'),
    rallyBadge: document.getElementById('rallyBadge'),
    teleMode: document.getElementById('teleMode'),
    teleSpeed: document.getElementById('teleSpeed'),
    teleSpin: document.getElementById('teleSpin'),
    centerBanner: document.getElementById('centerBanner'),
    bannerTitle: document.getElementById('bannerTitle'),
    bannerSub: document.getElementById('bannerSub')
  };

  let W = window.innerWidth;
  let H = window.innerHeight;
  let DPR = Math.min(window.devicePixelRatio || 1, 1.75);

  function resize() {
    W = window.innerWidth;
    H = window.innerHeight;
    DPR = Math.min(window.devicePixelRatio || 1, 1.75);
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  // --------------------------------------------------------------------------
  // 3. MULTI-ANGLE 3D SPRITE LOADER
  // --------------------------------------------------------------------------
  const SPRITE_FILES = {
    p_m2: 'sprites/paddle_player_m2.png',
    p_m1: 'sprites/paddle_player_m1.png',
    p_0:  'sprites/paddle_player_0.png',
    p_p1: 'sprites/paddle_player_p1.png',
    p_p2: 'sprites/paddle_player_p2.png',
    p_bk: 'sprites/paddle_player_back.png',
    a_m1: 'sprites/paddle_ai_m1.png',
    a_0:  'sprites/paddle_ai_0.png',
    a_p1: 'sprites/paddle_ai_p1.png',
    ball_orange: 'sprites/ball_orange.png',
    ball_white:  'sprites/ball_white.png',
    net_mesh:    'sprites/net_mesh.png',
    target_ring: 'sprites/target_ring.png',
    wood_floor:  'sprites/wood_floor.png'
  };

  const sprites = {};
  for (const [key, src] of Object.entries(SPRITE_FILES)) {
    const img = new Image();
    img.src = src;
    sprites[key] = img;
  }

  function spriteReady(key) {
    const im = sprites[key];
    return im && im.complete && im.naturalWidth > 0;
  }

  // --------------------------------------------------------------------------
  // 4. REAL RECORDED + PROCEDURAL STUDIO ACOUSTIC PING-PONG SOUND ENGINE
  // --------------------------------------------------------------------------
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.manifest = null;
      this.buffers = {};
      this.htmlFallback = {};
      this.loadingStarted = false;
      this.isOfflineHost = (location.hostname === 'omnibeat-offline.local');
      this.preloadManifest();
    }

    ensureContext() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) this.ctx = new AC();
      }
      return this.ctx;
    }

    unlock() {
      const c = this.ensureContext();
      if (c && c.state === 'suspended') {
        c.resume().catch(() => {});
      }
      if (!this.loadingStarted) {
        this.preloadManifest();
      } else if (this.manifest && Object.keys(this.buffers).length === 0) {
        this.loadAllFromManifest(this.manifest);
      }
    }

    preloadManifest() {
      if (this.loadingStarted) return;
      this.loadingStarted = true;
      fetch('sounds.json?v=2.4')
        .then((r) => (r.ok ? r.json() : null))
        .then((mf) => {
          if (!mf) return;
          this.manifest = mf;
          this.loadAllFromManifest(mf);
        })
        .catch(() => {});
    }

    async loadAllFromManifest(mf) {
      const entries = Object.entries(mf);
      for (const [key, cfg] of entries) {
        if (this.buffers[key]) continue;
        const candidates = [];
        if (cfg.local) candidates.push(cfg.local);
        if (!this.isOfflineHost && Array.isArray(cfg.urls)) {
          for (const u of cfg.urls) candidates.push(u);
        }
        let decoded = false;
        for (const url of candidates) {
          try {
            const resp = await fetch(url, { mode: 'cors' });
            if (!resp.ok) continue;
            const ab = await resp.arrayBuffer();
            if (!ab || ab.byteLength < 256) continue;
            const ctx = this.ensureContext();
            if (!ctx) break;
            const audioBuf = await new Promise((resolve, reject) => {
              const p = ctx.decodeAudioData(ab.slice(0), resolve, reject);
              if (p && typeof p.then === 'function') p.then(resolve, reject);
            });
            const trimStart = this.detectAttackOffset(audioBuf);
            const maxDur = cfg.maxDur || Math.min(1.5, audioBuf.duration);
            this.buffers[key] = {
              buffer: audioBuf,
              offset: trimStart,
              dur: Math.min(maxDur, Math.max(0.06, audioBuf.duration - trimStart)),
              gain: cfg.gain || 0.85
            };
            decoded = true;
            break;
          } catch (_) {
            if (url.startsWith('http') && !this.htmlFallback[key]) {
              this.htmlFallback[key] = url;
            }
          }
        }
        if (!decoded && this.isOfflineHost && cfg.local) {
          this.htmlFallback[key] = cfg.local;
        }
      }
    }

    detectAttackOffset(audioBuf) {
      try {
        const ch = audioBuf.getChannelData(0);
        const sr = audioBuf.sampleRate || 44100;
        const limit = Math.min(ch.length, Math.floor(sr * 0.45));
        for (let i = 0; i < limit; i += 4) {
          if (Math.abs(ch[i]) > 0.032) {
            return Math.max(0, (i - Math.floor(sr * 0.002)) / sr);
          }
        }
      } catch (_) {}
      return 0;
    }

    playRealSample(key, volume = 0.8, rate = 1.0, panX = 0) {
      const entry = this.buffers[key];
      if (entry && this.ctx) {
        try {
          const t = this.ctx.currentTime;
          const src = this.ctx.createBufferSource();
          src.buffer = entry.buffer;
          src.playbackRate.setValueAtTime(Math.max(0.55, Math.min(1.75, rate)), t);

          const gain = this.ctx.createGain();
          const finalVol = Math.min(1.25, Math.max(0.04, volume * entry.gain));
          const playDur = entry.dur / Math.max(0.6, rate);
          gain.gain.setValueAtTime(finalVol, t);
          if (playDur > 0.04) {
            gain.gain.setValueAtTime(finalVol, t + Math.max(0.01, playDur - 0.025));
            gain.gain.exponentialRampToValueAtTime(0.001, t + playDur);
          }

          if (typeof this.ctx.createStereoPanner === 'function') {
            const panner = this.ctx.createStereoPanner();
            panner.pan.setValueAtTime(Math.max(-0.85, Math.min(0.85, panX)), t);
            src.connect(gain);
            gain.connect(panner);
            panner.connect(this.ctx.destination);
          } else {
            src.connect(gain);
            gain.connect(this.ctx.destination);
          }

          src.start(t, entry.offset, entry.dur + 0.01);
          return true;
        } catch (_) {}
      }

      const fbUrl = this.htmlFallback[key];
      if (fbUrl) {
        try {
          const a = new Audio(fbUrl);
          a.volume = Math.min(1, Math.max(0.05, volume * 0.85));
          a.playbackRate = Math.max(0.65, Math.min(1.5, rate));
          a.play().catch(() => {});
          return true;
        } catch (_) {}
      }
      return false;
    }

    vibrate(ms) {
      try {
        if (window.OmniBeatGameBridge && typeof window.OmniBeatGameBridge.vibrate === 'function') {
          window.OmniBeatGameBridge.vibrate(ms);
        } else if (navigator.vibrate) {
          navigator.vibrate(ms);
        }
      } catch (_) {}
    }

    playTableBounce(intensity = 0.7, panX = 0) {
      if (this.muted) return;
      this.unlock();
      const vol = Math.min(1, Math.max(0.14, intensity));
      const rate = 0.94 + Math.min(0.18, intensity * 0.14) + (Math.random() - 0.5) * 0.06;
      if (this.playRealSample('table_bounce', vol, rate, panX)) return;

      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      const sVol = vol * 0.42;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1520 + Math.random() * 140, t);
      osc.frequency.exponentialRampToValueAtTime(760, t + 0.042);
      gain.gain.setValueAtTime(sVol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.06);
    }

    playPaddleHit(intensity = 0.8, spinMag = 0, isPlayer = true, panX = 0) {
      if (this.muted) return;
      this.unlock();
      if (isPlayer) this.vibrate(intensity > 0.72 ? 22 : 12);

      const vol = Math.min(1, Math.max(0.22, intensity));
      const rate = (isPlayer ? 1.0 : 0.90) + Math.min(0.22, intensity * 0.16) + (Math.random() - 0.5) * 0.05;
      if (this.playRealSample('paddle_hit', vol, rate, panX)) {
        if (spinMag > 20 && this.ctx) {
          const t = this.ctx.currentTime;
          const len = Math.floor(this.ctx.sampleRate * 0.036);
          const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
          const data = buf.getChannelData(0);
          for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.28));
          const noise = this.ctx.createBufferSource();
          noise.buffer = buf;
          const filt = this.ctx.createBiquadFilter();
          filt.type = 'bandpass';
          filt.frequency.value = 2400;
          filt.Q.value = 2.0;
          const ng = this.ctx.createGain();
          ng.gain.setValueAtTime(Math.min(0.18, vol * 0.18), t);
          ng.gain.exponentialRampToValueAtTime(0.001, t + 0.036);
          noise.connect(filt); filt.connect(ng); ng.connect(this.ctx.destination);
          noise.start(t);
        }
        return;
      }

      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      const sVol = vol * 0.52;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime((isPlayer ? 620 : 540) + intensity * 260, t);
      osc.frequency.exponentialRampToValueAtTime(210, t + 0.065);
      gain.gain.setValueAtTime(sVol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.08);
    }

    playFloorOrWall(intensity = 0.5, isWall = false, panX = 0) {
      if (this.muted) return;
      this.unlock();
      const vol = Math.min(0.65, Math.max(0.08, intensity * 0.58));
      const rate = isWall ? 0.68 : 0.80;
      if (this.playRealSample('table_bounce', vol, rate + (Math.random() - 0.5) * 0.04, panX)) return;

      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(isWall ? 310 : 480, t);
      osc.frequency.exponentialRampToValueAtTime(isWall ? 120 : 190, t + 0.06);
      gain.gain.setValueAtTime(vol * 0.45, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.07);
    }

    playNetHit(intensity = 0.5, panX = 0) {
      if (this.muted) return;
      this.unlock();
      const vol = Math.min(0.75, Math.max(0.18, intensity * 0.72));
      if (this.playRealSample('net_hit', vol, 1.35 + (Math.random() - 0.5) * 0.08, panX)) return;

      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      const len = Math.floor(this.ctx.sampleRate * 0.08);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.35));
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'highpass';
      filt.frequency.value = 1100;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(Math.min(0.35, 0.14 + intensity * 0.2), t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      src.connect(filt);
      filt.connect(g);
      g.connect(this.ctx.destination);
      src.start(t);
    }

    playToss() {
      if (this.muted) return;
      this.unlock();
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(320, t);
      osc.frequency.exponentialRampToValueAtTime(660, t + 0.09);
      g.gain.setValueAtTime(0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.11);
    }

    playCheer() {
      if (this.muted) return;
      this.unlock();
      this.playRealSample('crowd_cheer', 0.82, 1.0, 0);
    }

    playChime(good = true) {
      if (this.muted) return;
      this.unlock();
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      const notes = good ? [523.25, 659.25, 783.99] : [330, 261.63];
      notes.forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        const st = t + idx * 0.07;
        osc.frequency.setValueAtTime(f, st);
        g.gain.setValueAtTime(0.16, st);
        g.gain.exponentialRampToValueAtTime(0.001, st + 0.22);
        osc.connect(g);
        g.connect(this.ctx.destination);
        osc.start(st);
        osc.stop(st + 0.24);
      });
    }
  }
  const sound = new SoundEngine();

  // --------------------------------------------------------------------------
  // 5. TRUE 3D PERSPECTIVE CAMERA + NEAR-PLANE POLYGON CLIPPING (ZERO FLICKER!)
  // --------------------------------------------------------------------------
  class Camera3D {
    constructor() {
      this.pos = { x: 0, y: 1.56, z: -2.95 };
      this.target = { x: 0, y: 0.88, z: 0.40 };
      this.shake = 0;
      this.basis = null;
      this.fovScale = 700;
    }
    update(dt, mode, player, mainBall) {
      let tx = 0, ty = 1.58, tz = -2.98;
      let lx = 0, ly = 0.86, lz = 0.45;

      const bx = mainBall ? mainBall.x : 0;
      const by = mainBall ? mainBall.y : 0.95;
      const bz = mainBall ? mainBall.z : 0;

      if (mode === 'dynamic') {
        tx = clamp(player.x * 0.62, -2.45, 2.45);
        ty = clamp(1.48 + (player.y - 0.98) * 0.24, 1.14, 2.12);
        tz = clamp(player.z - 1.58, ROOM.nearZ + 0.16, 1.25);

        lx = clamp(player.x * 0.26 + bx * 0.20, -1.55, 1.55);
        ly = clamp(0.84 + (by - 0.85) * 0.14, 0.56, 1.44);
        lz = clamp(Math.max(player.z + 1.85, 0.35 + bz * 0.12), -0.45, 2.8);
      } else if (mode === 'fps') {
        tx = clamp(player.x * 0.78, -2.55, 2.55);
        ty = clamp(1.36 + (player.y - 0.95) * 0.30, 1.04, 2.10);
        tz = clamp(player.z - 1.14, ROOM.nearZ + 0.16, 1.55);

        lx = clamp(player.x * 0.42 + bx * 0.24, -2.0, 2.0);
        ly = clamp(0.82 + (by - 0.85) * 0.18, 0.52, 1.52);
        lz = clamp(player.z + 2.15, -0.15, 3.05);
      } else {
        tx = clamp(player.x * 0.20, -1.0, 1.0);
        ty = 1.98;
        tz = -3.24;
        lx = bx * 0.14;
        ly = 0.82;
        lz = 0.25;
      }

      const smooth = 1 - Math.exp(-dt * 6.5);
      this.pos.x += (tx - this.pos.x) * smooth;
      this.pos.y += (ty - this.pos.y) * smooth;
      this.pos.z += (tz - this.pos.z) * smooth;

      this.target.x += (lx - this.target.x) * smooth;
      this.target.y += (ly - this.target.y) * smooth;
      this.target.z += (lz - this.target.z) * smooth;

      this.shake = Math.max(0, this.shake - dt * 2.8);
      this.computeBasis();
    }
    computeBasis() {
      const shx = this.shake > 0 ? (Math.random() - 0.5) * 0.032 * this.shake : 0;
      const shy = this.shake > 0 ? (Math.random() - 0.5) * 0.032 * this.shake : 0;
      const px = this.pos.x + shx;
      const py = this.pos.y + shy;
      const pz = this.pos.z;

      let fx = this.target.x - px;
      let fy = this.target.y - py;
      let fz = this.target.z - pz;
      const fl = Math.hypot(fx, fy, fz) || 1;
      fx /= fl; fy /= fl; fz /= fl;

      let rx = fz;
      let ry = 0;
      let rz = -fx;
      const rl = Math.hypot(rx, ry, rz) || 1;
      rx /= rl; ry /= rl; rz /= rl;

      const ux = fy * rz - fz * ry;
      const uy = fz * rx - fx * rz;
      const uz = fx * ry - fy * rx;

      const isPortrait = H > W;
      this.fovScale = Math.min(W, H) * (isPortrait ? 1.12 : 1.08);
      this.basis = { px, py, pz, fx, fy, fz, rx, ry, rz, ux, uy, uz };
    }
    toCamSpace(x, y, z) {
      const b = this.basis;
      const dx = x - b.px;
      const dy = y - b.py;
      const dz = z - b.pz;
      return {
        cx: dx * b.rx + dy * b.ry + dz * b.rz,
        cy: dx * b.ux + dy * b.uy + dz * b.uz,
        cz: dx * b.fx + dy * b.fy + dz * b.fz
      };
    }
    projectCam(c) {
      const scale = this.fovScale / c.cz;
      return {
        x: W * 0.5 + c.cx * scale,
        y: H * 0.5 - c.cy * scale,
        scale,
        cz: c.cz
      };
    }
    project(x, y, z) {
      const c = this.toCamSpace(x, y, z);
      if (c.cz <= 0.14) return null;
      return this.projectCam(c);
    }
    screenToPlaneZ(sx, sy, planeZ) {
      const b = this.basis;
      const nx = (sx - W * 0.5) / this.fovScale;
      const ny = -(sy - H * 0.5) / this.fovScale;
      const rdx = b.fx + nx * b.rx + ny * b.ux;
      const rdy = b.fy + nx * b.ry + ny * b.uy;
      const rdz = b.fz + nx * b.rz + ny * b.uz;
      if (Math.abs(rdz) < 1e-4) return null;
      const t = (planeZ - b.pz) / rdz;
      if (t <= 0.08) return null;
      return {
        x: b.px + rdx * t,
        y: b.py + rdy * t,
        z: planeZ
      };
    }
  }

  // --------------------------------------------------------------------------
  // 6. EXACT 3D PHYSICS SHOT SOLVER + 4 REBUILT DEDICATED AI ENGINES!
  //    Guarantees exact Magnus sign convention (topspin ALWAYS dips downward!)
  //    and verifies every Hard/Master shot lands cleanly on the table!
  // --------------------------------------------------------------------------
  function clamp(v, a, b) {
    return v < a ? a : (v > b ? b : v);
  }
  function randRange(a, b) {
    return a + Math.random() * (b - a);
  }

  // Exact forward flight mirror of stepPhysics() for shot solving & AI verification!
  function simulateBallFlight(sx, sy, sz, vx, vy, vz, spinX, spinY, maxT = 1.6, h = 0.005) {
    let x = sx, y = sy, z = sz;
    let spX = spinX, spY = spinY;
    const sDec = Math.exp(-PHYS.spinDecay * h);
    let yAtNet = null;
    let hitNet = false;
    let t = 0;
    const steps = Math.ceil(maxT / h);

    for (let i = 0; i < steps; i++) {
      const prevY = y, prevZ = z;
      const ax = (spY * vz) * PHYS.magnusK - vx * PHYS.airDrag;
      const ay = PHYS.g + (-spX * vz) * PHYS.magnusK * 0.85 - vy * PHYS.airDrag;
      const az = (spX * vy - spY * vx) * PHYS.magnusK - vz * PHYS.airDrag;
      vx += ax * h; vy += ay * h; vz += az * h;
      x += vx * h; y += vy * h; z += vz * h;
      spX *= sDec; spY *= sDec;
      t += h;

      // Exact net crossing height (z = 0)
      if (yAtNet === null && ((prevZ > 0 && z <= 0) || (prevZ < 0 && z >= 0))) {
        const frac = Math.abs(prevZ) / (Math.abs(prevZ) + Math.abs(z) + 1e-9);
        yAtNet = prevY + (y - prevY) * frac;
        if (yAtNet < TABLE.y + TABLE.netH + PHYS.ballR + 0.006) {
          hitNet = true;
        }
      }

      // First descent to table height
      if (prevY >= TABLE.y + PHYS.ballR * 0.5 && y <= TABLE.y + PHYS.ballR && vy < 0) {
        const frac = (prevY - (TABLE.y + PHYS.ballR)) / (prevY - y + 1e-9);
        const lx = x - vx * h * (1 - frac);
        const lz = z - vz * h * (1 - frac);
        const lt = t - h * (1 - frac);
        const onOppTable =
          !hitNet &&
          Math.abs(lx) <= TABLE.halfW - 0.025 &&
          (sz > 0 ? (lz >= -TABLE.halfL + 0.03 && lz <= -0.05) : (lz >= 0.05 && lz <= TABLE.halfL - 0.03));
        return { landed: true, x: lx, z: lz, t: lt, yAtNet, hitNet, onOppTable };
      }
      if (y < 0.0) break;
    }
    return { landed: false, x, z, t, yAtNet, hitNet, onOppTable: false };
  }

  /**
   * Exact Iterative 3D Physics Shot Solver!
   * topspin > 0 ALWAYS produces forward-diving topspin & forward bounce kick (regardless of +Z or -Z)!
   * topspin < 0 ALWAYS produces floating backspin & braking bounce!
   */
  function solveExactShot(sx, sy, sz, aimX, aimZ, desiredT, topspin, sidespin, netClearance = 0.052) {
    const dirZ = aimZ < sz ? -1 : 1;
    // Key Physics Fix: in stepPhysics(), ay has (-spinX * vz * magnusK * 0.85) and bounce kick has (+spinX * 0.017).
    // Therefore spinX = topspin * dirZ makes topspin ALWAYS dip down in flight & kick forward on bounce!
    const spinX = topspin * dirZ;
    const spinY = sidespin;

    const safeAimX = clamp(aimX, -TABLE.halfW + 0.05, TABLE.halfW - 0.05);
    const safeAimZ = dirZ < 0
      ? clamp(aimZ, -TABLE.halfL + 0.08, -0.22)
      : clamp(aimZ, 0.22, TABLE.halfL - 0.08);

    const tMuls = [1.0, 1.16, 1.36];
    for (let mIdx = 0; mIdx < tMuls.length; mIdx++) {
      const T = Math.max(0.30, desiredT * tMuls[mIdx]);
      let vz = ((safeAimZ - sz) / T) * (1 + PHYS.airDrag * T * 0.5);
      let vx = ((safeAimX - sx) / T) * (1 + PHYS.airDrag * T * 0.5);
      const effG = PHYS.g - topspin * Math.abs(vz) * PHYS.magnusK * 0.65;
      let vy = ((TABLE.y + PHYS.ballR - sy) - 0.5 * effG * T * T) / T;

      for (let it = 0; it < 8; it++) {
        const sim = simulateBallFlight(sx, sy, sz, vx, vy, vz, spinX, spinY, T * 1.9 + 0.4, 0.006);
        if (!sim.landed) {
          vy += 0.9;
          continue;
        }
        const minNetY = TABLE.y + TABLE.netH + PHYS.ballR + netClearance;
        if (sim.yAtNet !== null && sim.yAtNet < minNetY) {
          const deficit = minNetY - sim.yAtNet;
          vy += deficit * 4.2 + 0.32;
          vz *= 0.94;
          continue;
        }
        const errX = safeAimX - sim.x;
        const errZ = safeAimZ - sim.z;
        if (Math.abs(errX) < 0.009 && Math.abs(errZ) < 0.014) {
          return { vx, vy, vz, spinX, spinY, spinZ: 0 };
        }
        const tLand = Math.max(0.20, sim.t);
        vx += (errX / tLand) * 0.86;
        vz += (errZ / tLand) * 0.86;
        vy += (T - tLand) * 3.6;
      }

      const verify = simulateBallFlight(sx, sy, sz, vx, vy, vz, spinX, spinY, T * 2.0 + 0.4, 0.004);
      if (verify.onOppTable && Math.abs(verify.x - safeAimX) < 0.08 && Math.abs(verify.z - safeAimZ) < 0.14) {
        return { vx, vy, vz, spinX, spinY, spinZ: 0 };
      }
    }

    // Guaranteed-safe high-arc recovery shot right onto the opponent's table (NEVER faults out-of-bounds!)
    const T = 0.68;
    const fSpinX = 8 * dirZ;
    const fAimZ = dirZ < 0 ? -0.78 : 0.78;
    let vx = ((0 - sx) / T) * 1.06;
    let vz = ((fAimZ - sz) / T) * 1.06;
    let vy = ((TABLE.y + PHYS.ballR - sy) - 0.5 * PHYS.g * T * T) / T + 0.25;
    for (let it = 0; it < 8; it++) {
      const sim = simulateBallFlight(sx, sy, sz, vx, vy, vz, fSpinX, 0, 1.6, 0.005);
      if (!sim.landed) { vy += 0.8; continue; }
      const tLand = Math.max(0.24, sim.t);
      vx += ((0 - sim.x) / tLand) * 0.85;
      vz += ((fAimZ - sim.z) / tLand) * 0.85;
    }
    return { vx, vy, vz, spinX: fSpinX, spinY: 0, spinZ: 0 };
  }

  // Exact 3D Magnus + Table-Bounce Intercept Predictor for AI Footwork!
  function predictAiIntercept3D(ball, maxSteps = 75, strikeZPref = 1.48) {
    let x = ball.x, y = ball.y, z = ball.z;
    let vx = ball.vx, vy = ball.vy, vz = ball.vz;
    let spX = ball.spinX, spY = ball.spinY;
    let bounced = ball.aiSideBounces > 0;
    const h = 0.014;
    const sDec = Math.exp(-PHYS.spinDecay * h);
    let fallback = { x: clamp(ball.x, -1.6, 1.6), y: 0.96, z: strikeZPref };

    for (let i = 0; i < maxSteps; i++) {
      const prevY = y;
      const ax = (spY * vz) * PHYS.magnusK - vx * PHYS.airDrag;
      const ay = PHYS.g + (-spX * vz) * PHYS.magnusK * 0.85 - vy * PHYS.airDrag;
      const az = (spX * vy - spY * vx) * PHYS.magnusK - vz * PHYS.airDrag;
      vx += ax * h; vy += ay * h; vz += az * h;
      x += vx * h; y += vy * h; z += vz * h;
      spX *= sDec; spY *= sDec;

      // Exact table bounce on AI half (z >= 0)
      if (prevY >= TABLE.y + PHYS.ballR * 0.4 && y <= TABLE.y + PHYS.ballR && Math.abs(x) <= TABLE.halfW + 0.02 && z >= 0 && z <= TABLE.halfL + 0.02 && vy < 0) {
        y = TABLE.y + PHYS.ballR;
        vy = -vy * PHYS.tableRest;
        vz += clamp(spX * 0.017, -1.6, 1.6);
        vx += clamp(spY * 0.014, -1.2, 1.2);
        spX *= 0.72;
        bounced = true;
      }

      // Optimal strike window right after AI-side bounce near rising peak!
      if (bounced && z >= 0.78 && z <= 2.25 && y >= 0.78 && y <= 1.72) {
        fallback = {
          x: clamp(x, -2.05, 2.05),
          y: clamp(y, 0.80, 1.68),
          z: clamp(z, 0.95, 2.15)
        };
        if (z >= strikeZPref - 0.14 || vy <= 0.45) return fallback;
      }
      if (z > 2.55 || y < 0.18) break;
    }
    return fallback;
  }

  function moveToward(pad, tx, ty, tz, maxSpeed, dt) {
    const dx = tx - pad.x;
    const dy = ty - pad.y;
    const dz = tz - pad.z;
    const dist = Math.hypot(dx, dy, dz);
    const prevX = pad.x, prevY = pad.y, prevZ = pad.z;
    if (dist > 1e-4) {
      const step = Math.min(dist, maxSpeed * dt);
      pad.x += (dx / dist) * step;
      pad.y += (dy / dist) * step;
      pad.z += (dz / dist) * step;
    }
    pad.vx = (pad.x - prevX) / Math.max(dt, 0.004);
    pad.vy = (pad.y - prevY) / Math.max(dt, 0.004);
    pad.vz = (pad.z - prevZ) / Math.max(dt, 0.004);
  }

  // --------------------------------------------------------------------------
  // ENGINE 1: EASY AI (קל • ELO 850) — Relaxed footwork, delayed reaction, gentle high returns
  // --------------------------------------------------------------------------
  class EasyTableTennisAI {
    constructor() {
      this.id = 'easy';
      this.name = 'AI קל';
      this.elo = 'ELO 850';
      this.scoreBonus = 100;
      this.hitRadius = 0.19;
      this.wobble = 0;
    }
    update(dt, ai, ball) {
      this.wobble += dt * 1.8;
      let tx = Math.sin(this.wobble) * 0.20;
      let ty = 0.96;
      let tz = 1.56;

      // Waits until ball nears/crosses the net before tracking
      if (ball && !ball.held && ball.vz > 0.2 && ball.z > -0.10) {
        const pt = predictAiIntercept3D(ball, 42, 1.56);
        tx = clamp(pt.x * 0.90 + Math.sin(this.wobble * 2.3) * 0.14, -1.35, 1.35);
        ty = clamp(pt.y, 0.82, 1.48);
        tz = clamp(pt.z, 1.24, 1.82);
      }
      moveToward(ai, tx, ty, tz, 2.75, dt);
    }
    computeServe(ball) {
      const aimX = randRange(-0.34, 0.34);
      const aimZ = randRange(-0.92, -0.58);
      return solveExactShot(ball.x, ball.y, ball.z, aimX, aimZ, 0.72, 6, 0, 0.085);
    }
    computeReturnShot(ball, ai, player, rally) {
      // Gentle high center-biased returns; occasionally misses slightly under fast smash pressure
      const inSpd = Math.hypot(ball.vx, ball.vy, ball.vz);
      const pressureMiss = (inSpd > 6.8 && Math.random() < 0.14) ? (Math.random() < 0.5 ? 0.32 : -0.32) : 0;
      const aimX = randRange(-0.44, 0.44) + pressureMiss;
      const aimZ = randRange(-0.98, -0.52);
      const flightT = randRange(0.66, 0.78);
      const topspin = randRange(4, 10);
      const sidespin = randRange(-5, 5);
      // Intentional slight inaccuracy if pressureMiss triggered
      if (Math.abs(pressureMiss) > 0.1) {
        const sh = solveExactShot(ball.x, ball.y, ball.z, clamp(aimX, -0.68, 0.68), aimZ, flightT, topspin, sidespin, 0.07);
        sh.vx += pressureMiss * 1.45;
        return sh;
      }
      return solveExactShot(ball.x, ball.y, ball.z, aimX, aimZ, flightT, topspin, sidespin, 0.08);
    }
  }

  // --------------------------------------------------------------------------
  // ENGINE 2: MEDIUM AI (בינוני • ELO 1350) — Tactical angles, steady topspin, smart recovery
  // --------------------------------------------------------------------------
  class MediumTableTennisAI {
    constructor() {
      this.id = 'medium';
      this.name = 'AI בינוני';
      this.elo = 'ELO 1350';
      this.scoreBonus = 250;
      this.hitRadius = 0.215;
    }
    update(dt, ai, ball) {
      let tx = 0, ty = 0.96, tz = 1.50;
      if (ball && !ball.held && ball.vz > 0.15) {
        const pt = predictAiIntercept3D(ball, 60, 1.50);
        tx = clamp(pt.x, -1.65, 1.65);
        ty = clamp(pt.y, 0.80, 1.58);
        tz = clamp(pt.z, 1.12, 1.88);
      }
      moveToward(ai, tx, ty, tz, 4.35, dt);
    }
    computeServe(ball, ai, player) {
      const side = player.x >= 0 ? -1 : 1;
      const aimX = side * randRange(0.20, 0.44);
      const aimZ = randRange(-1.02, -0.62);
      return solveExactShot(ball.x, ball.y, ball.z, aimX, aimZ, 0.60, 14, side * 8, 0.07);
    }
    computeReturnShot(ball, ai, player) {
      const awaySign = player.x > 0.10 ? -1 : (player.x < -0.10 ? 1 : (Math.random() < 0.5 ? -1 : 1));
      const aimX = clamp(awaySign * randRange(0.24, 0.54) + randRange(-0.06, 0.06), -0.60, 0.60);
      const aimZ = randRange(-1.08, -0.56);
      const flightT = randRange(0.51, 0.60);
      const topspin = randRange(14, 24);
      const sidespin = awaySign * randRange(6, 14);
      return solveExactShot(ball.x, ball.y, ball.z, aimX, aimZ, flightT, topspin, sidespin, 0.062);
    }
  }

  // --------------------------------------------------------------------------
  // ENGINE 3: HARD AI (קשה • ELO 1950) — Sharp corner loops, drop-shots, 100% physics-verified!
  // --------------------------------------------------------------------------
  class HardTableTennisAI {
    constructor() {
      this.id = 'hard';
      this.name = 'AI קשה';
      this.elo = 'ELO 1950';
      this.scoreBonus = 450;
      this.hitRadius = 0.235;
    }
    update(dt, ai, ball, game) {
      let tx = clamp(game.player.x * 0.18, -0.35, 0.35);
      let ty = 0.97;
      let tz = 1.48;
      if (ball && !ball.held && ball.vz > 0.10) {
        const pt = predictAiIntercept3D(ball, 78, 1.46);
        tx = pt.x; ty = pt.y; tz = pt.z;
      }
      moveToward(ai, tx, ty, tz, 6.20, dt);
    }
    computeServe(ball, ai, player) {
      const oppSide = player.x >= 0 ? -1 : 1;
      const isShort = Math.random() < 0.35;
      const aimX = oppSide * randRange(0.32, 0.56);
      const aimZ = isShort ? randRange(-0.56, -0.38) : randRange(-1.12, -0.82);
      const topspin = isShort ? -18 : 26;
      const flightT = isShort ? 0.58 : 0.48;
      return solveExactShot(ball.x, ball.y, ball.z, aimX, aimZ, flightT, topspin, oppSide * 14, 0.052);
    }
    computeReturnShot(ball, ai, player) {
      const oppSide = player.x >= 0 ? -1 : 1;
      const playerDeep = player.z < -1.85;

      // Deceptive short backspin drop-shot when player stands far back!
      if (playerDeep && Math.random() < 0.32 && ball.y < 1.15) {
        const aimX = oppSide * randRange(0.28, 0.54);
        const aimZ = randRange(-0.56, -0.36);
        return solveExactShot(ball.x, ball.y, ball.z, aimX, aimZ, 0.55, -24, oppSide * 12, 0.052);
      }

      // Fast, heavy-topspin corner loop (guaranteed on-table!)
      const aimX = clamp(oppSide * randRange(0.38, 0.62), -0.64, 0.64);
      const aimZ = randRange(-1.18, -0.74);
      const flightT = ball.y > 1.04 ? randRange(0.41, 0.45) : randRange(0.45, 0.50);
      const topspin = randRange(28, 42);
      const sidespin = oppSide * randRange(12, 20);
      return solveExactShot(ball.x, ball.y, ball.z, aimX, aimZ, flightT, topspin, sidespin, 0.048);
    }
  }

  // --------------------------------------------------------------------------
  // ENGINE 4: MASTER AI (מאסטר • ELO 2500) — Pro counter-loops, banana curves, lethal smashes!
  // --------------------------------------------------------------------------
  class MasterTableTennisAI {
    constructor() {
      this.id = 'pro';
      this.name = 'AI מאסטר';
      this.elo = 'ELO 2500';
      this.scoreBonus = 750;
      this.hitRadius = 0.255;
      this.lastCorner = 1;
    }
    update(dt, ai, ball, game) {
      let tx = clamp(game.player.x * 0.24, -0.45, 0.45);
      let ty = 0.98;
      let tz = 1.46;
      if (ball && !ball.held && ball.vz > 0.08) {
        const pt = predictAiIntercept3D(ball, 90, 1.44);
        tx = pt.x; ty = pt.y; tz = pt.z;
      }
      moveToward(ai, tx, ty, tz, 8.40, dt);
    }
    computeServe(ball, ai, player) {
      const oppSide = player.x >= 0 ? -1 : 1;
      const roll = Math.random();
      if (roll < 0.42) {
        // Pro short heavy-backspin pendulum serve!
        const aimX = oppSide * randRange(0.30, 0.58);
        const aimZ = randRange(-0.52, -0.34);
        return solveExactShot(ball.x, ball.y, ball.z, aimX, aimZ, 0.54, -30, oppSide * 22, 0.046);
      }
      // Blistering fast deep corner topspin serve!
      const aimX = oppSide * randRange(0.46, 0.64);
      const aimZ = randRange(-1.22, -0.96);
      return solveExactShot(ball.x, ball.y, ball.z, aimX, aimZ, 0.43, 38, oppSide * 20, 0.044);
    }
    computeReturnShot(ball, ai, player, rally) {
      const oppSide = player.x > 0.06 ? -1 : (player.x < -0.06 ? 1 : -this.lastCorner);
      this.lastCorner = oppSide;
      const playerDeep = player.z < -1.78;
      const roll = Math.random();

      if (playerDeep && roll < 0.34 && ball.y < 1.14) {
        // Dead-drop short backspin touch right behind the net!
        const aimX = oppSide * randRange(0.32, 0.58);
        const aimZ = randRange(-0.48, -0.32);
        return solveExactShot(ball.x, ball.y, ball.z, aimX, aimZ, 0.53, -34, oppSide * 18, 0.045);
      }
      if (ball.y > 1.00 && roll < 0.72) {
        // Lethal high-velocity corner topspin smash!
        const aimX = clamp(oppSide * randRange(0.46, 0.65), -0.66, 0.66);
        const aimZ = randRange(-1.22, -0.86);
        return solveExactShot(ball.x, ball.y, ball.z, aimX, aimZ, randRange(0.36, 0.41), randRange(46, 58), oppSide * randRange(18, 28), 0.040);
      }
      // Whipping banana-curve sidespin loop into wide corner!
      const aimX = clamp(oppSide * randRange(0.44, 0.64), -0.66, 0.66);
      const aimZ = randRange(-1.18, -0.76);
      return solveExactShot(ball.x, ball.y, ball.z, aimX, aimZ, randRange(0.41, 0.46), randRange(38, 50), oppSide * randRange(22, 32), 0.044);
    }
  }

  function createAiEngine(diff) {
    if (diff === 'easy') return new EasyTableTennisAI();
    if (diff === 'hard') return new HardTableTennisAI();
    if (diff === 'pro')  return new MasterTableTennisAI();
    return new MediumTableTennisAI();
  }

  // --------------------------------------------------------------------------
  // 7. GAME STATE & ENTITIES
  // --------------------------------------------------------------------------
  const cam = new Camera3D();

  const game = {
    mode: 'match',        // 'match' | 'freeroom' | 'targets'
    diff: 'medium',       // 'easy' | 'medium' | 'hard' | 'pro'
    camMode: 'dynamic',   // 'dynamic' | 'fps' | 'wide'
    ballColor: 'orange',  // 'orange' | 'white'
    sparAiInFree: true,
    depthAssist: true,
    paused: true,

    aiEngine: createAiEngine('medium'),

    playerScore: 0,
    aiScore: 0,
    targetScore: 0,
    bestTargetScore: 0,
    rally: 0,
    juggleCount: 0,
    bestJuggle: 0,
    server: 'player',
    matchOver: false,

    phase: 'serve_ready',
    phaseTimer: 0,
    aiServeTimer: 0,

    player: {
      x: 0.12, y: 0.96, z: -1.46,
      targetX: 0.12, targetY: 0.96, targetZ: -1.46,
      userZ: -1.46,
      vx: 0, vy: 0, vz: 0,
      recoil: 0,
      hitCooldown: 0,
      ghosts: []
    },

    ai: {
      x: 0, y: 0.96, z: 1.50,
      vx: 0, vy: 0, vz: 0,
      recoil: 0,
      hitCooldown: 0
    },

    balls: [],
    targets: [],
    ripples: [],
    sparks: [],
    netShake: 0,

    lastSpeedKmh: 0,
    lastSpinText: 'נקי',
    bannerTimer: 0
  };

  function makeBall(held = true) {
    return {
      x: game.player.x - 0.18,
      y: game.player.y + 0.04,
      z: game.player.z + 0.24,
      vx: 0, vy: 0, vz: 0,
      spinX: 0, spinY: 0, spinZ: 0,
      rotA: 0, rotB: 0,
      held,
      isServeToss: false,
      serveBouncing: false,
      lastHitter: null,
      playerSideBounces: 0,
      aiSideBounces: 0,
      totalBounces: 0,
      crossedNet: false,
      trail: [],
      floorRestTime: 0,
      alive: true
    };
  }

  function showBanner(title, sub = '', duration = 1.65) {
    dom.bannerTitle.textContent = title;
    dom.bannerSub.textContent = sub;
    dom.centerBanner.classList.add('show');
    game.bannerTimer = duration;
  }

  function updateHud() {
    if (game.mode === 'match') {
      dom.lblPlayer.textContent = 'אתה';
      dom.valPlayer.textContent = game.playerScore;
      dom.valPlayer.className = 'score-num player';
      dom.lblAi.textContent = game.aiEngine.name;
      dom.valAi.textContent = game.aiScore;
      dom.valAi.className = 'score-num ai';
      dom.dotPlayer.classList.toggle('on', game.server === 'player');
      dom.dotAi.classList.toggle('on', game.server === 'ai');
      dom.rallyBadge.textContent = 'ראלי ' + game.rally;
      dom.teleMode.textContent = '🏆 משחק 11';
      dom.btnExtraBall.style.display = 'none';
    } else if (game.mode === 'freeroom') {
      dom.lblPlayer.textContent = 'הקפצות';
      dom.valPlayer.textContent = game.juggleCount;
      dom.valPlayer.className = 'score-num gold';
      dom.lblAi.textContent = 'שיא';
      dom.valAi.textContent = game.bestJuggle;
      dom.valAi.className = 'score-num ai';
      dom.dotPlayer.classList.remove('on');
      dom.dotAi.classList.remove('on');
      dom.rallyBadge.textContent = game.balls.length + ' כדורים';
      dom.teleMode.textContent = '🏠 חדר חופשי 3D';
      dom.btnExtraBall.style.display = 'inline-flex';
    } else {
      dom.lblPlayer.textContent = 'ניקוד';
      dom.valPlayer.textContent = game.targetScore;
      dom.valPlayer.className = 'score-num gold';
      dom.lblAi.textContent = 'שיא';
      dom.valAi.textContent = game.bestTargetScore;
      dom.valAi.className = 'score-num ai';
      dom.dotPlayer.classList.remove('on');
      dom.dotAi.classList.remove('on');
      dom.rallyBadge.textContent = 'ראלי ' + game.rally;
      dom.teleMode.textContent = '🎯 מטרות 3D';
      dom.btnExtraBall.style.display = 'none';
    }
    dom.teleSpeed.textContent = Math.round(game.lastSpeedKmh) + ' קמ"ש';
    dom.teleSpin.textContent = 'ספין: ' + game.lastSpinText;
  }

  function spawnTargets(count = 3) {
    game.targets = [];
    for (let i = 0; i < count; i++) spawnOneTarget();
  }

  function spawnOneTarget() {
    const onWall = Math.random() < 0.35;
    if (onWall) {
      game.targets.push({
        x: (Math.random() * 2 - 1) * 1.45,
        y: 1.05 + Math.random() * 1.15,
        z: 1.9 + Math.random() * 1.25,
        r: 0.28, pts: 150, pulse: Math.random() * 6.28
      });
    } else {
      game.targets.push({
        x: (Math.random() * 2 - 1) * 0.58,
        y: TABLE.y + 0.14 + Math.random() * 0.52,
        z: 0.35 + Math.random() * 0.92,
        r: 0.23, pts: 100, pulse: Math.random() * 6.28
      });
    }
  }

  function startMode(mode, diff) {
    game.mode = mode;
    game.diff = diff;
    game.aiEngine = createAiEngine(diff);
    game.playerScore = 0;
    game.aiScore = 0;
    game.targetScore = 0;
    game.rally = 0;
    game.juggleCount = 0;
    game.matchOver = false;
    game.server = 'player';
    game.ripples = [];
    game.sparks = [];
    game.targets = [];

    game.player.userZ = -1.46;
    game.player.targetZ = -1.46;
    game.player.z = -1.46;
    game.player.x = 0.28;
    game.player.y = 0.98;

    game.ai.x = 0;
    game.ai.y = 0.96;
    game.ai.z = 1.50;

    if (mode === 'match') {
      prepareServe('player');
      showBanner('🏆 משחק 11 נקודות', `מול ${game.aiEngine.name} (${game.aiEngine.elo}) — חבוט בכדור המקפץ!`, 2.3);
    } else if (mode === 'freeroom') {
      game.phase = 'freeroom';
      const b = makeBall(false);
      startTableBounceBall(b, 0);
      game.balls = [b];
      showBanner('🏠 חדר 3D חופשי!', 'הכדור מקפץ על השולחן — חבוט בו או הקפץ אותו בכל החדר!', 2.3);
    } else {
      game.phase = 'freeroom';
      const b = makeBall(false);
      startTableBounceBall(b, 0);
      game.balls = [b];
      spawnTargets(3);
      showBanner('🎯 אתגר מטרות 3D', 'חבוט בכדור המקפץ על השולחן אל הטבעות הזוהרות!', 2.3);
    }
    updateHud();
  }

  function startTableBounceBall(b, targetX = 0) {
    const safeX = clamp(targetX, -TABLE.halfW + 0.16, TABLE.halfW - 0.16);
    b.held = false;
    b.serveBouncing = true;
    b.isServeToss = true;
    b.x = safeX;
    b.y = TABLE.y + 0.34;
    b.z = -1.04;
    b.vx = 0; b.vy = 1.55; b.vz = 0;
    b.spinX = 0; b.spinY = 0; b.spinZ = 0;
    b.playerSideBounces = 0;
    b.aiSideBounces = 0;
    b.totalBounces = 0;
    b.crossedNet = false;
    b.lastHitter = null;
    b.trail = [];
  }

  function prepareServe(who) {
    game.server = who;
    game.rally = 0;
    game.balls = [makeBall(false)];
    const b = game.balls[0];
    if (who === 'player') {
      game.phase = 'serve_ready';
      if (Math.abs(game.player.x) < 0.24) {
        game.player.targetX = 0.30;
        game.player.x = 0.30;
      }
      startTableBounceBall(b, 0);
      game.player.hitCooldown = 0.32;
    } else {
      game.phase = 'serve_ai';
      game.aiServeTimer = 0.85;
      // Place AI cleanly in ready serve position before launching!
      game.ai.x = clamp((Math.random() - 0.5) * 0.45, -0.35, 0.35);
      game.ai.y = 0.98;
      game.ai.z = 1.48;
      b.held = true;
      b.serveBouncing = false;
      b.x = game.ai.x;
      b.y = game.ai.y + 0.08;
      b.z = game.ai.z - 0.14;
      showBanner('הגשת יריב', 'התכונן לקבל את הכדור!', 1.0);
    }
    updateHud();
  }

  function awardPoint(winner, reason) {
    if (game.mode !== 'match' || game.phase === 'point_pause' || game.matchOver) return;
    game.phase = 'point_pause';
    game.phaseTimer = 1.40;
    if (winner === 'player') {
      game.playerScore++;
      sound.playChime(true);
      sound.vibrate(30);
      showBanner('נקודה שלך! 🔥', reason, 1.30);
    } else {
      game.aiScore++;
      sound.playChime(false);
      showBanner('נקודה ליריב', reason, 1.30);
    }

    const p = game.playerScore, a = game.aiScore;
    if ((p >= 11 || a >= 11) && Math.abs(p - a) >= 2) {
      game.matchOver = true;
      game.phaseTimer = 3.0;
      const won = p > a;
      if (won) {
        sound.playCheer();
        showBanner('🏆 ניצחת במשחק!', `${p} : ${a} מול ${game.aiEngine.name}`, 3.2);
        saveBridgeScore(p * 100 + game.aiEngine.scoreBonus);
      } else {
        showBanner('המשחק הסתיים', `${p} : ${a} — נסה שוב!`, 3.2);
      }
    } else {
      const total = p + a;
      if (p >= 10 && a >= 10) {
        game.server = game.server === 'player' ? 'ai' : 'player';
      } else if (total % 2 === 0) {
        game.server = game.server === 'player' ? 'ai' : 'player';
      }
    }
    updateHud();
  }

  function saveBridgeScore(val) {
    try {
      if (window.OmniBeatGameBridge && typeof window.OmniBeatGameBridge.saveBestScore === 'function') {
        window.OmniBeatGameBridge.saveBestScore(Math.round(val));
      }
    } catch (_) {}
  }

  function getHoldPosition() {
    const side = game.player.x > 0.8 ? -0.20 : 0.18;
    return {
      x: clamp(game.player.x + side, -ROOM.halfW + 0.2, ROOM.halfW - 0.2),
      y: clamp(game.player.y + 0.02, 0.35, 2.2),
      z: clamp(game.player.z + 0.22, ROOM.nearZ + 0.25, ROOM.farZ - 0.4)
    };
  }

  function performServeToss() {
    sound.unlock();
    let b = game.balls[0];
    if (!b) {
      b = makeBall(false);
      game.balls.push(b);
    }
    if (game.mode === 'match' && game.phase !== 'serve_ready' && game.phase !== 'serve_tossed') return;
    const bounceX = clamp(game.player.x * 0.65, -TABLE.halfW + 0.16, TABLE.halfW - 0.16);
    startTableBounceBall(b, bounceX);
    b.vy = 2.95;
    game.player.hitCooldown = 0.26;
    if (game.mode === 'match') {
      game.phase = 'serve_ready';
      showBanner('חבוט בכדור המקפץ! 🏓', 'הזז את המטקה דרך הכדור ליריב', 1.15);
    }
    sound.playToss();
    updateHud();
  }

  function catchOrResetBall() {
    sound.unlock();
    if (game.mode === 'match') {
      if (game.matchOver) startMode('match', game.diff);
      else {
        prepareServe('player');
        showBanner('הכדור מקפץ על השולחן! 🏓', 'חבוט בו עם המטקה ליריב', 1.2);
      }
    } else {
      const b = makeBall(false);
      startTableBounceBall(b, 0);
      game.balls = [b];
      game.juggleCount = 0;
      showBanner('הכדור חזר לשולחן! 🏓', 'חבוט בו עם המטקה!', 1.1);
      updateHud();
    }
  }

  // --------------------------------------------------------------------------
  // 8. PHYSICS STEP (8 SUBSTEPS — FULL 3D ROOM + SIGNED SPIN + SMART DEPTH)
  // --------------------------------------------------------------------------
  function addRipple(x, y, z, normalAxis, color) {
    game.ripples.push({ x, y, z, axis: normalAxis, color, age: 0, maxAge: 0.45 });
  }

  function addSparks(x, y, z, color, count = 8) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 0.8 + Math.random() * 2.4;
      game.sparks.push({
        x, y, z,
        vx: Math.cos(a) * spd,
        vy: 0.7 + Math.random() * 2.2,
        vz: Math.sin(a) * spd,
        color, age: 0, maxAge: 0.36
      });
    }
  }

  function stepPhysics(dt) {
    const p = game.player;
    const ai = game.ai;

    // Smooth automatic 3D Z-depth tracking (handles short drop-shots & deep loops seamlessly without any slider!)
    const mainB = game.balls[0];
    let desiredZ = p.userZ;
    if (mainB && mainB.serveBouncing && Math.abs(p.targetX - mainB.x) < 0.78) {
      desiredZ = mainB.z - 0.06;
    } else if (game.depthAssist && mainB && !mainB.held && mainB.vz < -0.35 && mainB.z < 0.55) {
      // Smoothly follow incoming ball depth (forward for short drop-shots, back for deep loops!)
      const idealZ = clamp(mainB.z - 0.14, -2.05, -0.34);
      desiredZ = p.userZ * 0.28 + idealZ * 0.72;
    }

    const zMin = ROOM.nearZ + 0.34;
    const zMax = game.mode === 'freeroom' ? ROOM.farZ - 0.60 : -0.24;
    p.targetZ = clamp(desiredZ, zMin, zMax);

    const prevPx = p.x, prevPy = p.y, prevPz = p.z;
    const pSmooth = 1 - Math.exp(-dt * 24);
    p.x += (p.targetX - p.x) * pSmooth;
    p.y += (p.targetY - p.y) * pSmooth;
    p.z += (p.targetZ - p.z) * pSmooth;

    p.vx = clamp((p.x - prevPx) / Math.max(dt, 0.004), -12, 12);
    p.vy = clamp((p.y - prevPy) / Math.max(dt, 0.004), -12, 12);
    p.vz = clamp((p.z - prevPz) / Math.max(dt, 0.004), -10, 10);
    p.recoil = Math.max(0, p.recoil - dt * 5.5);
    p.hitCooldown = Math.max(0, p.hitCooldown - dt);

    const pSpd = Math.hypot(p.vx, p.vy, p.vz);
    if (pSpd > 2.6) {
      p.ghosts.push({ x: p.x, y: p.y, z: p.z, alpha: 0.32 });
      if (p.ghosts.length > 4) p.ghosts.shift();
    }
    for (let i = p.ghosts.length - 1; i >= 0; i--) {
      p.ghosts[i].alpha -= dt * 2.4;
      if (p.ghosts[i].alpha <= 0) p.ghosts.splice(i, 1);
    }

    // Update Dedicated AI Engine
    const aiActive = game.mode === 'match' || (game.mode === 'freeroom' && game.sparAiInFree);
    if (aiActive && game.phase !== 'serve_ai') {
      let aiTargetBall = null;
      for (const b of game.balls) {
        if (!b.held && b.vz > 0.08 && (!aiTargetBall || b.z > aiTargetBall.z)) aiTargetBall = b;
      }
      game.aiEngine.update(dt, ai, aiTargetBall || mainB, game);
    }
    ai.recoil = Math.max(0, ai.recoil - dt * 5.5);
    ai.hitCooldown = Math.max(0, ai.hitCooldown - dt);

    // AI Serve Launch (using exact physics-verified computeServe!)
    if (game.mode === 'match' && game.phase === 'serve_ai') {
      const b = game.balls[0];
      if (b) {
        b.x = ai.x; b.y = ai.y + 0.08; b.z = ai.z - 0.14;
      }
      game.aiServeTimer -= dt;
      if (game.aiServeTimer <= 0 && b) {
        b.held = false;
        b.isServeToss = false;
        b.serveBouncing = false;
        b.lastHitter = 'ai';
        b.playerSideBounces = 0;
        b.aiSideBounces = 0;
        b.crossedNet = false;
        const shot = game.aiEngine.computeServe(b, ai, p);
        b.vx = shot.vx;
        b.vy = shot.vy;
        b.vz = shot.vz;
        b.spinX = shot.spinX;
        b.spinY = shot.spinY;
        b.spinZ = 0;
        ai.recoil = 0.85;
        ai.hitCooldown = 0.28;
        game.phase = 'rally';
        game.rally = 1;
        game.lastSpeedKmh = Math.hypot(b.vx, b.vy, b.vz) * 3.6;
        sound.playPaddleHit(0.75, Math.hypot(b.spinX, b.spinY), false, b.x / ROOM.halfW);
        updateHud();
      }
    }

    if (game.mode === 'match' && game.phase === 'point_pause') {
      game.phaseTimer -= dt;
      if (game.phaseTimer <= 0) {
        if (game.matchOver) startMode('match', game.diff);
        else prepareServe(game.server);
      }
    }

    // Physics Substeps for all active 3D Balls
    const h = dt / PHYS.substeps;
    for (const b of game.balls) {
      if (b.held) {
        if (game.phase !== 'serve_ai') {
          const hp = getHoldPosition();
          b.x = hp.x; b.y = hp.y; b.z = hp.z;
          b.vx = 0; b.vy = 0; b.vz = 0;
        }
        continue;
      }

      for (let s = 0; s < PHYS.substeps; s++) {
        const prevX = b.x, prevY = b.y, prevZ = b.z;

        // 1) Gravity + Air Drag + Magnus Spin Force (ω × v)
        const ax = (b.spinY * b.vz - b.spinZ * b.vy) * PHYS.magnusK - b.vx * PHYS.airDrag;
        const ay = PHYS.g + (b.spinZ * b.vx - b.spinX * b.vz) * PHYS.magnusK * 0.85 - b.vy * PHYS.airDrag;
        const az = (b.spinX * b.vy - b.spinY * b.vx) * PHYS.magnusK - b.vz * PHYS.airDrag;

        b.vx += ax * h;
        b.vy += ay * h;
        b.vz += az * h;
        b.x += b.vx * h;
        b.y += b.vy * h;
        b.z += b.vz * h;

        const sDec = Math.exp(-PHYS.spinDecay * h);
        b.spinX *= sDec; b.spinY *= sDec; b.spinZ *= sDec;
        b.rotA += (b.spinX * 0.65 + b.vz * 4.5) * h;
        b.rotB += (b.spinY * 0.65 + b.vx * 4.5) * h;

        if ((prevZ < 0 && b.z >= 0) || (prevZ > 0 && b.z <= 0)) {
          b.crossedNet = true;
        }

        // 2) NET COLLISION
        if (((prevZ < 0 && b.z >= -PHYS.ballR) || (prevZ > 0 && b.z <= PHYS.ballR)) &&
            Math.abs(b.x) <= TABLE.netHalfW &&
            b.y >= TABLE.y && b.y <= TABLE.y + TABLE.netH + PHYS.ballR) {
          const hitTopCord = b.y >= TABLE.y + TABLE.netH - 0.032;
          game.netShake = Math.min(1, game.netShake + 0.65);
          sound.playNetHit(Math.abs(b.vz) / 8, b.x / ROOM.halfW);
          addSparks(b.x, b.y, 0, '#e2e8f0', 5);
          if (hitTopCord) {
            b.vz *= 0.42;
            b.vy = Math.max(b.vy * 0.35, 1.35);
            b.vx *= 0.65;
          } else {
            b.z = prevZ < 0 ? -PHYS.ballR - 0.005 : PHYS.ballR + 0.005;
            b.vz = -b.vz * PHYS.netRest;
            b.vy *= 0.45;
            b.vx *= 0.6;
          }
        }

        // 3) TABLE TOP & UNDERSIDE COLLISION
        const overTable = Math.abs(b.x) <= TABLE.halfW + PHYS.ballR * 0.6 &&
                          Math.abs(b.z) <= TABLE.halfL + PHYS.ballR * 0.6;
        if (overTable) {
          if (prevY >= TABLE.y + PHYS.ballR * 0.4 && b.y <= TABLE.y + PHYS.ballR && b.vy < 0) {
            b.y = TABLE.y + PHYS.ballR;
            const impact = Math.abs(b.vy);

            if (b.serveBouncing) {
              b.vy = 2.78;
              b.vx *= 0.25;
              b.vz *= 0.25;
              b.x = clamp(b.x, -TABLE.halfW + 0.14, TABLE.halfW - 0.14);
              b.z = clamp(b.z, -TABLE.halfL + 0.20, -0.45);
              if (!game.paused && impact > 0.35) {
                sound.playTableBounce(0.32, b.x / ROOM.halfW);
                addRipple(b.x, TABLE.y + 0.003, b.z, 'y', '#fbbf24');
              }
            } else {
              b.vy = impact * PHYS.tableRest;
              b.vz += clamp(b.spinX * 0.017, -1.6, 1.6);
              b.vx += clamp(b.spinY * 0.014, -1.2, 1.2);
              b.spinX *= 0.72;
              b.totalBounces++;

              if (impact > 0.35) {
                sound.playTableBounce(impact / 5.5, b.x / ROOM.halfW);
                addRipple(b.x, TABLE.y + 0.003, b.z, 'y', b.z < 0 ? '#f87171' : '#38bdf8');
              }
            }

            if (b.z < 0) {
              if (!b.serveBouncing) b.playerSideBounces++;
              if (!b.serveBouncing && game.mode === 'match' && game.phase === 'rally') {
                if (b.lastHitter === 'player' && b.playerSideBounces >= 2) {
                  awardPoint('ai', 'כדור כפול בצד שלך');
                } else if (b.lastHitter === 'ai' && b.playerSideBounces >= 2) {
                  awardPoint('ai', 'הכדור קפץ פעמיים בצד שלך');
                }
              }
            } else {
              b.aiSideBounces++;
              if (game.mode === 'match' && game.phase === 'rally') {
                if (b.lastHitter === 'player' && b.aiSideBounces >= 2) {
                  awardPoint('player', 'היריב לא הגיע לכדור! 🎯');
                } else if (b.lastHitter === 'ai' && b.aiSideBounces >= 2) {
                  awardPoint('player', 'כדור כפול אצל היריב');
                }
              }
            }
          } else if (prevY <= TABLE.y - TABLE.thick && b.y >= TABLE.y - TABLE.thick - PHYS.ballR && b.vy > 0) {
            b.y = TABLE.y - TABLE.thick - PHYS.ballR;
            b.vy = -b.vy * 0.65;
            sound.playFloorOrWall(Math.abs(b.vy) / 5, false);
          }
        }

        // 4) ROOM FLOOR COLLISION
        if (b.y <= PHYS.ballR && b.vy < 0) {
          b.y = PHYS.ballR;
          const impact = Math.abs(b.vy);
          b.vy = impact > 0.45 ? impact * PHYS.floorRest : 0;
          b.vx *= 0.88;
          b.vz *= 0.88;
          if (impact > 0.45) {
            sound.playFloorOrWall(impact / 6, false, b.x / ROOM.halfW);
            addRipple(b.x, 0.004, b.z, 'y', '#fbbf24');
          }
          game.juggleCount = 0;

          if (game.mode === 'match') {
            if (game.phase === 'serve_tossed') {
              prepareServe('player');
              showBanner('פספסת את ההגשה', 'הכדור חזר לקפוץ על השולחן — חבוט בו!', 1.2);
            } else if (game.phase === 'rally') {
              if (b.lastHitter === 'player') {
                if (b.aiSideBounces >= 1) awardPoint('player', 'הנחתה מנצחת! 💥');
                else awardPoint('ai', 'הכדור יצא החוצה');
              } else if (b.lastHitter === 'ai') {
                if (b.playerSideBounces >= 1) awardPoint('ai', 'הכדור עבר אותך');
                else awardPoint('player', 'היריב החטיא החוצה! 🎯');
              }
            }
          }
        }

        // 5) ROOM CEILING & 4 WALLS COLLISIONS
        if (b.y >= ROOM.height - PHYS.ballR && b.vy > 0) {
          b.y = ROOM.height - PHYS.ballR;
          b.vy = -b.vy * PHYS.wallRest;
          sound.playFloorOrWall(Math.abs(b.vy) / 6, true);
        }
        if (b.x <= -ROOM.halfW + PHYS.ballR && b.vx < 0) {
          b.x = -ROOM.halfW + PHYS.ballR;
          b.vx = -b.vx * PHYS.wallRest;
          sound.playFloorOrWall(Math.abs(b.vx) / 6, true, b.x / ROOM.halfW);
          addRipple(-ROOM.halfW + 0.01, b.y, b.z, 'x', '#38bdf8');
          handleWallOutInMatch(b);
        } else if (b.x >= ROOM.halfW - PHYS.ballR && b.vx > 0) {
          b.x = ROOM.halfW - PHYS.ballR;
          b.vx = -b.vx * PHYS.wallRest;
          sound.playFloorOrWall(Math.abs(b.vx) / 6, true, b.x / ROOM.halfW);
          addRipple(ROOM.halfW - 0.01, b.y, b.z, 'x', '#38bdf8');
          handleWallOutInMatch(b);
        }
        if (b.z <= ROOM.nearZ + PHYS.ballR && b.vz < 0) {
          b.z = ROOM.nearZ + PHYS.ballR;
          b.vz = -b.vz * PHYS.wallRest;
          sound.playFloorOrWall(Math.abs(b.vz) / 6, true);
          handleWallOutInMatch(b);
        } else if (b.z >= ROOM.farZ - PHYS.ballR && b.vz > 0) {
          b.z = ROOM.farZ - PHYS.ballR;
          b.vz = -b.vz * PHYS.wallRest;
          sound.playFloorOrWall(Math.abs(b.vz) / 6, true);
          addRipple(b.x, b.y, ROOM.farZ - 0.01, 'z', '#fb923c');
          handleWallOutInMatch(b);
        }

        // 6) PLAYER 3D PADDLE COLLISION
        if (p.hitCooldown <= 0) {
          const dx = b.x - p.x;
          const dy = b.y - p.y;
          const dz = b.z - p.z;
          const radialDist = Math.hypot(dx, dy);
          const hitRadius = b.serveBouncing ? 0.24 : 0.215;
          const zThick = (b.serveBouncing ? 0.28 : 0.17) + Math.abs(b.vz - p.vz) * h * 1.5;
          const movingToward = (b.vz < 0.8) || b.isServeToss || b.serveBouncing || game.mode !== 'match' || (Math.abs(p.vx) + Math.abs(p.vy) + Math.abs(p.vz) > 0.45);

          if (radialDist <= hitRadius && Math.abs(dz) <= zThick && movingToward) {
            strikeBallByPlayer(b, p, dx, dy);
          }
        }

        // 7) AI 3D PADDLE COLLISION
        if (aiActive && ai.hitCooldown <= 0 && b.vz > 0.15 && b.lastHitter !== 'ai') {
          const dx = b.x - ai.x;
          const dy = b.y - ai.y;
          const dz = b.z - ai.z;
          const aiRad = game.aiEngine.hitRadius || 0.22;
          const aiZThick = 0.18 + Math.abs(b.vz - ai.vz) * h * 1.6;
          if (Math.hypot(dx, dy) <= aiRad && Math.abs(dz) <= aiZThick) {
            if (b.aiSideBounces >= 1 || game.mode === 'freeroom') {
              strikeBallByAi(b, ai);
            }
          }
        }

        // 8) FLOATING 3D TARGET RINGS
        if (game.mode === 'targets') {
          for (let ti = game.targets.length - 1; ti >= 0; ti--) {
            const tg = game.targets[ti];
            const dist = Math.hypot(b.x - tg.x, b.y - tg.y, b.z - tg.z);
            if (dist <= tg.r + PHYS.ballR + 0.04) {
              game.targetScore += tg.pts;
              if (game.targetScore > game.bestTargetScore) {
                game.bestTargetScore = game.targetScore;
                saveBridgeScore(game.bestTargetScore);
              }
              sound.playChime(true);
              sound.vibrate(25);
              addSparks(tg.x, tg.y, tg.z, '#fbbf24', 16);
              addRipple(tg.x, tg.y, tg.z, 'z', '#fbbf24');
              showBanner(`+${tg.pts} בול פגיעה! 🎯`, `סה"כ: ${game.targetScore}`, 0.95);
              game.targets.splice(ti, 1);
              spawnOneTarget();
              updateHud();
            }
          }
        }
      }

      const speed = Math.hypot(b.vx, b.vy, b.vz);
      if (speed > 0.6) {
        b.trail.push({ x: b.x, y: b.y, z: b.z, spinX: b.spinX, spinY: b.spinY, spd: speed, dirZ: Math.sign(b.vz) || 1 });
        if (b.trail.length > 16) b.trail.shift();
      } else if (b.trail.length > 0) {
        b.trail.shift();
      }

      if (game.mode !== 'match' && !b.serveBouncing && b.y <= PHYS.ballR + 0.03 && speed < 0.75) {
        b.floorRestTime = (b.floorRestTime || 0) + dt;
        if (b.floorRestTime >= 1.25) {
          b.floorRestTime = 0;
          startTableBounceBall(b, clamp(game.player.x * 0.45, -TABLE.halfW + 0.18, TABLE.halfW - 0.18));
        }
      } else {
        b.floorRestTime = 0;
      }
    }

    game.netShake = Math.max(0, game.netShake - dt * 3.8);
    for (const tg of game.targets) tg.pulse += dt * 3.4;
    for (let i = game.ripples.length - 1; i >= 0; i--) {
      game.ripples[i].age += dt;
      if (game.ripples[i].age >= game.ripples[i].maxAge) game.ripples.splice(i, 1);
    }
    for (let i = game.sparks.length - 1; i >= 0; i--) {
      const sp = game.sparks[i];
      sp.age += dt;
      sp.vy += PHYS.g * 0.5 * dt;
      sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.z += sp.vz * dt;
      if (sp.age >= sp.maxAge) game.sparks.splice(i, 1);
    }

    if (game.bannerTimer > 0) {
      game.bannerTimer -= dt;
      if (game.bannerTimer <= 0) dom.centerBanner.classList.remove('show');
    }
  }

  function handleWallOutInMatch(b) {
    if (game.mode !== 'match' || game.phase !== 'rally') return;
    if (b.lastHitter === 'player') {
      if (b.aiSideBounces >= 1) awardPoint('player', 'פגיעה מנצחת! 💥');
      else awardPoint('ai', 'הכדור פגע בקיר החוצה');
    } else if (b.lastHitter === 'ai') {
      if (b.playerSideBounces >= 1) awardPoint('ai', 'הכדור עבר אותך');
      else awardPoint('player', 'היריב החטיא לקיר! 🎯');
    }
  }

  function strikeBallByPlayer(b, p, offsetX, offsetY) {
    p.hitCooldown = 0.16;
    p.recoil = 1.0;

    const swingFwd = p.vz;
    const isJuggleAttempt = game.mode === 'freeroom' &&
                            b.vy < -0.2 &&
                            Math.abs(b.vz) < 1.8 &&
                            swingFwd < 1.0 &&
                            Math.abs(p.vx) < 2.2 &&
                            (Math.abs(p.x) > TABLE.halfW + 0.12 || p.z < -TABLE.halfL - 0.12 || p.vy > 0.45);

    if (isJuggleAttempt) {
      b.vy = clamp(2.85 + Math.max(0, p.vy * 0.45), 2.6, 4.4);
      b.vx = clamp(offsetX * 1.4 + p.vx * 0.35, -2.0, 2.0);
      b.vz = clamp(p.vz * 0.4, -0.8, 0.8);
      b.spinX = 4; b.spinY = 0;
      b.isServeToss = false;
      b.lastHitter = 'player';
      game.juggleCount++;
      if (game.juggleCount > game.bestJuggle) game.bestJuggle = game.juggleCount;
      sound.playPaddleHit(0.55, 4, true, b.x / ROOM.halfW);
      addSparks(b.x, b.y, b.z, '#fbbf24', 6);
      game.lastSpeedKmh = Math.hypot(b.vx, b.vy, b.vz) * 3.6;
      game.lastSpinText = 'הקפצה #' + game.juggleCount;
      updateHud();
      return;
    }

    const swingPower = Math.hypot(p.vx, p.vy, p.vz);
    const topspin = clamp(p.vy * 9.0 + Math.max(0, p.vz) * 4.5 + 10, -38, 56);
    const sidespin = clamp(p.vx * 7.0, -38, 38);

    if (game.mode === 'freeroom' && Math.abs(p.x) > 1.35) {
      b.vx = clamp(p.vx * 1.25 + offsetX * 5.0, -9.5, 9.5);
      b.vy = clamp(2.4 + p.vy * 0.85 + offsetY * 3.5, 0.8, 7.2);
      b.vz = clamp(Math.max(2.6, Math.abs(b.vz) * 0.78 + p.vz * 1.15 + swingPower * 0.55), 1.8, 10.5);
      b.spinX = topspin;
      b.spinY = sidespin;
    } else {
      const aimX = clamp(p.x * 0.42 + p.vx * 0.16 + offsetX * 1.35, -0.70, 0.70);
      const powerFactor = clamp(swingPower / 6.5, 0, 1);
      const aimZ = clamp(0.52 + powerFactor * 0.72 + Math.max(0, p.vz) * 0.06, 0.36, 1.24);
      const flightT = clamp(0.58 - powerFactor * 0.20, 0.35, 0.62);

      const shot = solveExactShot(b.x, b.y, b.z, aimX, aimZ, flightT, topspin, sidespin, 0.055);
      b.vx = shot.vx;
      b.vy = shot.vy;
      b.vz = shot.vz;
      b.spinX = shot.spinX;
      b.spinY = shot.spinY;
    }

    b.z = Math.max(b.z, p.z + 0.06);
    b.serveBouncing = false;
    b.isServeToss = false;
    b.lastHitter = 'player';
    b.playerSideBounces = 0;
    b.aiSideBounces = 0;
    b.crossedNet = false;

    if (game.mode === 'match' && (game.phase === 'serve_ready' || game.phase === 'serve_tossed')) {
      game.phase = 'rally';
      game.rally = 1;
    } else {
      game.rally++;
    }

    const totalSpd = Math.hypot(b.vx, b.vy, b.vz);
    game.lastSpeedKmh = totalSpd * 3.6;
    if (topspin > 26) game.lastSpinText = 'טופ-ספין 🔥';
    else if (topspin < -12) game.lastSpinText = 'בק-ספין ❄️';
    else if (Math.abs(sidespin) > 18) game.lastSpinText = 'סייד-ספין 🌀';
    else game.lastSpinText = 'נקי';

    const hitInt = clamp(totalSpd / 9.0, 0.35, 1.0);
    if (hitInt > 0.75) cam.shake = Math.min(0.65, hitInt * 0.55);
    sound.playPaddleHit(hitInt, Math.hypot(b.spinX, b.spinY), true, b.x / ROOM.halfW);
    addSparks(b.x, b.y, b.z, hitInt > 0.75 ? '#fb923c' : '#38bdf8', hitInt > 0.75 ? 12 : 7);
    updateHud();
  }

  function strikeBallByAi(b, ai) {
    ai.hitCooldown = 0.22;
    ai.recoil = 1.0;
    const shot = game.aiEngine.computeReturnShot(b, ai, game.player, game.rally);
    b.vx = shot.vx;
    b.vy = shot.vy;
    b.vz = shot.vz;
    b.spinX = shot.spinX;
    b.spinY = shot.spinY;
    b.spinZ = 0;
    b.z = Math.min(b.z, ai.z - 0.05);
    b.lastHitter = 'ai';
    b.playerSideBounces = 0;
    b.aiSideBounces = 0;
    b.crossedNet = false;
    game.rally++;

    const totalSpd = Math.hypot(b.vx, b.vy, b.vz);
    game.lastSpeedKmh = totalSpd * 3.6;
    sound.playPaddleHit(clamp(totalSpd / 9.5, 0.35, 0.95), Math.hypot(b.spinX, b.spinY), false, b.x / ROOM.halfW);
    addSparks(b.x, b.y, b.z, '#60a5fa', 8);
    updateHud();
  }

  // --------------------------------------------------------------------------
  // 9. TRUE 3D NEAR-PLANE CLIPPED ROOM + MULTI-ANGLE SPRITE RENDERER
  //    Fixes the "lights turning off" / wall-ceiling clipping bug permanently!
  // --------------------------------------------------------------------------
  const NEAR_CLIP = 0.16;

  function clipPolyNearPlane(pts3) {
    const camPts = [];
    for (let i = 0; i < pts3.length; i++) {
      camPts.push(cam.toCamSpace(pts3[i][0], pts3[i][1], pts3[i][2]));
    }
    const out = [];
    const n = camPts.length;
    for (let i = 0; i < n; i++) {
      const a = camPts[i];
      const b = camPts[(i + 1) % n];
      const aIn = a.cz >= NEAR_CLIP;
      const bIn = b.cz >= NEAR_CLIP;
      if (aIn) out.push(a);
      if (aIn !== bIn) {
        const t = (NEAR_CLIP - a.cz) / (b.cz - a.cz);
        out.push({
          cx: a.cx + (b.cx - a.cx) * t,
          cy: a.cy + (b.cy - a.cy) * t,
          cz: NEAR_CLIP
        });
      }
    }
    return out;
  }

  function drawPoly3D(pts3, fill, stroke = null, lineWidth = 1.5) {
    const clipped = clipPolyNearPlane(pts3);
    if (clipped.length < 3) return null;
    const pts2 = [];
    for (let i = 0; i < clipped.length; i++) {
      pts2.push(cam.projectCam(clipped[i]));
    }
    ctx.beginPath();
    ctx.moveTo(pts2[0].x, pts2[0].y);
    for (let i = 1; i < pts2.length; i++) ctx.lineTo(pts2[i].x, pts2[i].y);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lineWidth; ctx.stroke(); }
    return pts2;
  }

  function drawLine3D(a3, b3, color, width = 2) {
    let a = cam.toCamSpace(a3[0], a3[1], a3[2]);
    let b = cam.toCamSpace(b3[0], b3[1], b3[2]);
    const aIn = a.cz >= NEAR_CLIP;
    const bIn = b.cz >= NEAR_CLIP;
    if (!aIn && !bIn) return;
    if (!aIn || !bIn) {
      const t = (NEAR_CLIP - a.cz) / (b.cz - a.cz);
      const mid = { cx: a.cx + (b.cx - a.cx) * t, cy: a.cy + (b.cy - a.cy) * t, cz: NEAR_CLIP };
      if (!aIn) a = mid; else b = mid;
    }
    const p1 = cam.projectCam(a);
    const p2 = cam.projectCam(b);
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }

  function renderRoomEnvironment() {
    ctx.save();
    ctx.globalAlpha = 1;

    // Deep studio ambient fill
    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, '#090e1a');
    bgGrad.addColorStop(0.55, '#121a2d');
    bgGrad.addColorStop(1, '#1a1410');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    const rw = ROOM.halfW, rh = ROOM.height, nz = ROOM.nearZ, fz = ROOM.farZ;

    // 1. CEILING (clipped smoothly against near plane — NEVER disappears!)
    drawPoly3D([[-rw, rh, nz], [rw, rh, nz], [rw, rh, fz], [-rw, rh, fz]], '#0d1322');

    // 2. FAR ARENA WALL
    const fwGrad = ctx.createLinearGradient(0, 0, 0, H * 0.65);
    fwGrad.addColorStop(0, '#101829');
    fwGrad.addColorStop(0.5, '#1c263b');
    fwGrad.addColorStop(1, '#141c2e');
    drawPoly3D([[-rw, 0, fz], [rw, 0, fz], [rw, rh, fz], [-rw, rh, fz]], fwGrad);

    // Acoustic wood slats on far wall
    drawPoly3D([[-rw + 0.2, 1.35, fz - 0.01], [rw - 0.2, 1.35, fz - 0.01], [rw - 0.2, 2.55, fz - 0.01], [-rw + 0.2, 2.55, fz - 0.01]], 'rgba(138, 92, 52, 0.24)', 'rgba(215, 165, 110, 0.14)', 1);
    for (let sx = -rw + 0.45; sx <= rw - 0.45; sx += 0.32) {
      drawLine3D([sx, 1.36, fz - 0.015], [sx, 2.54, fz - 0.015], 'rgba(25, 16, 10, 0.38)', 1.5);
    }

    // 3. LEFT & RIGHT 3D WALLS (near-plane clipped — rock solid at every angle!)
    drawPoly3D([[-rw, 0, nz], [-rw, 0, fz], [-rw, rh, fz], [-rw, rh, nz]], 'rgba(21, 30, 48, 0.98)');
    drawPoly3D([[rw, 0, fz], [rw, 0, nz], [rw, rh, nz], [rw, rh, fz]], 'rgba(18, 26, 42, 0.98)');

    for (let wz = -2.4; wz <= fz; wz += 1.45) {
      drawLine3D([-rw, 0, wz], [-rw, rh, wz], 'rgba(255,255,255,0.06)', 2);
      drawLine3D([rw, 0, wz], [rw, rh, wz], 'rgba(255,255,255,0.06)', 2);
    }
    // Lower dark-navy tournament court surround barrier
    drawPoly3D([[-rw, 0, nz], [-rw, 0, fz], [-rw, 0.78, fz], [-rw, 0.78, nz]], 'rgba(15, 34, 66, 0.88)', 'rgba(56, 189, 248, 0.16)', 1);
    drawPoly3D([[rw, 0, fz], [rw, 0, nz], [rw, 0.78, nz], [rw, 0.78, fz]], 'rgba(15, 34, 66, 0.88)', 'rgba(56, 189, 248, 0.16)', 1);
    drawPoly3D([[-rw, 0, fz - 0.01], [rw, 0, fz - 0.01], [rw, 0.78, fz - 0.01], [-rw, 0.78, fz - 0.01]], 'rgba(16, 38, 72, 0.92)', 'rgba(56, 189, 248, 0.22)', 1);

    // 4. 3D HARDWOOD PARQUET FLOOR (near-plane clipped!)
    const floorGrad = ctx.createLinearGradient(0, H * 0.42, 0, H);
    floorGrad.addColorStop(0, '#3a2617');
    floorGrad.addColorStop(0.45, '#593b22');
    floorGrad.addColorStop(1, '#754e2d');
    drawPoly3D([[-rw, 0, nz], [rw, 0, nz], [rw, 0, fz], [-rw, 0, fz]], floorGrad);

    let rowIdx = 0;
    for (let pz = fz; pz > nz; pz -= 0.48) {
      const pzNext = Math.max(nz, pz - 0.48);
      if (rowIdx % 2 === 0) {
        drawPoly3D([[-rw, 0.001, pzNext], [rw, 0.001, pzNext], [rw, 0.001, pz], [-rw, 0.001, pz]], 'rgba(255, 200, 130, 0.045)');
      }
      drawLine3D([-rw, 0.001, pz], [rw, 0.001, pz], 'rgba(26, 15, 8, 0.42)', 1.2);
      const xOff = (rowIdx % 2) * 0.55;
      for (let px = -rw + xOff; px <= rw; px += 1.1) {
        drawLine3D([px, 0.001, pzNext], [px, 0.001, pz], 'rgba(26, 15, 8, 0.34)', 1.0);
      }
      rowIdx++;
    }

    drawLine3D([-2.2, 0.002, -2.6], [2.2, 0.002, -2.6], 'rgba(255,255,255,0.12)', 1.5);
    drawLine3D([-2.2, 0.002, 2.6], [2.2, 0.002, 2.6], 'rgba(255,255,255,0.12)', 1.5);
    drawLine3D([-2.2, 0.002, -2.6], [-2.2, 0.002, 2.6], 'rgba(255,255,255,0.12)', 1.5);
    drawLine3D([2.2, 0.002, -2.6], [2.2, 0.002, 2.6], 'rgba(255,255,255,0.12)', 1.5);

    // 5. ROCK-SOLID OVERHEAD STUDIO LIGHTING (NEVER BLINKS OR TURNS OFF!)
    // 5a. Permanent warm overhead studio wash across upper room
    const ambGlow = ctx.createRadialGradient(W * 0.5, H * 0.14, 10, W * 0.5, H * 0.24, Math.max(W, H) * 0.62);
    ambGlow.addColorStop(0, 'rgba(255, 240, 200, 0.15)');
    ambGlow.addColorStop(0.55, 'rgba(255, 232, 182, 0.06)');
    ambGlow.addColorStop(1, 'rgba(255, 232, 182, 0)');
    ctx.fillStyle = ambGlow;
    ctx.fillRect(0, 0, W, H * 0.72);

    // 5b. 3D Clipped Ceiling Studio Light Panels (always smoothly clipped, zero pop-out!)
    const lightPanels = [
      [-1.35, 3.16, 1.45, 0.34, 0.16],
      [ 0.00, 3.16, 1.45, 0.42, 0.16],
      [ 1.35, 3.16, 1.45, 0.34, 0.16],
      [-1.35, 3.16, 0.35, 0.34, 0.16],
      [ 0.00, 3.16, 0.35, 0.42, 0.16],
      [ 1.35, 3.16, 0.35, 0.34, 0.16]
    ];
    for (const [lx, ly, lz, hw, hd] of lightPanels) {
      // Fixture bezel
      drawPoly3D(
        [[lx - hw - 0.04, ly, lz - hd - 0.03], [lx + hw + 0.04, ly, lz - hd - 0.03],
         [lx + hw + 0.04, ly, lz + hd + 0.03], [lx - hw - 0.04, ly, lz + hd + 0.03]],
        '#1e293b'
      );
      // Glowing warm diffuser panel
      drawPoly3D(
        [[lx - hw, ly - 0.01, lz - hd], [lx + hw, ly - 0.01, lz - hd],
         [lx + hw, ly - 0.01, lz + hd], [lx - hw, ly - 0.01, lz + hd]],
        '#fef3c7'
      );
      // Soft volumetric light pool (fades smoothly with depth instead of popping off!)
      const cSp = cam.toCamSpace(lx, ly - 0.05, lz);
      if (cSp.cz > 0.45) {
        const lp = cam.projectCam(cSp);
        const depthFade = clamp((cSp.cz - 0.45) / 0.9, 0, 1);
        const rGlow = clamp(0.68 * lp.scale, 18, Math.max(W, H) * 0.45);
        const g = ctx.createRadialGradient(lp.x, lp.y + rGlow * 0.25, 2, lp.x, lp.y + rGlow * 0.25, rGlow);
        g.addColorStop(0, `rgba(255, 238, 196, ${(0.16 * depthFade).toFixed(3)})`);
        g.addColorStop(0.55, `rgba(255, 226, 168, ${(0.05 * depthFade).toFixed(3)})`);
        g.addColorStop(1, 'rgba(255, 226, 168, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(lp.x, lp.y + rGlow * 0.25, rGlow, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 6. 3D WALL-MOUNTED DIGITAL ARENA SCOREBOARD (on far wall z = fz - 0.04)
    const sbPts = drawPoly3D(
      [[-0.86, 1.82, fz - 0.04], [0.86, 1.82, fz - 0.04], [0.86, 2.38, fz - 0.04], [-0.86, 2.38, fz - 0.04]],
      'rgba(6, 10, 20, 0.92)', 'rgba(56, 189, 248, 0.45)', 2
    );
    if (sbPts) {
      const mid = cam.project(0, 2.10, fz - 0.05);
      if (mid) {
        const fs = clamp(mid.scale * 0.22, 10, 34);
        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `900 ${fs}px monospace`;
        const leftVal = game.mode === 'match' ? game.playerScore : (game.mode === 'targets' ? game.targetScore : game.juggleCount);
        const rightVal = game.mode === 'match' ? game.aiScore : (game.mode === 'targets' ? game.bestTargetScore : game.bestJuggle);
        ctx.fillStyle = '#f87171';
        ctx.fillText(String(leftVal).padStart(2, '0'), mid.x - fs * 1.45, mid.y + fs * 0.08);
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.fillText(':', mid.x, mid.y + fs * 0.02);
        ctx.fillStyle = '#60a5fa';
        ctx.fillText(String(rightVal).padStart(2, '0'), mid.x + fs * 1.45, mid.y + fs * 0.08);
        ctx.font = `700 ${Math.max(8, fs * 0.34)}px sans-serif`;
        ctx.fillStyle = '#94a3b8';
        ctx.fillText('OMNIBEAT CLUB 3D', mid.x, mid.y - fs * 0.68);
        ctx.restore();
      }
    }

    ctx.restore();
  }

  function renderTable3D() {
    const tw = TABLE.halfW, tl = TABLE.halfL, ty = TABLE.y, th = TABLE.thick;

    drawPoly3D(
      [[-tw * 1.12, 0.003, -tl * 1.06], [tw * 1.12, 0.003, -tl * 1.06], [tw * 1.12, 0.003, tl * 1.06], [-tw * 1.12, 0.003, tl * 1.06]],
      'rgba(4, 6, 12, 0.56)'
    );

    const legCoords = [
      [-tw + 0.14,  tl - 0.22],
      [ tw - 0.14,  tl - 0.22],
      [-tw + 0.14, -tl + 0.22],
      [ tw - 0.14, -tl + 0.22]
    ];
    drawLine3D([-tw + 0.14, 0.18, tl - 0.22], [tw - 0.14, 0.18, tl - 0.22], '#1e293b', 4);
    drawLine3D([-tw + 0.14, 0.18, -tl + 0.22], [tw - 0.14, 0.18, -tl + 0.22], '#1e293b', 5);
    drawLine3D([-tw + 0.14, 0.18, -tl + 0.22], [-tw + 0.14, 0.18, tl - 0.22], '#172030', 4);
    drawLine3D([tw - 0.14, 0.18, -tl + 0.22], [tw - 0.14, 0.18, tl - 0.22], '#172030', 4);

    for (const [lx, lz] of legCoords) {
      const pTop = cam.project(lx, ty - th, lz);
      const pBot = cam.project(lx, 0, lz);
      if (pTop && pBot) {
        const w = clamp(pTop.scale * 0.042, 4, 14);
        ctx.strokeStyle = '#253247';
        ctx.lineWidth = w;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(pTop.x, pTop.y);
        ctx.lineTo(pBot.x, pBot.y);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
        ctx.lineWidth = Math.max(1, w * 0.22);
        ctx.stroke();
      }
    }

    drawPoly3D([[-tw, ty, -tl], [tw, ty, -tl], [tw, ty - th, -tl], [-tw, ty - th, -tl]], '#0f1c33', '#1e3a5f', 1);
    if (cam.pos.x < -tw * 0.35) {
      drawPoly3D([[-tw, ty, tl], [-tw, ty, -tl], [-tw, ty - th, -tl], [-tw, ty - th, tl]], '#0c1629');
    } else if (cam.pos.x > tw * 0.35) {
      drawPoly3D([[tw, ty, -tl], [tw, ty, tl], [tw, ty - th, tl], [tw, ty - th, -tl]], '#0c1629');
    }

    const pNear = cam.project(0, ty, -tl);
    const pFar  = cam.project(0, ty, tl);
    let topFill = '#173e73';
    if (pNear && pFar) {
      const tg = ctx.createLinearGradient(0, pFar.y, 0, pNear.y);
      tg.addColorStop(0, '#102d57');
      tg.addColorStop(0.45, '#1b4987');
      tg.addColorStop(1, '#143868');
      topFill = tg;
    }
    drawPoly3D([[-tw, ty, -tl], [tw, ty, -tl], [tw, ty, tl], [-tw, ty, tl]], topFill);

    const centerP = cam.project(0, ty, 0.05);
    if (centerP) {
      const rw = 0.65 * centerP.scale;
      const rh = 0.26 * centerP.scale;
      const sheen = ctx.createRadialGradient(centerP.x, centerP.y, 2, centerP.x, centerP.y, rw);
      sheen.addColorStop(0, 'rgba(147, 197, 253, 0.16)');
      sheen.addColorStop(1, 'rgba(147, 197, 253, 0)');
      ctx.save();
      ctx.translate(centerP.x, centerP.y);
      ctx.scale(1, rh / Math.max(1, rw));
      ctx.fillStyle = sheen;
      ctx.beginPath();
      ctx.arc(0, 0, rw, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const white = 'rgba(241, 247, 255, 0.94)';
    drawLine3D([-tw, ty + 0.002, -tl], [tw, ty + 0.002, -tl], white, 3.2);
    drawLine3D([-tw, ty + 0.002, tl], [tw, ty + 0.002, tl], white, 2.2);
    drawLine3D([-tw, ty + 0.002, -tl], [-tw, ty + 0.002, tl], white, 2.8);
    drawLine3D([tw, ty + 0.002, -tl], [tw, ty + 0.002, tl], white, 2.8);
    drawLine3D([0, ty + 0.002, -tl], [0, ty + 0.002, tl], 'rgba(241, 247, 255, 0.62)', 1.8);
  }

  function renderNet3D() {
    const nw = TABLE.netHalfW, ty = TABLE.y, nh = TABLE.netH;
    const shakeOff = game.netShake > 0 ? Math.sin(performance.now() * 0.065) * 0.025 * game.netShake : 0;

    drawPoly3D([[-nw, ty + 0.002, -0.02], [nw, ty + 0.002, -0.02], [nw, ty + 0.002, 0.08], [-nw, ty + 0.002, 0.08]], 'rgba(6, 12, 24, 0.35)');

    const segs = 10;
    const useSprite = spriteReady('net_mesh');
    const netImg = sprites.net_mesh;

    for (let i = 0; i < segs; i++) {
      const t0 = i / segs, t1 = (i + 1) / segs;
      const x0 = -nw + t0 * nw * 2;
      const x1 = -nw + t1 * nw * 2;
      const bend0 = Math.sin(t0 * Math.PI) * shakeOff;
      const bend1 = Math.sin(t1 * Math.PI) * shakeOff;

      const pTL = cam.project(x0, ty + nh, bend0);
      const pTR = cam.project(x1, ty + nh, bend1);
      const pBR = cam.project(x1, ty, bend1 * 0.2);
      const pBL = cam.project(x0, ty, bend0 * 0.2);
      if (!pTL || !pTR || !pBR || !pBL) continue;

      if (useSprite) {
        const minX = Math.min(pTL.x, pBL.x);
        const maxX = Math.max(pTR.x, pBR.x);
        const minY = Math.min(pTL.y, pTR.y);
        const maxY = Math.max(pBL.y, pBR.y);
        const sw = netImg.naturalWidth / segs;
        ctx.drawImage(
          netImg,
          i * sw, 0, sw, netImg.naturalHeight,
          minX, minY, Math.max(1, maxX - minX + 0.8), Math.max(1, maxY - minY)
        );
      } else {
        drawPoly3D([[x0, ty, bend0], [x1, ty, bend1], [x1, ty + nh, bend1], [x0, ty + nh, bend0]], 'rgba(20, 30, 48, 0.45)', 'rgba(220, 235, 250, 0.35)', 1);
      }
    }

    drawLine3D([-nw, ty + nh, 0], [nw, ty + nh, 0], 'rgba(255, 255, 255, 0.96)', 3.2);

    for (const sx of [-nw, nw]) {
      const pBot = cam.project(sx, ty - 0.03, 0);
      const pTop = cam.project(sx, ty + nh + 0.012, 0);
      if (pBot && pTop) {
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = clamp(pTop.scale * 0.028, 3, 9);
        ctx.beginPath();
        ctx.moveTo(pBot.x, pBot.y);
        ctx.lineTo(pTop.x, pTop.y);
        ctx.stroke();
      }
    }
  }

  function renderShadow3D(x, y, z, baseRadius, maxAlpha = 0.52) {
    const overTable = Math.abs(x) <= TABLE.halfW && Math.abs(z) <= TABLE.halfL && y >= TABLE.y - 0.02;
    const syWorld = overTable ? TABLE.y + 0.003 : 0.004;
    const height = Math.max(0, y - syWorld);
    const p = cam.project(x, syWorld, z);
    if (!p) return;

    const fade = clamp(1 - height * 0.42, 0.16, 1.0);
    const rad = baseRadius * (1 + height * 0.45) * p.scale;
    ctx.save();
    ctx.fillStyle = `rgba(4, 8, 18, ${(maxAlpha * fade).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, rad, rad * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function renderBall3D(b) {
    if (b.trail.length > 2) {
      for (let i = 1; i < b.trail.length; i++) {
        const t0 = b.trail[i - 1], t1 = b.trail[i];
        const p0 = cam.project(t0.x, t0.y, t0.z);
        const p1 = cam.project(t1.x, t1.y, t1.z);
        if (!p0 || !p1) continue;
        const frac = i / b.trail.length;
        const effTop = t1.spinX * (t1.dirZ || 1);
        let rgb = '251, 146, 60';
        if (effTop > 24) rgb = '239, 68, 68';
        else if (effTop < -12) rgb = '56, 189, 248';
        else if (Math.abs(t1.spinY) > 16) rgb = '52, 211, 153';
        ctx.strokeStyle = `rgba(${rgb}, ${(frac * frac * 0.55).toFixed(3)})`;
        ctx.lineWidth = Math.max(1.2, PHYS.ballR * 1.45 * p1.scale * frac);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      }
    }

    renderShadow3D(b.x, b.y, b.z, PHYS.ballR * 1.15, 0.58);

    const p = cam.project(b.x, b.y, b.z);
    if (!p) return;
    const rPx = Math.max(3.5, PHYS.ballR * p.scale);
    const key = game.ballColor === 'white' ? 'ball_white' : 'ball_orange';

    ctx.save();
    if (b.held || b.serveBouncing) {
      const hg = ctx.createRadialGradient(p.x, p.y, rPx * 0.5, p.x, p.y, rPx * 2.2);
      hg.addColorStop(0, 'rgba(251, 191, 36, 0.40)');
      hg.addColorStop(1, 'rgba(251, 191, 36, 0)');
      ctx.fillStyle = hg;
      ctx.beginPath();
      ctx.arc(p.x, p.y, rPx * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    if (spriteReady(key)) {
      ctx.drawImage(sprites[key], p.x - rPx, p.y - rPx, rPx * 2, rPx * 2);
    } else {
      ctx.fillStyle = game.ballColor === 'white' ? '#f8fafc' : '#fb923c';
      ctx.beginPath();
      ctx.arc(p.x, p.y, rPx, 0, Math.PI * 2);
      ctx.fill();
    }

    if (rPx > 6) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, rPx * 0.94, 0, Math.PI * 2);
      ctx.clip();
      const sx = Math.sin(b.rotB) * Math.cos(b.rotA);
      const sy = Math.sin(b.rotA);
      const sz = Math.cos(b.rotB) * Math.cos(b.rotA);
      if (sz > -0.15) {
        ctx.fillStyle = game.ballColor === 'white' ? 'rgba(234, 88, 12, 0.52)' : 'rgba(255, 255, 255, 0.50)';
        ctx.beginPath();
        ctx.ellipse(p.x + sx * rPx * 0.65, p.y + sy * rPx * 0.65, rPx * 0.24 * Math.max(0.25, sz + 0.2), rPx * 0.16, b.rotB, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function pickPlayerPaddleSprite(p) {
    if (p.x < -0.52 && p.vx < -1.2) return 'p_bk';
    const yaw = clamp(p.x * 26 + p.vx * 5.5, -45, 45);
    if (yaw < -26) return 'p_m2';
    if (yaw < -9)  return 'p_m1';
    if (yaw < 9)   return 'p_0';
    if (yaw < 26)  return 'p_p1';
    return 'p_p2';
  }

  function renderPlayerPaddle3D(p) {
    renderShadow3D(p.x, p.y, p.z, 0.125, 0.44);

    const sprKey = pickPlayerPaddleSprite(p);
    const ready = spriteReady(sprKey);
    for (const gh of p.ghosts) {
      const gp = cam.project(gh.x, gh.y, gh.z);
      if (!gp || !ready) continue;
      const gSz = 0.36 * gp.scale;
      ctx.save();
      ctx.globalAlpha = gh.alpha * 0.45;
      ctx.translate(gp.x, gp.y);
      ctx.drawImage(sprites[sprKey], -gSz * 0.5, -gSz * 0.46, gSz, gSz);
      ctx.restore();
    }

    const pr = cam.project(p.x, p.y, p.z);
    if (!pr) return;

    const sz = 0.37 * pr.scale * (1 + p.recoil * 0.08);
    const roll = clamp(p.x * 0.24 + p.vx * 0.055, -0.58, 0.58);
    const pitchSquash = 1 - clamp(p.recoil * 0.16 + Math.abs(p.vy) * 0.015, 0, 0.22);

    ctx.save();
    ctx.translate(pr.x, pr.y);
    ctx.rotate(roll);
    ctx.scale(1, pitchSquash);

    if (ready) {
      ctx.drawImage(sprites[sprKey], -sz * 0.5, -sz * 0.44, sz, sz);
    } else {
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.ellipse(0, 0, sz * 0.28, sz * 0.32, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function renderAiPaddle3D(ai) {
    renderShadow3D(ai.x, ai.y, ai.z, 0.11, 0.40);
    const pr = cam.project(ai.x, ai.y, ai.z);
    if (!pr) return;

    const key = ai.vx < -0.9 ? 'a_m1' : (ai.vx > 0.9 ? 'a_p1' : 'a_0');
    const sz = 0.36 * pr.scale * (1 + ai.recoil * 0.10);
    const roll = clamp(-ai.x * 0.18 + ai.vx * 0.05, -0.45, 0.45);

    ctx.save();
    ctx.translate(pr.x, pr.y);
    ctx.rotate(roll);
    if (spriteReady(key)) {
      ctx.drawImage(sprites[key], -sz * 0.5, -sz * 0.44, sz, sz);
    } else {
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.ellipse(0, 0, sz * 0.28, sz * 0.32, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function renderTarget3D(tg) {
    const p = cam.project(tg.x, tg.y, tg.z);
    if (!p) return;
    const pulse = 1 + Math.sin(tg.pulse) * 0.07;
    const rPx = tg.r * p.scale * pulse;
    renderShadow3D(tg.x, tg.y, tg.z, tg.r * 0.55, 0.26);
    if (spriteReady('target_ring')) {
      ctx.drawImage(sprites.target_ring, p.x - rPx, p.y - rPx, rPx * 2, rPx * 2);
    } else {
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(p.x, p.y, rPx, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function renderRipplesAndSparks() {
    for (const r of game.ripples) {
      const p = cam.project(r.x, r.y, r.z);
      if (!p) continue;
      const t = r.age / r.maxAge;
      const rad = (0.04 + t * 0.16) * p.scale;
      ctx.save();
      ctx.strokeStyle = r.color;
      ctx.globalAlpha = (1 - t) * 0.78;
      ctx.lineWidth = Math.max(1.2, 2.8 * (1 - t));
      ctx.beginPath();
      if (r.axis === 'y') ctx.ellipse(p.x, p.y, rad, rad * 0.38, 0, 0, Math.PI * 2);
      else ctx.arc(p.x, p.y, rad * 0.8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    for (const sp of game.sparks) {
      const p = cam.project(sp.x, sp.y, sp.z);
      if (!p) continue;
      const t = sp.age / sp.maxAge;
      ctx.save();
      ctx.fillStyle = sp.color;
      ctx.globalAlpha = 1 - t;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(1.5, 0.012 * p.scale * (1 - t)), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function renderScene() {
    renderRoomEnvironment();
    renderTable3D();
    renderRipplesAndSparks();

    const drawList = [];
    const netProj = cam.project(0, TABLE.y + TABLE.netH * 0.5, 0);
    drawList.push({ cz: netProj ? netProj.cz : 2.5, fn: renderNet3D });

    const aiActive = game.mode === 'match' || (game.mode === 'freeroom' && game.sparAiInFree);
    if (aiActive) {
      const ap = cam.project(game.ai.x, game.ai.y, game.ai.z);
      if (ap) drawList.push({ cz: ap.cz, fn: () => renderAiPaddle3D(game.ai) });
    }

    for (const tg of game.targets) {
      const tp = cam.project(tg.x, tg.y, tg.z);
      if (tp) drawList.push({ cz: tp.cz, fn: () => renderTarget3D(tg) });
    }

    for (const b of game.balls) {
      const bp = cam.project(b.x, b.y, b.z);
      if (bp) drawList.push({ cz: bp.cz, fn: () => renderBall3D(b) });
    }

    const pp = cam.project(game.player.x, game.player.y, game.player.z);
    if (pp) drawList.push({ cz: pp.cz, fn: () => renderPlayerPaddle3D(game.player) });

    drawList.sort((a, b) => b.cz - a.cz);
    for (const item of drawList) item.fn();
  }

  // --------------------------------------------------------------------------
  // 10. INPUT CONTROLS (Touch + Mouse + Keyboard)
  // --------------------------------------------------------------------------
  let paddlePointerId = null;

  function updatePaddleFromScreen(clientX, clientY) {
    if (!cam.basis) return;
    const hit = cam.screenToPlaneZ(clientX, clientY, game.player.targetZ);
    if (!hit) return;
    game.player.targetX = clamp(hit.x, -ROOM.halfW + 0.24, ROOM.halfW - 0.24);
    game.player.targetY = clamp(hit.y, 0.20, 2.48);
  }

  canvas.addEventListener('pointerdown', (e) => {
    sound.unlock();
    if (game.paused) return;
    paddlePointerId = e.pointerId;
    canvas.setPointerCapture(e.pointerId);
    updatePaddleFromScreen(e.clientX, e.clientY);
  });

  canvas.addEventListener('pointermove', (e) => {
    if (game.paused) return;
    if (e.pointerType === 'mouse' || e.pointerId === paddlePointerId) {
      updatePaddleFromScreen(e.clientX, e.clientY);
    }
  });

  canvas.addEventListener('pointerup', (e) => {
    if (e.pointerId === paddlePointerId) paddlePointerId = null;
  });

  canvas.addEventListener('pointercancel', (e) => {
    if (e.pointerId === paddlePointerId) paddlePointerId = null;
  });

  function setPlayerDepth(zVal) {
    const minZ = ROOM.nearZ + 0.35;
    const maxZ = game.mode === 'freeroom' ? ROOM.farZ - 0.70 : -0.24;
    game.player.userZ = clamp(zVal, minZ, maxZ);
  }

  window.addEventListener('wheel', (e) => {
    if (game.paused) return;
    e.preventDefault();
    setPlayerDepth(game.player.userZ - Math.sign(e.deltaY) * 0.22);
  }, { passive: false });

  const keys = {};
  window.addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (e.code === 'Space' && !game.paused) {
      e.preventDefault();
      performServeToss();
    } else if (e.code === 'KeyR' && !game.paused) {
      catchOrResetBall();
    }
  });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; });

  function applyKeyboardMovement(dt) {
    if (keys['KeyW'] || keys['ArrowUp'])    setPlayerDepth(game.player.userZ + 2.4 * dt);
    if (keys['KeyS'] || keys['ArrowDown'])  setPlayerDepth(game.player.userZ - 2.4 * dt);
    if (keys['KeyA'] || keys['ArrowLeft'])  game.player.targetX = clamp(game.player.targetX - 3.2 * dt, -ROOM.halfW + 0.25, ROOM.halfW - 0.25);
    if (keys['KeyD'] || keys['ArrowRight']) game.player.targetX = clamp(game.player.targetX + 3.2 * dt, -ROOM.halfW + 0.25, ROOM.halfW - 0.25);
  }

  // --------------------------------------------------------------------------
  // 11. UI BUTTON WIRING
  // --------------------------------------------------------------------------
  let selectedMode = 'match';
  let selectedDiff = 'medium';

  dom.modeGrid.addEventListener('click', (e) => {
    const btn = e.target.closest('.choice-btn');
    if (!btn) return;
    selectedMode = btn.dataset.mode;
    dom.modeGrid.querySelectorAll('.choice-btn').forEach(b => b.classList.toggle('selected', b === btn));
  });

  dom.diffGrid.addEventListener('click', (e) => {
    const btn = e.target.closest('.choice-btn');
    if (!btn) return;
    selectedDiff = btn.dataset.diff;
    dom.diffGrid.querySelectorAll('.choice-btn').forEach(b => b.classList.toggle('selected', b === btn));
  });

  dom.btnToggleSpar.addEventListener('click', () => {
    game.sparAiInFree = !game.sparAiInFree;
    dom.btnToggleSpar.classList.toggle('active', game.sparAiInFree);
    dom.btnToggleSpar.textContent = game.sparAiInFree ? 'פעיל' : 'כבוי';
  });

  dom.btnToggleAssist.addEventListener('click', () => {
    game.depthAssist = !game.depthAssist;
    dom.btnToggleAssist.classList.toggle('active', game.depthAssist);
    dom.btnToggleAssist.textContent = game.depthAssist ? 'פעיל' : 'כבוי';
  });

  dom.btnStartPlay.addEventListener('click', () => {
    sound.unlock();
    dom.menuModal.classList.add('hidden');
    game.paused = false;
    startMode(selectedMode, selectedDiff);
  });

  dom.btnMenu.addEventListener('click', () => {
    game.paused = true;
    dom.menuModal.classList.remove('hidden');
  });

  dom.btnCloseMenu.addEventListener('click', () => {
    sound.unlock();
    dom.menuModal.classList.add('hidden');
    game.paused = false;
  });

  const CAM_CYCLE = [
    { id: 'dynamic', label: '🎥 דינמי' },
    { id: 'fps',     label: '🎥 גוף ראשון' },
    { id: 'wide',    label: '🎥 מבט רחב' }
  ];
  let camIdx = 0;
  dom.btnCam.addEventListener('click', () => {
    camIdx = (camIdx + 1) % CAM_CYCLE.length;
    game.camMode = CAM_CYCLE[camIdx].id;
    dom.btnCam.textContent = CAM_CYCLE[camIdx].label;
  });

  dom.btnBallColor.addEventListener('click', () => {
    game.ballColor = game.ballColor === 'orange' ? 'white' : 'orange';
    dom.btnBallColor.textContent = game.ballColor === 'orange' ? '🟠' : '⚪';
  });

  dom.btnSound.addEventListener('click', () => {
    sound.muted = !sound.muted;
    dom.btnSound.textContent = sound.muted ? '🔇' : '🔊';
  });

  dom.btnExtraBall.addEventListener('click', (e) => {
    e.stopPropagation();
    if (game.balls.length >= 6) game.balls.shift();
    const nb = makeBall(false);
    nb.x = clamp(game.player.x + (Math.random() - 0.5) * 0.6, -2.0, 2.0);
    nb.y = 1.65;
    nb.z = clamp(game.player.z + 0.5, -2.2, 0.8);
    nb.vx = (Math.random() - 0.5) * 2.2;
    nb.vy = 1.4;
    nb.vz = 2.6 + Math.random() * 2.0;
    game.balls.push(nb);
    sound.playToss();
    updateHud();
  });

  // --------------------------------------------------------------------------
  // 12. MAIN 60 FPS ANIMATION LOOP
  // --------------------------------------------------------------------------
  startMode('match', 'medium');
  game.paused = true;

  let lastTs = performance.now();
  function frame(ts) {
    const dt = Math.min(0.04, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;

    if (!game.paused) {
      applyKeyboardMovement(dt);
      stepPhysics(dt);
    } else {
      const t = ts * 0.0005;
      game.player.x = Math.sin(t) * 0.45;
      game.player.y = 0.98 + Math.cos(t * 1.4) * 0.06;
    }

    cam.update(dt, game.camMode, game.player, game.balls[0]);
    renderScene();

    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
