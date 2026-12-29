/* ============================================================================
 * OmniBeat Table Tennis 3D — True 3D Room + Multi-Angle 3D Sprite Engine
 * 100% Offline-Ready, Zero External Dependencies, 60 FPS Mobile + Desktop
 * ============================================================================ */
(() => {
  'use strict';

  // --------------------------------------------------------------------------
  // 1. WORLD CONSTANTS (Real ITTF meters + Full 3D Club Room)
  // --------------------------------------------------------------------------
  const ROOM = {
    halfW: 3.10,   // X: -3.10 .. +3.10 m (6.2m wide room!)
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
    ballR: 0.024,          // 24 mm visual+collision radius (slightly boosted for crisp mobile visibility)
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
    btnCatch: document.getElementById('btnCatch'),
    btnExtraBall: document.getElementById('btnExtraBall'),
    throwPad: document.getElementById('throwPad'),
    throwText: document.getElementById('throwText'),
    throwSub: document.getElementById('throwSub'),
    depthRail: document.getElementById('depthRail'),
    depthKnob: document.getElementById('depthKnob'),
    depthMeter: document.getElementById('depthMeter'),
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
  let DPR = Math.min(window.devicePixelRatio || 1, 2);

  function resize() {
    W = window.innerWidth;
    H = window.innerHeight;
    DPR = Math.min(window.devicePixelRatio || 1, 2);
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
  // 4. PROCEDURAL STUDIO ACOUSTIC PING-PONG SOUND ENGINE (Web Audio API)
  // --------------------------------------------------------------------------
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.manifest = null;
      this.buffers = {};      // key -> { buffer, offset, dur, gain }
      this.htmlFallback = {}; // key -> url (if CORS prevents WebAudio fetch)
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
      fetch('sounds.json?v=2.1')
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
        // Prefer local downloaded sound first (instant 0ms offline!), then remote studio CDN URLs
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
            // Remember remote URL for HTMLAudio fallback in case browser blocks CORS fetch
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

    // Automatically trims leading silence from studio OGG clips so hits fire with 0ms latency!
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

      // Secondary fallback: direct HTMLAudio playback if CORS blocked fetch()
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

    // Real recorded celluloid bounce on ITTF table (+ instant synth fallback)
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

    // Real recorded table tennis paddle strike (+ subtle spin brush & vibration)
    playPaddleHit(intensity = 0.8, spinMag = 0, isPlayer = true, panX = 0) {
      if (this.muted) return;
      this.unlock();
      if (isPlayer) this.vibrate(intensity > 0.72 ? 22 : 12);

      const vol = Math.min(1, Math.max(0.22, intensity));
      const rate = (isPlayer ? 1.0 : 0.90) + Math.min(0.22, intensity * 0.16) + (Math.random() - 0.5) * 0.05;
      if (this.playRealSample('paddle_hit', vol, rate, panX)) {
        // Add subtle rubber-spin zip layer on heavy topspin/sidespin shots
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

    // Room floor & wall bounces using pitched real bounce sample for authentic indoor acoustics!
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
  // 5. TRUE 3D PERSPECTIVE CAMERA WITH DYNAMIC ROOM FOLLOW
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
        // Camera smoothly walks around the 3D room with the player!
        tx = clamp(player.x * 0.66, -2.55, 2.55);
        ty = clamp(1.48 + (player.y - 0.98) * 0.26, 1.12, 2.15);
        tz = clamp(player.z - 1.58, ROOM.nearZ + 0.14, 1.30);

        lx = clamp(player.x * 0.28 + bx * 0.22, -1.6, 1.6);
        ly = clamp(0.84 + (by - 0.85) * 0.14, 0.55, 1.45);
        lz = clamp(Math.max(player.z + 1.85, 0.35 + bz * 0.12), -0.5, 2.8);
      } else if (mode === 'fps') {
        // Immersive closer first-person perspective behind your paddle
        tx = clamp(player.x * 0.82, -2.65, 2.65);
        ty = clamp(1.36 + (player.y - 0.95) * 0.34, 1.02, 2.15);
        tz = clamp(player.z - 1.14, ROOM.nearZ + 0.14, 1.65);

        lx = clamp(player.x * 0.45 + bx * 0.26, -2.1, 2.1);
        ly = clamp(0.82 + (by - 0.85) * 0.20, 0.50, 1.55);
        lz = clamp(player.z + 2.15, -0.2, 3.1);
      } else {
        // Wide Room overview
        tx = clamp(player.x * 0.22, -1.1, 1.1);
        ty = 1.98;
        tz = -3.26;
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
      const shx = this.shake > 0 ? (Math.random() - 0.5) * 0.04 * this.shake : 0;
      const shy = this.shake > 0 ? (Math.random() - 0.5) * 0.04 * this.shake : 0;
      const px = this.pos.x + shx;
      const py = this.pos.y + shy;
      const pz = this.pos.z;

      let fx = this.target.x - px;
      let fy = this.target.y - py;
      let fz = this.target.z - pz;
      const fl = Math.hypot(fx, fy, fz) || 1;
      fx /= fl; fy /= fl; fz /= fl;

      // World up = (0, 1, 0), Right = up × forward (so +X is right on screen when looking toward +Z)
      let rx = fz;
      let ry = 0;
      let rz = -fx;
      const rl = Math.hypot(rx, ry, rz) || 1;
      rx /= rl; ry /= rl; rz /= rl;

      // True camera Up = forward × right
      const ux = fy * rz - fz * ry;
      const uy = fz * rx - fx * rz;
      const uz = fx * ry - fy * rx;

      const isPortrait = H > W;
      this.fovScale = Math.min(W, H) * (isPortrait ? 1.12 : 1.08);
      this.basis = { px, py, pz, fx, fy, fz, rx, ry, rz, ux, uy, uz };
    }
    project(x, y, z) {
      const b = this.basis;
      const dx = x - b.px;
      const dy = y - b.py;
      const dz = z - b.pz;
      const cz = dx * b.fx + dy * b.fy + dz * b.fz;
      if (cz <= 0.14) return null;
      const cx = dx * b.rx + dy * b.ry + dz * b.rz;
      const cy = dx * b.ux + dy * b.uy + dz * b.uz;
      const scale = this.fovScale / cz;
      return {
        x: W * 0.5 + cx * scale,
        y: H * 0.5 - cy * scale,
        scale,
        cz
      };
    }
    // Exact ray-plane intersection: maps screen touch/mouse (sx, sy) onto world plane z = planeZ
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
  // 6. THREE SEPARATE DEDICATED AI ENGINES (Easy / Medium / Pro)
  // --------------------------------------------------------------------------
  class EasyTableTennisAI {
    constructor() {
      this.name = 'AI קל';
      this.target = { x: 0, y: 0.96, z: 1.56 };
      this.wobbleSeed = 0;
    }
    update(dt, ai, ball, game) {
      this.wobbleSeed += dt * 1.9;
      let tx = Math.sin(this.wobbleSeed) * 0.22;
      let ty = 0.96;
      let tz = 1.58;

      // Easy AI only starts reacting AFTER the ball crosses the net!
      if (ball && !ball.held && ball.z > 0.05 && ball.vz > 0.2) {
        tx = clamp(ball.x * 0.88 + Math.sin(this.wobbleSeed * 2.7) * 0.16, -1.25, 1.25);
        ty = clamp(ball.y, 0.80, 1.45);
        tz = clamp(1.52 + (ball.z - 0.5) * 0.12, 1.25, 1.85);
      }

      const maxSpd = 2.45;
      moveToward(ai, tx, ty, tz, maxSpd, dt);
    }
    computeReturnShot(ball, ai, player) {
      // Gentle, high, center-biased return with slight human inaccuracy
      const aimX = clamp((Math.random() - 0.5) * 0.85, -0.58, 0.58);
      const aimZ = -0.55 - Math.random() * 0.58;
      const flightT = 0.68 + Math.random() * 0.12;
      return buildBallisticReturn(ball, aimX, TABLE.y + PHYS.ballR, aimZ, flightT, {
        spinX: 6, spinY: (Math.random() - 0.5) * 6, spinZ: 0
      });
    }
  }

  class MediumTableTennisAI {
    constructor() {
      this.name = 'AI בינוני';
      this.lastPickX = 0;
    }
    update(dt, ai, ball, game) {
      let tx = 0, ty = 0.96, tz = 1.52;
      if (ball && !ball.held && ball.vz > 0.15) {
        // Analytical landing & intercept estimate at z = 1.48
        const timeToAi = clamp((1.48 - ball.z) / Math.max(0.4, ball.vz), 0, 1.2);
        const predX = ball.x + ball.vx * timeToAi + ball.spinY * 0.008 * timeToAi * timeToAi;
        tx = clamp(predX, -1.55, 1.55);
        ty = clamp(Math.max(0.84, ball.y + ball.vy * Math.min(0.25, timeToAi) + 0.5 * PHYS.g * Math.min(0.25, timeToAi) ** 2), 0.78, 1.65);
        tz = clamp(ball.z > 0.7 ? Math.min(1.82, ball.z + 0.28) : 1.50, 1.18, 1.85);
      }
      moveToward(ai, tx, ty, tz, 4.15, dt);
    }
    computeReturnShot(ball, ai, player) {
      // Alternates away from player's current position with clean topspin
      const awaySign = player.x > 0.12 ? -1 : (player.x < -0.12 ? 1 : (Math.random() < 0.5 ? -1 : 1));
      const aimX = clamp(awaySign * (0.28 + Math.random() * 0.34), -0.64, 0.64);
      const aimZ = -0.65 - Math.random() * 0.55;
      const flightT = 0.53 + Math.random() * 0.09;
      return buildBallisticReturn(ball, aimX, TABLE.y + PHYS.ballR, aimZ, flightT, {
        spinX: 18 + Math.random() * 10,
        spinY: awaySign * 10,
        spinZ: 0
      });
    }
  }

  class ProTableTennisAI {
    constructor() {
      this.name = 'AI מאסטר';
    }
    // Forward 3D physics + Magnus simulation to find optimal 3D strike point!
    predictIntercept(ball) {
      let x = ball.x, y = ball.y, z = ball.z;
      let vx = ball.vx, vy = ball.vy, vz = ball.vz;
      let sx = ball.spinX, sy = ball.spinY;
      let bounced = ball.aiSideBounces > 0;
      const h = 0.02;
      let best = { x: ball.x, y: 0.96, z: 1.52 };

      for (let i = 0; i < 65; i++) {
        // Magnus + gravity
        const ax = sy * vz * PHYS.magnusK - vx * PHYS.airDrag;
        const ay = PHYS.g - sx * vz * PHYS.magnusK * 0.85 - vy * PHYS.airDrag;
        const az = -sy * vx * PHYS.magnusK - vz * PHYS.airDrag;
        vx += ax * h; vy += ay * h; vz += az * h;
        x += vx * h; y += vy * h; z += vz * h;

        if (y <= TABLE.y + PHYS.ballR && Math.abs(x) <= TABLE.halfW && z >= 0 && z <= TABLE.halfL && vy < 0) {
          y = TABLE.y + PHYS.ballR;
          vy = -vy * PHYS.tableRest;
          vz += sx * 0.018;
          bounced = true;
        }
        // Strike right after bounce at optimal rising/apex height!
        if (bounced && z >= 1.05 && z <= 2.15 && y >= 0.80 && y <= 1.65) {
          best = { x: clamp(x, -1.95, 1.95), y: clamp(y, 0.80, 1.65), z: clamp(z, 1.08, 2.10) };
          if (vy <= 0.6 || z >= 1.48) break;
        }
        if (z > 2.4 || y < 0.2) break;
      }
      return best;
    }
    update(dt, ai, ball, game) {
      let tx = 0, ty = 0.96, tz = 1.50;
      if (ball && !ball.held && ball.vz > 0.1) {
        const pt = this.predictIntercept(ball);
        tx = pt.x; ty = pt.y; tz = pt.z;
      } else {
        // Ready athletic recovery stance slightly shaded toward player's side
        tx = clamp(game.player.x * 0.22, -0.45, 0.45);
        ty = 0.98;
        tz = 1.52;
      }
      moveToward(ai, tx, ty, tz, 6.8, dt);
    }
    computeReturnShot(ball, ai, player) {
      // Tactical shot selector: sharp corner loop, lethal smash, or sneaky short drop-shot!
      const playerFarBack = player.z < -2.05;
      const roll = Math.random();
      const oppSide = player.x >= 0 ? -1 : 1;

      if (playerFarBack && roll < 0.36 && ball.y < 1.15) {
        // Deceptive short drop-shot with heavy backspin near the net!
        const aimX = oppSide * (0.35 + Math.random() * 0.25);
        const aimZ = -0.42 - Math.random() * 0.22;
        return buildBallisticReturn(ball, aimX, TABLE.y + PHYS.ballR, aimZ, 0.56, {
          spinX: -34, spinY: oppSide * 14, spinZ: 0
        });
      }
      // Aggressive corner topspin loop / smash!
      const aimX = clamp(oppSide * (0.44 + Math.random() * 0.24), -0.68, 0.68);
      const aimZ = -0.82 - Math.random() * 0.46;
      const fastT = ball.y > 1.02 ? 0.39 : 0.45;
      return buildBallisticReturn(ball, aimX, TABLE.y + PHYS.ballR, aimZ, fastT, {
        spinX: 44 + Math.random() * 14,
        spinY: oppSide * (18 + Math.random() * 12),
        spinZ: 0
      });
    }
  }

  function createAiEngine(diff) {
    if (diff === 'easy') return new EasyTableTennisAI();
    if (diff === 'pro') return new ProTableTennisAI();
    return new MediumTableTennisAI();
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

  // Computes clean initial velocity (vx, vy, vz) accounting for gravity & Magnus dip to land at (tx, ty, tz) in time T
  function buildBallisticReturn(ball, tx, ty, tz, T, spin) {
    const t = Math.max(0.28, T);
    const vz = (tz - ball.z) / t;
    // Compensate for drag and Magnus curve slightly
    const dragBoost = 1 + PHYS.airDrag * t * 0.42;
    const magY = -spin.spinX * Math.abs(vz) * PHYS.magnusK * 0.65; // topspin pulls ball DOWN!
    const effG = PHYS.g + magY;
    const vx = ((tx - ball.x) / t) * dragBoost - spin.spinY * vz * PHYS.magnusK * t * 0.35;
    let vy = ((ty - ball.y) - 0.5 * effG * t * t) / t;

    // Ensure ball clears the net height comfortably!
    if ((ball.z > 0 && tz < 0) || (ball.z < 0 && tz > 0)) {
      const tNet = Math.abs(ball.z / (vz || 1));
      const yAtNet = ball.y + vy * tNet + 0.5 * effG * tNet * tNet;
      const minNetY = TABLE.y + TABLE.netH + 0.065;
      if (yAtNet < minNetY && tNet > 0.05) {
        vy += (minNetY - yAtNet) / tNet;
      }
    }
    return { vx, vy, vz: vz * dragBoost, spinX: spin.spinX, spinY: spin.spinY, spinZ: spin.spinZ };
  }

  // --------------------------------------------------------------------------
  // 7. GAME STATE & ENTITIES
  // --------------------------------------------------------------------------
  const cam = new Camera3D();

  const game = {
    mode: 'match',        // 'match' | 'freeroom' | 'targets'
    diff: 'medium',       // 'easy' | 'medium' | 'pro'
    camMode: 'dynamic',   // 'dynamic' | 'fps' | 'wide'
    ballColor: 'orange',  // 'orange' | 'white'
    sparAiInFree: true,
    depthAssist: true,
    paused: true,

    aiEngine: createAiEngine('medium'),

    // Scores
    playerScore: 0,
    aiScore: 0,
    targetScore: 0,
    bestTargetScore: 0,
    rally: 0,
    juggleCount: 0,
    bestJuggle: 0,
    server: 'player',     // 'player' | 'ai'
    matchOver: false,

    // Serve / point flow
    phase: 'serve_ready', // 'serve_ready' | 'serve_tossed' | 'rally' | 'point_pause' | 'freeroom'
    phaseTimer: 0,
    aiServeTimer: 0,

    // Player 3D Paddle (Full Room Movement!)
    player: {
      x: 0.12, y: 0.96, z: -1.56,
      targetX: 0.12, targetY: 0.96, targetZ: -1.56,
      userZ: -1.56,
      vx: 0, vy: 0, vz: 0,
      recoil: 0,
      hitCooldown: 0,
      ghosts: []
    },

    // AI 3D Paddle
    ai: {
      x: 0, y: 0.96, z: 1.54,
      vx: 0, vy: 0, vz: 0,
      recoil: 0,
      hitCooldown: 0
    },

    // Active 3D Balls (supports multi-ball in Free Room!)
    balls: [],

    // Floating 3D Target Rings (Targets mode)
    targets: [],

    // Visual FX: bounce ripples, sparks, net shake
    ripples: [],
    sparks: [],
    netShake: 0,

    // Throw Aiming State
    throwAim: {
      active: false,
      pointerId: null,
      startX: 0, startY: 0,
      curX: 0, curY: 0,
      startTime: 0,
      previewPts: []
    },

    // Telemetry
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
      lastHitter: null,       // 'player' | 'ai' | 'throw'
      playerSideBounces: 0,
      aiSideBounces: 0,
      totalBounces: 0,
      crossedNet: false,
      trail: [],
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

    const mainB = game.balls[0];
    const isReadyBounce = mainB && (mainB.held || mainB.serveBouncing);
    dom.throwPad.classList.toggle('pulse', isReadyBounce || game.phase === 'serve_ready');
    dom.throwText.textContent = isReadyBounce ? 'זרוק / הגש' : 'הקפץ שוב';
  }

  function spawnTargets(count = 3) {
    game.targets = [];
    for (let i = 0; i < count; i++) {
      spawnOneTarget();
    }
  }

  function spawnOneTarget() {
    const onWall = Math.random() < 0.35;
    if (onWall) {
      game.targets.push({
        x: (Math.random() * 2 - 1) * 1.45,
        y: 1.05 + Math.random() * 1.15,
        z: 1.9 + Math.random() * 1.25,
        r: 0.28,
        pts: 150,
        pulse: Math.random() * 6.28
      });
    } else {
      game.targets.push({
        x: (Math.random() * 2 - 1) * 0.58,
        y: TABLE.y + 0.14 + Math.random() * 0.52,
        z: 0.35 + Math.random() * 0.92,
        r: 0.23,
        pts: 100,
        pulse: Math.random() * 6.28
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

    // Reset player to comfortable baseline ready stance right behind the table
    game.player.userZ = -1.42;
    game.player.targetZ = -1.42;
    game.player.z = -1.42;
    game.player.x = 0.28;
    game.player.y = 0.98;
    syncDepthRailUI();

    if (mode === 'match') {
      prepareServe('player');
      showBanner('🏆 משחק 11 נקודות', 'הכדור מקפץ על השולחן — חבוט בו עם המטקה ליריב!', 2.4);
    } else if (mode === 'freeroom') {
      game.phase = 'freeroom';
      const b = makeBall(false);
      startTableBounceBall(b, 0);
      game.balls = [b];
      showBanner('🏠 חדר 3D חופשי!', 'הכדור מקפץ על השולחן — חבוט בו, הקפץ או החזק "זרוק" לזריקה חופשית!', 2.6);
    } else {
      game.phase = 'freeroom';
      const b = makeBall(false);
      startTableBounceBall(b, 0);
      game.balls = [b];
      spawnTargets(3);
      showBanner('🎯 אתגר מטרות 3D', 'חבוט בכדור המקפץ על השולחן אל הטבעות הזוהרות!', 2.4);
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
    b.z = -1.04; // Bouncing cleanly on the player's side of the table!
    b.vx = 0;
    b.vy = 1.55;
    b.vz = 0;
    b.spinX = 0;
    b.spinY = 0;
    b.spinZ = 0;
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
      // Move paddle slightly aside so it doesn't accidentally auto-hit before the player swings
      if (Math.abs(game.player.x) < 0.24) {
        game.player.targetX = 0.30;
        game.player.x = 0.30;
      }
      startTableBounceBall(b, 0);
      game.player.hitCooldown = 0.32;
    } else {
      game.phase = 'serve_ai';
      game.aiServeTimer = 0.85;
      b.held = true;
      b.serveBouncing = false;
      b.x = game.ai.x;
      b.y = game.ai.y + 0.08;
      b.z = game.ai.z - 0.16;
      showBanner('הגשת יריב', 'התכונן לקבל את הכדור!', 1.0);
    }
    updateHud();
  }

  function awardPoint(winner, reason) {
    if (game.mode !== 'match' || game.phase === 'point_pause' || game.matchOver) return;
    game.phase = 'point_pause';
    game.phaseTimer = 1.45;
    if (winner === 'player') {
      game.playerScore++;
      sound.playChime(true);
      sound.vibrate(30);
      showBanner('נקודה שלך! 🔥', reason, 1.35);
    } else {
      game.aiScore++;
      sound.playChime(false);
      showBanner('נקודה ליריב', reason, 1.35);
    }

    // Check match victory (first to 11, win by 2)
    const p = game.playerScore, a = game.aiScore;
    if ((p >= 11 || a >= 11) && Math.abs(p - a) >= 2) {
      game.matchOver = true;
      game.phaseTimer = 3.0;
      const won = p > a;
      if (won) {
        sound.playCheer();
        showBanner('🏆 ניצחת במשחק!', `${p} : ${a} מול ${game.aiEngine.name}`, 3.2);
        saveBridgeScore(p * 100 + (game.diff === 'pro' ? 500 : game.diff === 'medium' ? 250 : 100));
      } else {
        showBanner('המשחק הסתיים', `${p} : ${a} — נסה שוב!`, 3.2);
      }
    } else {
      // ITTF serve rotation: every 2 points (every 1 point at 10-10 deuce)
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

  // --------------------------------------------------------------------------
  // 8. TOSS & FREE 3D THROW SYSTEM
  // --------------------------------------------------------------------------
  function getHoldPosition() {
    // Ball hovers clearly in 3D near player's off-hand (slightly left & forward of paddle)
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
    if (game.mode === 'match' && game.phase !== 'serve_ready' && game.phase !== 'serve_tossed') {
      return;
    }
    // Drop & bounce the ball cleanly on the table near player's X until they strike it!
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

  function computeThrowVector(dxPx, dyPx) {
    // Drag on ThrowPad: dragging UP/LEFT/RIGHT launches forward/sideways with high arc;
    // pulling DOWN works like a slingshot launch too!
    const dist = Math.hypot(dxPx, dyPx);
    const power = clamp(0.45 + dist / 115, 0.45, 1.85);
    // Horizontal aim from drag X (or slingshot reverse if pulled strongly down)
    const aimX = clamp(dxPx / 75, -1.6, 1.6);
    const lift = clamp(-dyPx / 85, -0.35, 1.35);
    const vx = aimX * 3.8;
    const vy = clamp(2.85 + Math.abs(lift) * 2.4 + power * 1.15, 2.2, 6.8);
    const vz = clamp(3.6 + power * 3.4, 2.8, 9.8);
    return {
      vx, vy, vz,
      spinX: clamp(12 + power * 18, 0, 42),
      spinY: clamp(-aimX * 14, -26, 26)
    };
  }

  function updateThrowPreview() {
    const a = game.throwAim;
    if (!a.active) { a.previewPts = []; return; }
    const hp = getHoldPosition();
    const tv = computeThrowVector(a.curX - a.startX, a.curY - a.startY);
    const pts = [];
    let x = hp.x, y = hp.y, z = hp.z;
    let vx = tv.vx, vy = tv.vy, vz = tv.vz;
    const h = 0.035;
    for (let i = 0; i < 22; i++) {
      vx -= vx * PHYS.airDrag * h;
      vy += (PHYS.g - vy * PHYS.airDrag) * h;
      vz -= vz * PHYS.airDrag * h;
      x += vx * h; y += vy * h; z += vz * h;
      pts.push({ x, y, z });
      if (y <= TABLE.y && Math.abs(x) <= TABLE.halfW && Math.abs(z) <= TABLE.halfL) break;
      if (y <= 0 || Math.abs(x) >= ROOM.halfW || z >= ROOM.farZ) break;
    }
    a.previewPts = pts;
  }

  function launchAimedThrow(dxPx, dyPx) {
    sound.unlock();
    let b = game.balls[0];
    if (!b) { b = makeBall(true); game.balls.push(b); }
    const hp = getHoldPosition();
    const tv = computeThrowVector(dxPx, dyPx);
    b.held = false;
    b.serveBouncing = false;
    b.isServeToss = false;
    b.x = hp.x; b.y = hp.y; b.z = hp.z;
    b.vx = tv.vx; b.vy = tv.vy; b.vz = tv.vz;
    b.spinX = tv.spinX; b.spinY = tv.spinY; b.spinZ = 0;
    b.playerSideBounces = 0;
    b.aiSideBounces = 0;
    b.totalBounces = 0;
    b.crossedNet = false;
    b.lastHitter = 'player';
    b.trail = [];
    game.lastSpeedKmh = Math.hypot(tv.vx, tv.vy, tv.vz) * 3.6;
    game.lastSpinText = Math.abs(tv.spinY) > 10 ? 'זריקה מסובבת' : 'זריקה חופשית';

    if (game.mode === 'match' && game.phase === 'serve_ready') {
      game.phase = 'rally';
      game.rally = 1;
    }
    sound.playToss();
    sound.vibrate(14);
    updateHud();
  }

  function catchOrResetBall() {
    sound.unlock();
    if (game.mode === 'match') {
      if (game.matchOver) {
        startMode('match', game.diff);
      } else {
        prepareServe('player');
        showBanner('הכדור מקפץ על השולחן! 🏓', 'חבוט בו עם המטקה ליריב', 1.2);
      }
    } else {
      const b = makeBall(false);
      startTableBounceBall(b, 0);
      game.balls = [b];
      game.juggleCount = 0;
      showBanner('הכדור חזר לשולחן! 🏓', 'חבוט בו או החזק "זרוק" לזריקה חופשית', 1.1);
      updateHud();
    }
  }

  // --------------------------------------------------------------------------
  // 9. PHYSICS STEP (8 SUBSTEPS — FULL 3D ROOM + SPIN + SWEPT PADDLES)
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

    // Smooth player 3D paddle motion + optional gentle Match Z-assist
    const mainB = game.balls[0];
    let desiredZ = p.userZ;
    if (mainB && mainB.serveBouncing && Math.abs(p.targetX - mainB.x) < 0.72) {
      // Smoothly bring paddle depth to the bouncing ball's table plane when the player moves in to strike!
      desiredZ = mainB.z - 0.06;
    } else if (game.mode === 'match' && game.depthAssist && mainB && !mainB.held && mainB.vz < -0.5 && mainB.z < 0.2 && mainB.z > p.userZ - 0.55) {
      // Gently assist Z toward incoming ball strike plane while still respecting player's depth slider!
      const idealZ = clamp(mainB.z - 0.12, p.userZ - 0.38, Math.min(-0.22, p.userZ + 0.42));
      desiredZ = p.userZ * 0.62 + idealZ * 0.38;
    }

    const zMin = ROOM.nearZ + 0.28;
    const zMax = game.mode === 'freeroom' ? ROOM.farZ - 0.55 : -0.18;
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

    // Motion afterimage ghosts for fast swings
    const pSpd = Math.hypot(p.vx, p.vy, p.vz);
    if (pSpd > 2.6) {
      p.ghosts.push({ x: p.x, y: p.y, z: p.z, alpha: 0.32 });
      if (p.ghosts.length > 4) p.ghosts.shift();
    }
    for (let i = p.ghosts.length - 1; i >= 0; i--) {
      p.ghosts[i].alpha -= dt * 2.4;
      if (p.ghosts[i].alpha <= 0) p.ghosts.splice(i, 1);
    }

    // Update AI Paddle (active in Match, or in Free Room when sparring is ON)
    const aiActive = game.mode === 'match' || (game.mode === 'freeroom' && game.sparAiInFree);
    if (aiActive) {
      // Pick closest incoming ball for AI
      let aiTargetBall = null;
      for (const b of game.balls) {
        if (!b.held && b.vz > 0.1 && (!aiTargetBall || b.z > aiTargetBall.z)) aiTargetBall = b;
      }
      game.aiEngine.update(dt, ai, aiTargetBall || mainB, game);
    }
    ai.recoil = Math.max(0, ai.recoil - dt * 5.5);
    ai.hitCooldown = Math.max(0, ai.hitCooldown - dt);

    // AI Serve countdown in Match mode
    if (game.mode === 'match' && game.phase === 'serve_ai') {
      const b = game.balls[0];
      if (b) {
        b.x = ai.x; b.y = ai.y + 0.06; b.z = ai.z - 0.14;
      }
      game.aiServeTimer -= dt;
      if (game.aiServeTimer <= 0 && b) {
        b.held = false;
        b.isServeToss = false;
        b.lastHitter = 'ai';
        b.playerSideBounces = 0;
        b.aiSideBounces = 0;
        const shot = game.aiEngine.computeReturnShot(b, ai, p);
        b.vx = shot.vx * 0.92;
        b.vy = shot.vy;
        b.vz = shot.vz * 0.92;
        b.spinX = shot.spinX * 0.6;
        b.spinY = shot.spinY * 0.6;
        ai.recoil = 0.8;
        game.phase = 'rally';
        game.rally = 1;
        sound.playPaddleHit(0.75, Math.abs(b.spinX), false, b.x / ROOM.halfW);
        updateHud();
      }
    }

    // Match Point Pause timer
    if (game.mode === 'match' && game.phase === 'point_pause') {
      game.phaseTimer -= dt;
      if (game.phaseTimer <= 0) {
        if (game.matchOver) {
          startMode('match', game.diff);
        } else {
          prepareServe(game.server);
        }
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

        // Spin decay & visual 3D ball rotation
        const sDec = Math.exp(-PHYS.spinDecay * h);
        b.spinX *= sDec; b.spinY *= sDec; b.spinZ *= sDec;
        b.rotA += (b.spinX * 0.65 + b.vz * 4.5) * h;
        b.rotB += (b.spinY * 0.65 + b.vx * 4.5) * h;

        // Track net crossing
        if ((prevZ < 0 && b.z >= 0) || (prevZ > 0 && b.z <= 0)) {
          b.crossedNet = true;
        }

        // 2) NET COLLISION (z = 0, |x| <= netHalfW, y ∈ [TABLE.y, TABLE.y + TABLE.netH])
        if (((prevZ < 0 && b.z >= -PHYS.ballR) || (prevZ > 0 && b.z <= PHYS.ballR)) &&
            Math.abs(b.x) <= TABLE.netHalfW &&
            b.y >= TABLE.y && b.y <= TABLE.y + TABLE.netH + PHYS.ballR) {
          const hitTopCord = b.y >= TABLE.y + TABLE.netH - 0.032;
          game.netShake = Math.min(1, game.netShake + 0.65);
          sound.playNetHit(Math.abs(b.vz) / 8, b.x / ROOM.halfW);
          addSparks(b.x, b.y, 0, '#e2e8f0', 5);
          if (hitTopCord) {
            // Dramatic net-cord clip! Pops up & slows down, may still trickle over!
            b.vz *= 0.42;
            b.vy = Math.max(b.vy * 0.35, 1.35);
            b.vx *= 0.65;
          } else {
            // Hits net mesh cleanly and drops back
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
          // Top surface bounce
          if (prevY >= TABLE.y + PHYS.ballR * 0.4 && b.y <= TABLE.y + PHYS.ballR && b.vy < 0) {
            b.y = TABLE.y + PHYS.ballR;
            const impact = Math.abs(b.vy);

            if (b.serveBouncing) {
              // Perpetual rhythmic tabletop serve bounce until the player strikes it!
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
              // Spin-surface friction kick! Topspin kicks forward, backspin brakes!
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
          }
          // Table underside collision (when ball bounces off floor under the table!)
          else if (prevY <= TABLE.y - TABLE.thick && b.y >= TABLE.y - TABLE.thick - PHYS.ballR && b.vy > 0) {
            b.y = TABLE.y - TABLE.thick - PHYS.ballR;
            b.vy = -b.vy * 0.65;
            sound.playFloorOrWall(Math.abs(b.vy) / 5, false);
          }
        }

        // 4) ROOM FLOOR COLLISION (y = 0)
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
              // Missed serve toss — reset cleanly so player can toss again!
              prepareServe('player');
              showBanner('פספסת את ההגשה', 'נסה שוב — לחץ "זרוק" והחבט באוויר!', 1.2);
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

        // 5) ROOM CEILING & 4 WALLS COLLISIONS (True enclosed 3D room!)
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

        // 6) PLAYER 3D PADDLE COLLISION (Swept 3D disc/capsule in room space!)
        if (p.hitCooldown <= 0) {
          const dx = b.x - p.x;
          const dy = b.y - p.y;
          const dz = b.z - p.z;
          const radialDist = Math.hypot(dx, dy);
          const hitRadius = b.serveBouncing ? 0.24 : 0.215; // generous tactile 3D paddle sweet-spot
          const zThick = (b.serveBouncing ? 0.28 : 0.16) + Math.abs(b.vz - p.vz) * h * 1.4;
          const movingToward = (b.vz < 0.8) || b.isServeToss || b.serveBouncing || game.mode !== 'match' || (Math.abs(p.vx) + Math.abs(p.vy) + Math.abs(p.vz) > 0.45);

          if (radialDist <= hitRadius && Math.abs(dz) <= zThick && movingToward) {
            strikeBallByPlayer(b, p, dx, dy);
          }
        }

        // 7) AI 3D PADDLE COLLISION
        if (aiActive && ai.hitCooldown <= 0 && b.vz > 0.2 && b.lastHitter !== 'ai') {
          const dx = b.x - ai.x;
          const dy = b.y - ai.y;
          const dz = b.z - ai.z;
          const aiRad = game.diff === 'pro' ? 0.24 : (game.diff === 'medium' ? 0.21 : 0.18);
          if (Math.hypot(dx, dy) <= aiRad && Math.abs(dz) <= 0.18) {
            // In match mode, only strike after ball bounced on AI side (or volley smash in pro/freeroom)
            if (b.aiSideBounces >= 1 || game.mode === 'freeroom') {
              strikeBallByAi(b, ai);
            }
          }
        }

        // 8) FLOATING 3D TARGET RINGS (Targets Mode)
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
      } // end substeps

      // Record smooth 3D trail point once per frame
      const speed = Math.hypot(b.vx, b.vy, b.vz);
      if (speed > 0.6) {
        b.trail.push({ x: b.x, y: b.y, z: b.z, spinX: b.spinX, spinY: b.spinY, spd: speed });
        if (b.trail.length > 16) b.trail.shift();
      } else if (b.trail.length > 0) {
        b.trail.shift();
      }
    }

    // Update FX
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

    if (game.throwAim.active) updateThrowPreview();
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

    // Free Room Paddle Juggling! (If ball is falling onto paddle & paddle isn't pushing forward hard)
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

    // Calculate true 3D spin & power from paddle swing velocity!
    const swingPower = Math.hypot(p.vx, p.vy, p.vz);
    const spinX = clamp(p.vy * 9.5 + Math.max(0, p.vz) * 5.0 + 10, -45, 62); // upward brush = topspin, downward chop = backspin!
    const spinY = clamp(p.vx * 7.5, -45, 45);                                // lateral brush = sidespin!

    if (game.mode === 'freeroom' && Math.abs(p.x) > 1.35) {
      // Pure unrestricted 3D Room physics when hitting way out in the room corners!
      b.vx = clamp(p.vx * 1.25 + offsetX * 5.0, -9.5, 9.5);
      b.vy = clamp(2.4 + p.vy * 0.85 + offsetY * 3.5, 0.8, 7.2);
      b.vz = clamp(Math.max(2.6, Math.abs(b.vz) * 0.78 + p.vz * 1.15 + swingPower * 0.55), 1.8, 10.5);
      b.spinX = spinX; b.spinY = spinY;
    } else {
      // Tactile 3D Ballistic Shot toward Opponent's Table / Room (guided by your exact swing!)
      const aimX = clamp(p.x * 0.42 + p.vx * 0.16 + offsetX * 1.35, -0.82, 0.82);
      const powerFactor = clamp(swingPower / 6.5, 0, 1);
      const aimZ = clamp(0.52 + powerFactor * 0.78 + Math.max(0, p.vz) * 0.08, 0.36, 1.46);
      const flightT = clamp(0.58 - powerFactor * 0.21, 0.34, 0.62);

      const shot = buildBallisticReturn(b, aimX, TABLE.y + PHYS.ballR, aimZ, flightT, {
        spinX, spinY, spinZ: 0
      });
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
    if (b.spinX > 26) game.lastSpinText = 'טופ-ספין 🔥';
    else if (b.spinX < -12) game.lastSpinText = 'בק-ספין ❄️';
    else if (Math.abs(b.spinY) > 18) game.lastSpinText = 'סייד-ספין 🌀';
    else game.lastSpinText = 'נקי';

    const hitInt = clamp(totalSpd / 9.0, 0.35, 1.0);
    if (hitInt > 0.75) cam.shake = Math.min(1, hitInt * 0.75);
    sound.playPaddleHit(hitInt, Math.hypot(b.spinX, b.spinY), true, b.x / ROOM.halfW);
    addSparks(b.x, b.y, b.z, hitInt > 0.75 ? '#fb923c' : '#38bdf8', hitInt > 0.75 ? 12 : 7);
    updateHud();
  }

  function strikeBallByAi(b, ai) {
    ai.hitCooldown = 0.22;
    ai.recoil = 1.0;
    const shot = game.aiEngine.computeReturnShot(b, ai, game.player);
    b.vx = shot.vx;
    b.vy = shot.vy;
    b.vz = shot.vz;
    b.spinX = shot.spinX;
    b.spinY = shot.spinY;
    b.z = Math.min(b.z, ai.z - 0.06);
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
  // 10. TRUE 3D ROOM + MULTI-ANGLE SPRITE RENDERER (Painter's Z-Sort)
  // --------------------------------------------------------------------------
  function drawPoly3D(pts3, fill, stroke = null, lineWidth = 1.5) {
    const pts2 = [];
    for (let i = 0; i < pts3.length; i++) {
      const p = cam.project(pts3[i][0], pts3[i][1], pts3[i][2]);
      if (!p) return null;
      pts2.push(p);
    }
    ctx.beginPath();
    ctx.moveTo(pts2[0].x, pts2[0].y);
    for (let i = 1; i < pts2.length; i++) ctx.lineTo(pts2[i].x, pts2[i].y);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lineWidth; ctx.stroke(); }
    return pts2;
  }

  function drawLine3D(a, b, color, width = 2) {
    const p1 = cam.project(a[0], a[1], a[2]);
    const p2 = cam.project(b[0], b[1], b[2]);
    if (!p1 || !p2) return;
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }

  function renderRoomEnvironment() {
    // Deep studio ambient fill
    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, '#090e1a');
    bgGrad.addColorStop(0.55, '#121a2d');
    bgGrad.addColorStop(1, '#1a1410');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    const rw = ROOM.halfW, rh = ROOM.height, fz = ROOM.farZ;
    // Clip room back-to-near safely in front of camera
    const nz = Math.max(ROOM.nearZ, cam.pos.z + 0.25);

    // 1. CEILING
    drawPoly3D([[-rw, rh, nz], [rw, rh, nz], [rw, rh, fz], [-rw, rh, fz]], '#0b101d');

    // 2. FAR ARENA WALL (Acoustic dark slate + warm wood slat panel band)
    const fwGrad = ctx.createLinearGradient(0, 0, 0, H * 0.65);
    fwGrad.addColorStop(0, '#101829');
    fwGrad.addColorStop(0.5, '#1c263b');
    fwGrad.addColorStop(1, '#141c2e');
    drawPoly3D([[-rw, 0, fz], [rw, 0, fz], [rw, rh, fz], [-rw, rh, fz]], fwGrad);

    // Acoustic wood slats on far wall (gives crisp 3D club architecture!)
    drawPoly3D([[-rw + 0.2, 1.35, fz - 0.01], [rw - 0.2, 1.35, fz - 0.01], [rw - 0.2, 2.55, fz - 0.01], [-rw + 0.2, 2.55, fz - 0.01]], 'rgba(138, 92, 52, 0.24)', 'rgba(215, 165, 110, 0.14)', 1);
    for (let sx = -rw + 0.45; sx <= rw - 0.45; sx += 0.32) {
      drawLine3D([sx, 1.36, fz - 0.015], [sx, 2.54, fz - 0.015], 'rgba(25, 16, 10, 0.38)', 1.5);
    }

    // 3. LEFT & RIGHT 3D WALLS
    const sideGradL = 'rgba(21, 30, 48, 0.96)';
    const sideGradR = 'rgba(18, 26, 42, 0.96)';
    drawPoly3D([[-rw, 0, nz], [-rw, 0, fz], [-rw, rh, fz], [-rw, rh, nz]], sideGradL);
    drawPoly3D([[rw, 0, fz], [rw, 0, nz], [rw, rh, nz], [rw, rh, fz]], sideGradR);

    // Vertical architectural pillars & wall acoustic wainscoting on Left & Right walls
    for (let wz = -2.4; wz <= fz; wz += 1.45) {
      if (wz <= nz + 0.1) continue;
      drawLine3D([-rw, 0, wz], [-rw, rh, wz], 'rgba(255,255,255,0.06)', 2);
      drawLine3D([rw, 0, wz], [rw, rh, wz], 'rgba(255,255,255,0.06)', 2);
    }
    // Lower dark-navy tournament court surround barrier along walls
    drawPoly3D([[-rw, 0, nz], [-rw, 0, fz], [-rw, 0.78, fz], [-rw, 0.78, nz]], 'rgba(15, 34, 66, 0.85)', 'rgba(56, 189, 248, 0.16)', 1);
    drawPoly3D([[rw, 0, fz], [rw, 0, nz], [rw, 0.78, nz], [rw, 0.78, fz]], 'rgba(15, 34, 66, 0.85)', 'rgba(56, 189, 248, 0.16)', 1);
    drawPoly3D([[-rw, 0, fz - 0.01], [rw, 0, fz - 0.01], [rw, 0.78, fz - 0.01], [-rw, 0.78, fz - 0.01]], 'rgba(16, 38, 72, 0.90)', 'rgba(56, 189, 248, 0.22)', 1);

    // 4. 3D HARDWOOD PARQUET FLOOR (Perspective strips + plank joints + specular glow!)
    const floorGrad = ctx.createLinearGradient(0, H * 0.42, 0, H);
    floorGrad.addColorStop(0, '#3a2617');
    floorGrad.addColorStop(0.45, '#593b22');
    floorGrad.addColorStop(1, '#754e2d');
    drawPoly3D([[-rw, 0, nz], [rw, 0, nz], [rw, 0, fz], [-rw, 0, fz]], floorGrad);

    // Alternating subtle warm wood plank rows in real 3D perspective!
    let rowIdx = 0;
    for (let pz = fz; pz > nz; pz -= 0.48) {
      const pzNext = Math.max(nz, pz - 0.48);
      if (rowIdx % 2 === 0) {
        drawPoly3D([[-rw, 0.001, pzNext], [rw, 0.001, pzNext], [rw, 0.001, pz], [-rw, 0.001, pz]], 'rgba(255, 200, 130, 0.045)');
      }
      drawLine3D([-rw, 0.001, pz], [rw, 0.001, pz], 'rgba(26, 15, 8, 0.42)', 1.2);
      // Staggered plank cross-joints
      const xOff = (rowIdx % 2) * 0.55;
      for (let px = -rw + xOff; px <= rw; px += 1.1) {
        drawLine3D([px, 0.001, pzNext], [px, 0.001, pz], 'rgba(26, 15, 8, 0.34)', 1.0);
      }
      rowIdx++;
    }

    // Court floor boundary rectangle around the playing arena
    drawLine3D([-2.2, 0.002, -2.6], [2.2, 0.002, -2.6], 'rgba(255,255,255,0.12)', 1.5);
    drawLine3D([-2.2, 0.002, 2.6], [2.2, 0.002, 2.6], 'rgba(255,255,255,0.12)', 1.5);
    drawLine3D([-2.2, 0.002, Math.max(nz, -2.6)], [-2.2, 0.002, 2.6], 'rgba(255,255,255,0.12)', 1.5);
    drawLine3D([2.2, 0.002, Math.max(nz, -2.6)], [2.2, 0.002, 2.6], 'rgba(255,255,255,0.12)', 1.5);

    // 5. OVERHEAD STUDIO SPOTLIGHT LAMPS + VOLUMETRIC CONES
    const lamps = [[-1.3, 3.02, 0.6], [0, 3.02, 0.1], [1.3, 3.02, 0.6]];
    for (const [lx, ly, lz] of lamps) {
      const lp = cam.project(lx, ly, lz);
      if (!lp) continue;
      // Soft volumetric light pool
      const rGlow = 0.72 * lp.scale;
      const g = ctx.createRadialGradient(lp.x, lp.y + rGlow * 0.35, 2, lp.x, lp.y + rGlow * 0.35, rGlow);
      g.addColorStop(0, 'rgba(255, 236, 190, 0.22)');
      g.addColorStop(0.5, 'rgba(255, 224, 165, 0.07)');
      g.addColorStop(1, 'rgba(255, 224, 165, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(lp.x, lp.y + rGlow * 0.35, rGlow, 0, Math.PI * 2);
      ctx.fill();

      // Lamp fixture dome
      const wL = 0.22 * lp.scale;
      const hL = 0.08 * lp.scale;
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.ellipse(lp.x, lp.y - hL * 0.4, wL, hL, 0, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.ellipse(lp.x, lp.y, wL * 0.88, hL * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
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
  }

  function renderTable3D() {
    const tw = TABLE.halfW, tl = TABLE.halfL, ty = TABLE.y, th = TABLE.thick;

    // 1. Soft dark floor shadow cast under the table
    drawPoly3D(
      [[-tw * 1.12, 0.003, -tl * 1.06], [tw * 1.12, 0.003, -tl * 1.06], [tw * 1.12, 0.003, tl * 1.06], [-tw * 1.12, 0.003, tl * 1.06]],
      'rgba(4, 6, 12, 0.56)'
    );

    // 2. Metallic Support Legs + Cross-Braces (far legs first, then near legs)
    const legCoords = [
      [-tw + 0.14,  tl - 0.22],
      [ tw - 0.14,  tl - 0.22],
      [-tw + 0.14, -tl + 0.22],
      [ tw - 0.14, -tl + 0.22]
    ];
    // Horizontal bottom struts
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
        // Metallic rim highlight on leg
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
        ctx.lineWidth = Math.max(1, w * 0.22);
        ctx.stroke();
      }
    }

    // 3. Table Side Aprons (3D thickness edges visible from left/right/front!)
    drawPoly3D([[-tw, ty, -tl], [tw, ty, -tl], [tw, ty - th, -tl], [-tw, ty - th, -tl]], '#0f1c33', '#1e3a5f', 1);
    if (cam.pos.x < -tw * 0.35) {
      drawPoly3D([[-tw, ty, tl], [-tw, ty, -tl], [-tw, ty - th, -tl], [-tw, ty - th, tl]], '#0c1629');
    } else if (cam.pos.x > tw * 0.35) {
      drawPoly3D([[tw, ty, -tl], [tw, ty, tl], [tw, ty - th, tl], [tw, ty - th, -tl]], '#0c1629');
    }

    // 4. Matte ITTF Tournament Navy Tabletop with Overhead Lamp Specular Sheen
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

    // Subtle overhead studio reflection across tabletop center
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

    // 5. Crisp White ITTF Sidelines, Endlines & Center Serve Line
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

    // Cast net shadow on table
    drawPoly3D([[-nw, ty + 0.002, -0.02], [nw, ty + 0.002, -0.02], [nw, ty + 0.002, 0.08], [-nw, ty + 0.002, 0.08]], 'rgba(6, 12, 24, 0.35)');

    // Perspective-sliced net mesh using sprites/net_mesh.png (with live net-cord flex!)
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

    // Crisp white top tension tape line
    drawLine3D([-nw, ty + nh, 0], [nw, ty + nh, 0], 'rgba(255, 255, 255, 0.96)', 3.2);

    // Steel clamp posts at both ends of net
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
    // Shadow lands on Tabletop if over table & above table; otherwise drops onto Room Floor!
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
    // 1. Dynamic 3D Trail Ribbon
    if (b.trail.length > 2) {
      for (let i = 1; i < b.trail.length; i++) {
        const t0 = b.trail[i - 1], t1 = b.trail[i];
        const p0 = cam.project(t0.x, t0.y, t0.z);
        const p1 = cam.project(t1.x, t1.y, t1.z);
        if (!p0 || !p1) continue;
        const frac = i / b.trail.length;
        let rgb = '251, 146, 60';
        if (t1.spinX > 26) rgb = '239, 68, 68';
        else if (t1.spinX < -12) rgb = '56, 189, 248';
        else if (Math.abs(t1.spinY) > 18) rgb = '52, 211, 153';
        ctx.strokeStyle = `rgba(${rgb}, ${(frac * frac * 0.55).toFixed(3)})`;
        ctx.lineWidth = Math.max(1.2, PHYS.ballR * 1.45 * p1.scale * frac);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      }
    }

    // 2. Ground / Table Projected Shadow
    renderShadow3D(b.x, b.y, b.z, PHYS.ballR * 1.15, 0.58);

    // 3. 3D Raytraced Ball Sprite + Live Rotating Spin Meridian!
    const p = cam.project(b.x, b.y, b.z);
    if (!p) return;
    const rPx = Math.max(3.5, PHYS.ballR * p.scale);
    const key = game.ballColor === 'white' ? 'ball_white' : 'ball_orange';

    ctx.save();
    if (b.held || b.serveBouncing) {
      // Soft golden halo when ball is bouncing ready to serve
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

    // Subtle 3D rotating spin mark clipped inside the sphere so you literally SEE spin in 3D!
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
    // True 3D Multi-Angle Sprite Illusion!
    // Automatically flips to charcoal backhand sprite when swinging left across body,
    // and smoothly cycles across 5 raytraced 3D yaw angles (-40°, -20°, 0°, +20°, +40°)!
    if (p.x < -0.52 && p.vx < -1.2) return 'p_bk';
    const yaw = clamp(p.x * 26 + p.vx * 5.5, -45, 45);
    if (yaw < -26) return 'p_m2';
    if (yaw < -9)  return 'p_m1';
    if (yaw < 9)   return 'p_0';
    if (yaw < 26)  return 'p_p1';
    return 'p_p2';
  }

  function renderPlayerPaddle3D(p) {
    // 1. Dynamic 3D Shadow on Table or Room Floor
    renderShadow3D(p.x, p.y, p.z, 0.125, 0.44);

    // 2. Motion-Blur Swing Ghosts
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

    // 3. Main 3D Raytraced Paddle Sprite
    const pr = cam.project(p.x, p.y, p.z);
    if (!pr) return;

    const sz = 0.37 * pr.scale * (1 + p.recoil * 0.08);
    // Natural wrist roll + forward swing pitch illusion
    const roll = clamp(p.x * 0.24 + p.vx * 0.055, -0.58, 0.58);
    const pitchSquash = 1 - clamp(p.recoil * 0.16 + Math.abs(p.vy) * 0.015, 0, 0.22);

    ctx.save();
    ctx.translate(pr.x, pr.y);
    ctx.rotate(roll);
    ctx.scale(1, pitchSquash);

    if (ready) {
      // Anchor slightly above center so blade sweet-spot aligns 1:1 with finger/cursor!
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

  function renderThrowPreviewArc() {
    const pts = game.throwAim.previewPts;
    if (!pts || pts.length < 2) return;
    ctx.save();
    for (let i = 0; i < pts.length; i++) {
      const p = cam.project(pts[i].x, pts[i].y, pts[i].z);
      if (!p) continue;
      const frac = 1 - i / pts.length;
      ctx.fillStyle = `rgba(251, 191, 36, ${(0.25 + frac * 0.7).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(2.2, 0.018 * p.scale * (0.5 + frac * 0.5)), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function renderScene() {
    // 1. Static 3D Club Room & Tournament Table
    renderRoomEnvironment();
    renderTable3D();
    renderRipplesAndSparks();

    // 2. Depth-Sorted Dynamic 3D Queue (Strict Painter's Z-Sort!)
    const drawList = [];

    // Net is at z = 0
    const netProj = cam.project(0, TABLE.y + TABLE.netH * 0.5, 0);
    drawList.push({ cz: netProj ? netProj.cz : 2.5, fn: renderNet3D });

    // AI Paddle
    const aiActive = game.mode === 'match' || (game.mode === 'freeroom' && game.sparAiInFree);
    if (aiActive) {
      const ap = cam.project(game.ai.x, game.ai.y, game.ai.z);
      if (ap) drawList.push({ cz: ap.cz, fn: () => renderAiPaddle3D(game.ai) });
    }

    // Floating 3D Target Rings
    for (const tg of game.targets) {
      const tp = cam.project(tg.x, tg.y, tg.z);
      if (tp) drawList.push({ cz: tp.cz, fn: () => renderTarget3D(tg) });
    }

    // Flying 3D Balls
    for (const b of game.balls) {
      const bp = cam.project(b.x, b.y, b.z);
      if (bp) drawList.push({ cz: bp.cz, fn: () => renderBall3D(b) });
    }

    // Player 3D Paddle
    const pp = cam.project(game.player.x, game.player.y, game.player.z);
    if (pp) drawList.push({ cz: pp.cz, fn: () => renderPlayerPaddle3D(game.player) });

    // Sort far -> near (larger camera depth cz drawn first!)
    drawList.sort((a, b) => b.cz - a.cz);
    for (const item of drawList) item.fn();

    // 3. Aimed 3D Throw Parabolic Preview Arc
    if (game.throwAim.active) renderThrowPreviewArc();
  }

  // --------------------------------------------------------------------------
  // 11. INPUT CONTROLS (Touch + Mouse + Depth Rail + Throw Pad + Keyboard)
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

  // Mouse wheel smoothly walks forward/back in the 3D room!
  window.addEventListener('wheel', (e) => {
    if (game.paused) return;
    e.preventDefault();
    const deltaZ = -Math.sign(e.deltaY) * 0.22;
    setPlayerDepth(game.player.userZ + deltaZ);
  }, { passive: false });

  // Left-Edge 3D Room Depth Slider (Z-Axis Navigation!)
  function getDepthRange() {
    return {
      minZ: ROOM.nearZ + 0.35, // -3.05 m (rear wall)
      maxZ: game.mode === 'freeroom' ? ROOM.farZ - 0.70 : -0.22
    };
  }

  function setPlayerDepth(zVal) {
    const r = getDepthRange();
    game.player.userZ = clamp(zVal, r.minZ, r.maxZ);
    syncDepthRailUI();
  }

  function syncDepthRailUI() {
    const r = getDepthRange();
    // Top of rail = close to net / far Z; Bottom of rail = deep back wall
    const frac = 1 - clamp((game.player.userZ - r.minZ) / (r.maxZ - r.minZ), 0, 1);
    const pct = 12 + frac * 76;
    dom.depthKnob.style.top = pct.toFixed(1) + '%';
    dom.depthMeter.textContent = game.player.userZ.toFixed(1) + 'm';
  }

  let depthPtrId = null;
  function updateDepthFromEvent(e) {
    const rect = dom.depthRail.getBoundingClientRect();
    const fracFromTop = clamp((e.clientY - rect.top) / rect.height, 0, 1);
    const r = getDepthRange();
    const z = r.maxZ - fracFromTop * (r.maxZ - r.minZ);
    setPlayerDepth(z);
  }

  dom.depthRail.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    depthPtrId = e.pointerId;
    dom.depthRail.setPointerCapture(e.pointerId);
    updateDepthFromEvent(e);
  });
  dom.depthRail.addEventListener('pointermove', (e) => {
    if (e.pointerId !== depthPtrId) return;
    e.stopPropagation();
    updateDepthFromEvent(e);
  });
  dom.depthRail.addEventListener('pointerup', (e) => {
    if (e.pointerId === depthPtrId) depthPtrId = null;
  });

  // Bottom-Right 3D Toss / Free Throw Pad (Tap = Toss up, Hold+Drag = Aimed 3D Room Throw!)
  dom.throwPad.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    sound.unlock();
    if (game.paused) return;
    const a = game.throwAim;
    a.active = true;
    a.pointerId = e.pointerId;
    a.startX = e.clientX;
    a.startY = e.clientY;
    a.curX = e.clientX;
    a.curY = e.clientY;
    a.startTime = performance.now();
    dom.throwPad.setPointerCapture(e.pointerId);
    dom.throwPad.classList.add('aiming');

    // Show aimed throw preview immediately without gluing ball to paddle unless dragging!
    if (game.mode !== 'match' || game.phase === 'serve_ready') {
      if (!game.balls[0]) {
        const nb = makeBall(false);
        startTableBounceBall(nb, 0);
        game.balls.push(nb);
      }
      updateThrowPreview();
    }
  });

  dom.throwPad.addEventListener('pointermove', (e) => {
    const a = game.throwAim;
    if (!a.active || e.pointerId !== a.pointerId) return;
    e.stopPropagation();
    a.curX = e.clientX;
    a.curY = e.clientY;
    updateThrowPreview();
  });

  function finishThrowGesture(e) {
    const a = game.throwAim;
    if (!a.active || e.pointerId !== a.pointerId) return;
    e.stopPropagation();
    const dx = a.curX - a.startX;
    const dy = a.curY - a.startY;
    const heldMs = performance.now() - a.startTime;
    const moved = Math.hypot(dx, dy);

    a.active = false;
    a.pointerId = null;
    a.previewPts = [];
    dom.throwPad.classList.remove('aiming');

    if (moved < 18 && heldMs < 260) {
      // Quick tap -> Classic 3D vertical Serve Toss into the air!
      performServeToss();
    } else {
      // Hold & Drag -> Free 3D aimed throw flying across the room!
      if (game.mode === 'match' && game.phase !== 'serve_ready') {
        performServeToss();
      } else {
        launchAimedThrow(dx, dy);
      }
    }
  }
  dom.throwPad.addEventListener('pointerup', finishThrowGesture);
  dom.throwPad.addEventListener('pointercancel', finishThrowGesture);

  // Keyboard Controls (WASD / Arrows = walk paddle around 3D room, Space = toss, R = catch)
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
  // 12. UI BUTTON WIRING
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

  dom.btnCatch.addEventListener('click', (e) => {
    e.stopPropagation();
    catchOrResetBall();
  });

  dom.btnExtraBall.addEventListener('click', (e) => {
    e.stopPropagation();
    if (game.balls.length >= 6) {
      game.balls.shift();
    }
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
  // 13. MAIN 60 FPS ANIMATION LOOP
  // --------------------------------------------------------------------------
  function clamp(v, a, b) {
    return v < a ? a : (v > b ? b : v);
  }

  // Initialize scene behind start menu so the 3D club room is alive immediately!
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
      // Gentle cinematic camera sway while in the start menu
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
