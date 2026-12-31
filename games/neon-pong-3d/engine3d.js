/* ============================================================================
 * OmniBeat Table Tennis 3D v3.0.0 — Real-World 40mm ABS Physics + ITTF Rules
 * Quadratic Air Drag • Wind-Tunnel Magnus Lift • Hollow-Shell Rigid Bounce
 * Strike-Force Proportional Impulse • Full ITTF Serve / LET / Volley / Sets
 * ============================================================================ */
(() => {
  'use strict';

  // --------------------------------------------------------------------------
  // 1. REAL-WORLD ITTF CONSTANTS & 40+ ABS BALL AERODYNAMICS
  // --------------------------------------------------------------------------
  const ROOM = {
    halfW: 3.10,
    height: 3.20,
    nearZ: -3.40,
    farZ: 3.40
  };

  const TABLE = {
    halfW: 0.7625, // 1.525 m official ITTF width
    halfL: 1.37,   // 2.740 m official ITTF length
    y: 0.76,       // 0.760 m official ITTF height
    thick: 0.055,  // apron thickness
    netH: 0.1525,  // 15.25 cm official net height
    netHalfW: 0.86 // net + side clamps
  };

  const BALL_R_PHYS = 0.020; // 40mm official diameter (20mm radius)
  const BALL_MASS = 0.0027;  // 2.7g official ITTF mass
  const AIR_RHO = 1.225;     // kg/m^3 at 20°C
  const BALL_AREA = Math.PI * BALL_R_PHYS * BALL_R_PHYS;

  const PHYS = {
    g: -9.81,
    ballR: BALL_R_PHYS,
    visualR: 0.023,
    mass: BALL_MASS,
    cd: 0.47,
    kDrag: (0.5 * AIR_RHO * 0.47 * BALL_AREA) / BALL_MASS,     // ~0.1340 m^-1
    kLiftBase: (0.5 * AIR_RHO * BALL_AREA) / BALL_MASS,        // ~0.2852 m^-1
    spinDecay: 0.32,       // aerodynamic spin damping (1/s)
    tableRest: 0.875,      // ITTF standard bounce (~23cm from 30cm drop)
    tableMu: 0.26,         // table surface friction (spin-velocity coupling)
    floorRest: 0.72,
    floorMu: 0.34,
    wallRest: 0.66,
    netRest: 0.26,
    substeps: 10           // 600 Hz physics integration (zero tunneling at 110+ km/h)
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
    btnServeToss: document.getElementById('btnServeToss'),
    menuModal: document.getElementById('menuModal'),
    modeGrid: document.getElementById('modeGrid'),
    diffGrid: document.getElementById('diffGrid'),
    btnToggleSpar: document.getElementById('btnToggleSpar'),
    btnToggleAssist: document.getElementById('btnToggleAssist'),
    lblPlayer: document.getElementById('lblPlayer'),
    valPlayer: document.getElementById('valPlayer'),
    lblAi: document.getElementById('lblAi'),
    valAi: document.getElementById('valAi'),
    dotPlayer1: document.getElementById('dotPlayer1'),
    dotPlayer2: document.getElementById('dotPlayer2'),
    dotAi1: document.getElementById('dotAi1'),
    dotAi2: document.getElementById('dotAi2'),
    setsBadge: document.getElementById('setsBadge'),
    rallyBadge: document.getElementById('rallyBadge'),
    teleMode: document.getElementById('teleMode'),
    teleSpeed: document.getElementById('teleSpeed'),
    teleSpin: document.getElementById('teleSpin'),
    telePowerFill: document.getElementById('telePowerFill'),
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
  // 4. ACOUSTIC STUDIO PING-PONG SOUND ENGINE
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
      if (c && c.state === 'suspended') c.resume().catch(() => {});
      if (!this.loadingStarted) this.preloadManifest();
      else if (this.manifest && Object.keys(this.buffers).length === 0) {
        this.loadAllFromManifest(this.manifest);
      }
    }

    preloadManifest() {
      if (this.loadingStarted) return;
      this.loadingStarted = true;
      fetch('sounds.json?v=3.0')
        .then((r) => (r.ok ? r.json() : null))
        .then((mf) => {
          if (!mf) return;
          this.manifest = mf;
          this.loadAllFromManifest(mf);
        })
        .catch(() => {});
    }

    async loadAllFromManifest(mf) {
      for (const [key, cfg] of Object.entries(mf)) {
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
            const c = this.ensureContext();
            if (!c) break;
            const audioBuf = await new Promise((resolve, reject) => {
              const p = c.decodeAudioData(ab.slice(0), resolve, reject);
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
            src.connect(gain); gain.connect(panner); panner.connect(this.ctx.destination);
          } else {
            src.connect(gain); gain.connect(this.ctx.destination);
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
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1540 + Math.random() * 140, t);
      osc.frequency.exponentialRampToValueAtTime(760, t + 0.04);
      gain.gain.setValueAtTime(vol * 0.42, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.052);
      osc.connect(gain); gain.connect(this.ctx.destination);
      osc.start(t); osc.stop(t + 0.056);
    }

    playPaddleHit(intensity = 0.8, spinRad = 0, isPlayer = true, panX = 0) {
      if (this.muted) return;
      this.unlock();
      if (isPlayer) this.vibrate(intensity > 0.72 ? 24 : (intensity > 0.45 ? 14 : 8));
      const vol = Math.min(1, Math.max(0.20, intensity));
      const rate = (isPlayer ? 1.0 : 0.90) + Math.min(0.24, intensity * 0.18) + (Math.random() - 0.5) * 0.05;
      if (this.playRealSample('paddle_hit', vol, rate, panX)) {
        if (spinRad > 160 && this.ctx) {
          const t = this.ctx.currentTime;
          const len = Math.floor(this.ctx.sampleRate * 0.036);
          const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
          const data = buf.getChannelData(0);
          for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.28));
          const noise = this.ctx.createBufferSource();
          noise.buffer = buf;
          const filt = this.ctx.createBiquadFilter();
          filt.type = 'bandpass'; filt.frequency.value = 2500; filt.Q.value = 2.0;
          const ng = this.ctx.createGain();
          ng.gain.setValueAtTime(Math.min(0.20, vol * 0.18), t);
          ng.gain.exponentialRampToValueAtTime(0.001, t + 0.036);
          noise.connect(filt); filt.connect(ng); ng.connect(this.ctx.destination);
          noise.start(t);
        }
        return;
      }
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime((isPlayer ? 620 : 540) + intensity * 280, t);
      osc.frequency.exponentialRampToValueAtTime(210, t + 0.065);
      gain.gain.setValueAtTime(vol * 0.52, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
      osc.connect(gain); gain.connect(this.ctx.destination);
      osc.start(t); osc.stop(t + 0.08);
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
      osc.connect(gain); gain.connect(this.ctx.destination);
      osc.start(t); osc.stop(t + 0.07);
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
      filt.type = 'highpass'; filt.frequency.value = 1100;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(Math.min(0.35, 0.14 + intensity * 0.2), t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      src.connect(filt); filt.connect(g); g.connect(this.ctx.destination);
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
      osc.frequency.setValueAtTime(340, t);
      osc.frequency.exponentialRampToValueAtTime(680, t + 0.09);
      g.gain.setValueAtTime(0.13, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.10);
      osc.connect(g); g.connect(this.ctx.destination);
      osc.start(t); osc.stop(t + 0.11);
    }

    playLet() {
      if (this.muted) return;
      this.unlock();
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      [620, 620].forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        const st = t + idx * 0.11;
        osc.frequency.setValueAtTime(f, st);
        g.gain.setValueAtTime(0.15, st);
        g.gain.exponentialRampToValueAtTime(0.001, st + 0.085);
        osc.connect(g); g.connect(this.ctx.destination);
        osc.start(st); osc.stop(st + 0.095);
      });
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
        osc.connect(g); g.connect(this.ctx.destination);
        osc.start(st); osc.stop(st + 0.24);
      });
    }
  }
  const sound = new SoundEngine();

  // --------------------------------------------------------------------------
  // 5. TRUE 3D PERSPECTIVE CAMERA + NEAR-PLANE POLYGON CLIPPING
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

      let rx = fz, ry = 0, rz = -fx;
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
      const dx = x - b.px, dy = y - b.py, dz = z - b.pz;
      return {
        cx: dx * b.rx + dy * b.ry + dz * b.rz,
        cy: dx * b.ux + dy * b.uy + dz * b.uz,
        cz: dx * b.fx + dy * b.fy + dz * b.fz
      };
    }
    projectCam(c) {
      const scale = this.fovScale / c.cz;
      return { x: W * 0.5 + c.cx * scale, y: H * 0.5 - c.cy * scale, scale, cz: c.cz };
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
      return { x: b.px + rdx * t, y: b.py + rdy * t, z: planeZ };
    }
  }

  // --------------------------------------------------------------------------
  // 6. REAL-WORLD 40mm BALL PHYSICS KERNEL + 4 DEDICATED AI ENGINES
  // --------------------------------------------------------------------------
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function randRange(a, b) { return a + Math.random() * (b - a); }

  // Real 3D Wind-Tunnel Magnus Lift Acceleration: a_M = kLift * C_L(S) * |v|^2 * dir(ω × v)
  function computeMagnusAccel(vx, vy, vz, wx, wy, wz) {
    const v = Math.hypot(vx, vy, vz);
    const w = Math.hypot(wx, wy, wz);
    if (v < 1e-4 || w < 1e-3) return { ax: 0, ay: 0, az: 0 };
    const S = (PHYS.ballR * w) / v;
    const CL = (1.18 * S) / (1.0 + 1.10 * S);
    const cx = wy * vz - wz * vy;
    const cy = wz * vx - wx * vz;
    const cz = wx * vy - wy * vx;
    const cMag = Math.hypot(cx, cy, cz);
    if (cMag < 1e-7) return { ax: 0, ay: 0, az: 0 };
    const scale = (PHYS.kLiftBase * CL * v * v) / cMag;
    return { ax: cx * scale, ay: cy * scale, az: cz * scale };
  }

  // Exact Hollow Thin-Shell Sphere Surface Bounce (I = 2/3 m R^2 -> stick factor 0.4)
  function applyHollowBounceY(state, e, mu) {
    const R = PHYS.ballR;
    const vcx = state.vx + state.spinZ * R;
    const vcz = state.vz - state.spinX * R;
    const vcMag = Math.hypot(vcx, vcz);
    const vyAbs = Math.abs(state.vy);
    const jyM = (1.0 + e) * vyAbs;
    let jxM = 0, jzM = 0;
    if (vcMag > 1e-6) {
      const jt = Math.min(0.4 * vcMag, mu * jyM);
      jxM = -jt * (vcx / vcMag);
      jzM = -jt * (vcz / vcMag);
    }
    state.vx += jxM;
    state.vy = vyAbs * e;
    state.vz += jzM;
    state.spinX -= (1.5 * jzM) / R;
    state.spinY *= 0.85;
    state.spinZ += (1.5 * jxM) / R;
  }

  function simulateAiRallyFlight(sx, sy, sz, vx, vy, vz, wx, wy, maxT = 1.6, h = 0.005) {
    let x = sx, y = sy, z = sz, wz = 0;
    let spX = wx, spY = wy;
    const sDec = Math.exp(-PHYS.spinDecay * h);
    let yAtNet = null, hitNet = false, t = 0;
    const steps = Math.ceil(maxT / h);

    for (let i = 0; i < steps; i++) {
      const prevY = y, prevZ = z;
      const v = Math.hypot(vx, vy, vz);
      const m = computeMagnusAccel(vx, vy, vz, spX, spY, wz);
      vx += (-PHYS.kDrag * v * vx + m.ax) * h;
      vy += (PHYS.g - PHYS.kDrag * v * vy + m.ay) * h;
      vz += (-PHYS.kDrag * v * vz + m.az) * h;
      x += vx * h; y += vy * h; z += vz * h;
      spX *= sDec; spY *= sDec;
      t += h;

      if (yAtNet === null && ((prevZ > 0 && z <= 0) || (prevZ < 0 && z >= 0))) {
        const frac = Math.abs(prevZ) / (Math.abs(prevZ) + Math.abs(z) + 1e-9);
        yAtNet = prevY + (y - prevY) * frac;
        if (yAtNet < TABLE.y + TABLE.netH + PHYS.ballR + 0.006) hitNet = true;
      }

      if (prevY >= TABLE.y + PHYS.ballR * 0.4 && y <= TABLE.y + PHYS.ballR && vy < 0) {
        const frac = (prevY - (TABLE.y + PHYS.ballR)) / (prevY - y + 1e-9);
        const lx = x - vx * h * (1 - frac);
        const lz = z - vz * h * (1 - frac);
        const lt = t - h * (1 - frac);
        const onOppTable = !hitNet &&
          Math.abs(lx) <= TABLE.halfW - 0.025 &&
          lz >= -TABLE.halfL + 0.03 && lz <= -0.05;
        return { landed: true, x: lx, z: lz, t: lt, yAtNet, hitNet, onOppTable };
      }
      if (y < 0.05) break;
    }
    return { landed: false, x, z, t, yAtNet, hitNet, onOppTable: false };
  }

  function solveAiRallyShot(sx, sy, sz, aimX, aimZ, desiredT, topspinRad, sidespinRad, netClearance = 0.05) {
    const wx = -topspinRad; // For AI shooting in -Z, topspin has negative omega_x
    const wy = sidespinRad;
    const safeX = clamp(aimX, -TABLE.halfW + 0.05, TABLE.halfW - 0.05);
    const safeZ = clamp(aimZ, -TABLE.halfL + 0.08, -0.20);
    const tMuls = [1.0, 1.18, 1.38];

    for (let mIdx = 0; mIdx < tMuls.length; mIdx++) {
      const T = Math.max(0.24, desiredT * tMuls[mIdx]);
      const dist = Math.hypot(safeX - sx, safeZ - sz);
      const dragBoost = 1.0 + 0.55 * PHYS.kDrag * dist;
      let vz = ((safeZ - sz) / T) * dragBoost;
      let vx = ((safeX - sx) / T) * dragBoost;
      let vy = ((TABLE.y + PHYS.ballR - sy) - 0.5 * (PHYS.g - topspinRad * 0.022) * T * T) / T;

      for (let it = 0; it < 10; it++) {
        const sim = simulateAiRallyFlight(sx, sy, sz, vx, vy, vz, wx, wy, T * 2.2 + 0.4, 0.005);
        if (!sim.landed) { vy += 0.9; continue; }
        const minNetY = TABLE.y + TABLE.netH + PHYS.ballR + netClearance;
        if (sim.yAtNet !== null && sim.yAtNet < minNetY) {
          vy += (minNetY - sim.yAtNet) * 4.5 + 0.30;
          vz *= 0.94;
          continue;
        }
        const ex = safeX - sim.x, ez = safeZ - sim.z;
        if (Math.abs(ex) < 0.012 && Math.abs(ez) < 0.016) {
          return { vx, vy, vz, spinX: wx, spinY: wy, spinZ: 0 };
        }
        const tl = Math.max(0.16, sim.t);
        vx += (ex / tl) * 0.95;
        vz += (ez / tl) * 0.95;
        vy += (T - tl) * 3.4;
      }
      const ver = simulateAiRallyFlight(sx, sy, sz, vx, vy, vz, wx, wy, T * 2.2 + 0.4, 0.003);
      if (ver.onOppTable && Math.abs(ver.x - safeX) < 0.09 && Math.abs(ver.z - safeZ) < 0.15) {
        return { vx, vy, vz, spinX: wx, spinY: wy, spinZ: 0 };
      }
    }
    return { vx: (0 - sx) * 1.4, vy: 2.65, vz: -5.3, spinX: -60, spinY: 0, spinZ: 0 };
  }

  function simulateAiServeFlight(sx, sy, sz, vx, vy, vz, wx, wy, maxT = 1.8, h = 0.004) {
    const st = { x: sx, y: sy, z: sz, vx, vy, vz, spinX: wx, spinY: wy, spinZ: 0 };
    const sDec = Math.exp(-PHYS.spinDecay * h);
    let aiBounces = 0, yAtNet = null, hitNet = false, t = 0;
    const steps = Math.ceil(maxT / h);

    for (let i = 0; i < steps; i++) {
      const py = st.y, pz = st.z;
      const v = Math.hypot(st.vx, st.vy, st.vz);
      const m = computeMagnusAccel(st.vx, st.vy, st.vz, st.spinX, st.spinY, st.spinZ);
      st.vx += (-PHYS.kDrag * v * st.vx + m.ax) * h;
      st.vy += (PHYS.g - PHYS.kDrag * v * st.vy + m.ay) * h;
      st.vz += (-PHYS.kDrag * v * st.vz + m.az) * h;
      st.x += st.vx * h; st.y += st.vy * h; st.z += st.vz * h;
      st.spinX *= sDec; st.spinY *= sDec; st.spinZ *= sDec;
      t += h;

      if (pz > 0 && st.z <= 0 && yAtNet === null) {
        const frac = Math.abs(pz) / (Math.abs(pz) + Math.abs(st.z) + 1e-9);
        yAtNet = py + (st.y - py) * frac;
        if (yAtNet < TABLE.y + TABLE.netH + PHYS.ballR + 0.008) hitNet = true;
      }
      if (py >= TABLE.y + PHYS.ballR * 0.4 && st.y <= TABLE.y + PHYS.ballR && st.vy < 0) {
        if (Math.abs(st.x) <= TABLE.halfW - 0.02 && Math.abs(st.z) <= TABLE.halfL - 0.02) {
          st.y = TABLE.y + PHYS.ballR;
          applyHollowBounceY(st, PHYS.tableRest, PHYS.tableMu);
          if (st.z > 0.04) {
            aiBounces++;
            if (aiBounces >= 2) return { ok: false, reason: 'dbl_own', x: st.x, z: st.z, yAtNet, aiBounces };
          } else if (st.z < -0.04) {
            return { ok: aiBounces === 1 && !hitNet, reason: 'landed_opp', x: st.x, z: st.z, t, yAtNet, aiBounces, hitNet };
          }
        }
      }
      if (st.y < 0.05) return { ok: false, reason: 'floor', x: st.x, z: st.z, yAtNet, aiBounces };
    }
    return { ok: false, reason: 'timeout', x: st.x, z: st.z, yAtNet, aiBounces };
  }

  // Exact Legal ITTF AI Serve Solver (bounces FIRST on AI side, clears net, lands on player side!)
  function solveAiIttfServe(sx, sy, sz, aimX, aimZ, power = 0.5, topspinRad = 80, sidespinRad = 0) {
    const wx = -topspinRad;
    const wy = sidespinRad;
    const safeX = clamp(aimX, -TABLE.halfW + 0.08, TABLE.halfW - 0.08);
    const safeZ = clamp(aimZ, -TABLE.halfL + 0.14, -0.28);
    let vz = -(3.6 + power * 3.4);
    let vy = -(2.2 + power * 1.4);
    let vx = (safeX - sx) * 0.65;

    for (let it = 0; it < 15; it++) {
      const sim = simulateAiServeFlight(sx, sy, sz, vx, vy, vz, wx, wy);
      if (sim.aiBounces === 0) { vy -= 0.65; vz *= 0.90; continue; }
      if (sim.reason === 'dbl_own') { vz *= 1.18; vy -= 0.25; continue; }
      if (sim.hitNet) { vy -= 0.45; continue; }
      if (sim.reason === 'floor' && sim.z > 0) { vz *= 1.22; continue; }
      if (sim.reason === 'floor' && sim.z < -TABLE.halfL) { vz *= 0.84; vy += 0.20; continue; }
      if (sim.ok) {
        const ex = safeX - sim.x, ez = safeZ - sim.z;
        if (Math.abs(ex) < 0.06 && Math.abs(ez) < 0.12) {
          return { vx, vy, vz, spinX: wx, spinY: wy, spinZ: 0 };
        }
        vx += ex * 0.85;
        vz += ez * 0.95;
        vy -= ez * 0.22;
      }
    }
    return { vx, vy, vz, spinX: wx, spinY: wy, spinZ: 0 };
  }

  // Exact 3D Aerodynamic + Hollow-Bounce Intercept Predictor for AI Footwork
  function predictAiIntercept3D(ball, maxSteps = 95, strikeZPref = 1.48) {
    const st = {
      x: ball.x, y: ball.y, z: ball.z,
      vx: ball.vx, vy: ball.vy, vz: ball.vz,
      spinX: ball.spinX, spinY: ball.spinY, spinZ: ball.spinZ
    };
    let bounced = ball.aiSideBounces > 0;
    const h = 0.011;
    const sDec = Math.exp(-PHYS.spinDecay * h);
    let fallback = { x: clamp(ball.x, -1.65, 1.65), y: 0.96, z: strikeZPref };

    for (let i = 0; i < maxSteps; i++) {
      const prevY = st.y;
      const v = Math.hypot(st.vx, st.vy, st.vz);
      const m = computeMagnusAccel(st.vx, st.vy, st.vz, st.spinX, st.spinY, st.spinZ);
      st.vx += (-PHYS.kDrag * v * st.vx + m.ax) * h;
      st.vy += (PHYS.g - PHYS.kDrag * v * st.vy + m.ay) * h;
      st.vz += (-PHYS.kDrag * v * st.vz + m.az) * h;
      st.x += st.vx * h; st.y += st.vy * h; st.z += st.vz * h;
      st.spinX *= sDec; st.spinY *= sDec; st.spinZ *= sDec;

      if (prevY >= TABLE.y + PHYS.ballR * 0.4 && st.y <= TABLE.y + PHYS.ballR &&
          Math.abs(st.x) <= TABLE.halfW + 0.025 && st.z >= 0 && st.z <= TABLE.halfL + 0.025 && st.vy < 0) {
        st.y = TABLE.y + PHYS.ballR;
        applyHollowBounceY(st, PHYS.tableRest, PHYS.tableMu);
        bounced = true;
      }

      if (bounced && st.z >= 0.78 && st.z <= 2.35 && st.y >= 0.78 && st.y <= 1.75) {
        fallback = {
          x: clamp(st.x, -2.05, 2.05),
          y: clamp(st.y, 0.80, 1.68),
          z: clamp(st.z, 0.96, 2.18)
        };
        if (st.z >= strikeZPref - 0.12 || st.vy <= 0.45) return fallback;
      }
      if (st.z > 2.65 || st.y < 0.18) break;
    }
    return fallback;
  }

  function moveToward(pad, tx, ty, tz, maxSpeed, dt) {
    const dx = tx - pad.x, dy = ty - pad.y, dz = tz - pad.z;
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

  // 4 Dedicated AI Engines calibrated to the new real-world aerodynamics!
  class EasyTableTennisAI {
    constructor() {
      this.id = 'easy'; this.name = 'AI קל'; this.elo = 'ELO 850';
      this.scoreBonus = 100; this.hitRadius = 0.19; this.wobble = 0;
    }
    update(dt, ai, ball) {
      this.wobble += dt * 1.8;
      let tx = Math.sin(this.wobble) * 0.20, ty = 0.96, tz = 1.56;
      if (ball && !ball.held && ball.vz > 0.2 && ball.z > -0.10) {
        const pt = predictAiIntercept3D(ball, 50, 1.56);
        tx = clamp(pt.x * 0.90 + Math.sin(this.wobble * 2.3) * 0.14, -1.35, 1.35);
        ty = clamp(pt.y, 0.82, 1.48);
        tz = clamp(pt.z, 1.24, 1.82);
      }
      moveToward(ai, tx, ty, tz, 2.75, dt);
    }
    computeServe(ball) {
      return solveAiIttfServe(ball.x, ball.y, ball.z, randRange(-0.32, 0.32), randRange(-0.88, -0.56), 0.26, 40, 0);
    }
    computeReturnShot(ball) {
      const inSpd = Math.hypot(ball.vx, ball.vy, ball.vz);
      const miss = (inSpd > 11.5 && Math.random() < 0.22) ? (Math.random() < 0.5 ? 0.34 : -0.34) : 0;
      const aimX = randRange(-0.42, 0.42);
      const aimZ = randRange(-0.96, -0.52);
      const sh = solveAiRallyShot(ball.x, ball.y, ball.z, aimX, aimZ, randRange(0.58, 0.68), randRange(35, 85), randRange(-30, 30), 0.08);
      if (Math.abs(miss) > 0.1) sh.vx += miss * 2.1;
      return sh;
    }
  }

  class MediumTableTennisAI {
    constructor() {
      this.id = 'medium'; this.name = 'AI בינוני'; this.elo = 'ELO 1350';
      this.scoreBonus = 250; this.hitRadius = 0.215;
    }
    update(dt, ai, ball) {
      let tx = 0, ty = 0.96, tz = 1.50;
      if (ball && !ball.held && ball.vz > 0.15) {
        const pt = predictAiIntercept3D(ball, 72, 1.50);
        tx = clamp(pt.x, -1.65, 1.65); ty = clamp(pt.y, 0.80, 1.58); tz = clamp(pt.z, 1.12, 1.88);
      }
      moveToward(ai, tx, ty, tz, 4.45, dt);
    }
    computeServe(ball, ai, player) {
      const side = player.x >= 0 ? -1 : 1;
      return solveAiIttfServe(ball.x, ball.y, ball.z, side * randRange(0.18, 0.44), randRange(-0.98, -0.58), 0.48, 120, side * 80);
    }
    computeReturnShot(ball, ai, player) {
      const away = player.x > 0.10 ? -1 : (player.x < -0.10 ? 1 : (Math.random() < 0.5 ? -1 : 1));
      const aimX = clamp(away * randRange(0.24, 0.54), -0.60, 0.60);
      const aimZ = randRange(-1.06, -0.56);
      return solveAiRallyShot(ball.x, ball.y, ball.z, aimX, aimZ, randRange(0.42, 0.52), randRange(130, 210), away * randRange(60, 120), 0.06);
    }
  }

  class HardTableTennisAI {
    constructor() {
      this.id = 'hard'; this.name = 'AI קשה'; this.elo = 'ELO 1950';
      this.scoreBonus = 450; this.hitRadius = 0.235;
    }
    update(dt, ai, ball, game) {
      let tx = clamp(game.player.x * 0.18, -0.35, 0.35), ty = 0.97, tz = 1.48;
      if (ball && !ball.held && ball.vz > 0.10) {
        const pt = predictAiIntercept3D(ball, 92, 1.46);
        tx = pt.x; ty = pt.y; tz = pt.z;
      }
      moveToward(ai, tx, ty, tz, 6.40, dt);
    }
    computeServe(ball, ai, player) {
      const opp = player.x >= 0 ? -1 : 1;
      const isShort = Math.random() < 0.38;
      return solveAiIttfServe(
        ball.x, ball.y, ball.z,
        opp * randRange(0.28, 0.55),
        isShort ? randRange(-0.54, -0.36) : randRange(-1.10, -0.80),
        isShort ? 0.32 : 0.68,
        isShort ? -180 : 220,
        opp * 130
      );
    }
    computeReturnShot(ball, ai, player) {
      const opp = player.x >= 0 ? -1 : 1;
      if (player.z < -1.85 && Math.random() < 0.32 && ball.y < 1.15) {
        return solveAiRallyShot(ball.x, ball.y, ball.z, opp * randRange(0.28, 0.52), randRange(-0.52, -0.34), 0.48, -220, opp * 110, 0.05);
      }
      const aimX = clamp(opp * randRange(0.38, 0.62), -0.64, 0.64);
      const aimZ = randRange(-1.16, -0.74);
      const t = ball.y > 1.04 ? randRange(0.30, 0.36) : randRange(0.35, 0.42);
      return solveAiRallyShot(ball.x, ball.y, ball.z, aimX, aimZ, t, randRange(240, 340), opp * randRange(110, 180), 0.048);
    }
  }

  class MasterTableTennisAI {
    constructor() {
      this.id = 'pro'; this.name = 'AI מאסטר'; this.elo = 'ELO 2500';
      this.scoreBonus = 750; this.hitRadius = 0.255; this.lastCorner = 1;
    }
    update(dt, ai, ball, game) {
      let tx = clamp(game.player.x * 0.24, -0.45, 0.45), ty = 0.98, tz = 1.46;
      if (ball && !ball.held && ball.vz > 0.08) {
        const pt = predictAiIntercept3D(ball, 105, 1.44);
        tx = pt.x; ty = pt.y; tz = pt.z;
      }
      moveToward(ai, tx, ty, tz, 8.60, dt);
    }
    computeServe(ball, ai, player) {
      const opp = player.x >= 0 ? -1 : 1;
      if (Math.random() < 0.44) {
        return solveAiIttfServe(ball.x, ball.y, ball.z, opp * randRange(0.30, 0.56), randRange(-0.50, -0.32), 0.34, -260, opp * 180);
      }
      return solveAiIttfServe(ball.x, ball.y, ball.z, opp * randRange(0.44, 0.62), randRange(-1.20, -0.94), 0.80, 290, opp * 170);
    }
    computeReturnShot(ball, ai, player) {
      const opp = player.x > 0.06 ? -1 : (player.x < -0.06 ? 1 : -this.lastCorner);
      this.lastCorner = opp;
      const roll = Math.random();
      if (player.z < -1.78 && roll < 0.34 && ball.y < 1.14) {
        return solveAiRallyShot(ball.x, ball.y, ball.z, opp * randRange(0.32, 0.56), randRange(-0.46, -0.30), 0.46, -280, opp * 150, 0.045);
      }
      if (ball.y > 1.00 && roll < 0.72) {
        return solveAiRallyShot(ball.x, ball.y, ball.z, clamp(opp * randRange(0.46, 0.64), -0.66, 0.66), randRange(-1.22, -0.86), randRange(0.24, 0.30), randRange(340, 440), opp * randRange(150, 220), 0.042);
      }
      return solveAiRallyShot(ball.x, ball.y, ball.z, clamp(opp * randRange(0.44, 0.64), -0.66, 0.66), randRange(-1.18, -0.76), randRange(0.30, 0.37), randRange(300, 400), opp * randRange(180, 260), 0.044);
    }
  }

  function createAiEngine(diff) {
    if (diff === 'easy') return new EasyTableTennisAI();
    if (diff === 'hard') return new HardTableTennisAI();
    if (diff === 'pro')  return new MasterTableTennisAI();
    return new MediumTableTennisAI();
  }

  // --------------------------------------------------------------------------
  // 7. GAME STATE & OFFICIAL ITTF MATCH CONTROLLER
  // --------------------------------------------------------------------------
  const cam = new Camera3D();

  const game = {
    mode: 'match',        // 'match' (1 set) | 'match3' (best of 3) | 'freeroom' | 'targets'
    diff: 'medium',
    camMode: 'dynamic',
    ballColor: 'orange',
    sparAiInFree: true,
    depthAssist: true,
    paused: true,

    aiEngine: createAiEngine('medium'),

    playerScore: 0,
    aiScore: 0,
    playerSets: 0,
    aiSets: 0,
    setsToWin: 1,
    setInitialServer: 'player',

    targetScore: 0,
    bestTargetScore: 0,
    rally: 0,
    juggleCount: 0,
    bestJuggle: 0,
    server: 'player',
    matchOver: false,
    isLetPause: false,
    nextSetReset: false,

    // Phases: 'serve_ready' | 'serve_tossed' | 'serve_ai_ready' | 'serve_ai_tossed'
    //       | 'serve_flight' | 'rally' | 'point_pause' | 'freeroom'
    phase: 'serve_ready',
    phaseTimer: 0,
    aiServeTimer: 0,

    player: {
      x: 0.24, y: 0.96, z: -1.48,
      targetX: 0.24, targetY: 0.96, targetZ: -1.48,
      userZ: -1.48,
      vx: 0, vy: 0, vz: 0,
      recoil: 0,
      hitCooldown: 0,
      velHist: [], // 65ms peak-velocity ring buffer for true strike force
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
    lastPowerPct: 0,
    lastSpinText: 'נקי',
    bannerTimer: 0
  };

  function isMatchMode() {
    return game.mode === 'match' || game.mode === 'match3';
  }

  function computeOfficialServer(p, a, initialSrv) {
    const other = initialSrv === 'player' ? 'ai' : 'player';
    if (p >= 10 && a >= 10) {
      // ITTF 2.13.3 Deuce: 1 serve each alternating every point
      return ((p + a) % 2 === 0) ? initialSrv : other;
    }
    // Standard ITTF: 2 serves each
    return (Math.floor((p + a) / 2) % 2 === 0) ? initialSrv : other;
  }

  function getRemainingServesInTurn() {
    const p = game.playerScore, a = game.aiScore;
    if (p >= 10 && a >= 10) return 1;
    return ((p + a) % 2 === 0) ? 2 : 1;
  }

  function makeBall(held = true) {
    return {
      x: 0, y: 0.96, z: -1.48,
      vx: 0, vy: 0, vz: 0,
      spinX: 0, spinY: 0, spinZ: 0,
      rotA: 0, rotB: 0,
      held,
      isServeBall: false,
      serveTouchedNet: false,
      serveBouncing: false,
      lastHitter: null,
      playerSideBounces: 0,
      aiSideBounces: 0,
      totalBounces: 0,
      crossedNet: false,
      trail: [],
      floorRestTime: 0
    };
  }

  function showBanner(title, sub = '', duration = 1.65) {
    dom.bannerTitle.textContent = title;
    dom.bannerSub.textContent = sub;
    dom.centerBanner.classList.add('show');
    game.bannerTimer = duration;
  }

  function updateHud() {
    if (isMatchMode()) {
      dom.lblPlayer.textContent = 'אתה';
      dom.valPlayer.textContent = game.playerScore;
      dom.valPlayer.className = 'score-num player';
      dom.lblAi.textContent = game.aiEngine.name;
      dom.valAi.textContent = game.aiScore;
      dom.valAi.className = 'score-num ai';

      const rem = getRemainingServesInTurn();
      const pSrv = game.server === 'player';
      dom.dotPlayer1.classList.toggle('on', pSrv && rem >= 1);
      dom.dotPlayer2.classList.toggle('on', pSrv && rem >= 2);
      dom.dotAi1.classList.toggle('on', !pSrv && rem >= 1);
      dom.dotAi2.classList.toggle('on', !pSrv && rem >= 2);

      if (game.setsToWin > 1) {
        dom.setsBadge.style.display = 'inline-block';
        dom.setsBadge.textContent = `מערכות ${game.playerSets}-${game.aiSets}`;
      } else {
        dom.setsBadge.style.display = 'none';
      }

      dom.rallyBadge.textContent = (game.playerScore >= 10 && game.aiScore >= 10)
        ? 'שוויון • ראלי ' + game.rally
        : 'ראלי ' + game.rally;
      dom.teleMode.textContent = game.setsToWin > 1 ? '🥇 טוב מ-3 (ITTF)' : '🏆 ITTF 11';
      dom.btnExtraBall.style.display = 'none';
      dom.btnServeToss.style.display = (game.phase === 'serve_ready' && !game.matchOver) ? 'inline-flex' : 'none';
    } else if (game.mode === 'freeroom') {
      dom.lblPlayer.textContent = 'הקפצות';
      dom.valPlayer.textContent = game.juggleCount;
      dom.valPlayer.className = 'score-num gold';
      dom.lblAi.textContent = 'שיא';
      dom.valAi.textContent = game.bestJuggle;
      dom.valAi.className = 'score-num ai';
      dom.dotPlayer1.classList.remove('on'); dom.dotPlayer2.classList.remove('on');
      dom.dotAi1.classList.remove('on'); dom.dotAi2.classList.remove('on');
      dom.setsBadge.style.display = 'none';
      dom.rallyBadge.textContent = game.balls.length + ' כדורים';
      dom.teleMode.textContent = '🏠 חדר חופשי 3D';
      dom.btnExtraBall.style.display = 'inline-flex';
      dom.btnServeToss.style.display = 'none';
    } else {
      dom.lblPlayer.textContent = 'ניקוד';
      dom.valPlayer.textContent = game.targetScore;
      dom.valPlayer.className = 'score-num gold';
      dom.lblAi.textContent = 'שיא';
      dom.valAi.textContent = game.bestTargetScore;
      dom.valAi.className = 'score-num ai';
      dom.dotPlayer1.classList.remove('on'); dom.dotPlayer2.classList.remove('on');
      dom.dotAi1.classList.remove('on'); dom.dotAi2.classList.remove('on');
      dom.setsBadge.style.display = 'none';
      dom.rallyBadge.textContent = 'ראלי ' + game.rally;
      dom.teleMode.textContent = '🎯 מטרות 3D';
      dom.btnExtraBall.style.display = 'none';
      dom.btnServeToss.style.display = 'none';
    }
    dom.teleSpeed.textContent = Math.round(game.lastSpeedKmh) + ' קמ"ש';
    dom.teleSpin.textContent = 'ספין: ' + game.lastSpinText;
    if (dom.telePowerFill) {
      dom.telePowerFill.style.width = Math.round(clamp(game.lastPowerPct, 0, 100)) + '%';
    }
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
    game.playerSets = 0;
    game.aiSets = 0;
    game.setsToWin = (mode === 'match3') ? 2 : 1;
    game.setInitialServer = 'player';
    game.targetScore = 0;
    game.rally = 0;
    game.juggleCount = 0;
    game.matchOver = false;
    game.isLetPause = false;
    game.nextSetReset = false;
    game.server = 'player';
    game.ripples = [];
    game.sparks = [];
    game.targets = [];
    game.lastSpeedKmh = 0;
    game.lastPowerPct = 0;
    game.lastSpinText = 'נקי';

    game.player.userZ = -1.48;
    game.player.targetZ = -1.48;
    game.player.z = -1.48;
    game.player.x = 0.30;
    game.player.targetX = 0.30;
    game.player.y = 0.96;
    game.player.targetY = 0.96;
    game.player.velHist = [];

    game.ai.x = 0; game.ai.y = 0.96; game.ai.z = 1.50;

    if (isMatchMode()) {
      prepareServe('player');
      const hdr = game.setsToWin > 1 ? '🥇 טוב מ-3 מערכות (ITTF)' : '🏆 מערכה 11 (חוקי ITTF)';
      showBanner(hdr, `מול ${game.aiEngine.name} — הקש "זרוק הגשה" וחבוט לקפיצה בצד שלך קודם!`, 2.6);
    } else if (game.mode === 'freeroom') {
      game.phase = 'freeroom';
      const b = makeBall(false);
      startPracticeBounceBall(b, 0);
      game.balls = [b];
      showBanner('🏠 חדר חופשי 3D', 'פיזיקה אמיתית מלאה — נסה חסימה רכה, טופ-ספין או הנחתה!', 2.3);
    } else {
      game.phase = 'freeroom';
      const b = makeBall(false);
      startPracticeBounceBall(b, 0);
      game.balls = [b];
      spawnTargets(3);
      showBanner('🎯 אתגר מטרות 3D', 'שלוט בכוח החבטה והספין כדי לפגוע בטבעות!', 2.3);
    }
    updateHud();
  }

  function startPracticeBounceBall(b, targetX = 0) {
    const safeX = clamp(targetX, -TABLE.halfW + 0.16, TABLE.halfW - 0.16);
    b.held = false;
    b.serveBouncing = true;
    b.isServeBall = false;
    b.serveTouchedNet = false;
    b.x = safeX;
    b.y = TABLE.y + 0.34;
    b.z = -1.16;
    b.vx = 0; b.vy = 1.55; b.vz = 0;
    b.spinX = 0; b.spinY = 0; b.spinZ = 0;
    b.playerSideBounces = 0;
    b.aiSideBounces = 0;
    b.totalBounces = 0;
    b.crossedNet = false;
    b.lastHitter = null;
    b.trail = [];
  }

  function prepareServe(who, isLetReplay = false) {
    game.server = who;
    game.rally = 0;
    const b = makeBall(true);
    b.isServeBall = true;
    b.serveTouchedNet = false;
    b.serveBouncing = false;
    game.balls = [b];

    if (who === 'player') {
      game.phase = 'serve_ready';
      // Position ball behind endline (ITTF 2.6.4: behind endline & above playing surface!)
      b.x = clamp(game.player.x * 0.5, -0.42, 0.42);
      b.y = TABLE.y + 0.18;
      b.z = -TABLE.halfL - 0.11; // -1.48 m behind endline!
      game.player.userZ = -1.48;
      game.player.hitCooldown = 0.20;
      if (!isLetReplay) {
        const rem = getRemainingServesInTurn();
        const isDeuce = game.playerScore >= 10 && game.aiScore >= 10;
        const sub = isDeuce
          ? 'שוויון! הגשה אחת לכל צד — זרוק מעל 16 ס"מ וחבוט בצד שלך קודם'
          : `הגשה ${rem === 2 ? '1 מתוך 2' : '2 מתוך 2'} — הקש "זרוק הגשה" (או במסך)`;
        showBanner('הגשה שלך 🏓', sub, 1.8);
      }
    } else {
      game.phase = 'serve_ai_ready';
      game.aiServeTimer = 0.55;
      game.ai.x = clamp((Math.random() - 0.5) * 0.48, -0.38, 0.38);
      game.ai.y = 0.96;
      game.ai.z = TABLE.halfL + 0.12; // +1.49 m behind AI endline
      b.held = true;
      b.x = game.ai.x;
      b.y = TABLE.y + 0.18;
      b.z = TABLE.halfL + 0.10;
      if (!isLetReplay) {
        showBanner('הגשת יריב', 'חכה שהכדור יקפוץ בצד שלך לפני החבטה!', 1.25);
      }
    }
    updateHud();
  }

  function callLetServe() {
    if (!isMatchMode() || game.phase === 'point_pause' || game.matchOver) return;
    sound.playLet();
    showBanner('LET! הגשה חוזרת ✋', 'הכדור נגע ברשת בהגשה תקינה — מגישים שוב', 1.55);
    game.phase = 'point_pause';
    game.phaseTimer = 1.15;
    game.isLetPause = true;
    updateHud();
  }

  function awardPoint(winner, reason) {
    if (!isMatchMode() || game.phase === 'point_pause' || game.matchOver) return;
    game.isLetPause = false;
    game.phase = 'point_pause';
    game.phaseTimer = 1.48;

    if (winner === 'player') {
      game.playerScore++;
      sound.playChime(true);
      sound.vibrate(28);
    } else {
      game.aiScore++;
      sound.playChime(false);
    }

    const p = game.playerScore, a = game.aiScore;
    const setWon = (p >= 11 || a >= 11) && Math.abs(p - a) >= 2;

    if (setWon) {
      const playerTookSet = p > a;
      if (playerTookSet) game.playerSets++;
      else game.aiSets++;

      const matchFinished = (game.playerSets >= game.setsToWin) || (game.aiSets >= game.setsToWin);
      if (matchFinished) {
        game.matchOver = true;
        game.phaseTimer = 3.2;
        if (game.playerSets >= game.setsToWin) {
          sound.playCheer();
          const scoreLine = game.setsToWin > 1
            ? `מערכות ${game.playerSets}:${game.aiSets} (מערכה אחרונה ${p}:${a})`
            : `${p} : ${a} מול ${game.aiEngine.name}`;
          showBanner('🏆 ניצחת במשחק!', scoreLine, 3.3);
          saveBridgeScore((p + game.playerSets * 11) * 80 + game.aiEngine.scoreBonus);
        } else {
          showBanner('המשחק הסתיים', `${p} : ${a} — נסה שוב!`, 3.3);
        }
      } else {
        // Next set in Best-of-3: ITTF 2.13.5 alternates initial server!
        game.phaseTimer = 2.4;
        game.nextSetReset = true;
        game.setInitialServer = (game.setInitialServer === 'player') ? 'ai' : 'player';
        game.server = game.setInitialServer;
        showBanner(
          playerTookSet ? `🔥 לקחת את המערכה! (${p}:${a})` : `היריב לקח מערכה (${p}:${a})`,
          `מערכות: ${game.playerSets} - ${game.aiSets} • עוברים למערכה הבאה`,
          2.3
        );
      }
    } else {
      game.server = computeOfficialServer(p, a, game.setInitialServer);
      let extraCall = '';
      if (p === 10 && a === 10) {
        extraCall = ' • שוויון 10-10! הגשה אחת לכל צד';
      } else if ((p >= 10 && p > a) || (a >= 10 && a > p)) {
        const leaderIsP = p > a;
        const isMatchPt = leaderIsP
          ? (game.playerSets + 1 >= game.setsToWin)
          : (game.aiSets + 1 >= game.setsToWin);
        extraCall = isMatchPt ? ' • נקודת משחק!' : ' • נקודת מערכה!';
      }
      showBanner(
        winner === 'player' ? 'נקודה שלך! 🔥' : 'נקודה ליריב',
        reason + extraCall,
        1.38
      );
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

  // Official ITTF Vertical Toss (> 16 cm straight up from behind endline!)
  function performServeToss() {
    sound.unlock();
    if (game.paused) return;
    if (isMatchMode()) {
      if (game.phase !== 'serve_ready') return;
      const b = game.balls[0];
      if (!b) return;
      const tossX = clamp(game.player.x * 0.55, -TABLE.halfW + 0.14, TABLE.halfW - 0.14);
      b.held = false;
      b.isServeBall = true;
      b.serveTouchedNet = false;
      b.serveBouncing = false;
      b.x = tossX;
      b.y = TABLE.y + 0.20;
      b.z = -TABLE.halfL - 0.11; // behind endline (ITTF 2.6.4)
      b.vx = 0;
      b.vy = 3.05; // rises ~47cm vertically (>16cm ITTF rule) for ~0.64s clean strike window!
      b.vz = 0;
      b.spinX = 0; b.spinY = 0; b.spinZ = 0;
      b.playerSideBounces = 0;
      b.aiSideBounces = 0;
      b.crossedNet = false;
      b.lastHitter = null;
      b.trail = [];

      game.phase = 'serve_tossed';
      game.player.hitCooldown = 0.14;
      sound.playToss();
      showBanner('חבוט בכדור היורד! 🏓', 'הכדור חייב לקפוץ בצד שלך ואז בצד היריב', 1.1);
      updateHud();
    } else {
      const b = game.balls[0] || makeBall(false);
      if (game.balls.length === 0) game.balls.push(b);
      startPracticeBounceBall(b, clamp(game.player.x * 0.55, -0.5, 0.5));
      b.vy = 2.95;
      sound.playToss();
      updateHud();
    }
  }

  function catchOrResetBall() {
    sound.unlock();
    if (isMatchMode()) {
      if (game.matchOver) startMode(game.mode, game.diff);
      else prepareServe(game.server);
    } else {
      const b = makeBall(false);
      startPracticeBounceBall(b, 0);
      game.balls = [b];
      game.juggleCount = 0;
      showBanner('הכדור חזר לשולחן! 🏓', 'חבוט בו בכוח שתרצה', 1.1);
      updateHud();
    }
  }

  // --------------------------------------------------------------------------
  // 8. REAL-WORLD PHYSICS STEP (10 SUBSTEPS + PEAK SWING VELOCITY + ITTF RULES)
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

  // Samples peak/weighted player swing velocity over the last 65ms for true strike force!
  function getPeakPlayerSwingVelocity(p, nowMs) {
    const hist = p.velHist;
    while (hist.length > 0 && nowMs - hist[0].t > 70) hist.shift();
    if (hist.length === 0) return { vx: p.vx, vy: p.vy, vz: p.vz };
    let best = hist[hist.length - 1];
    let bestMag = Math.hypot(best.vx, best.vy, best.vz);
    for (let i = 0; i < hist.length; i++) {
      const ageW = 1 - (nowMs - hist[i].t) / 95;
      const m = Math.hypot(hist[i].vx, hist[i].vy, hist[i].vz) * Math.max(0.5, ageW);
      if (m > bestMag) {
        bestMag = m;
        best = hist[i];
      }
    }
    return {
      vx: best.vx * 0.78 + p.vx * 0.22,
      vy: best.vy * 0.78 + p.vy * 0.22,
      vz: best.vz * 0.78 + p.vz * 0.22
    };
  }

  function stepPhysics(dt) {
    const nowMs = performance.now();
    const p = game.player;
    const ai = game.ai;
    const mainB = game.balls[0];

    let desiredZ = p.userZ;
    if (isMatchMode() && (game.phase === 'serve_ready' || game.phase === 'serve_tossed')) {
      desiredZ = -TABLE.halfL - 0.11;
    } else if (mainB && mainB.serveBouncing && Math.abs(p.targetX - mainB.x) < 0.78) {
      desiredZ = mainB.z - 0.06;
    } else if (game.depthAssist && mainB && !mainB.held && mainB.vz < -0.35 && mainB.z < 0.55) {
      const idealZ = clamp(mainB.z - 0.14, -2.08, -0.34);
      desiredZ = p.userZ * 0.28 + idealZ * 0.72;
    }

    const zMin = ROOM.nearZ + 0.34;
    const zMax = game.mode === 'freeroom' ? ROOM.farZ - 0.60 : -0.24;
    p.targetZ = clamp(desiredZ, zMin, zMax);

    const prevPx = p.x, prevPy = p.y, prevPz = p.z;
    const pSmooth = 1 - Math.exp(-dt * 26);
    p.x += (p.targetX - p.x) * pSmooth;
    p.y += (p.targetY - p.y) * pSmooth;
    p.z += (p.targetZ - p.z) * pSmooth;

    p.vx = clamp((p.x - prevPx) / Math.max(dt, 0.004), -14, 14);
    p.vy = clamp((p.y - prevPy) / Math.max(dt, 0.004), -14, 14);
    p.vz = clamp((p.z - prevPz) / Math.max(dt, 0.004), -12, 12);
    p.velHist.push({ t: nowMs, vx: p.vx, vy: p.vy, vz: p.vz });
    while (p.velHist.length > 8) p.velHist.shift();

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
    const aiActive = isMatchMode() || (game.mode === 'freeroom' && game.sparAiInFree);
    if (aiActive && game.phase !== 'serve_ai_ready' && game.phase !== 'serve_ai_tossed') {
      let aiTargetBall = null;
      for (const b of game.balls) {
        if (!b.held && b.vz > 0.08 && (!aiTargetBall || b.z > aiTargetBall.z)) aiTargetBall = b;
      }
      game.aiEngine.update(dt, ai, aiTargetBall || mainB, game);
    }
    ai.recoil = Math.max(0, ai.recoil - dt * 5.5);
    ai.hitCooldown = Math.max(0, ai.hitCooldown - dt);

    // Authentic AI ITTF Serve Sequence (Vertical Toss -> Downward-Forward Double-Bounce Serve!)
    if (isMatchMode() && game.phase === 'serve_ai_ready') {
      const b = game.balls[0];
      if (b) {
        b.x = ai.x; b.y = TABLE.y + 0.18; b.z = TABLE.halfL + 0.10;
      }
      game.aiServeTimer -= dt;
      if (game.aiServeTimer <= 0 && b) {
        b.held = false;
        b.isServeBall = true;
        b.serveTouchedNet = false;
        b.vx = 0; b.vy = 2.85; b.vz = 0; // Visible vertical ITTF toss (~41 cm)
        b.spinX = 0; b.spinY = 0; b.spinZ = 0;
        game.phase = 'serve_ai_tossed';
        game.aiServeTimer = 0.44;
        sound.playToss();
      }
    } else if (isMatchMode() && game.phase === 'serve_ai_tossed') {
      const b = game.balls[0];
      game.aiServeTimer -= dt;
      if (b && (game.aiServeTimer <= 0 || (b.vy < 0 && b.y <= TABLE.y + 0.30))) {
        const shot = game.aiEngine.computeServe(b, ai, p);
        b.vx = shot.vx; b.vy = shot.vy; b.vz = shot.vz;
        b.spinX = shot.spinX; b.spinY = shot.spinY; b.spinZ = 0;
        b.isServeBall = true;
        b.serveTouchedNet = false;
        b.lastHitter = 'ai';
        b.playerSideBounces = 0;
        b.aiSideBounces = 0;
        b.crossedNet = false;
        ai.recoil = 0.90;
        ai.hitCooldown = 0.28;
        game.phase = 'serve_flight';
        game.rally = 1;
        const spd = Math.hypot(b.vx, b.vy, b.vz);
        game.lastSpeedKmh = spd * 3.6;
        game.lastPowerPct = clamp((spd / 22) * 100, 12, 100);
        sound.playPaddleHit(clamp(spd / 14, 0.40, 0.95), Math.hypot(b.spinX, b.spinY), false, b.x / ROOM.halfW);
        updateHud();
      }
    }

    // Point / LET / Set Pause Transition
    if (isMatchMode() && game.phase === 'point_pause') {
      game.phaseTimer -= dt;
      if (game.phaseTimer <= 0) {
        if (game.matchOver) {
          startMode(game.mode, game.diff);
        } else if (game.nextSetReset) {
          game.nextSetReset = false;
          game.playerScore = 0;
          game.aiScore = 0;
          prepareServe(game.setInitialServer, false);
        } else if (game.isLetPause) {
          game.isLetPause = false;
          prepareServe(game.server, true);
        } else {
          prepareServe(game.server, false);
        }
      }
    }

    // Physics Substeps (600 Hz)
    const h = dt / PHYS.substeps;
    for (const b of game.balls) {
      if (b.held) {
        if (game.phase === 'serve_ready') {
          b.x = clamp(p.x * 0.45, -TABLE.halfW + 0.16, TABLE.halfW - 0.16);
          b.y = TABLE.y + 0.18;
          b.z = -TABLE.halfL - 0.11;
          b.vx = 0; b.vy = 0; b.vz = 0;
        }
        continue;
      }

      for (let s = 0; s < PHYS.substeps; s++) {
        const prevX = b.x, prevY = b.y, prevZ = b.z;

        // 1) Real Gravity + Quadratic Air Drag + Wind-Tunnel 3D Magnus Lift
        const vMag = Math.hypot(b.vx, b.vy, b.vz);
        const mag = computeMagnusAccel(b.vx, b.vy, b.vz, b.spinX, b.spinY, b.spinZ);
        const ax = -PHYS.kDrag * vMag * b.vx + mag.ax;
        const ay = PHYS.g - PHYS.kDrag * vMag * b.vy + mag.ay;
        const az = -PHYS.kDrag * vMag * b.vz + mag.az;

        b.vx += ax * h;
        b.vy += ay * h;
        b.vz += az * h;
        b.x += b.vx * h;
        b.y += b.vy * h;
        b.z += b.vz * h;

        const sDec = Math.exp(-PHYS.spinDecay * h);
        b.spinX *= sDec; b.spinY *= sDec; b.spinZ *= sDec;
        b.rotA += (b.spinX * 0.14 + b.vz * 4.2) * h;
        b.rotB += (b.spinY * 0.14 + b.vx * 4.2) * h;

        if ((prevZ < 0 && b.z >= 0) || (prevZ > 0 && b.z <= 0)) {
          b.crossedNet = true;
        }

        // 2) NET & TOP CORD COLLISION
        if (((prevZ < 0 && b.z >= -PHYS.ballR) || (prevZ > 0 && b.z <= PHYS.ballR)) &&
            Math.abs(b.x) <= TABLE.netHalfW &&
            b.y >= TABLE.y && b.y <= TABLE.y + TABLE.netH + PHYS.ballR) {
          const hitTopCord = b.y >= TABLE.y + TABLE.netH - 0.028;
          game.netShake = Math.min(1, game.netShake + 0.65);
          sound.playNetHit(Math.abs(b.vz) / 10, b.x / ROOM.halfW);
          addSparks(b.x, b.y, 0, '#e2e8f0', 5);
          if (game.phase === 'serve_flight') b.serveTouchedNet = true;

          if (hitTopCord) {
            b.vz *= 0.48;
            b.vy = Math.max(b.vy * 0.40, 1.35);
            b.vx *= 0.72;
            b.spinX *= 0.45;
          } else {
            b.z = prevZ < 0 ? -PHYS.ballR - 0.005 : PHYS.ballR + 0.005;
            b.vz = -b.vz * PHYS.netRest;
            b.vy *= 0.45;
            b.vx *= 0.60;
          }
        }

        // 3) TABLE TOP, TOP-EDGE & VERTICAL SIDE APRON COLLISION
        const overTopX = Math.abs(b.x) <= TABLE.halfW + PHYS.ballR;
        const overTopZ = Math.abs(b.z) <= TABLE.halfL + PHYS.ballR;
        if (overTopX && overTopZ) {
          if (prevY >= TABLE.y + PHYS.ballR * 0.35 && b.y <= TABLE.y + PHYS.ballR && b.vy < 0) {
            b.y = TABLE.y + PHYS.ballR;
            const impact = Math.abs(b.vy);

            // Detect ITTF Legal Top Edge Ball ("Edge!")
            const nearEdgeX = Math.abs(b.x) >= TABLE.halfW - 0.015;
            const nearEdgeZ = Math.abs(b.z) >= TABLE.halfL - 0.015;
            const isEdgeBall = !b.serveBouncing && (nearEdgeX || nearEdgeZ);

            if (b.serveBouncing) {
              b.vy = 2.75;
              b.vx *= 0.25; b.vz *= 0.25;
              b.x = clamp(b.x, -TABLE.halfW + 0.14, TABLE.halfW - 0.14);
              b.z = clamp(b.z, -TABLE.halfL + 0.20, -0.45);
              if (!game.paused && impact > 0.35) {
                sound.playTableBounce(0.30, b.x / ROOM.halfW);
                addRipple(b.x, TABLE.y + 0.003, b.z, 'y', '#fbbf24');
              }
            } else {
              // Exact hollow-shell rigid-body table bounce with real spin-velocity coupling!
              applyHollowBounceY(b, PHYS.tableRest, PHYS.tableMu);
              if (isEdgeBall) {
                if (nearEdgeX) b.vx += Math.sign(b.x) * 1.45;
                if (nearEdgeZ) b.vz += Math.sign(b.z) * 1.25;
                b.vy *= 0.78;
                addSparks(b.x, TABLE.y + 0.01, b.z, '#fbbf24', 10);
                if (isMatchMode() && (game.phase === 'rally' || game.phase === 'serve_flight')) {
                  showBanner('קצה שולחן! 🔥', 'כדור חוקי בפנים (ITTF Edge)', 0.95);
                }
              }
              b.totalBounces++;
              if (impact > 0.30) {
                sound.playTableBounce(clamp(impact / 5.5, 0.18, 1.0), b.x / ROOM.halfW);
                addRipple(b.x, TABLE.y + 0.003, b.z, 'y', b.z < 0 ? '#f87171' : '#38bdf8');
              }
            }

            // ---- OFFICIAL ITTF TABLE BOUNCE RULES ----
            if (isMatchMode() && !b.serveBouncing) {
              if (game.phase === 'serve_tossed') {
                awardPoint('ai', 'פספסת את כדור ההגשה (פגע בשולחן)');
              } else if (game.phase === 'serve_flight') {
                if (b.z < 0) {
                  b.playerSideBounces++;
                  if (b.lastHitter === 'player') {
                    if (b.playerSideBounces >= 2) {
                      awardPoint('ai', 'שגיאת הגשה — קפיצה כפולה בצד שלך');
                    }
                  } else if (b.lastHitter === 'ai') {
                    if (b.aiSideBounces === 0) {
                      awardPoint('player', 'שגיאת הגשת יריב — לא קפץ בצד שלו!');
                    } else if (b.playerSideBounces === 1) {
                      if (b.serveTouchedNet) {
                        callLetServe();
                      } else {
                        game.phase = 'rally';
                      }
                    } else if (b.playerSideBounces >= 2) {
                      awardPoint('ai', 'אייס של היריב! קפיצה כפולה');
                    }
                  }
                } else {
                  b.aiSideBounces++;
                  if (b.lastHitter === 'player') {
                    if (b.playerSideBounces === 0) {
                      awardPoint('ai', 'שגיאת הגשה — חייב לקפוץ בצד שלך קודם!');
                    } else if (b.aiSideBounces === 1) {
                      if (b.serveTouchedNet) {
                        callLetServe();
                      } else {
                        game.phase = 'rally';
                      }
                    } else if (b.aiSideBounces >= 2) {
                      awardPoint('player', 'אייס! הגשה מנצחת 🎯');
                    }
                  } else if (b.lastHitter === 'ai') {
                    if (b.aiSideBounces >= 2) {
                      awardPoint('player', 'שגיאת הגשת יריב — קפיצה כפולה');
                    }
                  }
                }
              } else if (game.phase === 'rally') {
                if (b.z < 0) {
                  b.playerSideBounces++;
                  if (b.lastHitter === 'player') {
                    awardPoint('ai', 'שגיאה — הכדור פגע בצד שלך');
                  } else if (b.lastHitter === 'ai' && b.playerSideBounces >= 2) {
                    awardPoint('ai', 'קפיצה כפולה בצד שלך');
                  }
                } else {
                  b.aiSideBounces++;
                  if (b.lastHitter === 'ai') {
                    awardPoint('player', 'היריב פגע בצד שלו! 🎯');
                  } else if (b.lastHitter === 'player' && b.aiSideBounces >= 2) {
                    awardPoint('player', 'היריב לא הגיע לכדור! 🎯');
                  }
                }
              }
            }
          } else if (b.y < TABLE.y - 0.008 && b.y >= TABLE.y - TABLE.thick - PHYS.ballR) {
            // Vertical Side Face of Table (ITTF 2.1.3: Side face is OUT!)
            const hitSideZ = Math.abs(prevZ) > TABLE.halfL && Math.abs(b.z) <= TABLE.halfL + PHYS.ballR;
            const hitSideX = Math.abs(prevX) > TABLE.halfW && Math.abs(b.x) <= TABLE.halfW + PHYS.ballR;
            if (hitSideZ) {
              b.z = Math.sign(prevZ) * (TABLE.halfL + PHYS.ballR + 0.002);
              b.vz = -b.vz * 0.65;
              sound.playFloorOrWall(Math.abs(b.vz) / 6, true, b.x / ROOM.halfW);
              handleOutBallInMatch(b, 'פגיעה בדופן השולחן (חוץ)');
            } else if (hitSideX) {
              b.x = Math.sign(prevX) * (TABLE.halfW + PHYS.ballR + 0.002);
              b.vx = -b.vx * 0.65;
              sound.playFloorOrWall(Math.abs(b.vx) / 6, true, b.x / ROOM.halfW);
              handleOutBallInMatch(b, 'פגיעה בדופן השולחן (חוץ)');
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
          if (impact > 0.35) {
            applyHollowBounceY(b, PHYS.floorRest, PHYS.floorMu);
            sound.playFloorOrWall(impact / 6, false, b.x / ROOM.halfW);
            addRipple(b.x, 0.004, b.z, 'y', '#fbbf24');
          } else {
            b.vy = 0;
            b.vx *= 0.94;
            b.vz *= 0.94;
          }
          game.juggleCount = 0;

          if (isMatchMode()) {
            if (game.phase === 'serve_tossed') {
              awardPoint('ai', 'פספסת את כדור ההגשה (ITTF 2.10)');
            } else if (game.phase === 'serve_flight') {
              handleServeOutInMatch(b);
            } else if (game.phase === 'rally') {
              handleOutBallInMatch(b, null);
            }
          }
        }

        // 5) ROOM CEILING & 4 WALLS COLLISIONS
        if (b.y >= ROOM.height - PHYS.ballR && b.vy > 0) {
          b.y = ROOM.height - PHYS.ballR;
          b.vy = -b.vy * PHYS.wallRest;
          sound.playFloorOrWall(Math.abs(b.vy) / 6, true);
          if (isMatchMode() && (game.phase === 'rally' || game.phase === 'serve_flight')) {
            handleOutBallInMatch(b, 'פגיעה בתקרה (חוץ)');
          }
        }
        if (b.x <= -ROOM.halfW + PHYS.ballR && b.vx < 0) {
          b.x = -ROOM.halfW + PHYS.ballR;
          b.vx = -b.vx * PHYS.wallRest;
          sound.playFloorOrWall(Math.abs(b.vx) / 6, true, -0.8);
          addRipple(-ROOM.halfW + 0.01, b.y, b.z, 'x', '#38bdf8');
          if (game.phase === 'serve_flight') handleServeOutInMatch(b);
          else handleOutBallInMatch(b, null);
        } else if (b.x >= ROOM.halfW - PHYS.ballR && b.vx > 0) {
          b.x = ROOM.halfW - PHYS.ballR;
          b.vx = -b.vx * PHYS.wallRest;
          sound.playFloorOrWall(Math.abs(b.vx) / 6, true, 0.8);
          addRipple(ROOM.halfW - 0.01, b.y, b.z, 'x', '#38bdf8');
          if (game.phase === 'serve_flight') handleServeOutInMatch(b);
          else handleOutBallInMatch(b, null);
        }
        if (b.z <= ROOM.nearZ + PHYS.ballR && b.vz < 0) {
          b.z = ROOM.nearZ + PHYS.ballR;
          b.vz = -b.vz * PHYS.wallRest;
          sound.playFloorOrWall(Math.abs(b.vz) / 6, true);
          if (game.phase === 'serve_flight') handleServeOutInMatch(b);
          else handleOutBallInMatch(b, null);
        } else if (b.z >= ROOM.farZ - PHYS.ballR && b.vz > 0) {
          b.z = ROOM.farZ - PHYS.ballR;
          b.vz = -b.vz * PHYS.wallRest;
          sound.playFloorOrWall(Math.abs(b.vz) / 6, true);
          addRipple(b.x, b.y, ROOM.farZ - 0.01, 'z', '#fb923c');
          if (game.phase === 'serve_flight') handleServeOutInMatch(b);
          else handleOutBallInMatch(b, null);
        }

        // 6) PLAYER 3D PADDLE COLLISION (with ITTF No-Volley Rule + Real Strike Force!)
        if (p.hitCooldown <= 0 && game.phase !== 'serve_ready' && game.phase !== 'point_pause') {
          const dx = b.x - p.x;
          const dy = b.y - p.y;
          const dz = b.z - p.z;
          const radialDist = Math.hypot(dx, dy);
          const isServingNow = isMatchMode() && game.phase === 'serve_tossed';
          const hitRadius = (isServingNow || b.serveBouncing) ? 0.24 : 0.215;
          const zThick = ((isServingNow || b.serveBouncing) ? 0.28 : 0.16) + Math.abs(b.vz - p.vz) * h * 1.8;

          const canStrike = isServingNow || b.serveBouncing || (b.vz < 0.8) ||
                            !isMatchMode() || (Math.abs(p.vx) + Math.abs(p.vy) + Math.abs(p.vz) > 0.45);

          if (radialDist <= hitRadius && Math.abs(dz) <= zThick && canStrike) {
            // ITTF 2.7.1 & 2.10.1.5: NO VOLLEYING BEFORE BOUNCE ON YOUR SIDE!
            if (isMatchMode() && (game.phase === 'rally' || game.phase === 'serve_flight') &&
                b.lastHitter === 'ai' && b.playerSideBounces === 0) {
              p.hitCooldown = 0.25;
              const clearlyPastOut = (b.z < -TABLE.halfL - 0.08 && b.vz < 0) ||
                                     (Math.abs(b.x) > TABLE.halfW + 0.10);
              if (clearlyPastOut) {
                awardPoint('player', 'הכדור של היריב כבר יצא החוצה! 🎯');
              } else {
                awardPoint('ai', 'עבירת וולי! אסור לחבוט באוויר לפני קפיצה (ITTF)');
              }
            } else if (!isMatchMode() || game.phase === 'serve_tossed' ||
                       (game.phase === 'rally' && b.lastHitter !== 'player')) {
              strikeBallByPlayer(b, p, dx, dy, isServingNow, nowMs);
            }
          }
        }

        // 7) AI 3D PADDLE COLLISION (AI also obeys ITTF: ONLY strikes after bounce on AI side!)
        if (aiActive && ai.hitCooldown <= 0 && b.vz > 0.15 && b.lastHitter !== 'ai' &&
            game.phase !== 'point_pause' && game.phase !== 'serve_ai_ready' && game.phase !== 'serve_ai_tossed') {
          const dx = b.x - ai.x;
          const dy = b.y - ai.y;
          const dz = b.z - ai.z;
          const aiRad = game.aiEngine.hitRadius || 0.22;
          const aiZThick = 0.18 + Math.abs(b.vz - ai.vz) * h * 1.8;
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
            if (Math.hypot(b.x - tg.x, b.y - tg.y, b.z - tg.z) <= tg.r + PHYS.ballR + 0.04) {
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
        if (b.trail.length > 18) b.trail.shift();
      } else if (b.trail.length > 0) {
        b.trail.shift();
      }

      if (!isMatchMode() && !b.serveBouncing && b.y <= PHYS.ballR + 0.03 && speed < 0.75) {
        b.floorRestTime = (b.floorRestTime || 0) + dt;
        if (b.floorRestTime >= 1.25) {
          b.floorRestTime = 0;
          startPracticeBounceBall(b, clamp(game.player.x * 0.45, -TABLE.halfW + 0.18, TABLE.halfW - 0.18));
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

  function handleServeOutInMatch(b) {
    if (!isMatchMode() || game.phase !== 'serve_flight') return;
    if (b.lastHitter === 'player') {
      if (b.playerSideBounces === 0) awardPoint('ai', 'שגיאת הגשה — לא קפץ בצד שלך');
      else if (b.serveTouchedNet) awardPoint('ai', 'שגיאת הגשה — נתקע ברשת');
      else awardPoint('ai', 'שגיאת הגשה — הכדור יצא החוצה');
    } else if (b.lastHitter === 'ai') {
      awardPoint('player', 'שגיאת הגשה של היריב! 🎯');
    }
  }

  function handleOutBallInMatch(b, customReason) {
    if (!isMatchMode() || game.phase !== 'rally') return;
    if (b.lastHitter === 'player') {
      if (b.aiSideBounces >= 1) awardPoint('player', 'הנחתה מנצחת! 💥');
      else awardPoint('ai', customReason || 'הכדור יצא החוצה');
    } else if (b.lastHitter === 'ai') {
      if (b.playerSideBounces >= 1) awardPoint('ai', 'הכדור עבר אותך');
      else awardPoint('player', customReason || 'היריב החטיא החוצה! 🎯');
    }
  }

  // --------------------------------------------------------------------------
  // 8B. REAL STRIKE-FORCE PROPORTIONAL PLAYER IMPULSE (ZERO FAKE AUTO-AIM!)
  // --------------------------------------------------------------------------
  function strikeBallByPlayer(b, p, offsetX, offsetY, isServe, nowMs) {
    p.hitCooldown = 0.17;
    p.recoil = 1.0;

    const swing = getPeakPlayerSwingVelocity(p, nowMs);
    const pvxRaw = swing.vx;
    const pvyRaw = swing.vy;
    const pvzRaw = swing.vz;

    // Free-room juggling physics
    const isJuggleAttempt = game.mode === 'freeroom' &&
                            b.vy < -0.2 &&
                            Math.abs(b.vz) < 1.8 &&
                            pvzRaw < 1.0 &&
                            Math.abs(pvxRaw) < 2.2 &&
                            (Math.abs(p.x) > TABLE.halfW + 0.12 || p.z < -TABLE.halfL - 0.12 || pvyRaw > 0.45);
    if (isJuggleAttempt) {
      b.vy = clamp(2.85 + Math.max(0, pvyRaw * 0.45), 2.5, 4.4);
      b.vx = clamp(offsetX * 1.4 + pvxRaw * 0.35, -2.0, 2.0);
      b.vz = clamp(pvzRaw * 0.4, -0.8, 0.8);
      b.spinX = 24; b.spinY = 0; b.spinZ = 0;
      b.serveBouncing = false;
      b.lastHitter = 'player';
      game.juggleCount++;
      if (game.juggleCount > game.bestJuggle) game.bestJuggle = game.juggleCount;
      sound.playPaddleHit(0.50, 24, true, b.x / ROOM.halfW);
      addSparks(b.x, b.y, b.z, '#fbbf24', 6);
      game.lastSpeedKmh = Math.hypot(b.vx, b.vy, b.vz) * 3.6;
      game.lastPowerPct = 22;
      game.lastSpinText = 'הקפצה #' + game.juggleCount;
      updateHud();
      return;
    }

    const upSwing = Math.max(0, pvyRaw);
    const downSwing = Math.max(0, -pvyRaw);
    const latSwing = Math.abs(pvxRaw);

    if (isServe) {
      // REAL ITTF SERVE PHYSICS: struck behind endline downward-forward so it bounces FIRST on player's side!
      const rawEffort = Math.hypot(pvxRaw, pvyRaw, Math.max(0, pvzRaw));
      const drive = clamp(rawEffort * 0.82 + Math.max(0, pvzRaw) * 0.60, 0.25, 10.5);
      b.vz = 2.80 + drive * 0.56;
      b.vy = -(2.15 + drive * 0.34) + clamp(pvyRaw * 0.06, -0.4, 0.8);
      b.vx = pvxRaw * 0.24 - b.x * 0.28 + offsetX * 1.1;
      b.spinX = clamp(pvyRaw * 48.0, -380, 380);
      b.spinY = clamp(-pvxRaw * 54.0, -380, 380);
      b.spinZ = 0;
      b.isServeBall = true;
      b.serveTouchedNet = false;
      game.phase = 'serve_flight';
      game.rally = 1;
    } else {
      // REAL RALLY IMPULSE + INVERTED RUBBER CATAPULT + SPIN-COUPLED COLLISION!
      const fwdDrive = Math.max(0, pvzRaw) * 0.90 + upSwing * 0.62 + latSwing * 0.36 + downSwing * 0.18;
      const estExitV = Math.max(2.0, Math.abs(b.vz) * 0.82 + fwdDrive * 1.35);
      const hAbove = b.y - TABLE.y;

      let pitch;
      if (downSwing > 1.2 && downSwing > upSwing) {
        pitch = 0.34 - hAbove * 0.32 + Math.min(0.08, downSwing * 0.015);
      } else {
        const baseLiftRad = (1.62 / (estExitV + 0.45)) + Math.max(0, (6.5 - estExitV) * 0.065);
        const heightAdj = -(hAbove - 0.18) * 0.62;
        const topspinArc = Math.min(0.055, upSwing * 0.006);
        pitch = baseLiftRad + heightAdj + topspinArc;
      }
      pitch = clamp(pitch, -0.22, 0.64);

      const yaw = clamp(-b.x * 0.15 + pvxRaw * 0.044 + offsetX * 0.85, -0.48, 0.48);
      const nx = Math.sin(yaw) * Math.cos(pitch);
      const ny = Math.sin(pitch);
      const nz = Math.cos(yaw) * Math.cos(pitch);

      const pvx = pvxRaw * 0.28;
      const pvy = upSwing * 0.06 - downSwing * 0.04;
      const pvz = fwdDrive * 0.84;

      const rvx = b.vx - pvx;
      const rvy = b.vy - pvy;
      const rvz = b.vz - pvz;

      const vn = rvx * nx + rvy * ny + rvz * nz;
      const ePad = 0.82 + Math.min(0.16, fwdDrive * 0.020);
      const vnOut = vn < 0 ? (-ePad * vn) : (0.30 * vn);

      const tvx = rvx - vn * nx;
      const tvy = rvy - vn * ny;
      const tvz = rvz - vn * nz;

      const spinKickY = -b.spinX * PHYS.ballR * 0.12;
      const spinKickX =  b.spinY * PHYS.ballR * 0.16;

      b.vx = pvx + nx * vnOut + tvx * 0.34 + spinKickX;
      b.vy = pvy + ny * vnOut + tvy * 0.14 + spinKickY;
      b.vz = pvz + nz * vnOut + tvz * 0.36;

      b.spinX = clamp(-b.spinX * 0.20 + upSwing * 76.0 - downSwing * 56.0 + Math.max(0, pvzRaw) * 16.0, -580, 580);
      b.spinY = clamp(-b.spinY * 0.20 - pvxRaw * 56.0, -450, 450);
      b.spinZ = 0;

      b.isServeBall = false;
      game.rally++;
    }

    b.z = Math.max(b.z, p.z + 0.045);
    b.serveBouncing = false;
    b.lastHitter = 'player';
    b.playerSideBounces = 0;
    b.aiSideBounces = 0;
    b.crossedNet = false;

    const totalSpd = Math.hypot(b.vx, b.vy, b.vz);
    game.lastSpeedKmh = totalSpd * 3.6;
    game.lastPowerPct = clamp(((totalSpd - 2.5) / 20.5) * 100, 6, 100);

    const revPerSec = Math.round(Math.hypot(b.spinX, b.spinY) / (Math.PI * 2));
    if (b.spinX > 140) game.lastSpinText = `טופ-ספין ${revPerSec} סיב'/ש' 🔥`;
    else if (b.spinX < -100) game.lastSpinText = `בק-ספין ${revPerSec} סיב'/ש' ❄️`;
    else if (Math.abs(b.spinY) > 120) game.lastSpinText = `סייד-ספין ${revPerSec} סיב'/ש' 🌀`;
    else game.lastSpinText = 'נקי';

    const hitInt = clamp(totalSpd / 15.0, 0.25, 1.0);
    if (hitInt > 0.72) cam.shake = Math.min(0.65, hitInt * 0.52);
    sound.playPaddleHit(hitInt, Math.hypot(b.spinX, b.spinY), true, b.x / ROOM.halfW);
    addSparks(b.x, b.y, b.z, hitInt > 0.72 ? '#fb923c' : '#38bdf8', hitInt > 0.72 ? 12 : 7);
    updateHud();
  }

  function strikeBallByAi(b, ai) {
    ai.hitCooldown = 0.22;
    ai.recoil = 1.0;
    const shot = game.aiEngine.computeReturnShot(b, ai, game.player, game.rally);
    b.vx = shot.vx; b.vy = shot.vy; b.vz = shot.vz;
    b.spinX = shot.spinX; b.spinY = shot.spinY; b.spinZ = 0;
    b.z = Math.min(b.z, ai.z - 0.05);
    b.isServeBall = false;
    b.lastHitter = 'ai';
    b.playerSideBounces = 0;
    b.aiSideBounces = 0;
    b.crossedNet = false;
    game.rally++;

    const totalSpd = Math.hypot(b.vx, b.vy, b.vz);
    game.lastSpeedKmh = totalSpd * 3.6;
    sound.playPaddleHit(clamp(totalSpd / 15.0, 0.30, 0.95), Math.hypot(b.spinX, b.spinY), false, b.x / ROOM.halfW);
    addSparks(b.x, b.y, b.z, '#60a5fa', 8);
    updateHud();
  }

  // --------------------------------------------------------------------------
  // 9. TRUE 3D NEAR-PLANE CLIPPED ROOM + MULTI-ANGLE SPRITE RENDERER
  // --------------------------------------------------------------------------
  const NEAR_CLIP = 0.16;

  function clipPolyNearPlane(pts3) {
    const camPts = [];
    for (let i = 0; i < pts3.length; i++) camPts.push(cam.toCamSpace(pts3[i][0], pts3[i][1], pts3[i][2]));
    const out = [];
    const n = camPts.length;
    for (let i = 0; i < n; i++) {
      const a = camPts[i], b = camPts[(i + 1) % n];
      const aIn = a.cz >= NEAR_CLIP, bIn = b.cz >= NEAR_CLIP;
      if (aIn) out.push(a);
      if (aIn !== bIn) {
        const t = (NEAR_CLIP - a.cz) / (b.cz - a.cz);
        out.push({ cx: a.cx + (b.cx - a.cx) * t, cy: a.cy + (b.cy - a.cy) * t, cz: NEAR_CLIP });
      }
    }
    return out;
  }

  function drawPoly3D(pts3, fill, stroke = null, lineWidth = 1.5) {
    const clipped = clipPolyNearPlane(pts3);
    if (clipped.length < 3) return null;
    const pts2 = clipped.map((c) => cam.projectCam(c));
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
    const aIn = a.cz >= NEAR_CLIP, bIn = b.cz >= NEAR_CLIP;
    if (!aIn && !bIn) return;
    if (!aIn || !bIn) {
      const t = (NEAR_CLIP - a.cz) / (b.cz - a.cz);
      const mid = { cx: a.cx + (b.cx - a.cx) * t, cy: a.cy + (b.cy - a.cy) * t, cz: NEAR_CLIP };
      if (!aIn) a = mid; else b = mid;
    }
    const p1 = cam.projectCam(a), p2 = cam.projectCam(b);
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
    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, '#090e1a');
    bgGrad.addColorStop(0.55, '#121a2d');
    bgGrad.addColorStop(1, '#1a1410');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    const rw = ROOM.halfW, rh = ROOM.height, nz = ROOM.nearZ, fz = ROOM.farZ;
    drawPoly3D([[-rw, rh, nz], [rw, rh, nz], [rw, rh, fz], [-rw, rh, fz]], '#0d1322');

    const fwGrad = ctx.createLinearGradient(0, 0, 0, H * 0.65);
    fwGrad.addColorStop(0, '#101829');
    fwGrad.addColorStop(0.5, '#1c263b');
    fwGrad.addColorStop(1, '#141c2e');
    drawPoly3D([[-rw, 0, fz], [rw, 0, fz], [rw, rh, fz], [-rw, rh, fz]], fwGrad);

    drawPoly3D([[-rw + 0.2, 1.35, fz - 0.01], [rw - 0.2, 1.35, fz - 0.01], [rw - 0.2, 2.55, fz - 0.01], [-rw + 0.2, 2.55, fz - 0.01]], 'rgba(138, 92, 52, 0.24)', 'rgba(215, 165, 110, 0.14)', 1);
    for (let sx = -rw + 0.45; sx <= rw - 0.45; sx += 0.32) {
      drawLine3D([sx, 1.36, fz - 0.015], [sx, 2.54, fz - 0.015], 'rgba(25, 16, 10, 0.38)', 1.5);
    }

    drawPoly3D([[-rw, 0, nz], [-rw, 0, fz], [-rw, rh, fz], [-rw, rh, nz]], 'rgba(21, 30, 48, 0.98)');
    drawPoly3D([[rw, 0, fz], [rw, 0, nz], [rw, rh, nz], [rw, rh, fz]], 'rgba(18, 26, 42, 0.98)');
    for (let wz = -2.4; wz <= fz; wz += 1.45) {
      drawLine3D([-rw, 0, wz], [-rw, rh, wz], 'rgba(255,255,255,0.06)', 2);
      drawLine3D([rw, 0, wz], [rw, rh, wz], 'rgba(255,255,255,0.06)', 2);
    }
    drawPoly3D([[-rw, 0, nz], [-rw, 0, fz], [-rw, 0.78, fz], [-rw, 0.78, nz]], 'rgba(15, 34, 66, 0.88)', 'rgba(56, 189, 248, 0.16)', 1);
    drawPoly3D([[rw, 0, fz], [rw, 0, nz], [rw, 0.78, nz], [rw, 0.78, fz]], 'rgba(15, 34, 66, 0.88)', 'rgba(56, 189, 248, 0.16)', 1);
    drawPoly3D([[-rw, 0, fz - 0.01], [rw, 0, fz - 0.01], [rw, 0.78, fz - 0.01], [-rw, 0.78, fz - 0.01]], 'rgba(16, 38, 72, 0.92)', 'rgba(56, 189, 248, 0.22)', 1);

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

    const ambGlow = ctx.createRadialGradient(W * 0.5, H * 0.14, 10, W * 0.5, H * 0.24, Math.max(W, H) * 0.62);
    ambGlow.addColorStop(0, 'rgba(255, 240, 200, 0.15)');
    ambGlow.addColorStop(0.55, 'rgba(255, 232, 182, 0.06)');
    ambGlow.addColorStop(1, 'rgba(255, 232, 182, 0)');
    ctx.fillStyle = ambGlow;
    ctx.fillRect(0, 0, W, H * 0.72);

    const lightPanels = [
      [-1.35, 3.16, 1.45, 0.34, 0.16], [0.00, 3.16, 1.45, 0.42, 0.16], [1.35, 3.16, 1.45, 0.34, 0.16],
      [-1.35, 3.16, 0.35, 0.34, 0.16], [0.00, 3.16, 0.35, 0.42, 0.16], [1.35, 3.16, 0.35, 0.34, 0.16]
    ];
    for (const [lx, ly, lz, hw, hd] of lightPanels) {
      drawPoly3D([[lx - hw - 0.04, ly, lz - hd - 0.03], [lx + hw + 0.04, ly, lz - hd - 0.03], [lx + hw + 0.04, ly, lz + hd + 0.03], [lx - hw - 0.04, ly, lz + hd + 0.03]], '#1e293b');
      drawPoly3D([[lx - hw, ly - 0.01, lz - hd], [lx + hw, ly - 0.01, lz - hd], [lx + hw, ly - 0.01, lz + hd], [lx - hw, ly - 0.01, lz + hd]], '#fef3c7');
      const cSp = cam.toCamSpace(lx, ly - 0.05, lz);
      if (cSp.cz > 0.45) {
        const lp = cam.projectCam(cSp);
        const fade = clamp((cSp.cz - 0.45) / 0.9, 0, 1);
        const rGlow = clamp(0.68 * lp.scale, 18, Math.max(W, H) * 0.45);
        const g = ctx.createRadialGradient(lp.x, lp.y + rGlow * 0.25, 2, lp.x, lp.y + rGlow * 0.25, rGlow);
        g.addColorStop(0, `rgba(255, 238, 196, ${(0.16 * fade).toFixed(3)})`);
        g.addColorStop(0.55, `rgba(255, 226, 168, ${(0.05 * fade).toFixed(3)})`);
        g.addColorStop(1, 'rgba(255, 226, 168, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(lp.x, lp.y + rGlow * 0.25, rGlow, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 3D Wall-Mounted Digital Arena Scoreboard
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
        const leftVal = isMatchMode() ? game.playerScore : (game.mode === 'targets' ? game.targetScore : game.juggleCount);
        const rightVal = isMatchMode() ? game.aiScore : (game.mode === 'targets' ? game.bestTargetScore : game.bestJuggle);
        ctx.fillStyle = '#f87171';
        ctx.fillText(String(leftVal).padStart(2, '0'), mid.x - fs * 1.45, mid.y + fs * 0.08);
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.fillText(':', mid.x, mid.y + fs * 0.02);
        ctx.fillStyle = '#60a5fa';
        ctx.fillText(String(rightVal).padStart(2, '0'), mid.x + fs * 1.45, mid.y + fs * 0.08);
        ctx.font = `700 ${Math.max(8, fs * 0.34)}px sans-serif`;
        ctx.fillStyle = '#94a3b8';
        ctx.fillText('ITTF PRO CLUB 3D', mid.x, mid.y - fs * 0.68);
        ctx.restore();
      }
    }
    ctx.restore();
  }

  function renderTable3D() {
    const tw = TABLE.halfW, tl = TABLE.halfL, ty = TABLE.y, th = TABLE.thick;
    drawPoly3D([[-tw * 1.12, 0.003, -tl * 1.06], [tw * 1.12, 0.003, -tl * 1.06], [tw * 1.12, 0.003, tl * 1.06], [-tw * 1.12, 0.003, tl * 1.06]], 'rgba(4, 6, 12, 0.56)');

    const legCoords = [[-tw + 0.14, tl - 0.22], [tw - 0.14, tl - 0.22], [-tw + 0.14, -tl + 0.22], [tw - 0.14, -tl + 0.22]];
    drawLine3D([-tw + 0.14, 0.18, tl - 0.22], [tw - 0.14, 0.18, tl - 0.22], '#1e293b', 4);
    drawLine3D([-tw + 0.14, 0.18, -tl + 0.22], [tw - 0.14, 0.18, -tl + 0.22], '#1e293b', 5);
    drawLine3D([-tw + 0.14, 0.18, -tl + 0.22], [-tw + 0.14, 0.18, tl - 0.22], '#172030', 4);
    drawLine3D([tw - 0.14, 0.18, -tl + 0.22], [tw - 0.14, 0.18, tl - 0.22], '#172030', 4);

    for (const [lx, lz] of legCoords) {
      const pTop = cam.project(lx, ty - th, lz), pBot = cam.project(lx, 0, lz);
      if (pTop && pBot) {
        const w = clamp(pTop.scale * 0.042, 4, 14);
        ctx.strokeStyle = '#253247'; ctx.lineWidth = w; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(pTop.x, pTop.y); ctx.lineTo(pBot.x, pBot.y); ctx.stroke();
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)'; ctx.lineWidth = Math.max(1, w * 0.22); ctx.stroke();
      }
    }

    drawPoly3D([[-tw, ty, -tl], [tw, ty, -tl], [tw, ty - th, -tl], [-tw, ty - th, -tl]], '#0f1c33', '#1e3a5f', 1);
    if (cam.pos.x < -tw * 0.35) drawPoly3D([[-tw, ty, tl], [-tw, ty, -tl], [-tw, ty - th, -tl], [-tw, ty - th, tl]], '#0c1629');
    else if (cam.pos.x > tw * 0.35) drawPoly3D([[tw, ty, -tl], [tw, ty, tl], [tw, ty - th, tl], [tw, ty - th, -tl]], '#0c1629');

    const pNear = cam.project(0, ty, -tl), pFar = cam.project(0, ty, tl);
    let topFill = '#173e73';
    if (pNear && pFar) {
      const tg = ctx.createLinearGradient(0, pFar.y, 0, pNear.y);
      tg.addColorStop(0, '#102d57'); tg.addColorStop(0.45, '#1b4987'); tg.addColorStop(1, '#143868');
      topFill = tg;
    }
    drawPoly3D([[-tw, ty, -tl], [tw, ty, -tl], [tw, ty, tl], [-tw, ty, tl]], topFill);

    const centerP = cam.project(0, ty, 0.05);
    if (centerP) {
      const rw = 0.65 * centerP.scale, rh = 0.26 * centerP.scale;
      const sheen = ctx.createRadialGradient(centerP.x, centerP.y, 2, centerP.x, centerP.y, rw);
      sheen.addColorStop(0, 'rgba(147, 197, 253, 0.16)');
      sheen.addColorStop(1, 'rgba(147, 197, 253, 0)');
      ctx.save(); ctx.translate(centerP.x, centerP.y); ctx.scale(1, rh / Math.max(1, rw));
      ctx.fillStyle = sheen; ctx.beginPath(); ctx.arc(0, 0, rw, 0, Math.PI * 2); ctx.fill(); ctx.restore();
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
      const x0 = -nw + t0 * nw * 2, x1 = -nw + t1 * nw * 2;
      const bend0 = Math.sin(t0 * Math.PI) * shakeOff, bend1 = Math.sin(t1 * Math.PI) * shakeOff;
      const pTL = cam.project(x0, ty + nh, bend0), pTR = cam.project(x1, ty + nh, bend1);
      const pBR = cam.project(x1, ty, bend1 * 0.2), pBL = cam.project(x0, ty, bend0 * 0.2);
      if (!pTL || !pTR || !pBR || !pBL) continue;
      if (useSprite) {
        const minX = Math.min(pTL.x, pBL.x), maxX = Math.max(pTR.x, pBR.x);
        const minY = Math.min(pTL.y, pTR.y), maxY = Math.max(pBL.y, pBR.y);
        const sw = netImg.naturalWidth / segs;
        ctx.drawImage(netImg, i * sw, 0, sw, netImg.naturalHeight, minX, minY, Math.max(1, maxX - minX + 0.8), Math.max(1, maxY - minY));
      } else {
        drawPoly3D([[x0, ty, bend0], [x1, ty, bend1], [x1, ty + nh, bend1], [x0, ty + nh, bend0]], 'rgba(20, 30, 48, 0.45)', 'rgba(220, 235, 250, 0.35)', 1);
      }
    }
    drawLine3D([-nw, ty + nh, 0], [nw, ty + nh, 0], 'rgba(255, 255, 255, 0.96)', 3.2);
    for (const sx of [-nw, nw]) {
      const pBot = cam.project(sx, ty - 0.03, 0), pTop = cam.project(sx, ty + nh + 0.012, 0);
      if (pBot && pTop) {
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = clamp(pTop.scale * 0.028, 3, 9);
        ctx.beginPath(); ctx.moveTo(pBot.x, pBot.y); ctx.lineTo(pTop.x, pTop.y); ctx.stroke();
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
        const p0 = cam.project(t0.x, t0.y, t0.z), p1 = cam.project(t1.x, t1.y, t1.z);
        if (!p0 || !p1) continue;
        const frac = i / b.trail.length;
        const effTop = t1.spinX * (t1.dirZ || 1);
        let rgb = '251, 146, 60';
        if (effTop > 140) rgb = '239, 68, 68';
        else if (effTop < -100) rgb = '56, 189, 248';
        else if (Math.abs(t1.spinY) > 120) rgb = '52, 211, 153';
        ctx.strokeStyle = `rgba(${rgb}, ${(frac * frac * 0.56).toFixed(3)})`;
        ctx.lineWidth = Math.max(1.2, PHYS.visualR * 1.45 * p1.scale * frac);
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
      }
    }

    renderShadow3D(b.x, b.y, b.z, PHYS.visualR * 1.15, 0.58);
    const p = cam.project(b.x, b.y, b.z);
    if (!p) return;
    const rPx = Math.max(3.5, PHYS.visualR * p.scale);
    const key = game.ballColor === 'white' ? 'ball_white' : 'ball_orange';

    ctx.save();
    if (b.held || b.serveBouncing || game.phase === 'serve_tossed') {
      const pulse = 1 + Math.sin(performance.now() * 0.008) * 0.12;
      const hg = ctx.createRadialGradient(p.x, p.y, rPx * 0.5, p.x, p.y, rPx * 2.5 * pulse);
      hg.addColorStop(0, 'rgba(251, 191, 36, 0.48)');
      hg.addColorStop(1, 'rgba(251, 191, 36, 0)');
      ctx.fillStyle = hg;
      ctx.beginPath(); ctx.arc(p.x, p.y, rPx * 2.5 * pulse, 0, Math.PI * 2); ctx.fill();
    }
    if (spriteReady(key)) {
      ctx.drawImage(sprites[key], p.x - rPx, p.y - rPx, rPx * 2, rPx * 2);
    } else {
      ctx.fillStyle = game.ballColor === 'white' ? '#f8fafc' : '#fb923c';
      ctx.beginPath(); ctx.arc(p.x, p.y, rPx, 0, Math.PI * 2); ctx.fill();
    }
    if (rPx > 6) {
      ctx.beginPath(); ctx.arc(p.x, p.y, rPx * 0.94, 0, Math.PI * 2); ctx.clip();
      const sx = Math.sin(b.rotB) * Math.cos(b.rotA);
      const sy = Math.sin(b.rotA);
      const sz = Math.cos(b.rotB) * Math.cos(b.rotA);
      if (sz > -0.15) {
        ctx.fillStyle = game.ballColor === 'white' ? 'rgba(234, 88, 12, 0.52)' : 'rgba(255, 255, 255, 0.52)';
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
      ctx.save(); ctx.globalAlpha = gh.alpha * 0.45; ctx.translate(gp.x, gp.y);
      ctx.drawImage(sprites[sprKey], -gSz * 0.5, -gSz * 0.46, gSz, gSz); ctx.restore();
    }
    const pr = cam.project(p.x, p.y, p.z);
    if (!pr) return;
    const sz = 0.37 * pr.scale * (1 + p.recoil * 0.08);
    const roll = clamp(p.x * 0.24 + p.vx * 0.055, -0.58, 0.58);
    const pitchSquash = 1 - clamp(p.recoil * 0.16 + Math.abs(p.vy) * 0.015, 0, 0.22);
    ctx.save(); ctx.translate(pr.x, pr.y); ctx.rotate(roll); ctx.scale(1, pitchSquash);
    if (ready) ctx.drawImage(sprites[sprKey], -sz * 0.5, -sz * 0.44, sz, sz);
    else { ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.ellipse(0, 0, sz * 0.28, sz * 0.32, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }

  function renderAiPaddle3D(ai) {
    renderShadow3D(ai.x, ai.y, ai.z, 0.11, 0.40);
    const pr = cam.project(ai.x, ai.y, ai.z);
    if (!pr) return;
    const key = ai.vx < -0.9 ? 'a_m1' : (ai.vx > 0.9 ? 'a_p1' : 'a_0');
    const sz = 0.36 * pr.scale * (1 + ai.recoil * 0.10);
    const roll = clamp(-ai.x * 0.18 + ai.vx * 0.05, -0.45, 0.45);
    ctx.save(); ctx.translate(pr.x, pr.y); ctx.rotate(roll);
    if (spriteReady(key)) ctx.drawImage(sprites[key], -sz * 0.5, -sz * 0.44, sz, sz);
    else { ctx.fillStyle = '#1e293b'; ctx.beginPath(); ctx.ellipse(0, 0, sz * 0.28, sz * 0.32, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }

  function renderTarget3D(tg) {
    const p = cam.project(tg.x, tg.y, tg.z);
    if (!p) return;
    const pulse = 1 + Math.sin(tg.pulse) * 0.07;
    const rPx = tg.r * p.scale * pulse;
    renderShadow3D(tg.x, tg.y, tg.z, tg.r * 0.55, 0.26);
    if (spriteReady('target_ring')) ctx.drawImage(sprites.target_ring, p.x - rPx, p.y - rPx, rPx * 2, rPx * 2);
    else { ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(p.x, p.y, rPx, 0, Math.PI * 2); ctx.stroke(); }
  }

  function renderRipplesAndSparks() {
    for (const r of game.ripples) {
      const p = cam.project(r.x, r.y, r.z);
      if (!p) continue;
      const t = r.age / r.maxAge;
      const rad = (0.04 + t * 0.16) * p.scale;
      ctx.save(); ctx.strokeStyle = r.color; ctx.globalAlpha = (1 - t) * 0.78;
      ctx.lineWidth = Math.max(1.2, 2.8 * (1 - t));
      ctx.beginPath();
      if (r.axis === 'y') ctx.ellipse(p.x, p.y, rad, rad * 0.38, 0, 0, Math.PI * 2);
      else ctx.arc(p.x, p.y, rad * 0.8, 0, Math.PI * 2);
      ctx.stroke(); ctx.restore();
    }
    for (const sp of game.sparks) {
      const p = cam.project(sp.x, sp.y, sp.z);
      if (!p) continue;
      const t = sp.age / sp.maxAge;
      ctx.save(); ctx.fillStyle = sp.color; ctx.globalAlpha = 1 - t;
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.5, 0.012 * p.scale * (1 - t)), 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
  }

  function renderScene() {
    renderRoomEnvironment();
    renderTable3D();
    renderRipplesAndSparks();

    const drawList = [];
    const netProj = cam.project(0, TABLE.y + TABLE.netH * 0.5, 0);
    drawList.push({ cz: netProj ? netProj.cz : 2.5, fn: renderNet3D });

    const aiActive = isMatchMode() || (game.mode === 'freeroom' && game.sparAiInFree);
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
  // 10. INPUT CONTROLS (Touch + Mouse + Tap-to-Toss + Keyboard)
  // --------------------------------------------------------------------------
  let paddlePointerId = null;
  let tapDownTime = 0, tapDownX = 0, tapDownY = 0;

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
    tapDownTime = performance.now();
    tapDownX = e.clientX;
    tapDownY = e.clientY;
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
    if (e.pointerId === paddlePointerId) {
      const dtTap = performance.now() - tapDownTime;
      const distTap = Math.hypot(e.clientX - tapDownX, e.clientY - tapDownY);
      if (isMatchMode() && game.phase === 'serve_ready' && dtTap < 220 && distTap < 18) {
        performServeToss();
      }
      paddlePointerId = null;
    }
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

  dom.btnServeToss.addEventListener('pointerdown', (e) => e.stopPropagation());
  dom.btnServeToss.addEventListener('click', (e) => {
    e.stopPropagation();
    performServeToss();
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
