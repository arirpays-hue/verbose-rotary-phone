/* ============================================================================
 * OmniBeat Apex GP 3D — Pseudo-3D Curved & Hilly Highway Racing Engine
 * 4 Dedicated Racing AI Engines + Slipstream Drafting + Nitro + Streamed Audio
 * ============================================================================ */
(() => {
  'use strict';

  // --------------------------------------------------------------------------
  // 1. TRACK DEFINITIONS (3 Distinct Grand Prix Circuits with Curves & Hills)
  // --------------------------------------------------------------------------
  const SEG_LEN = 200;
  const ROAD_W = 2000;
  const CAMERA_H = 1040;
  const DRAW_DIST = 115;
  const TOTAL_LAPS = 3;

  const TRACKS = {
    neon: {
      name: 'טוקיו ניאון',
      skyTop: '#050816', skyMid: '#12183a', skyHor: '#3a1d54',
      grassA: '#0b1020', grassB: '#0f162b',
      roadA: '#1d2436', roadB: '#232b40',
      rumbleA: '#38e8ff', rumbleB: '#f43f5e',
      laneCol: 'rgba(240, 202, 114, 0.72)',
      propKey: 'neon_pylon',
      skylineStyle: 'city'
    },
    coastal: {
      name: 'ריביירה שקיעה',
      skyTop: '#1b1132', skyMid: '#7c2d50', skyHor: '#f59e0b',
      grassA: '#166534', grassB: '#15803d',
      roadA: '#292e3b', roadB: '#313746',
      rumbleA: '#ef4444', rumbleB: '#f8fafc',
      laneCol: 'rgba(255, 255, 255, 0.78)',
      propKey: 'palm_tree',
      skylineStyle: 'coast'
    },
    alpine: {
      name: 'פסגת האלפים',
      skyTop: '#1d4ed8', skyMid: '#38bdf8', skyHor: '#dbeafe',
      grassA: '#15803d', grassB: '#16a34a',
      roadA: '#2c3340', roadB: '#353d4c',
      rumbleA: '#dc2626', rumbleB: '#ffffff',
      laneCol: 'rgba(255, 255, 255, 0.85)',
      propKey: 'pine_tree',
      skylineStyle: 'alpine'
    }
  };

  function buildTrackSegments(trackKey) {
    const segs = [];
    const addRoad = (enter, hold, leave, curve, hill) => {
      const startY = segs.length > 0 ? segs[segs.length - 1].p2.world.y : 0;
      const endY = startY + hill * SEG_LEN;
      const total = enter + hold + leave;
      for (let i = 0; i < total; i++) {
        let c = 0;
        if (i < enter) c = curve * (i / Math.max(1, enter));
        else if (i < enter + hold) c = curve;
        else c = curve * (1 - (i - enter - hold) / Math.max(1, leave));

        const t = i / Math.max(1, total);
        const y1 = startY + (endY - startY) * (0.5 - 0.5 * Math.cos(t * Math.PI));
        const t2 = (i + 1) / Math.max(1, total);
        const y2 = startY + (endY - startY) * (0.5 - 0.5 * Math.cos(t2 * Math.PI));

        const idx = segs.length;
        segs.push({
          index: idx,
          p1: { world: { y: y1, z: idx * SEG_LEN }, screen: {} },
          p2: { world: { y: y2, z: (idx + 1) * SEG_LEN }, screen: {} },
          curve: c,
          sprites: [],
          cars: []
        });
      }
    };

    if (trackKey === 'neon') {
      addRoad(18, 22, 18,  0.0,  0);
      addRoad(20, 38, 20,  2.8,  10);
      addRoad(18, 26, 18, -3.4, -12);
      addRoad(15, 22, 15,  0.0,  14);
      addRoad(22, 42, 22,  4.2, -10);
      addRoad(18, 30, 18, -2.6,  8);
      addRoad(20, 26, 20,  0.0, -10);
    } else if (trackKey === 'coastal') {
      addRoad(16, 20, 16,  0.0,  0);
      addRoad(22, 34, 22, -3.2,  18);
      addRoad(18, 28, 18,  4.0, -22);
      addRoad(20, 36, 20, -4.4,  14);
      addRoad(16, 24, 16,  2.4, -12);
      addRoad(18, 26, 18,  0.0,  2);
    } else {
      addRoad(18, 26, 18,  0.0,  0);
      addRoad(20, 30, 20,  2.2,  26);
      addRoad(18, 32, 18, -3.6, -24);
      addRoad(20, 38, 20,  3.8,  20);
      addRoad(18, 26, 18, -2.4, -22);
      addRoad(18, 24, 18,  0.0,  0);
    }

    // Smoothly close elevation loop back to y = 0 at start/finish line!
    const lastY = segs[segs.length - 1].p2.world.y;
    const smoothN = 45;
    for (let i = 0; i < smoothN; i++) {
      const idx = segs.length - smoothN + i;
      if (idx >= 0) {
        const f = i / smoothN;
        segs[idx].p1.world.y *= (1 - f);
        segs[idx].p2.world.y *= (1 - (i + 1) / smoothN);
      }
    }

    // Populate roadside OmniBeat GP sponsor billboards & themed scenery sprites!
    const propKey = TRACKS[trackKey].propKey;
    for (let i = 8; i < segs.length - 6; i += 5) {
      if (i % 25 === 0) {
        segs[i].sprites.push({ key: 'billboard', offset: -1.48, scale: 1.35 });
      } else if (i % 25 === 15) {
        segs[i].sprites.push({ key: 'billboard', offset: 1.48, scale: 1.35 });
      } else {
        segs[i].sprites.push({ key: propKey, offset: -1.38 - (i % 3) * 0.25, scale: 1.05 });
        segs[i].sprites.push({ key: propKey, offset:  1.38 + ((i + 1) % 3) * 0.25, scale: 1.05 });
      }
    }
    return segs;
  }

  // --------------------------------------------------------------------------
  // 2. DOM REFERENCES
  // --------------------------------------------------------------------------
  const canvas = document.getElementById('roadCanvas');
  const ctx = canvas.getContext('2d');
  const dom = {
    roadStage: document.getElementById('roadStage'),
    stageToast: document.getElementById('stageToast'),
    topSub: document.getElementById('topSub'),
    btnPause: document.getElementById('btnPause'),
    pauseSvg: document.getElementById('pauseSvg'),
    btnSound: document.getElementById('btnSound'),
    soundSvg: document.getElementById('soundSvg'),
    btnMenu: document.getElementById('btnMenu'),
    posVal: document.getElementById('posVal'),
    lapVal: document.getElementById('lapVal'),
    kmhVal: document.getElementById('kmhVal'),
    gearVal: document.getElementById('gearVal'),
    timeVal: document.getElementById('timeVal'),
    slipVal: document.getElementById('slipVal'),
    lapFill: document.getElementById('lapFill'),
    nitroFill: document.getElementById('nitroFill'),
    btnSteerLeft: document.getElementById('btnSteerLeft'),
    btnSteerRight: document.getElementById('btnSteerRight'),
    btnBrake: document.getElementById('btnBrake'),
    btnNitro: document.getElementById('btnNitro'),
    setupModal: document.getElementById('setupModal'),
    btnCloseSetup: document.getElementById('btnCloseSetup'),
    diffChoices: document.getElementById('diffChoices'),
    trackChoices: document.getElementById('trackChoices'),
    statWins: document.getElementById('statWins'),
    statPodiums: document.getElementById('statPodiums'),
    statTopKmh: document.getElementById('statTopKmh'),
    btnPlayNow: document.getElementById('btnPlayNow'),
    endModal: document.getElementById('endModal'),
    endTitle: document.getElementById('endTitle'),
    endSub: document.getElementById('endSub'),
    endPosBig: document.getElementById('endPosBig'),
    endTimeBig: document.getElementById('endTimeBig'),
    endMaxKmh: document.getElementById('endMaxKmh'),
    endOvertakes: document.getElementById('endOvertakes'),
    endBestLap: document.getElementById('endBestLap'),
    btnRematch: document.getElementById('btnRematch'),
    btnEndMenu: document.getElementById('btnEndMenu')
  };

  // --------------------------------------------------------------------------
  // 3. 3D SPRITE LOADER
  // --------------------------------------------------------------------------
  const SPRITES = {};
  const SPRITE_LIST = [
    ['car_p0', 'sprites/car_player_0.png'],
    ['car_pl', 'sprites/car_player_l.png'],
    ['car_pr', 'sprites/car_player_r.png'],
    ['car_pn', 'sprites/car_player_nitro.png'],
    ['rival_red', 'sprites/car_rival_red.png'],
    ['rival_gold', 'sprites/car_rival_gold.png'],
    ['rival_purple', 'sprites/car_rival_purple.png'],
    ['billboard', 'sprites/billboard_omnibeat.png'],
    ['palm_tree', 'sprites/palm_tree.png'],
    ['pine_tree', 'sprites/pine_tree.png'],
    ['neon_pylon', 'sprites/neon_pylon.png']
  ];
  for (const [k, src] of SPRITE_LIST) {
    const im = new Image();
    im.src = src;
    SPRITES[k] = im;
  }
  function spriteReady(k) {
    const im = SPRITES[k];
    return im && im.complete && im.naturalWidth > 0;
  }

  // --------------------------------------------------------------------------
  // 4. STREAMED EXTERNAL + OFFLINE MOTORSPORT AUDIO ENGINE (sounds.json + RPM Synth)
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
      this.engineOsc = null;
      this.engineGain = null;
      this.lastScreechMs = 0;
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
      else if (this.manifest && Object.keys(this.buffers).length === 0) this.loadAllFromManifest(this.manifest);
      this.startEngineHum();
    }
    startEngineHum() {
      if (this.engineOsc || !this.ctx) return;
      try {
        const osc = this.ctx.createOscillator();
        const flt = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.value = 64;
        flt.type = 'lowpass';
        flt.frequency.value = 260;
        gain.gain.value = 0.0001;
        osc.connect(flt); flt.connect(gain); gain.connect(this.ctx.destination);
        osc.start();
        this.engineOsc = osc;
        this.engineFilter = flt;
        this.engineGain = gain;
      } catch (_) {}
    }
    updateEngineRpm(speedFrac, nitroOn, active) {
      if (!this.engineOsc || !this.engineGain || !this.ctx) return;
      const t = this.ctx.currentTime;
      if (this.muted || !active) {
        this.engineGain.gain.setTargetAtTime(0.0001, t, 0.08);
        return;
      }
      // Realistic 6-speed gearbox sawtooth RPM pitch modulation!
      const gearFrac = (speedFrac * 5.2) % 1.0;
      const baseHz = 56 + speedFrac * 125 + gearFrac * 38 + (nitroOn ? 46 : 0);
      this.engineOsc.frequency.setTargetAtTime(baseHz, t, 0.05);
      this.engineFilter.frequency.setTargetAtTime(220 + speedFrac * 680 + (nitroOn ? 420 : 0), t, 0.06);
      this.engineGain.gain.setTargetAtTime(0.025 + speedFrac * 0.048 + (nitroOn ? 0.022 : 0), t, 0.06);
    }
    preloadManifest() {
      if (this.loadingStarted) return;
      this.loadingStarted = true;
      fetch('sounds.json?v=1.0')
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
            const ctx = this.ensureContext();
            if (!ctx) break;
            const buf = await new Promise((resolve, reject) => {
              const p = ctx.decodeAudioData(ab.slice(0), resolve, reject);
              if (p && typeof p.then === 'function') p.then(resolve, reject);
            });
            const offset = this.detectAttackOffset(buf);
            const maxDur = cfg.maxDur || Math.min(2.0, buf.duration);
            this.buffers[key] = {
              buffer: buf,
              offset,
              dur: Math.min(maxDur, Math.max(0.06, buf.duration - offset)),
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
    detectAttackOffset(buf) {
      try {
        const ch = buf.getChannelData(0);
        const sr = buf.sampleRate || 44100;
        const limit = Math.min(ch.length, Math.floor(sr * 0.45));
        for (let i = 0; i < limit; i += 4) {
          if (Math.abs(ch[i]) > 0.025) return Math.max(0, (i - Math.floor(sr * 0.002)) / sr);
        }
      } catch (_) {}
      return 0;
    }
    playSample(key, vol = 0.85, rate = 1.0, panX = 0) {
      const entry = this.buffers[key];
      if (entry && this.ctx) {
        try {
          const t = this.ctx.currentTime;
          const src = this.ctx.createBufferSource();
          src.buffer = entry.buffer;
          src.playbackRate.setValueAtTime(Math.max(0.65, Math.min(1.80, rate)), t);
          const g = this.ctx.createGain();
          const finalVol = Math.min(1.2, Math.max(0.05, vol * entry.gain));
          const playDur = entry.dur / Math.max(0.65, rate);
          g.gain.setValueAtTime(finalVol, t);
          if (playDur > 0.05) {
            g.gain.setValueAtTime(finalVol, t + Math.max(0.01, playDur - 0.03));
            g.gain.exponentialRampToValueAtTime(0.001, t + playDur);
          }
          if (typeof this.ctx.createStereoPanner === 'function') {
            const p = this.ctx.createStereoPanner();
            p.pan.setValueAtTime(Math.max(-0.85, Math.min(0.85, panX)), t);
            src.connect(g); g.connect(p); p.connect(this.ctx.destination);
          } else {
            src.connect(g); g.connect(this.ctx.destination);
          }
          src.start(t, entry.offset, entry.dur + 0.01);
          return true;
        } catch (_) {}
      }
      const fb = this.htmlFallback[key];
      if (fb) {
        try {
          const a = new Audio(fb);
          a.volume = Math.min(1, Math.max(0.05, vol * 0.82));
          a.playbackRate = Math.max(0.7, Math.min(1.4, rate));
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
    playNitro() {
      if (this.muted) return;
      this.unlock();
      this.vibrate(24);
      this.playSample('nitro', 0.90, 1.08, 0);
    }
    playCrash(panX = 0) {
      if (this.muted) return;
      this.unlock();
      this.vibrate(34);
      this.playSample('crash', 0.94, 0.96, panX);
    }
    playScreech(panX = 0) {
      const now = performance.now();
      if (now - this.lastScreechMs < 460 || this.muted) return;
      this.lastScreechMs = now;
      this.playSample('screech', 0.52, 1.05, panX);
    }
    playCountdown(isGo) {
      if (this.muted) return;
      this.unlock();
      if (isGo) {
        this.vibrate(26);
        this.playSample('engine', 0.85, 1.15, 0);
        this.playSample('beep', 0.90, 1.48, 0);
      } else {
        this.playSample('beep', 0.72, 0.96, 0);
      }
    }
    playLap(isFinish) {
      if (this.muted) return;
      this.unlock();
      this.vibrate(isFinish ? 45 : 22);
      this.playSample('lap', 0.92, 1.0, 0);
      if (isFinish) setTimeout(() => this.playSample('cheer', 0.68, 1.0, 0), 220);
    }
  }
  const sound = new SoundEngine();

  // --------------------------------------------------------------------------
  // 5. FOUR SEPARATE DEDICATED RACING AI ENGINES (Novice / Tactical / Master / Grandmaster)
  //    Each engine computes rival target lane X & target speed dynamically every frame!
  // --------------------------------------------------------------------------
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

  // ENGINE 1: NOVICE RACER AI (ELO 850) — Steady slow pace, predictable middle lanes
  class NoviceRacerAI {
    constructor() {
      this.id = 'novice';
      this.name = 'נהגי AI מתחיל';
      this.elo = 'ELO 850';
      this.scoreMult = 1.0;
    }
    updateRival(dt, car, seg, playerZ, playerX, trackLen) {
      const baseSpeed = 8050 + car.tier * 280;
      const targetSpd = baseSpeed * (1 - Math.min(0.18, Math.abs(seg.curve) * 0.04));
      car.speed += (targetSpd - car.speed) * Math.min(1, dt * 3.0);
      car.offset += (car.homeLane - car.offset) * Math.min(1, dt * 1.4);
    }
  }

  // ENGINE 2: TACTICAL RACER AI (ELO 1450) — Holds racing line, smooth cornering, avoids player bumps
  class TacticalRacerAI {
    constructor() {
      this.id = 'tactical';
      this.name = 'נהגי AI טקטיקן';
      this.elo = 'ELO 1450';
      this.scoreMult = 1.4;
    }
    updateRival(dt, car, seg, playerZ, playerX, trackLen) {
      const baseSpeed = 9350 + car.tier * 330;
      const apexLane = clamp(-Math.sign(seg.curve) * Math.min(0.55, Math.abs(seg.curve) * 0.14), -0.62, 0.62);
      const targetLane = Math.abs(seg.curve) > 1.2 ? apexLane : car.homeLane;
      const targetSpd = baseSpeed * (1 - Math.min(0.14, Math.abs(seg.curve) * 0.025));
      car.speed += (targetSpd - car.speed) * Math.min(1, dt * 3.5);
      car.offset += (targetLane - car.offset) * Math.min(1, dt * 2.2);
    }
  }

  // ENGINE 3: MASTER GT AI (ELO 2050) — Aggressive apex diving, slipstream blocking & corner bursts
  class MasterRacerAI {
    constructor() {
      this.id = 'master';
      this.name = 'נהגי AI אמן GT';
      this.elo = 'ELO 2050';
      this.scoreMult = 2.0;
    }
    updateRival(dt, car, seg, playerZ, playerX, trackLen) {
      const baseSpeed = 10450 + car.tier * 360;
      const dz = car.totalZ - playerZ;
      // Defensive blocking if player is closing in fast right behind!
      let desiredLane = Math.abs(seg.curve) > 0.8
        ? clamp(-Math.sign(seg.curve) * 0.68, -0.72, 0.72)
        : car.homeLane;
      if (dz > 600 && dz < 3600 && Math.abs(seg.curve) < 1.5) {
        desiredLane = clamp(playerX, -0.68, 0.68);
      }
      // Subtle rubberband competitiveness when slightly behind
      const catchBoost = dz < -2500 ? 650 : 0;
      const targetSpd = (baseSpeed + catchBoost) * (1 - Math.min(0.08, Math.abs(seg.curve) * 0.015));
      car.speed += (targetSpd - car.speed) * Math.min(1, dt * 4.2);
      car.offset += (desiredLane - car.offset) * Math.min(1, dt * 3.0);
    }
  }

  // ENGINE 4: GRANDMASTER F1 AI (ELO 2550) — Optimal apex line, straight-line nitro bursts & relentless pace!
  class GrandmasterRacerAI {
    constructor() {
      this.id = 'grandmaster';
      this.name = 'אגדות F1 AI';
      this.elo = 'ELO 2550';
      this.scoreMult = 3.0;
    }
    updateRival(dt, car, seg, playerZ, playerX, trackLen) {
      const baseSpeed = 11300 + car.tier * 390;
      const dz = car.totalZ - playerZ;
      const onStraight = Math.abs(seg.curve) < 0.7;
      // Periodic straight-line AI nitro surges!
      car.aiNitroTimer = (car.aiNitroTimer || 0) - dt;
      if (onStraight && car.aiNitroTimer <= 0 && dz < 4500 && dz > -8000) {
        car.aiNitroBurst = 1.35;
        car.aiNitroTimer = 6.5 + Math.random() * 4.0;
      }
      const burstBonus = (car.aiNitroBurst || 0) > 0 ? 1150 : 0;
      if (car.aiNitroBurst > 0) car.aiNitroBurst -= dt;

      let desiredLane = !onStraight
        ? clamp(-Math.sign(seg.curve) * 0.72, -0.76, 0.76)
        : car.homeLane;
      if (onStraight && dz > 500 && dz < 4200) {
        // Active defensive line against player slipstream
        desiredLane = clamp(playerX * 0.92, -0.72, 0.72);
      }
      const catchBoost = dz < -1800 ? 950 : 0;
      const targetSpd = (baseSpeed + burstBonus + catchBoost) * (1 - Math.min(0.05, Math.abs(seg.curve) * 0.01));
      car.speed += (targetSpd - car.speed) * Math.min(1, dt * 5.0);
      car.offset += (desiredLane - car.offset) * Math.min(1, dt * 3.8);
    }
  }

  const AI_ENGINES = {
    novice: new NoviceRacerAI(),
    tactical: new TacticalRacerAI(),
    master: new MasterRacerAI(),
    grandmaster: new GrandmasterRacerAI()
  };

  // --------------------------------------------------------------------------
  // 6. GAME STATE & PERSISTENT STATS
  // --------------------------------------------------------------------------
  const STATS_KEY = 'omnibeat_apex_gp_3d_stats_v1';
  function loadStats() {
    try {
      const s = JSON.parse(localStorage.getItem(STATS_KEY) || '{}');
      return { wins: s.wins || 0, podiums: s.podiums || 0, topKmh: s.topKmh || 0 };
    } catch (_) {
      return { wins: 0, podiums: 0, topKmh: 0 };
    }
  }
  function saveStats(st) {
    try { localStorage.setItem(STATS_KEY, JSON.stringify(st)); } catch (_) {}
  }

  const state = {
    diff: 'tactical',    // 'novice' | 'tactical' | 'master' | 'grandmaster'
    trackKey: 'neon',    // 'neon' | 'coastal' | 'alpine'
    segments: buildTrackSegments('neon'),
    trackLen: 0,

    paused: true,
    raceFinished: false,
    countdown: 3.2,
    lastCountdownInt: 4,

    // Player car state
    playerX: 0,          // [-1, +1] road width (-1 left curb, +1 right curb)
    totalZ: 0,           // Continuous cumulative distance across all 3 laps!
    speed: 0,            // Internal world units/sec (12000 ≈ 300 km/h)
    maxSpeed: 12200,
    nitro: 100,          // 0..100
    nitroActive: false,
    slipstreaming: false,

    // Match metrics
    lap: 1,
    raceTime: 0,
    lapStartTime: 0,
    bestLapTime: Infinity,
    maxKmhMatch: 0,
    overtakes: 0,
    prevPosition: 6,
    position: 6,

    // Controls
    input: { left: false, right: false, brake: false, nitro: false },
    rivals: [],
    skyOffset: 0,
    shake: 0,
    sparks: [],
    toastTimer: null,
    stats: loadStats()
  };

  function getActiveAI() {
    return AI_ENGINES[state.diff] || AI_ENGINES.tactical;
  }

  function fmtTime(sec) {
    if (!isFinite(sec) || sec <= 0) return '0:00.0';
    const m = Math.floor(sec / 60);
    const s = (sec % 60).toFixed(1).padStart(4, '0');
    return `${m}:${s}`;
  }

  function showToast(msg, kind = '', ms = 1200) {
    dom.stageToast.textContent = msg;
    dom.stageToast.className = 'stage-toast show' + (kind ? ' ' + kind : '');
    if (state.toastTimer) clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => dom.stageToast.classList.remove('show'), ms);
  }

  function spawnRivals() {
    const keys = ['rival_red', 'rival_gold', 'rival_purple', 'rival_red', 'rival_gold'];
    const lanes = [-0.52, 0.52, -0.35, 0.35, 0.0];
    state.rivals = [];
    for (let i = 0; i < 5; i++) {
      state.rivals.push({
        id: i,
        key: keys[i],
        tier: i, // 0..4 speed spread so pack stretches naturally!
        homeLane: lanes[i],
        offset: lanes[i],
        totalZ: 1400 + i * 1650,
        speed: 0,
        aiNitroTimer: 4 + i * 1.5,
        aiNitroBurst: 0
      });
    }
  }

  function startNewRace() {
    state.segments = buildTrackSegments(state.trackKey);
    state.trackLen = state.segments.length * SEG_LEN;
    state.paused = false;
    state.raceFinished = false;
    state.countdown = 3.2;
    state.lastCountdownInt = 4;

    state.playerX = 0;
    state.totalZ = 0;
    state.speed = 0;
    state.nitro = 100;
    state.nitroActive = false;
    state.slipstreaming = false;

    state.lap = 1;
    state.raceTime = 0;
    state.lapStartTime = 0;
    state.bestLapTime = Infinity;
    state.maxKmhMatch = 0;
    state.overtakes = 0;
    state.prevPosition = 6;
    state.position = 6;
    state.skyOffset = 0;
    state.shake = 0;
    state.sparks = [];

    spawnRivals();
    dom.endModal.classList.add('hidden');
    syncUI();
  }

  // --------------------------------------------------------------------------
  // 7. CANVAS SIZING & PSEUDO-3D PROJECTION HELPERS
  // --------------------------------------------------------------------------
  let CW = 360, CH = 480, DPR = 1;
  function resizeCanvas() {
    const rect = dom.roadStage.getBoundingClientRect();
    CW = Math.max(240, rect.width);
    CH = Math.max(240, rect.height);
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(CW * DPR);
    canvas.height = Math.round(CH * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();

  function findSegment(z) {
    const len = state.segments.length;
    const idx = ((Math.floor(z / SEG_LEN) % len) + len) % len;
    return state.segments[idx];
  }

  function projectPoint(p, camX, camY, camZ, camDepth, width, height) {
    const dz = Math.max(10, p.world.z - camZ);
    const scale = camDepth / dz;
    p.screen.scale = scale;
    p.screen.x = Math.round(width * 0.5 + scale * (p.world.x - camX) * width * 0.5);
    p.screen.y = Math.round(height * 0.44 - scale * (p.world.y - camY) * height * 0.5);
    p.screen.w = Math.round(scale * ROAD_W * width * 0.5);
  }

  // --------------------------------------------------------------------------
  // 8. RACE PHYSICS, SLIPSTREAM, NITRO, COLLISIONS & AI PACK UPDATE
  // --------------------------------------------------------------------------
  function stepRace(dt) {
    state.shake = Math.max(0, state.shake - dt * 3.8);
    for (let i = state.sparks.length - 1; i >= 0; i--) {
      const sp = state.sparks[i];
      sp.age += dt;
      if (sp.age >= sp.maxAge) { state.sparks.splice(i, 1); continue; }
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vy += 420 * dt;
    }

    if (state.paused || state.raceFinished) {
      sound.updateEngineRpm(0, false, false);
      return;
    }

    // Starting Lights 3-2-1-GO!
    if (state.countdown > 0) {
      state.countdown -= dt;
      const curInt = Math.ceil(state.countdown);
      if (curInt < state.lastCountdownInt && curInt >= 1) {
        state.lastCountdownInt = curInt;
        sound.playCountdown(false);
        showToast(`${curInt}...`, 'gold', 700);
      }
      if (state.countdown <= 0) {
        state.countdown = 0;
        sound.playCountdown(true);
        showToast('זינוק! GO!', '', 900);
      }
      sound.updateEngineRpm(0.18, false, true);
      return;
    }

    state.raceTime += dt;
    const playerSeg = findSegment(state.totalZ);

    // 1. Nitro activation & Auto-Throttle + Brake physics!
    const wantNitro = state.input.nitro && state.nitro > 4 && !state.input.brake;
    if (wantNitro && !state.nitroActive) {
      sound.playNitro();
    }
    state.nitroActive = wantNitro;
    if (state.nitroActive) {
      state.nitro = Math.max(0, state.nitro - dt * 34);
    } else {
      state.nitro = Math.min(100, state.nitro + dt * (state.slipstreaming ? 22 : 5.5));
    }

    const offRoad = Math.abs(state.playerX) > 1.04;
    const topSpd = (state.nitroActive ? state.maxSpeed * 1.24 : state.maxSpeed) * (offRoad ? 0.56 : 1.0);

    if (state.input.brake) {
      state.speed = Math.max(2200, state.speed - 9800 * dt);
      if (state.speed > 5500) sound.playScreech(clamp(state.playerX, -0.8, 0.8));
    } else {
      const accel = state.nitroActive ? 8600 : (offRoad ? 2400 : 4800);
      if (state.speed < topSpd) {
        state.speed = Math.min(topSpd, state.speed + accel * dt);
      } else {
        state.speed = Math.max(topSpd, state.speed - 4200 * dt);
      }
    }

    // 2. Responsive Steering + Realistic Centrifugal Corner Pull!
    const speedRatio = clamp(state.speed / state.maxSpeed, 0, 1.3);
    const steerRate = 2.05 * Math.max(0.35, speedRatio);
    if (state.input.left) state.playerX -= steerRate * dt;
    if (state.input.right) state.playerX += steerRate * dt;

    // Centrifugal outward drift force on tight curves!
    state.playerX -= (playerSeg.curve * 0.34 * speedRatio * speedRatio) * dt;
    state.playerX = clamp(state.playerX, -1.68, 1.68);
    if (Math.abs(playerSeg.curve) > 2.4 && speedRatio > 0.78 && (state.input.left || state.input.right)) {
      sound.playScreech(clamp(state.playerX, -0.8, 0.8));
    }

    // Parallax sky rotation during corners
    state.skyOffset = (state.skyOffset + playerSeg.curve * speedRatio * dt * 28) % CW;

    // Advance player Z & check Lap Completion!
    const prevLap = Math.floor(state.totalZ / state.trackLen) + 1;
    state.totalZ += state.speed * dt;
    const newLap = Math.floor(state.totalZ / state.trackLen) + 1;

    const kmh = Math.round((state.speed / state.maxSpeed) * 292);
    if (kmh > state.maxKmhMatch) state.maxKmhMatch = kmh;

    if (newLap > prevLap) {
      const lapDur = state.raceTime - state.lapStartTime;
      if (lapDur < state.bestLapTime) state.bestLapTime = lapDur;
      state.lapStartTime = state.raceTime;

      if (newLap > TOTAL_LAPS) {
        state.lap = TOTAL_LAPS;
        state.raceFinished = true;
        sound.playLap(true);
        sound.updateEngineRpm(0, false, false);
        syncUI();
        setTimeout(() => finishRace(), 680);
        return;
      } else {
        state.lap = newLap;
        sound.playLap(false);
        showToast(newLap === TOTAL_LAPS ? 'הקפה אחרונה! FINAL LAP!' : `הקפה ${newLap} מתוך ${TOTAL_LAPS}`, 'gold', 1350);
      }
    }

    // 3. Update All 5 Rival AI Cars + Check Slipstream Drafting & Collisions!
    const ai = getActiveAI();
    state.slipstreaming = false;
    let aheadCount = 0;

    for (const car of state.rivals) {
      const cSeg = findSegment(car.totalZ);
      ai.updateRival(dt, car, cSeg, state.totalZ, state.playerX, state.trackLen);
      car.totalZ += car.speed * dt;

      if (car.totalZ > state.totalZ) aheadCount++;

      const dz = car.totalZ - state.totalZ;
      const dx = Math.abs(car.offset - state.playerX);

      // Slipstream Drafting behind a rival car -> Extra speed + Rapid Nitro Recharge!
      if (dz > 280 && dz < 2300 && dx < 0.26 && state.speed > 6500) {
        state.slipstreaming = true;
        state.speed = Math.min(state.maxSpeed * 1.15, state.speed + 1600 * dt);
      }

      // Bump Collision Check!
      if (Math.abs(dz) < 250 && dx < 0.34) {
        const pushSign = state.playerX >= car.offset ? 1 : -1;
        state.playerX = clamp(state.playerX + pushSign * 0.20, -1.55, 1.55);
        car.offset = clamp(car.offset - pushSign * 0.14, -0.82, 0.82);
        state.speed = Math.max(3600, state.speed * 0.78);
        state.shake = 0.65;
        sound.playCrash(clamp(state.playerX, -0.8, 0.8));
        for (let k = 0; k < 14; k++) {
          state.sparks.push({
            x: CW * 0.5 + (car.offset - state.playerX) * 80,
            y: CH * 0.78,
            vx: (Math.random() - 0.5) * 320,
            vy: -120 - Math.random() * 220,
            color: k % 2 === 0 ? '#f0ca72' : '#38e8ff',
            age: 0, maxAge: 0.36
          });
        }
      }
    }

    state.position = aheadCount + 1;
    if (state.position < state.prevPosition) {
      state.overtakes += (state.prevPosition - state.position);
      showToast(`עקיפה! מקום #${state.position}`, '', 850);
    }
    state.prevPosition = state.position;

    sound.updateEngineRpm(clamp(state.speed / (state.maxSpeed * 1.2), 0, 1), state.nitroActive, true);
  }

  function finishRace() {
    const pos = state.position;
    const ai = getActiveAI();
    const won = pos === 1;
    const podium = pos <= 3;

    if (won) state.stats.wins++;
    if (podium) state.stats.podiums++;
    if (state.maxKmhMatch > state.stats.topKmh) state.stats.topKmh = state.maxKmhMatch;
    saveStats(state.stats);

    const bridgeScore = Math.round(((7 - pos) * 280 + state.overtakes * 65 + state.maxKmhMatch * 2) * ai.scoreMult);
    try {
      if (window.OmniBeatGameBridge && typeof window.OmniBeatGameBridge.saveBestScore === 'function') {
        window.OmniBeatGameBridge.saveBestScore(bridgeScore);
      }
    } catch (_) {}

    dom.endTitle.textContent = won
      ? 'מקום ראשון על הפודיום!'
      : (podium ? `פודיום מרשים — מקום #${pos}!` : `סיימת במקום #${pos}`);
    dom.endSub.textContent = `${TRACKS[state.trackKey].name} • מול ${ai.name} (${ai.elo})`;
    dom.endPosBig.textContent = `#${pos}`;
    dom.endTimeBig.textContent = fmtTime(state.raceTime);
    dom.endMaxKmh.textContent = state.maxKmhMatch;
    dom.endOvertakes.textContent = state.overtakes;
    dom.endBestLap.textContent = isFinite(state.bestLapTime) ? fmtTime(state.bestLapTime) : fmtTime(state.raceTime);
    dom.endModal.classList.remove('hidden');
    syncStatsModal();
  }

  // --------------------------------------------------------------------------
  // 9. UI TELEMETRY SYNC
  // --------------------------------------------------------------------------
  function syncStatsModal() {
    dom.statWins.textContent = state.stats.wins;
    dom.statPodiums.textContent = state.stats.podiums;
    dom.statTopKmh.textContent = state.stats.topKmh;
  }

  function syncUI() {
    const ai = getActiveAI();
    const tr = TRACKS[state.trackKey] || TRACKS.neon;
    const kmh = Math.round((state.speed / state.maxSpeed) * 292);
    const gear = kmh < 5 ? 'N' : String(clamp(Math.ceil(kmh / 54), 1, 6));

    dom.topSub.textContent = `מול ${ai.name} (${ai.elo}) • ${tr.name}`;
    dom.posVal.textContent = `${state.position} / 6`;
    dom.lapVal.textContent = `הקפה ${state.lap} / ${TOTAL_LAPS}`;
    dom.kmhVal.textContent = `${kmh} קמ"ש`;
    dom.gearVal.textContent = state.nitroActive ? 'NITRO BOOST' : `הילוך ${gear}`;
    dom.timeVal.textContent = fmtTime(state.raceTime);
    dom.slipVal.textContent = state.slipstreaming
      ? 'סליפסטרים +ניטרו!'
      : (Math.abs(state.playerX) > 1.04 ? 'שוליים — חזור לכביש' : `עקיפות: ${state.overtakes}`);

    const lapFrac = ((state.totalZ % state.trackLen) / Math.max(1, state.trackLen)) * 100;
    dom.lapFill.style.width = clamp(lapFrac, 0, 100) + '%';
    dom.nitroFill.style.width = clamp(state.nitro, 0, 100) + '%';

    dom.pauseSvg.innerHTML = state.paused
      ? '<polygon points="6 4 20 12 6 20 6 4" fill="currentColor" stroke="none"/>'
      : '<rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/>';
  }

  // --------------------------------------------------------------------------
  // 10. PSEUDO-3D CURVED & HILLY HIGHWAY RENDERER (60 FPS)
  // --------------------------------------------------------------------------
  function drawTrapezoid(x1, y1, w1, x2, y2, w2, col) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(x1 - w1, y1);
    ctx.lineTo(x2 - w2, y2);
    ctx.lineTo(x2 + w2, y2);
    ctx.lineTo(x1 + w1, y1);
    ctx.closePath();
    ctx.fill();
  }

  function renderHighway() {
    ctx.clearRect(0, 0, CW, CH);
    ctx.save();

    if (state.shake > 0.01) {
      const m = state.shake * 8;
      ctx.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m);
    }

    const tr = TRACKS[state.trackKey] || TRACKS.neon;
    const horY = Math.round(CH * 0.44);

    // 1. Dynamic Sky Gradient + Parallax Skyline Backdrop
    const sky = ctx.createLinearGradient(0, 0, 0, horY + 12);
    sky.addColorStop(0, tr.skyTop);
    sky.addColorStop(0.62, tr.skyMid);
    sky.addColorStop(1, tr.skyHor);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, CW, horY + 24);

    // Parallax Horizon Skyline (City / Sunset Sea / Alpine Peaks)
    const skyShift = -((state.skyOffset % CW) + CW) % CW;
    if (tr.skylineStyle === 'city') {
      for (let rep = -1; rep <= 1; rep++) {
        for (let bx = 0; bx < CW; bx += 26) {
          const bh = 22 + ((bx * 37) % 64);
          const x = bx + skyShift + rep * CW;
          ctx.fillStyle = '#0d1328';
          ctx.fillRect(x, horY - bh, 22, bh + 4);
          ctx.strokeStyle = 'rgba(56, 232, 255, 0.28)';
          ctx.lineWidth = 1;
          ctx.strokeRect(x, horY - bh, 22, bh);
        }
      }
    } else if (tr.skylineStyle === 'coast') {
      // Glowing Sunset Sun Disc
      ctx.fillStyle = 'rgba(253, 224, 71, 0.85)';
      ctx.beginPath();
      ctx.arc(CW * 0.5 + skyShift * 0.15, horY - 26, 36, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1e3a5f';
      ctx.fillRect(0, horY - 12, CW, 16);
    } else {
      // Snow-capped Alpine Peaks
      for (let rep = -1; rep <= 1; rep++) {
        for (let px = 0; px < CW; px += 95) {
          const x = px + skyShift + rep * CW;
          const ph = 48 + ((px * 13) % 44);
          ctx.fillStyle = '#334155';
          ctx.beginPath();
          ctx.moveTo(x - 58, horY + 4);
          ctx.lineTo(x, horY - ph);
          ctx.lineTo(x + 58, horY + 4);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#f8fafc';
          ctx.beginPath();
          ctx.moveTo(x - 18, horY - ph + 20);
          ctx.lineTo(x, horY - ph);
          ctx.lineTo(x + 18, horY - ph + 20);
          ctx.closePath();
          ctx.fill();
        }
      }
    }

    // 2. Ground Fill beneath horizon
    ctx.fillStyle = tr.grassA;
    ctx.fillRect(0, horY, CW, CH - horY);

    // 3. Project Road Segments Front-to-Back (with dynamic FOV widen on Nitro!)
    const segs = state.segments;
    const totalSegs = segs.length;
    const lapZ = ((state.totalZ % state.trackLen) + state.trackLen) % state.trackLen;
    const baseSeg = findSegment(lapZ);
    const baseIdx = baseSeg.index;
    const basePct = (lapZ % SEG_LEN) / SEG_LEN;
    const playerY = baseSeg.p1.world.y + (baseSeg.p2.world.y - baseSeg.p1.world.y) * basePct;
    const camDepth = state.nitroActive ? 0.78 : 0.86;

    // Clear per-segment rival lists and attach rivals to their current visual segment!
    for (let n = 0; n < DRAW_DIST; n++) {
      segs[(baseIdx + n) % totalSegs].cars.length = 0;
    }
    for (const car of state.rivals) {
      const relZ = car.totalZ - state.totalZ;
      if (relZ > -SEG_LEN && relZ < DRAW_DIST * SEG_LEN) {
        const cLapZ = ((car.totalZ % state.trackLen) + state.trackLen) % state.trackLen;
        findSegment(cLapZ).cars.push(car);
      }
    }

    let x = 0;
    let dx = -(baseSeg.curve * basePct);
    let maxY = CH;
    const drawnSegs = [];

    for (let n = 0; n < DRAW_DIST; n++) {
      const seg = segs[(baseIdx + n) % totalSegs];
      const looped = seg.index < baseIdx;
      const camZ = lapZ - (looped ? state.trackLen : 0);

      seg.p1.world.x = x;
      seg.p2.world.x = x + dx;
      projectPoint(seg.p1, state.playerX * ROAD_W, playerY + CAMERA_H, camZ, camDepth, CW, CH);
      projectPoint(seg.p2, state.playerX * ROAD_W, playerY + CAMERA_H, camZ, camDepth, CW, CH);

      x += dx;
      dx += seg.curve;

      seg.clipY = maxY;
      if (seg.p1.world.z <= camZ || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxY) {
        continue;
      }

      const alt = Math.floor(seg.index / 3) % 2 === 0;
      const isStartLine = seg.index < 3;
      const y1 = seg.p1.screen.y, y2 = seg.p2.screen.y;
      const x1 = seg.p1.screen.x, x2 = seg.p2.screen.x;
      const w1 = seg.p1.screen.w, w2 = seg.p2.screen.w;

      // Grass strip
      ctx.fillStyle = alt ? tr.grassA : tr.grassB;
      ctx.fillRect(0, y2, CW, y1 - y2 + 1);

      // Red/White (or Neon) Rumble Curbs
      const r1 = w1 * 0.14, r2 = w2 * 0.14;
      const curbCol = isStartLine ? '#ffffff' : (alt ? tr.rumbleA : tr.rumbleB);
      drawTrapezoid(x1 - w1 - r1 * 0.5, y1, r1 * 0.5, x2 - w2 - r2 * 0.5, y2, r2 * 0.5, curbCol);
      drawTrapezoid(x1 + w1 + r1 * 0.5, y1, r1 * 0.5, x2 + w2 + r2 * 0.5, y2, r2 * 0.5, curbCol);

      // Asphalt Highway Deck
      drawTrapezoid(x1, y1, w1, x2, y2, w2, isStartLine ? '#f8fafc' : (alt ? tr.roadA : tr.roadB));

      // Checkered Start/Finish Line Pattern
      if (isStartLine) {
        const checks = 10;
        for (let k = 0; k < checks; k++) {
          if ((k + seg.index) % 2 === 0) {
            const fA = -1 + (k * 2) / checks;
            const fB = -1 + ((k + 1) * 2) / checks;
            const fc = (fA + fB) * 0.5;
            const fw = (fB - fA) * 0.5;
            drawTrapezoid(x1 + w1 * fc, y1, w1 * fw, x2 + w2 * fc, y2, w2 * fw, '#0f172a');
          }
        }
      } else if (alt) {
        // 3-Lane Dashed Highway Lines
        const l1 = Math.max(1, w1 * 0.022), l2 = Math.max(1, w2 * 0.022);
        drawTrapezoid(x1 - w1 * 0.34, y1, l1, x2 - w2 * 0.34, y2, l2, tr.laneCol);
        drawTrapezoid(x1 + w1 * 0.34, y1, l1, x2 + w2 * 0.34, y2, l2, tr.laneCol);
      }

      maxY = y2;
      drawnSegs.push(seg);
    }

    // 4. Painter's Algorithm Back-to-Front: Roadside Sprites + OmniBeat Billboards + Rival Cars!
    for (let i = drawnSegs.length - 1; i >= 0; i--) {
      const seg = drawnSegs[i];
      const sc = seg.p1.screen.scale;
      const sx = seg.p1.screen.x;
      const sy = seg.p1.screen.y;
      const sw = seg.p1.screen.w;

      // Overhead Start/Finish OmniBeat GP Gantry Arch at segment 0!
      if (seg.index === 0 && sw > 18) {
        const postH = sw * 0.92;
        const postW = Math.max(4, sw * 0.07);
        ctx.save();
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(sx - sw - postW, sy - postH, postW, postH);
        ctx.fillRect(sx + sw, sy - postH, postW, postH);
        if (spriteReady('billboard')) {
          ctx.drawImage(SPRITES.billboard, sx - sw * 1.05, sy - postH - sw * 0.34, sw * 2.1, sw * 0.46);
        }
        ctx.restore();
      }

      // Roadside Scenery & OmniBeat Sponsor Billboards
      for (const sp of seg.sprites) {
        if (!spriteReady(sp.key)) continue;
        const im = SPRITES[sp.key];
        const drawW = (im.naturalWidth * sc * 2.4 * sp.scale) * (CW / 360);
        const drawH = (im.naturalHeight * sc * 2.4 * sp.scale) * (CW / 360);
        if (drawW < 6 || drawH < 6) continue;
        const px = sx + sp.offset * sw - drawW * 0.5;
        const py = sy - drawH;
        const clipH = seg.clipY - py;
        if (clipH <= 0) continue;
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, CW, seg.clipY);
        ctx.clip();
        ctx.drawImage(im, px, py, drawW, drawH);
        ctx.restore();
      }

      // Rival GT Supercars on this segment!
      for (const car of seg.cars) {
        if (!spriteReady(car.key)) continue;
        const im = SPRITES[car.key];
        const drawW = Math.max(12, sw * 0.48);
        const drawH = drawW * (im.naturalHeight / im.naturalWidth);
        const cxCar = sx + car.offset * sw;
        const py = sy - drawH * 0.92;
        if (py >= seg.clipY) continue;
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, CW, seg.clipY);
        ctx.clip();
        ctx.drawImage(im, cxCar - drawW * 0.5, py, drawW, drawH);
        ctx.restore();
      }
    }

    // 5. Speed-Lines Edge Tunnel Effect during NITRO Boost!
    if (state.nitroActive) {
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 232, 255, 0.32)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 12; i++) {
        const ang = (i / 12) * Math.PI * 2 + (state.raceTime * 4) % 1;
        const r0 = Math.min(CW, CH) * 0.30;
        const r1 = Math.max(CW, CH) * 0.72;
        ctx.beginPath();
        ctx.moveTo(CW * 0.5 + Math.cos(ang) * r0, horY + Math.sin(ang) * r0);
        ctx.lineTo(CW * 0.5 + Math.cos(ang) * r1, horY + Math.sin(ang) * r1);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 6. Player 3D GT Supercar Sprite (Dynamic Steering Bank + Suspension Bounce + Nitro Flames!)
    const pKey = state.nitroActive
      ? 'car_pn'
      : (state.input.left ? 'car_pl' : (state.input.right ? 'car_pr' : 'car_p0'));
    if (spriteReady(pKey)) {
      const carW = Math.min(CW * 0.46, CH * 0.38);
      const carH = carW * (144 / 220);
      const bounce = state.speed > 500
        ? Math.sin(state.totalZ * 0.035) * (Math.abs(state.playerX) > 1.04 ? 4.5 : 1.5)
        : 0;
      const carX = CW * 0.5 - carW * 0.5;
      const carY = CH - carH - 12 + bounce;

      // Subtle slipstream wind ribbon around player car when drafting!
      if (state.slipstreaming) {
        ctx.save();
        ctx.strokeStyle = 'rgba(56, 232, 255, 0.58)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(CW * 0.5, carY + carH * 0.45, carW * 0.56, Math.PI * 1.12, Math.PI * 1.88);
        ctx.stroke();
        ctx.restore();
      }
      ctx.drawImage(SPRITES[pKey], carX, carY, carW, carH);
    }

    // 7. Collision Metal Sparks
    for (const sp of state.sparks) {
      const a = 1 - sp.age / sp.maxAge;
      ctx.save();
      ctx.fillStyle = sp.color;
      ctx.globalAlpha = a;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 2.5 + a * 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  // --------------------------------------------------------------------------
  // 11. MULTI-TOUCH STEERING, KEYBOARD & MODAL CONTROLS
  // --------------------------------------------------------------------------
  function bindHoldButton(el, prop) {
    const down = (e) => {
      e.preventDefault();
      sound.unlock();
      state.input[prop] = true;
      el.classList.add('pressed');
    };
    const up = (e) => {
      e.preventDefault();
      state.input[prop] = false;
      el.classList.remove('pressed');
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('pointerleave', up);
  }
  bindHoldButton(dom.btnSteerLeft, 'left');
  bindHoldButton(dom.btnSteerRight, 'right');
  bindHoldButton(dom.btnBrake, 'brake');
  bindHoldButton(dom.btnNitro, 'nitro');

  // Direct canvas touch steering (left half = steer left, right half = steer right!)
  const canvasTouches = new Map();
  function syncCanvasSteer() {
    let l = false, r = false;
    for (const side of canvasTouches.values()) {
      if (side === 'L') l = true;
      if (side === 'R') r = true;
    }
    state.input.left = l || dom.btnSteerLeft.classList.contains('pressed');
    state.input.right = r || dom.btnSteerRight.classList.contains('pressed');
  }
  canvas.addEventListener('pointerdown', (e) => {
    sound.unlock();
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    canvasTouches.set(e.pointerId, x < rect.width * 0.5 ? 'L' : 'R');
    syncCanvasSteer();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!canvasTouches.has(e.pointerId)) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    canvasTouches.set(e.pointerId, x < rect.width * 0.5 ? 'L' : 'R');
    syncCanvasSteer();
  });
  function clearCanvasTouch(e) {
    if (canvasTouches.delete(e.pointerId)) syncCanvasSteer();
  }
  canvas.addEventListener('pointerup', clearCanvasTouch);
  canvas.addEventListener('pointercancel', clearCanvasTouch);

  // Desktop Keyboard support
  window.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') state.input.left = true;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') state.input.right = true;
    if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') state.input.brake = true;
    if (e.key === ' ' || e.key === 'Shift' || e.key === 'ArrowUp') state.input.nitro = true;
  });
  window.addEventListener('keyup', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') state.input.left = false;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') state.input.right = false;
    if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') state.input.brake = false;
    if (e.key === ' ' || e.key === 'Shift' || e.key === 'ArrowUp') state.input.nitro = false;
  });

  // Top Bar Controls
  dom.btnPause.addEventListener('click', () => {
    if (state.raceFinished) return;
    state.paused = !state.paused;
    syncUI();
  });

  dom.btnSound.addEventListener('click', () => {
    sound.muted = !sound.muted;
    dom.soundSvg.innerHTML = sound.muted
      ? '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/>'
      : '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a9.5 9.5 0 0 1 0 14"/>';
  });

  dom.btnMenu.addEventListener('click', () => {
    state.paused = true;
    syncStatsModal();
    syncModalChoices();
    syncUI();
    dom.setupModal.classList.remove('hidden');
  });

  dom.btnCloseSetup.addEventListener('click', () => {
    dom.setupModal.classList.add('hidden');
    state.paused = false;
    syncUI();
  });

  // Setup Modal Selections
  let pendingDiff = state.diff;
  let pendingTrack = state.trackKey;

  function syncModalChoices() {
    pendingDiff = state.diff;
    pendingTrack = state.trackKey;
    dom.diffChoices.querySelectorAll('.choice-card').forEach(b => b.classList.toggle('selected', b.dataset.diff === pendingDiff));
    dom.trackChoices.querySelectorAll('.choice-card').forEach(b => b.classList.toggle('selected', b.dataset.track === pendingTrack));
  }

  dom.diffChoices.addEventListener('click', (e) => {
    const b = e.target.closest('.choice-card');
    if (!b) return;
    pendingDiff = b.dataset.diff;
    dom.diffChoices.querySelectorAll('.choice-card').forEach(el => el.classList.toggle('selected', el === b));
  });

  dom.trackChoices.addEventListener('click', (e) => {
    const b = e.target.closest('.choice-card');
    if (!b) return;
    pendingTrack = b.dataset.track;
    dom.trackChoices.querySelectorAll('.choice-card').forEach(el => el.classList.toggle('selected', el === b));
  });

  dom.btnPlayNow.addEventListener('click', () => {
    sound.unlock();
    state.diff = pendingDiff;
    state.trackKey = pendingTrack;
    dom.setupModal.classList.add('hidden');
    startNewRace();
  });

  dom.btnRematch.addEventListener('click', () => {
    sound.unlock();
    startNewRace();
  });

  dom.btnEndMenu.addEventListener('click', () => {
    dom.endModal.classList.add('hidden');
    syncStatsModal();
    syncModalChoices();
    dom.setupModal.classList.remove('hidden');
  });

  // --------------------------------------------------------------------------
  // 12. BOOT & 60 FPS GAME LOOP
  // --------------------------------------------------------------------------
  state.trackLen = state.segments.length * SEG_LEN;
  spawnRivals();
  syncStatsModal();
  syncModalChoices();
  syncUI();

  let lastTs = performance.now();
  let hudAccum = 0;
  function loop(ts) {
    const dt = Math.min(0.04, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    stepRace(dt);
    renderHighway();
    hudAccum += dt;
    if (hudAccum >= 0.08) {
      hudAccum = 0;
      syncUI();
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
