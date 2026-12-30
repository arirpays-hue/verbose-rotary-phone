/* ============================================================================
 * OmniBeat Bowling Pro 3D v2.0 — 288 True-3D PBR Sprite Frames (64x3 Balls + 96 Pins)
 * Dynamic TV Broadcast Follow-Cam + Real Maple Reflections + Pinsetter Sweep Bar
 * True Rigid-Body 10-Pin Tipping/Wobble & 38ft Oil-Pattern Hook Physics
 * ============================================================================ */
(() => {
  'use strict';

  // --------------------------------------------------------------------------
  // 1. OFFICIAL LANE GEOMETRY & 3 FULL-INTERIOR ALLEY THEMES
  // --------------------------------------------------------------------------
  const LANE = {
    halfW: 0.56,
    gutterOuter: 0.76,
    oilEndZ: 9.2,        // Front 60% oiled skid zone -> Back 40% dry maple hook zone!
    headPinZ: 14.6,      // Tuned perspective distance so 10 pins look crisp & monumental!
    deckEndZ: 16.4,
    ballR: 0.116,
    pinR: 0.064,
    ballMass: 6.8,       // 15 lb pro reactive resin ball
    pinMass: 1.55        // 3.4 lb USBC maple pin
  };

  const BALL_ATLAS = { cols: 8, rows: 8, cell: 112 }; // 64 3D orientations per ball!
  const PIN_ATLAS  = { tilts: 12, dirs: 8, cell: 96 }; // 96 3D falling/tumbling frames!

  const THEMES = {
    maple: {
      name: 'מייפל קלאסי',
      shortName: 'מייפל',
      bgKey: 'bg_maple',
      laneA: '#ce9248',
      laneB: '#ae7632',
      gutterCol: '#111724',
      railGlow: '#38e8ff',
      arrowCol: 'rgba(62, 34, 10, 0.82)',
      texAlpha: 0.34,
      reflAlpha: 0.24
    },
    cosmic: {
      name: 'קוסמי ניאון',
      shortName: 'ניאון',
      bgKey: 'bg_cosmic',
      laneA: '#1e164a',
      laneB: '#140f36',
      gutterCol: '#080618',
      railGlow: '#e879f9',
      arrowCol: 'rgba(56, 232, 255, 0.88)',
      texAlpha: 0.12,
      reflAlpha: 0.30
    },
    royal: {
      name: 'רויאל כהה',
      shortName: 'רויאל',
      bgKey: 'bg_royal',
      laneA: '#543926',
      laneB: '#3c2719',
      gutterCol: '#0b0e18',
      railGlow: '#f0ca72',
      arrowCol: 'rgba(240, 202, 114, 0.82)',
      texAlpha: 0.24,
      reflAlpha: 0.26
    }
  };
  const THEME_KEYS = ['maple', 'cosmic', 'royal'];

  const BALL_SKINS = [
    { key: 'ball_cyan',    name: 'כדור ציאן', icon: 'sprites/icon_ball_cyan.png' },
    { key: 'ball_gold',    name: 'כדור זהב',  icon: 'sprites/icon_ball_gold.png' },
    { key: 'ball_crimson', name: 'כדור אודם', icon: 'sprites/icon_ball_crimson.png' }
  ];

  // Official equilateral 10-pin triangle rack
  const PIN_SP = 0.295;
  const PIN_ROW_Z = 0.262;
  const RACK_COORDS = [
    { id: 1,  x:  0.0,            z: LANE.headPinZ },
    { id: 2,  x: -PIN_SP * 0.5,   z: LANE.headPinZ + PIN_ROW_Z },
    { id: 3,  x:  PIN_SP * 0.5,   z: LANE.headPinZ + PIN_ROW_Z },
    { id: 4,  x: -PIN_SP,         z: LANE.headPinZ + PIN_ROW_Z * 2 },
    { id: 5,  x:  0.0,            z: LANE.headPinZ + PIN_ROW_Z * 2 },
    { id: 6,  x:  PIN_SP,         z: LANE.headPinZ + PIN_ROW_Z * 2 },
    { id: 7,  x: -PIN_SP * 1.5,   z: LANE.headPinZ + PIN_ROW_Z * 3 },
    { id: 8,  x: -PIN_SP * 0.5,   z: LANE.headPinZ + PIN_ROW_Z * 3 },
    { id: 9,  x:  PIN_SP * 0.5,   z: LANE.headPinZ + PIN_ROW_Z * 3 },
    { id: 10, x:  PIN_SP * 1.5,   z: LANE.headPinZ + PIN_ROW_Z * 3 }
  ];

  // --------------------------------------------------------------------------
  // 2. DOM REFERENCES
  // --------------------------------------------------------------------------
  const canvas = document.getElementById('alleyCanvas');
  const ctx = canvas.getContext('2d');
  const dom = {
    alleyStage: document.getElementById('alleyStage'),
    stageToast: document.getElementById('stageToast'),
    topSub: document.getElementById('topSub'),
    btnTheme: document.getElementById('btnTheme'),
    themeTopLbl: document.getElementById('themeTopLbl'),
    btnSound: document.getElementById('btnSound'),
    soundSvg: document.getElementById('soundSvg'),
    btnMenu: document.getElementById('btnMenu'),
    topPlayerCard: document.getElementById('topPlayerCard'),
    topPlayerName: document.getElementById('topPlayerName'),
    topEloBadge: document.getElementById('topEloBadge'),
    topPlayerStatus: document.getElementById('topPlayerStatus'),
    topDelta: document.getElementById('topDelta'),
    topScore: document.getElementById('topScore'),
    botPlayerCard: document.getElementById('botPlayerCard'),
    botBallImg: document.getElementById('botBallImg'),
    botPlayerName: document.getElementById('botPlayerName'),
    frameBadge: document.getElementById('frameBadge'),
    botPlayerStatus: document.getElementById('botPlayerStatus'),
    botDelta: document.getElementById('botDelta'),
    botScore: document.getElementById('botScore'),
    evalP1Fill: document.getElementById('evalP1Fill'),
    evalLabel: document.getElementById('evalLabel'),
    scorecardStrip: document.getElementById('scorecardStrip'),
    btnBallSkin: document.getElementById('btnBallSkin'),
    ballSkinLbl: document.getElementById('ballSkinLbl'),
    btnGuide: document.getElementById('btnGuide'),
    btnFramesQuick: document.getElementById('btnFramesQuick'),
    framesQuickLbl: document.getElementById('framesQuickLbl'),
    btnRestart: document.getElementById('btnRestart'),
    setupModal: document.getElementById('setupModal'),
    btnCloseSetup: document.getElementById('btnCloseSetup'),
    modeChoices: document.getElementById('modeChoices'),
    aiConfigWrap: document.getElementById('aiConfigWrap'),
    diffChoices: document.getElementById('diffChoices'),
    themeChoices: document.getElementById('themeChoices'),
    statHigh: document.getElementById('statHigh'),
    statStrikes: document.getElementById('statStrikes'),
    statWins: document.getElementById('statWins'),
    btnPlayNow: document.getElementById('btnPlayNow'),
    endModal: document.getElementById('endModal'),
    endTitle: document.getElementById('endTitle'),
    endSub: document.getElementById('endSub'),
    endP1Img: document.getElementById('endP1Img'),
    endP1Num: document.getElementById('endP1Num'),
    endP2Num: document.getElementById('endP2Num'),
    endP1Lbl: document.getElementById('endP1Lbl'),
    endP2Lbl: document.getElementById('endP2Lbl'),
    endStrikes: document.getElementById('endStrikes'),
    endSpares: document.getElementById('endSpares'),
    endBestFrame: document.getElementById('endBestFrame'),
    btnRematch: document.getElementById('btnRematch'),
    btnEndMenu: document.getElementById('btnEndMenu')
  };

  // --------------------------------------------------------------------------
  // 3. 288-FRAME 3D ATLAS & FULL-INTERIOR SPRITE LOADER
  // --------------------------------------------------------------------------
  const SPRITES = {};
  const SPRITE_LIST = [
    ['ball_cyan',    'sprites/ball_cyan_atlas.webp'],
    ['ball_crimson', 'sprites/ball_crimson_atlas.webp'],
    ['ball_gold',    'sprites/ball_gold_atlas.webp'],
    ['pin_atlas',    'sprites/pin_3d_atlas.webp'],
    ['bg_maple',     'sprites/alley_bg_maple.webp'],
    ['bg_cosmic',    'sprites/alley_bg_cosmic.webp'],
    ['bg_royal',     'sprites/alley_bg_royal.webp'],
    ['lane_maple',   'sprites/lane_maple.webp'],
    ['ad_alley',     'sprites/ad_omnibeat_alley.webp']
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
  // 4. REAL STREAMED EXTERNAL + OFFLINE BOWLING AUDIO ENGINE (sounds.json)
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
      this.lastPinMs = 0;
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
    }
    preloadManifest() {
      if (this.loadingStarted) return;
      this.loadingStarted = true;
      fetch('sounds.json?v=2.0')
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
            const maxDur = cfg.maxDur || Math.min(1.8, buf.duration);
            this.buffers[key] = {
              buffer: buf,
              offset,
              dur: Math.min(maxDur, Math.max(0.06, buf.duration - offset)),
              gain: cfg.gain || 0.85
            };
            decoded = true;
            break;
          } catch (_) {
            if (url.startsWith('http') && !this.htmlFallback[key]) this.htmlFallback[key] = url;
          }
        }
        if (!decoded && this.isOfflineHost && cfg.local) this.htmlFallback[key] = cfg.local;
      }
    }
    detectAttackOffset(buf) {
      try {
        const ch = buf.getChannelData(0);
        const sr = buf.sampleRate || 44100;
        const limit = Math.min(ch.length, Math.floor(sr * 0.45));
        for (let i = 0; i < limit; i += 4) {
          if (Math.abs(ch[i]) > 0.024) return Math.max(0, (i - Math.floor(sr * 0.002)) / sr);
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
          src.playbackRate.setValueAtTime(Math.max(0.65, Math.min(1.75, rate)), t);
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
    playRoll(panX = 0) {
      if (this.muted) return;
      this.unlock();
      this.vibrate(14);
      this.playSample('roll', 0.80, 1.0, panX);
    }
    playPinCrash(heavy = false, panX = 0) {
      const now = performance.now();
      if (!heavy && now - this.lastPinMs < 48) return;
      this.lastPinMs = now;
      if (this.muted) return;
      this.unlock();
      this.vibrate(heavy ? 36 : 16);
      if (heavy && this.playSample('pin_strike', 0.98, 1.0, panX)) return;
      if (this.playSample('pin_hit', heavy ? 0.94 : 0.72, 0.90 + Math.random() * 0.24, panX)) return;
      this.playWoodKnock(heavy);
    }
    playGutter(panX = 0) {
      if (this.muted) return;
      this.unlock();
      this.vibrate(18);
      this.playSample('gutter', 0.84, 0.95, panX);
    }
    playCheer() {
      if (this.muted) return;
      this.unlock();
      this.playSample('cheer', 0.65, 1.0, 0);
    }
    playPop() {
      if (this.muted) return;
      this.unlock();
      this.playSample('ui_pop', 0.55, 1.05, 0);
    }
    playWoodKnock(heavy) {
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(heavy ? 500 : 720, t);
      o.frequency.exponentialRampToValueAtTime(160, t + 0.08);
      g.gain.setValueAtTime(heavy ? 0.34 : 0.20, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      o.connect(g); g.connect(this.ctx.destination);
      o.start(t); o.stop(t + 0.10);
    }
  }
  const sound = new SoundEngine();

  // --------------------------------------------------------------------------
  // 5. FOUR SEPARATE DEDICATED AI BOWLER ENGINES (Novice / Tactical / Master / Grandmaster)
  // --------------------------------------------------------------------------
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function rand(a, b) { return a + Math.random() * (b - a); }

  // Exact physics-matched oil-break hook solver for AI!
  function solveOilBreakThrow(startX, targetX, speedZ, spin) {
    // Ball travels z: 0.55 -> LANE.headPinZ (14.6)
    // Oil skid (0.55 -> 9.2): lateral accel = spin * 0.20
    // Dry hook (9.2 -> 14.6): lateral accel = spin * 1.45
    const tOil = (LANE.oilEndZ - 0.55) / speedZ;
    const tDry = (LANE.headPinZ - LANE.oilEndZ) / speedZ;
    const tTot = tOil + tDry;
    const hookDisp = 0.5 * (spin * 0.20) * tOil * tOil
      + (spin * 0.20 * tOil) * tDry
      + 0.5 * (spin * 1.45) * tDry * tDry;
    const vx = (targetX - startX - hookDisp) / tTot;
    return { startX, vx, vz: speedZ, spin };
  }

  function findSpareTargetX(standingPins) {
    if (standingPins.length === 0) return 0;
    if (standingPins.length === 10) return 0.078; // 1-3 right-hand strike pocket!
    let sx = 0;
    for (const p of standingPins) sx += p.x;
    return sx / standingPins.length;
  }

  class NoviceBowlerAI {
    constructor() { this.id = 'novice'; this.name = 'AI מתחיל'; this.elo = 'ELO 850'; this.scoreMult = 1.0; }
    planThrow(standingPins) {
      const target = findSpareTargetX(standingPins) + rand(-0.34, 0.34);
      const startX = clamp(rand(-0.22, 0.22), -0.38, 0.38);
      return solveOilBreakThrow(startX, target, rand(8.8, 10.6), rand(-0.14, 0.14));
    }
  }

  class TacticalBowlerAI {
    constructor() { this.id = 'tactical'; this.name = 'AI טקטיקן'; this.elo = 'ELO 1450'; this.scoreMult = 1.4; }
    planThrow(standingPins) {
      const isFull = standingPins.length === 10;
      const target = findSpareTargetX(standingPins) + rand(-0.15, 0.15);
      const startX = isFull ? rand(0.08, 0.24) : clamp(-target * 0.45, -0.38, 0.38);
      return solveOilBreakThrow(startX, target, rand(10.6, 12.0), isFull ? rand(-0.68, -0.38) : rand(-0.15, 0.15));
    }
  }

  class MasterBowlerAI {
    constructor() { this.id = 'master'; this.name = 'AI אמן'; this.elo = 'ELO 2050'; this.scoreMult = 2.0; }
    planThrow(standingPins) {
      const isFull = standingPins.length === 10;
      const target = (isFull ? 0.078 : findSpareTargetX(standingPins)) + rand(-0.070, 0.070);
      const startX = isFull ? rand(0.16, 0.30) : clamp(-target * 0.55, -0.40, 0.40);
      return solveOilBreakThrow(startX, target, rand(11.8, 13.2), isFull ? rand(-1.25, -0.85) : 0);
    }
  }

  class GrandmasterBowlerAI {
    constructor() { this.id = 'grandmaster'; this.name = 'AI רב-אמן'; this.elo = 'ELO 2550'; this.scoreMult = 3.0; }
    planThrow(standingPins) {
      const isFull = standingPins.length === 10;
      const pocket = (Math.random() < 0.85 ? 0.075 : -0.075);
      const target = (isFull ? pocket : findSpareTargetX(standingPins)) + rand(-0.025, 0.025);
      const startX = isFull ? (Math.sign(pocket) * 0.28) : clamp(-target * 0.62, -0.42, 0.42);
      return solveOilBreakThrow(startX, target, rand(12.6, 13.8), isFull ? (-Math.sign(pocket) * rand(1.35, 1.65)) : 0);
    }
  }

  const AI_ENGINES = {
    novice: new NoviceBowlerAI(),
    tactical: new TacticalBowlerAI(),
    master: new MasterBowlerAI(),
    grandmaster: new GrandmasterBowlerAI()
  };

  // --------------------------------------------------------------------------
  // 6. OFFICIAL BOWLING SCORING ENGINE (10 or 5 Frames)
  // --------------------------------------------------------------------------
  function createPlayerMatch(totalFrames) {
    return { rolls: [], frameIdx: 0, rollInFrame: 0, done: false, strikes: 0, spares: 0, bestRoll: 0, totalFrames };
  }

  function computeScorecard(rolls, totalFrames) {
    const frames = [];
    let r = 0, runningTotal = 0;
    for (let f = 0; f < totalFrames; f++) {
      const isLast = (f === totalFrames - 1);
      if (!isLast) {
        const r1 = rolls[r];
        if (r1 === undefined) { frames.push({ idx: f + 1, sym: ['', ''], total: null }); continue; }
        if (r1 === 10) {
          const b1 = rolls[r + 1], b2 = rolls[r + 2];
          let tot = null;
          if (b1 !== undefined && b2 !== undefined) { runningTotal += 10 + b1 + b2; tot = runningTotal; }
          frames.push({ idx: f + 1, sym: ['', 'X'], total: tot });
          r += 1;
        } else {
          const r2 = rolls[r + 1];
          if (r2 === undefined) {
            frames.push({ idx: f + 1, sym: [r1 === 0 ? '-' : String(r1), ''], total: null });
            r += 1;
          } else {
            const isSpare = (r1 + r2 === 10);
            let tot = null;
            if (isSpare) {
              const b1 = rolls[r + 2];
              if (b1 !== undefined) { runningTotal += 10 + b1; tot = runningTotal; }
              frames.push({ idx: f + 1, sym: [r1 === 0 ? '-' : String(r1), '/'], total: tot });
            } else {
              runningTotal += r1 + r2;
              tot = runningTotal;
              frames.push({ idx: f + 1, sym: [r1 === 0 ? '-' : String(r1), r2 === 0 ? '-' : String(r2)], total: tot });
            }
            r += 2;
          }
        }
      } else {
        const r1 = rolls[r], r2 = rolls[r + 1], r3 = rolls[r + 2];
        const syms = [];
        if (r1 !== undefined) syms.push(r1 === 10 ? 'X' : (r1 === 0 ? '-' : String(r1)));
        if (r2 !== undefined) syms.push((r1 < 10 && r1 + r2 === 10) ? '/' : (r2 === 10 ? 'X' : (r2 === 0 ? '-' : String(r2))));
        if (r3 !== undefined) syms.push((r1 === 10 && r2 < 10 && r2 + r3 === 10) ? '/' : (r3 === 10 ? 'X' : (r3 === 0 ? '-' : String(r3))));
        let tot = null;
        if (r1 !== undefined && r2 !== undefined) {
          const needsThird = (r1 === 10) || (r1 + r2 === 10);
          if (!needsThird) { runningTotal += r1 + r2; tot = runningTotal; }
          else if (r3 !== undefined) { runningTotal += r1 + r2 + r3; tot = runningTotal; }
        }
        frames.push({ idx: f + 1, sym: syms, total: tot });
      }
    }
    return { frames, score: runningTotal };
  }

  // --------------------------------------------------------------------------
  // 7. GAME STATE & PERSISTENT STATS
  // --------------------------------------------------------------------------
  const STATS_KEY = 'omnibeat_bowling_pro_3d_stats_v1';
  function loadStats() {
    try {
      const s = JSON.parse(localStorage.getItem(STATS_KEY) || '{}');
      return { highScore: s.highScore || 0, strikes: s.strikes || 0, wins: s.wins || 0 };
    } catch (_) {
      return { highScore: 0, strikes: 0, wins: 0 };
    }
  }
  function saveStats(st) { try { localStorage.setItem(STATS_KEY, JSON.stringify(st)); } catch (_) {} }

  function createFreshPins() {
    return RACK_COORDS.map(c => ({
      id: c.id,
      x: c.x, z: c.z, y: 0,
      vx: 0, vz: 0, vy: 0,
      tilt: 0,         // 0..1.85 rad (maps across 12 tilt frames in pin_3d_atlas!)
      vTilt: 0,
      fallAz: 0,       // 0..2pi fall direction around Y (maps across 8 direction rows in pin_3d_atlas!)
      vAz: 0,
      down: false,
      removed: false
    }));
  }

  const state = {
    mode: 'ai',
    diff: 'tactical',
    totalFrames: 10,
    theme: 'maple',
    ballSkinIdx: 0,
    showGuide: true,
    matchOver: false,

    players: [createPlayerMatch(10), createPlayerMatch(10)],
    activePlayer: 0,

    // Phases: 'aim' | 'ai_prep' | 'rolling' | 'settling' | 'sweeping'
    phase: 'aim',
    phaseTimer: 0,
    sweepProg: 0,
    pins: createFreshPins(),
    pinsStandingAtStart: 10,

    ball: {
      x: 0, z: 0.55, y: LANE.ballR,
      vx: 0, vz: 0, spin: 0,
      pitchRad: 0,     // 3D forward tumble angle -> atlas row (0..7)
      yawRad: 0,       // 3D side hook spin -> atlas col (0..7)
      inGutter: false,
      crashedDeck: false,
      trail: []
    },

    // Dynamic TV Broadcast Follow-Camera state!
    cam: {
      z: -2.45,
      y: 1.04,
      x: 0,
      targetZ: -2.45,
      targetY: 1.04,
      targetX: 0
    },

    drag: {
      active: false,
      pointerId: null,
      points: [],
      aimPreviewVx: 0,
      aimPreviewSpin: 0,
      aimPreviewSpeed: 11.8
    },

    slowMoTimer: 0,
    shake: 0,
    particles: [],
    toastTimer: null,
    stats: loadStats()
  };

  function getActiveAI() { return AI_ENGINES[state.diff] || AI_ENGINES.tactical; }

  function showToast(msg, kind = '', ms = 1550) {
    dom.stageToast.textContent = msg;
    dom.stageToast.className = 'stage-toast show' + (kind ? ' ' + kind : '');
    if (state.toastTimer) clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => dom.stageToast.classList.remove('show'), ms);
  }

  function flashDelta(el, txt) {
    el.textContent = txt;
    el.classList.add('show');
    setTimeout(() => el.classList.remove('show'), 1450);
  }

  function spawnParticles(x, y, z, color, count = 18) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 0.7 + Math.random() * 2.5;
      state.particles.push({
        x, y, z,
        vx: Math.cos(a) * spd,
        vy: 0.9 + Math.random() * 2.4,
        vz: Math.sin(a) * spd,
        color,
        age: 0,
        maxAge: 0.45 + Math.random() * 0.28
      });
    }
  }

  // --------------------------------------------------------------------------
  // 8. DYNAMIC 3D BROADCAST CAMERA PROJECTION (ZERO EMPTY VOID!)
  // --------------------------------------------------------------------------
  let CW = 360, CH = 480, DPR = 1;
  let BASE_FOV = 440, HOR_Y = 180;

  function resizeCanvas() {
    const rect = dom.alleyStage.getBoundingClientRect();
    CW = Math.max(240, rect.width);
    CH = Math.max(260, rect.height);
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(CW * DPR);
    canvas.height = Math.round(CH * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    // Frame the full lane width + gutters comfortably at foul line with rich 50% horizon alignment!
    const distApproach = 2.45;
    const halfPxAtApproach = Math.min(CW * 0.46, CH * 0.48);
    BASE_FOV = (halfPxAtApproach * distApproach) / LANE.gutterOuter;
    HOR_Y = CH * 0.43; // Matches alley_bg_*.webp vanishing point perfectly!
  }
  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();

  function project3D(wx, wy, wz) {
    const dz = Math.max(0.55, wz - state.cam.z);
    const scale = BASE_FOV / dz;
    const sx = CW * 0.5 + (wx - state.cam.x) * scale;
    const sy = HOR_Y - (wy - state.cam.y) * scale;
    return { x: sx, y: sy, scale, dz };
  }

  function screenXToLaneX(sx) {
    const sc = BASE_FOV / (0.55 - state.cam.z);
    return clamp((sx - CW * 0.5) / sc + state.cam.x, -LANE.halfW + 0.08, LANE.halfW - 0.08);
  }

  // --------------------------------------------------------------------------
  // 9. MATCH LIFECYCLE & TRUE RIGID-BODY 10-PIN + OIL-BREAK PHYSICS ENGINE
  // --------------------------------------------------------------------------
  function resetBallAtApproach(startX = 0) {
    state.ball.x = clamp(startX, -LANE.halfW + 0.08, LANE.halfW - 0.08);
    state.ball.z = 0.55;
    state.ball.y = LANE.ballR;
    state.ball.vx = 0;
    state.ball.vz = 0;
    state.ball.spin = 0;
    state.ball.pitchRad = 0;
    state.ball.yawRad = 0;
    state.ball.inGutter = false;
    state.ball.crashedDeck = false;
    state.ball.trail = [];
    state.cam.targetZ = -2.45;
    state.cam.targetY = 1.04;
    state.cam.targetX = 0;
  }

  function startNewMatch() {
    state.players = [createPlayerMatch(state.totalFrames), createPlayerMatch(state.totalFrames)];
    state.activePlayer = 0;
    state.matchOver = false;
    state.pins = createFreshPins();
    state.pinsStandingAtStart = 10;
    state.particles = [];
    state.shake = 0;
    state.slowMoTimer = 0;
    state.sweepProg = 0;
    resetBallAtApproach(0);
    state.cam.z = -2.45; state.cam.y = 1.04; state.cam.x = 0;
    state.phase = 'aim';
    state.phaseTimer = 0;
    dom.endModal.classList.add('hidden');
    syncUI();
    showToast('החלק למעלה — סובב את האצבע להוק מקצועי!', '', 1450);
  }

  function launchBall(startX, vx, vz, spin) {
    resetBallAtApproach(startX);
    state.ball.vx = vx;
    state.ball.vz = vz;
    state.ball.spin = spin;
    state.pinsStandingAtStart = state.pins.filter(p => !p.removed && !p.down).length;
    state.phase = 'rolling';
    state.phaseTimer = 0;
    sound.playRoll(clamp(startX / LANE.halfW, -0.8, 0.8));
    syncUI();
  }

  function beginSweepTransition() {
    const knockedNow = state.pins.filter(p => !p.removed && p.down).length;
    const pl = state.players[state.activePlayer];
    const isP1 = (state.activePlayer === 0);
    const isLastFrame = (pl.frameIdx === state.totalFrames - 1);

    pl.rolls.push(knockedNow);
    if (knockedNow > pl.bestRoll) pl.bestRoll = knockedNow;

    const wasFullRack = (state.pinsStandingAtStart === 10);
    const isStrike = wasFullRack && knockedNow === 10;
    const isSpare = !wasFullRack && (knockedNow === state.pinsStandingAtStart) && knockedNow > 0;
    const isGutter = knockedNow === 0;

    if (isStrike) {
      pl.strikes++;
      if (isP1) { state.stats.strikes++; saveStats(state.stats); }
      showToast('STRIKE! פיצוץ מושלם בכיס!', 'strike', 1650);
      flashDelta(isP1 ? dom.botDelta : dom.topDelta, 'STRIKE!');
      sound.playCheer();
    } else if (isSpare) {
      pl.spares++;
      showToast('SPARE! ניקוי מלא!', 'strike', 1500);
      flashDelta(isP1 ? dom.botDelta : dom.topDelta, 'SPARE /');
      sound.playCheer();
    } else if (isGutter) {
      showToast('לתעלה! ללא ניקוד', 'gutter', 1200);
    } else {
      showToast(`הופלו ${knockedNow} פינים`, '', 1150);
      flashDelta(isP1 ? dom.botDelta : dom.topDelta, '+' + knockedNow);
    }

    let frameFinished = false;
    let resetRack = false;
    if (!isLastFrame) {
      if (pl.rollInFrame === 0) {
        if (knockedNow === 10) { frameFinished = true; resetRack = true; }
        else { pl.rollInFrame = 1; }
      } else { frameFinished = true; resetRack = true; }
    } else {
      if (pl.rollInFrame === 0) {
        pl.rollInFrame = 1;
        if (knockedNow === 10) resetRack = true;
      } else if (pl.rollInFrame === 1) {
        const prevRoll = pl.rolls[pl.rolls.length - 2];
        const earnedBonus = (prevRoll === 10) || (prevRoll + knockedNow === 10);
        if (earnedBonus) {
          pl.rollInFrame = 2;
          if (knockedNow === 10 || (prevRoll < 10 && prevRoll + knockedNow === 10)) resetRack = true;
        } else { frameFinished = true; resetRack = true; }
      } else { frameFinished = true; resetRack = true; }
    }

    if (frameFinished) {
      pl.frameIdx++;
      pl.rollInFrame = 0;
      if (pl.frameIdx >= state.totalFrames) pl.done = true;
      const other = 1 - state.activePlayer;
      if (!state.players[other].done) state.activePlayer = other;
      resetRack = true;
    }

    if (state.players[0].done && state.players[1].done) {
      state.matchOver = true;
      syncUI();
      setTimeout(() => finishMatch(), 900);
      return;
    }

    state.pendingResetRack = resetRack;
    state.phase = 'sweeping';
    state.sweepProg = 0;
    state.cam.targetZ = -2.45;
    state.cam.targetY = 1.04;
    state.cam.targetX = 0;
    syncUI();
  }

  function finishSweep() {
    if (state.pendingResetRack) {
      state.pins = createFreshPins();
    } else {
      for (const p of state.pins) if (p.down) p.removed = true;
    }
    resetBallAtApproach(0);
    if (state.mode === 'ai' && state.activePlayer === 1) {
      state.phase = 'ai_prep';
      state.phaseTimer = 0.72;
    } else {
      state.phase = 'aim';
      state.phaseTimer = 0;
    }
    syncUI();
  }

  function finishMatch() {
    const sc1 = computeScorecard(state.players[0].rolls, state.totalFrames).score;
    const sc2 = computeScorecard(state.players[1].rolls, state.totalFrames).score;
    const ai = getActiveAI();
    const p1Won = sc1 >= sc2;

    if (state.mode === 'pvp') {
      dom.endTitle.textContent = sc1 === sc2 ? 'תיקו מותח!' : (sc1 > sc2 ? 'שחקן 1 ניצח!' : 'שחקן 2 ניצח!');
      dom.endSub.textContent = `תוצאת סיום: ${sc1} מול ${sc2}`;
    } else if (sc1 > sc2) {
      dom.endTitle.textContent = 'ניצחון על המסלול!';
      dom.endSub.textContent = `ניצחת את ${ai.name} (${ai.elo}) בתוצאה ${sc1} : ${sc2}!`;
      state.stats.wins++;
    } else if (sc1 === sc2) {
      dom.endTitle.textContent = 'תיקו מלכותי!';
      dom.endSub.textContent = `קרב צמוד מול ${ai.name} — ${sc1} : ${sc2}`;
    } else {
      dom.endTitle.textContent = `${ai.name} ניצח`;
      dom.endSub.textContent = 'שפר את זווית ההוק לפוקט ונסה שוב!';
    }

    if (sc1 > state.stats.highScore) state.stats.highScore = sc1;
    saveStats(state.stats);
    const bridgeScore = Math.round(sc1 * (state.mode === 'ai' ? ai.scoreMult : 1.0));
    try {
      if (window.OmniBeatGameBridge && typeof window.OmniBeatGameBridge.saveBestScore === 'function') {
        window.OmniBeatGameBridge.saveBestScore(bridgeScore);
      }
    } catch (_) {}

    if (p1Won) sound.playCheer();
    dom.endP1Img.src = BALL_SKINS[state.ballSkinIdx].icon;
    dom.endP1Num.textContent = sc1;
    dom.endP2Num.textContent = sc2;
    dom.endP1Lbl.textContent = state.mode === 'pvp' ? 'שחקן 1' : 'אתה';
    dom.endP2Lbl.textContent = state.mode === 'pvp' ? 'שחקן 2' : ai.name;
    dom.endStrikes.textContent = state.players[0].strikes;
    dom.endSpares.textContent = state.players[0].spares;
    dom.endBestFrame.textContent = state.players[0].bestRoll;
    dom.endModal.classList.remove('hidden');
    syncStatsModal();
  }

  function stepPhysics(rawDt) {
    if (state.slowMoTimer > 0) state.slowMoTimer = Math.max(0, state.slowMoTimer - rawDt);
    const dt = state.slowMoTimer > 0 ? rawDt * 0.36 : rawDt;

    state.shake = Math.max(0, state.shake - rawDt * 3.5);

    // Smooth cinematic Broadcast Follow-Cam glide!
    const camSmooth = 1 - Math.exp(-rawDt * 5.2);
    state.cam.z += (state.cam.targetZ - state.cam.z) * camSmooth;
    state.cam.y += (state.cam.targetY - state.cam.y) * camSmooth;
    state.cam.x += (state.cam.targetX - state.cam.x) * camSmooth;

    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.age += dt;
      if (p.age >= p.maxAge) { state.particles.splice(i, 1); continue; }
      p.vy -= 7.2 * dt;
      p.x += p.vx * dt;
      p.y = Math.max(0.02, p.y + p.vy * dt);
      p.z += p.vz * dt;
    }

    if (state.matchOver) return;

    if (state.phase === 'sweeping') {
      state.sweepProg += rawDt * 1.45;
      if (state.sweepProg >= 1.0) {
        state.sweepProg = 0;
        finishSweep();
      }
      return;
    }

    if (state.phase === 'ai_prep') {
      state.phaseTimer -= rawDt;
      if (state.phaseTimer <= 0) {
        const standing = state.pins.filter(p => !p.removed && !p.down);
        const plan = getActiveAI().planThrow(standing);
        launchBall(plan.startX, plan.vx, plan.vz, plan.spin);
      }
      return;
    }

    if (state.phase !== 'rolling' && state.phase !== 'settling') return;

    const b = state.ball;
    // Dynamic Broadcast Camera tracks ball down the lane into a dramatic Pin-Deck Close-Up!
    if (b.z > 2.2) {
      const zoomFrac = clamp((b.z - 2.2) / (LANE.headPinZ - 2.8), 0, 1);
      state.cam.targetZ = -2.45 + zoomFrac * 10.2;   // Glides right up to z = +7.75m!
      state.cam.targetY = 1.04 - zoomFrac * 0.22;    // Lowers slightly for dramatic pin impact angle!
      state.cam.targetX = clamp(b.x * 0.38 * zoomFrac, -0.22, 0.22);
    }

    // 12-Substep True Rigid-Body Multi-Pin Physics!
    const substeps = 12;
    const h = dt / substeps;

    for (let s = 0; s < substeps; s++) {
      // 1. Advance 15lb Bowling Ball with 38ft Oil-Skid -> Dry-Backend Hook Physics!
      if (b.z < LANE.deckEndZ + 1.0) {
        if (!b.inGutter) {
          const inDryZone = b.z >= LANE.oilEndZ;
          const hookMult = inDryZone ? 1.45 : 0.20;
          b.vx += b.spin * hookMult * h;
          // Realistic rolling resistance & hook torque exhaustion in dry backend
          if (inDryZone) {
            b.spin *= Math.pow(0.988, h * 60);
            b.vz *= Math.pow(0.996, h * 60);
          }
          b.x += b.vx * h;
          b.z += b.vz * h;

          // True 3D angular rotation (forward roll pitch + hook axis yaw -> selects exact 3D atlas frame!)
          b.pitchRad = (b.pitchRad + (b.vz / LANE.ballR) * h * 0.42) % (Math.PI * 2);
          b.yawRad = (b.yawRad + b.spin * h * 2.8 + (b.vx / LANE.ballR) * h * 0.30) % (Math.PI * 2);

          if (Math.abs(b.x) > LANE.halfW + 0.012) {
            b.inGutter = true;
            b.x = Math.sign(b.x) * (LANE.halfW + 0.105);
            b.vx = 0;
            b.spin = 0;
            sound.playGutter(clamp(b.x / LANE.gutterOuter, -0.85, 0.85));
          }
        } else {
          b.z += b.vz * 0.90 * h;
          b.pitchRad = (b.pitchRad + (b.vz / LANE.ballR) * h * 0.38) % (Math.PI * 2);
        }
      }

      // 2. Ball-to-Pin True Mass-Ratio Elastic Collisions (6.8kg Ball vs 1.55kg Pin!)
      if (!b.inGutter) {
        for (const pin of state.pins) {
          if (pin.removed) continue;
          const dx = pin.x - b.x;
          const dz = pin.z - b.z;
          const dist = Math.hypot(dx, dz);
          const minD = LANE.ballR + LANE.pinR;
          if (dist < minD && dist > 1e-4) {
            const nx = dx / dist;
            const nz = dz / dist;
            const overlap = minD - dist;
            pin.x += nx * (overlap + 0.004);
            pin.z += nz * (overlap + 0.004);

            const rvx = b.vx - pin.vx;
            const rvz = b.vz - pin.vz;
            const vn = rvx * nx + rvz * nz;
            if (vn > 0) {
              const e = 0.72;
              const jImp = ((1 + e) * vn) / (1 / LANE.ballMass + 1 / LANE.pinMass);
              // Impulse on pin (huge realistic transfer!)
              pin.vx += (jImp / LANE.pinMass) * nx + b.vx * 0.16;
              pin.vz += (jImp / LANE.pinMass) * nz + b.vz * 0.12;
              // Realistic modest deflection of heavy 15lb ball!
              b.vx -= (jImp / LANE.ballMass) * nx * 0.75;
              b.vz = Math.max(4.5, b.vz - (jImp / LANE.ballMass) * nz * 0.55);

              // Impart 3D tumble direction & angular tipping velocity!
              pin.fallAz = Math.atan2(pin.vx, pin.vz);
              pin.vTilt = Math.max(pin.vTilt, 5.2 + vn * 0.75);
              pin.vy = Math.max(pin.vy, 1.15 + Math.min(2.6, vn * 0.18));
              pin.vAz = (Math.random() - 0.5) * 4.5;
              pin.down = true;

              if (!b.crashedDeck) {
                b.crashedDeck = true;
                const isPocket = Math.abs(b.x) < 0.165 && vn > 9.0;
                state.shake = isPocket ? 0.62 : 0.30;
                if (isPocket) state.slowMoTimer = 0.14;
                sound.playPinCrash(isPocket, clamp(pin.x / LANE.halfW, -0.8, 0.8));
                spawnParticles(pin.x, 0.22, pin.z, '#fbe3a5', isPocket ? 24 : 12);
                if (isPocket) spawnParticles(pin.x, 0.28, pin.z, '#38e8ff', 12);
              } else {
                sound.playPinCrash(false, clamp(pin.x / LANE.halfW, -0.8, 0.8));
              }
            }
          }
        }
      }

      // 3. Pin-to-Pin 3D Domino Chain Collisions (including flying/tilted pin reach!)
      for (let i = 0; i < state.pins.length; i++) {
        const a = state.pins[i];
        if (a.removed) continue;
        for (let j = i + 1; j < state.pins.length; j++) {
          const c = state.pins[j];
          if (c.removed) continue;
          const dx = c.x - a.x;
          const dz = c.z - a.z;
          const dist = Math.hypot(dx, dz);
          // A falling pin sweeps a wider effective knock radius (~0.17m) as its neck swings down!
          const effR = LANE.pinR * 2.15 + (a.tilt > 0.35 || c.tilt > 0.35 ? 0.055 : 0);
          if (dist < effR && dist > 1e-4) {
            const nx = dx / dist;
            const nz = dz / dist;
            const overlap = (effR - dist) * 0.5;
            a.x -= nx * overlap; a.z -= nz * overlap;
            c.x += nx * overlap; c.z += nz * overlap;

            const rvx = a.vx - c.vx;
            const rvz = a.vz - c.vz;
            const vn = rvx * nx + rvz * nz;
            if (vn > 0.15) {
              const imp = vn * 0.86;
              a.vx -= nx * imp * 0.48; a.vz -= nz * imp * 0.48;
              c.vx += nx * imp * 0.94; c.vz += nz * imp * 0.94;

              const kickToC = Math.hypot(c.vx, c.vz);
              if (kickToC > 0.55) {
                c.fallAz = Math.atan2(c.vx, c.vz);
                c.vTilt = Math.max(c.vTilt, 2.8 + kickToC * 1.15);
                if (kickToC > 1.1) c.vy = Math.max(c.vy, 0.55 + Math.min(1.6, kickToC * 0.2));
                sound.playPinCrash(false, clamp(c.x / LANE.halfW, -0.8, 0.8));
              }
              const kickToA = Math.hypot(a.vx, a.vz);
              if (kickToA > 0.55 && a.tilt < 0.25) {
                a.fallAz = Math.atan2(a.vx, a.vz);
                a.vTilt = Math.max(a.vTilt, 2.4 + kickToA * 0.9);
              }
            }
          }
        }
      }

      // 4. Advance Pin Rigid-Body Wobble / Tipping / Gravity / Kickback Bounces!
      for (const pin of state.pins) {
        if (pin.removed) continue;
        const spd = Math.hypot(pin.vx, pin.vz);
        if (pin.tilt > 0.001 || Math.abs(pin.vTilt) > 0.01 || spd > 0.02 || pin.y > 0) {
          pin.x += pin.vx * h;
          pin.z += pin.vz * h;
          pin.vy -= 9.8 * h;
          pin.y = Math.max(0, pin.y + pin.vy * h);
          if (pin.y === 0 && pin.vy < 0) pin.vy = Math.abs(pin.vy) * 0.34;

          // Realistic center-of-mass tipping physics!
          // Below 0.28 rad (16°): gravity pulls pin back upright (dramatic wobble!)
          // Above 0.28 rad: gravity accelerates pin toppling all the way down (95°–105°)!
          if (pin.tilt < 0.28 && !pin.down) {
            pin.vTilt -= 16.0 * pin.tilt * h;
            pin.vTilt *= Math.pow(0.92, h * 60);
          } else {
            pin.down = true;
            if (pin.tilt < 1.56) {
              pin.vTilt += 13.5 * Math.sin(Math.min(1.5, pin.tilt + 0.18)) * h;
            } else {
              // Lying flat on deck — settle bounce!
              pin.vTilt *= Math.pow(0.82, h * 60);
            }
          }

          pin.tilt = clamp(pin.tilt + pin.vTilt * h, 0, 1.82);
          if (pin.tilt > 0.30) pin.down = true;
          pin.fallAz += pin.vAz * h;
          pin.vAz *= Math.pow(0.94, h * 60);

          pin.vx *= Math.pow(0.955, h * 60);
          pin.vz *= Math.pow(0.955, h * 60);

          // Pin-deck wooden side kickback walls (genuine messenger strikes!)
          if (Math.abs(pin.x) > LANE.gutterOuter - 0.06) {
            pin.x = Math.sign(pin.x) * (LANE.gutterOuter - 0.06);
            pin.vx = -pin.vx * 0.68;
            pin.fallAz = Math.atan2(pin.vx, pin.vz);
          }
          // Back pit cushion
          if (pin.z > LANE.deckEndZ + 0.35) {
            pin.z = LANE.deckEndZ + 0.35;
            pin.vz = -Math.abs(pin.vz) * 0.28;
          }
        }
      }
    }

    if (state.phase === 'rolling' && !b.inGutter && b.z < LANE.deckEndZ) {
      b.trail.push({ x: b.x, z: b.z });
      if (b.trail.length > 24) b.trail.shift();
    }

    if (state.phase === 'rolling' && b.z >= LANE.deckEndZ + 0.25) {
      state.phase = 'settling';
      state.phaseTimer = 1.25;
    } else if (state.phase === 'settling') {
      state.phaseTimer -= rawDt;
      if (state.phaseTimer <= 0) {
        beginSweepTransition();
      }
    }
  }

  // --------------------------------------------------------------------------
  // 10. UI SYNC
  // --------------------------------------------------------------------------
  function syncStatsModal() {
    dom.statHigh.textContent = state.stats.highScore;
    dom.statStrikes.textContent = state.stats.strikes;
    dom.statWins.textContent = state.stats.wins;
  }

  function syncUI() {
    const ai = getActiveAI();
    const isPvp = state.mode === 'pvp';
    const th = THEMES[state.theme] || THEMES.maple;
    const sc0 = computeScorecard(state.players[0].rolls, state.totalFrames);
    const sc1 = computeScorecard(state.players[1].rolls, state.totalFrames);

    dom.topSub.textContent = isPvp
      ? `2 שחקנים • ${state.totalFrames} פריימים • ${th.name}`
      : `מול ${ai.name} (${ai.elo}) • ${state.totalFrames} פריימים`;
    dom.themeTopLbl.textContent = th.shortName;

    dom.topPlayerName.textContent = isPvp ? 'שחקן 2' : ai.name;
    dom.topEloBadge.textContent = isPvp ? 'מקומי' : ai.elo;
    dom.botPlayerName.textContent = isPvp ? 'שחקן 1' : 'אתה';
    dom.botBallImg.src = BALL_SKINS[state.ballSkinIdx].icon;
    dom.ballSkinLbl.textContent = BALL_SKINS[state.ballSkinIdx].name;
    dom.framesQuickLbl.textContent = `${state.totalFrames} פריימים`;

    dom.botScore.textContent = sc0.score;
    dom.topScore.textContent = sc1.score;

    const p0Turn = !state.matchOver && state.activePlayer === 0;
    const p1Turn = !state.matchOver && state.activePlayer === 1;
    dom.botPlayerCard.classList.toggle('active-turn', p0Turn);
    dom.topPlayerCard.classList.toggle('active-turn', p1Turn);

    const curPl = state.players[state.activePlayer];
    const shownFrame = Math.min(state.totalFrames, curPl.frameIdx + 1);
    dom.frameBadge.textContent = `פריים ${shownFrame}/${state.totalFrames}`;
    dom.botPlayerStatus.textContent = state.matchOver
      ? 'המשחק הסתיים'
      : (p0Turn
          ? (state.phase === 'aim' ? 'גרור למיקום והחלק למעלה עם סיבוב הוק' : 'הכדור רץ על המסלול...')
          : 'ממתין לסיום התור של היריב');

    dom.topPlayerStatus.textContent = state.matchOver
      ? 'המשחק הסתיים'
      : (p1Turn
          ? (isPvp ? 'תור שחקן 2 לזרוק!' : 'מכוון לפוקט וזורק...')
          : 'ממתין לתורו במסלול');

    const diff = sc0.score - sc1.score;
    const prob = Math.round((1 / (1 + Math.exp(-diff / 28))) * 100);
    dom.evalP1Fill.style.width = clamp(prob, 8, 92) + '%';
    if (Math.abs(prob - 50) <= 4) dom.evalLabel.textContent = 'שוויון 50%';
    else if (prob > 50) dom.evalLabel.textContent = `יתרון ${prob}%`;
    else dom.evalLabel.textContent = `${isPvp ? 'שחקן 2' : 'AI'} ${100 - prob}%`;

    const activeSc = state.activePlayer === 1 && isPvp ? sc1 : sc0;
    const activeFr = state.activePlayer === 1 && isPvp ? state.players[1].frameIdx : state.players[0].frameIdx;
    dom.scorecardStrip.innerHTML = activeSc.frames.map((fr, idx) => {
      const curCls = (!state.matchOver && idx === activeFr) ? 'fr-box cur' : 'fr-box';
      const rollsTxt = fr.sym.map(s => `<span>${s || '&nbsp;'}</span>`).join('');
      return `<div class="${curCls}"><div class="fr-top"><span class="fr-idx">${fr.idx}</span><span class="fr-rolls">${rollsTxt}</span></div><div class="fr-tot">${fr.total !== null ? fr.total : ''}</div></div>`;
    }).join('');

    dom.btnGuide.classList.toggle('active', state.showGuide);
  }

  // --------------------------------------------------------------------------
  // 11. 3D BOWLING ALLEY RENDERER (288-FRAME ATLASES + FULL INTERIOR + REFLECTIONS)
  // --------------------------------------------------------------------------
  function drawPoly(pts, fill, stroke = null, lw = 1) {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
  }

  function drawPinFromAtlas(pin, x, y, sz, isReflection = false) {
    if (!spriteReady('pin_atlas')) return;
    const tiltIdx = clamp(Math.round((pin.tilt / 1.82) * (PIN_ATLAS.tilts - 1)), 0, PIN_ATLAS.tilts - 1);
    const normAz = ((pin.fallAz % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const dirIdx = Math.round((normAz / (Math.PI * 2)) * PIN_ATLAS.dirs) % PIN_ATLAS.dirs;
    const sx = tiltIdx * PIN_ATLAS.cell;
    const sy = dirIdx * PIN_ATLAS.cell;

    ctx.save();
    ctx.translate(x, y);
    if (isReflection) {
      ctx.scale(1, -0.58);
      ctx.globalAlpha = (THEMES[state.theme] || THEMES.maple).reflAlpha;
    }
    ctx.drawImage(
      SPRITES.pin_atlas,
      sx, sy, PIN_ATLAS.cell, PIN_ATLAS.cell,
      -sz * 0.5, -sz * 0.88, sz, sz
    );
    ctx.restore();
  }

  function drawBallFromAtlas(ballKey, b, x, y, sz, isReflection = false) {
    if (!spriteReady(ballKey)) return;
    const normP = ((b.pitchRad % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const normY = ((b.yawRad % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const row = Math.floor((normP / (Math.PI * 2)) * BALL_ATLAS.rows) % BALL_ATLAS.rows;
    const col = Math.floor((normY / (Math.PI * 2)) * BALL_ATLAS.cols) % BALL_ATLAS.cols;
    const sx = col * BALL_ATLAS.cell;
    const sy = row * BALL_ATLAS.cell;

    ctx.save();
    ctx.translate(x, y);
    if (isReflection) {
      ctx.scale(1, -0.52);
      ctx.globalAlpha = (THEMES[state.theme] || THEMES.maple).reflAlpha;
    }
    ctx.drawImage(
      SPRITES[ballKey],
      sx, sy, BALL_ATLAS.cell, BALL_ATLAS.cell,
      -sz * 0.5, -sz * 0.5, sz, sz
    );
    ctx.restore();
  }

  function renderAlley() {
    ctx.clearRect(0, 0, CW, CH);
    ctx.save();

    if (state.shake > 0.01) {
      const mag = state.shake * 8.5;
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }

    const th = THEMES[state.theme] || THEMES.maple;

    // 1. FULL ARCHITECTURAL BOWLING CENTER INTERIOR BACKDROP (Scales subtly with Follow-Cam!)
    const camZoomFactor = 1.0 + clamp((state.cam.z + 2.45) / 14.0, 0, 0.72);
    if (spriteReady(th.bgKey)) {
      const bgIm = SPRITES[th.bgKey];
      const coverScale = Math.max(CW / bgIm.naturalWidth, CH / bgIm.naturalHeight) * camZoomFactor;
      const dw = bgIm.naturalWidth * coverScale;
      const dh = bgIm.naturalHeight * coverScale;
      const dx = CW * 0.5 - dw * 0.5 - state.cam.x * 120;
      const dy = HOR_Y - dh * 0.52;
      ctx.drawImage(bgIm, dx, dy, dw, dh);
    } else {
      ctx.fillStyle = '#0a0f1c';
      ctx.fillRect(0, 0, CW, CH);
    }

    // 2. Pin Deck Dark Hood + Illuminated OmniBeat LANES Pinsetter Masking Unit!
    const nearZ = Math.max(-1.0, state.cam.z + 0.65);
    const hoodL = project3D(-LANE.gutterOuter, 0, LANE.deckEndZ);
    const hoodR = project3D( LANE.gutterOuter, 0, LANE.deckEndZ);
    const maskTop = project3D(-LANE.gutterOuter * 1.08, 1.38, LANE.deckEndZ);
    const maskTopR = project3D(LANE.gutterOuter * 1.08, 1.38, LANE.deckEndZ);
    const maskH = Math.max(26, (maskTopR.x - maskTop.x) * 0.21);

    // Pin pit recessed black interior
    ctx.fillStyle = '#070a12';
    ctx.fillRect(hoodL.x, maskTop.y + maskH * 0.7, hoodR.x - hoodL.x, Math.max(24, hoodL.y - (maskTop.y + maskH * 0.7) + 4));

    // Illuminated OmniBeat LANES Marquee Header
    if (spriteReady('ad_alley')) {
      ctx.save();
      ctx.shadowColor = th.railGlow;
      ctx.shadowBlur = 16;
      ctx.drawImage(SPRITES.ad_alley, maskTop.x, maskTop.y - maskH * 0.25, maskTopR.x - maskTop.x, maskH);
      ctx.restore();
    }

    // 3. Perspective Gutters + Glowing Neon Channel Rails
    const gL_F = project3D(-LANE.gutterOuter, 0, LANE.deckEndZ);
    const gL_N = project3D(-LANE.gutterOuter, 0, nearZ);
    const lL_F = project3D(-LANE.halfW, 0, LANE.deckEndZ);
    const lL_N = project3D(-LANE.halfW, 0, nearZ);
    const lR_F = project3D( LANE.halfW, 0, LANE.deckEndZ);
    const lR_N = project3D( LANE.halfW, 0, nearZ);
    const gR_F = project3D( LANE.gutterOuter, 0, LANE.deckEndZ);
    const gR_N = project3D( LANE.gutterOuter, 0, nearZ);

    drawPoly([gL_F, lL_F, lL_N, gL_N], th.gutterCol);
    drawPoly([lR_F, gR_F, gR_N, lR_N], th.gutterCol);

    ctx.save();
    ctx.strokeStyle = th.railGlow;
    ctx.shadowColor = th.railGlow;
    ctx.shadowBlur = 12;
    ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(gL_F.x, gL_F.y); ctx.lineTo(gL_N.x, gL_N.y); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(gR_F.x, gR_F.y); ctx.lineTo(gR_N.x, gR_N.y); ctx.stroke();
    ctx.restore();

    // 4. Varnished Maple Bowling Lane Surface + Overhead Ceiling Light Specular Reflections!
    const laneGrad = ctx.createLinearGradient(0, lL_F.y, 0, CH);
    laneGrad.addColorStop(0, th.laneB);
    laneGrad.addColorStop(0.45, th.laneA);
    laneGrad.addColorStop(1, th.laneB);
    drawPoly([lL_F, lR_F, lR_N, lL_N], laneGrad, 'rgba(255, 240, 200, 0.40)', 1.5);

    ctx.save();
    drawPoly([lL_F, lR_F, lR_N, lL_N], null);
    ctx.clip();
    if (spriteReady('lane_maple')) {
      ctx.globalAlpha = th.texAlpha;
      ctx.drawImage(SPRITES.lane_maple, Math.min(lL_N.x, lL_F.x), lL_F.y, Math.max(lR_N.x, lR_F.x) - Math.min(lL_N.x, lL_F.x), CH - lL_F.y);
      ctx.globalAlpha = 1;
    }
    // Individual varnished maple boards converging in 3D perspective
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.16)';
    ctx.lineWidth = 1;
    for (let k = -6; k <= 6; k++) {
      const bx = (k / 7) * LANE.halfW;
      const a = project3D(bx, 0, LANE.deckEndZ), c = project3D(bx, 0, nearZ);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(c.x, c.y); ctx.stroke();
    }
    // Subtle oil-pattern zone sheen transition at 38ft (z = oilEndZ)!
    const oilLineL = project3D(-LANE.halfW, 0, LANE.oilEndZ);
    const oilLineR = project3D( LANE.halfW, 0, LANE.oilEndZ);
    const sheenG = ctx.createLinearGradient(0, oilLineL.y, 0, CH);
    sheenG.addColorStop(0, 'rgba(255, 252, 238, 0.04)');
    sheenG.addColorStop(0.35, 'rgba(255, 252, 238, 0.15)');
    sheenG.addColorStop(1, 'rgba(255, 252, 238, 0.06)');
    ctx.fillStyle = sheenG;
    ctx.fillRect(0, oilLineL.y, CW, CH - oilLineL.y);

    // Twin overhead fluorescent tube reflections gliding down the glossy wood!
    for (const rx of [-0.24, 0.24]) {
      const r0 = project3D(rx, 0, LANE.deckEndZ), r1 = project3D(rx, 0, nearZ);
      ctx.strokeStyle = 'rgba(255, 252, 244, 0.14)';
      ctx.lineWidth = 12;
      ctx.beginPath(); ctx.moveTo(r0.x, r0.y); ctx.lineTo(r1.x, r1.y); ctx.stroke();
    }

    // 5. Real Mirrored Glossy Floor Reflections of Pins & Ball directly inside clipped maple surface!
    const b = state.ball;
    const activeBallKey = state.activePlayer === 1 ? 'ball_crimson' : BALL_SKINS[state.ballSkinIdx].key;
    for (const pin of state.pins) {
      if (pin.removed || pin.y > 0.35) continue;
      const gP = project3D(pin.x, 0, pin.z);
      drawPinFromAtlas(pin, gP.x, gP.y + 2, gP.scale * 0.44, true);
    }
    if (!b.inGutter && b.z < LANE.deckEndZ) {
      const bG = project3D(b.x, 0, b.z);
      drawBallFromAtlas(activeBallKey, b, bG.x, bG.y + bG.scale * LANE.ballR * 0.72, bG.scale * LANE.ballR * 2.1, true);
    }
    ctx.restore();

    // 6. Foul Line & Official 7 Target Arrows
    if (1.25 > state.cam.z + 0.5) {
      const fL = project3D(-LANE.halfW, 0, 1.25), fR = project3D(LANE.halfW, 0, 1.25);
      ctx.strokeStyle = 'rgba(248, 113, 113, 0.72)';
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(fL.x, fL.y); ctx.lineTo(fR.x, fR.y); ctx.stroke();
    }
    for (let i = -3; i <= 3; i++) {
      const ax = i * 0.14;
      const az = 4.6 + (3 - Math.abs(i)) * 0.38;
      if (az <= state.cam.z + 0.6) continue;
      drawPoly([
        project3D(ax, 0, az + 0.46),
        project3D(ax - 0.032, 0, az),
        project3D(ax + 0.032, 0, az)
      ], th.arrowCol);
    }

    // 7. Interactive Oil-Break Curved Trajectory Preview (shows exact hook bite past oil line!)
    if (state.showGuide && state.phase === 'aim' && !state.matchOver) {
      const pvVx = state.drag.active ? state.drag.aimPreviewVx : 0;
      const pvSp = state.drag.active ? state.drag.aimPreviewSpin : 0;
      const estVz = state.drag.active ? state.drag.aimPreviewSpeed : 11.8;
      ctx.save();
      ctx.strokeStyle = state.drag.active ? '#38e8ff' : 'rgba(248, 222, 157, 0.64)';
      ctx.lineWidth = state.drag.active ? 3.4 : 2.2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      let simX = b.x, simVx = pvVx, simZ = b.z;
      const stepT = 0.055;
      for (let i = 0; i <= 26; i++) {
        const pt = project3D(clamp(simX, -LANE.halfW + 0.04, LANE.halfW - 0.04), 0.02, simZ);
        if (i === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y);
        if (simZ >= LANE.headPinZ) break;
        const hookM = simZ >= LANE.oilEndZ ? 1.45 : 0.20;
        simVx += pvSp * hookM * stepT;
        simX += simVx * stepT;
        simZ += estVz * stepT;
      }
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // 8. Glowing Motion Trail behind rolling ball
    if (b.trail.length > 1) {
      for (let i = 0; i < b.trail.length; i++) {
        const tp = b.trail[i];
        if (tp.z <= state.cam.z + 0.5) continue;
        const frac = (i + 1) / b.trail.length;
        const sp = project3D(tp.x, 0.02, tp.z);
        const r = sp.scale * LANE.ballR * (0.35 + frac * 0.62);
        ctx.save();
        ctx.fillStyle = `rgba(56, 232, 255, ${(frac * 0.24).toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(sp.x, sp.y, r, r * 0.38, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // 9. Depth-Sorted 288-Frame 3D PBR Sprites (10 Pins + 3D Rolling Ball!)
    const drawList = [];
    for (const pin of state.pins) {
      if (!pin.removed && pin.z > state.cam.z + 0.6) drawList.push({ kind: 'pin', z: pin.z, ref: pin });
    }
    if (b.z < LANE.deckEndZ + 0.5 && b.z > state.cam.z + 0.55) {
      drawList.push({ kind: 'ball', z: b.z, ref: b });
    }
    drawList.sort((a, bItem) => bItem.z - a.z);

    for (const item of drawList) {
      if (item.kind === 'pin') {
        const pin = item.ref;
        const gP = project3D(pin.x, 0, pin.z);
        const aP = project3D(pin.x, pin.y, pin.z);
        const sz = aP.scale * 0.45;
        // Soft ambient occlusion ground shadow
        ctx.save();
        ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
        ctx.beginPath();
        ctx.ellipse(gP.x, gP.y + 1, sz * 0.22, sz * 0.08, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        drawPinFromAtlas(pin, aP.x, aP.y, sz, false);
      } else {
        const gP = project3D(b.x, 0, b.z);
        const aP = project3D(b.x, b.y, b.z);
        const sz = aP.scale * LANE.ballR * 2.18;
        ctx.save();
        ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
        ctx.beginPath();
        ctx.ellipse(gP.x + 2, gP.y + 3, sz * 0.46, sz * 0.19, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        drawBallFromAtlas(activeBallKey, b, aP.x, aP.y, sz, false);
      }
    }

    // 10. Mechanical 3D Pinsetter Sweep Bar Animation between throws!
    if (state.phase === 'sweeping') {
      const p = state.sweepProg;
      const dropY = p < 0.25 ? (1.15 - (p / 0.25) * 0.95) : (p > 0.78 ? (0.20 + ((p - 0.78) / 0.22) * 0.95) : 0.20);
      const sweepZ = p < 0.25 ? (LANE.headPinZ - 0.45) : (p < 0.78 ? (LANE.headPinZ - 0.45 + ((p - 0.25) / 0.53) * 1.65) : LANE.deckEndZ - 0.6);
      const sL = project3D(-LANE.halfW * 1.04, dropY, sweepZ);
      const sR = project3D( LANE.halfW * 1.04, dropY, sweepZ);
      const barH = Math.max(8, sL.scale * 0.14);
      const bGrad = ctx.createLinearGradient(0, sL.y - barH, 0, sL.y);
      bGrad.addColorStop(0, '#475569');
      bGrad.addColorStop(0.5, '#cbd5e1');
      bGrad.addColorStop(1, '#1e293b');
      ctx.fillStyle = bGrad;
      ctx.fillRect(sL.x, sL.y - barH, sR.x - sL.x, barH);
      ctx.strokeStyle = th.railGlow;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(sL.x, sL.y - barH, sR.x - sL.x, barH);
    }

    // 11. 3D Impact Sparks
    for (const p of state.particles) {
      if (p.z <= state.cam.z + 0.5) continue;
      const pp = project3D(p.x, p.y, p.z);
      const alpha = 1 - p.age / p.maxAge;
      ctx.save();
      ctx.fillStyle = p.color;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(pp.x, pp.y, Math.max(1.6, pp.scale * 0.026 * alpha), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  // --------------------------------------------------------------------------
  // 12. SWIPE-TO-ROLL + HOOK CURVE CONTROLS & UI HANDLERS
  // --------------------------------------------------------------------------
  function canHumanThrow() {
    if (state.matchOver || state.phase !== 'aim') return false;
    if (state.mode === 'ai' && state.activePlayer === 1) return false;
    return true;
  }

  function getCanvasPos(e) {
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  canvas.addEventListener('pointerdown', (e) => {
    sound.unlock();
    if (!canHumanThrow()) return;
    const pt = getCanvasPos(e);
    canvas.setPointerCapture(e.pointerId);
    state.drag.active = true;
    state.drag.pointerId = e.pointerId;
    state.drag.points = [{ x: pt.x, y: pt.y, t: performance.now() }];
    state.drag.aimPreviewVx = 0;
    state.drag.aimPreviewSpin = 0;
    state.drag.aimPreviewSpeed = 11.8;
    if (pt.y > CH * 0.56) {
      state.ball.x = screenXToLaneX(pt.x);
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!state.drag.active || e.pointerId !== state.drag.pointerId) return;
    const pt = getCanvasPos(e);
    state.drag.points.push({ x: pt.x, y: pt.y, t: performance.now() });
    if (state.drag.points.length > 26) state.drag.points.shift();

    const first = state.drag.points[0];
    const dy = first.y - pt.y;
    if (dy < 26) {
      state.ball.x = screenXToLaneX(pt.x);
      state.drag.aimPreviewVx = 0;
      state.drag.aimPreviewSpin = 0;
    } else {
      const dx = pt.x - first.x;
      state.drag.aimPreviewVx = clamp((dx / Math.max(85, CW * 0.45)) * 1.45, -1.55, 1.55);
      const mid = state.drag.points[Math.floor(state.drag.points.length * 0.5)];
      const curvePx = (pt.x - mid.x) - (mid.x - first.x);
      state.drag.aimPreviewSpin = clamp((curvePx / Math.max(58, CW * 0.34)) * 2.15, -1.85, 1.85);
    }
  });

  function handlePointerRelease(e) {
    if (!state.drag.active || e.pointerId !== state.drag.pointerId) return;
    state.drag.active = false;
    state.drag.pointerId = null;

    const pts = state.drag.points;
    if (pts.length < 2) return;
    const first = pts[0], last = pts[pts.length - 1];
    const dy = first.y - last.y;
    if (dy < 34) return;

    const dtSec = Math.max(0.06, (last.t - first.t) / 1000);
    const swipeSpeed = dy / dtSec;
    const powerNorm = clamp((swipeSpeed - 200) / 1350, 0.16, 1.0);
    const speedZ = 8.8 + powerNorm * 5.6; // 8.8 to 14.4 m/s (~18–29 km/h realistic lane transit!)

    const dx = last.x - first.x;
    const vx = clamp((dx / Math.max(88, CW * 0.46)) * 1.45, -1.55, 1.55);

    const mid = pts[Math.floor(pts.length * 0.5)];
    const curvePx = (last.x - mid.x) - (mid.x - first.x);
    const spin = clamp((curvePx / Math.max(60, CW * 0.35)) * 2.25, -1.95, 1.95);

    launchBall(state.ball.x, vx, speedZ, spin);
  }
  canvas.addEventListener('pointerup', handlePointerRelease);
  canvas.addEventListener('pointercancel', handlePointerRelease);

  // Top Bar Controls
  dom.btnTheme.addEventListener('click', () => {
    sound.playPop();
    state.theme = THEME_KEYS[(THEME_KEYS.indexOf(state.theme) + 1) % THEME_KEYS.length];
    syncModalChoices();
    syncUI();
    showToast(`אולם: ${THEMES[state.theme].name}`, '', 1050);
  });

  dom.btnSound.addEventListener('click', () => {
    sound.muted = !sound.muted;
    dom.soundSvg.innerHTML = sound.muted
      ? '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/>'
      : '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a9.5 9.5 0 0 1 0 14"/>';
  });

  dom.btnMenu.addEventListener('click', () => {
    syncStatsModal();
    syncModalChoices();
    dom.setupModal.classList.remove('hidden');
  });

  dom.btnCloseSetup.addEventListener('click', () => dom.setupModal.classList.add('hidden'));

  dom.btnBallSkin.addEventListener('click', () => {
    sound.playPop();
    state.ballSkinIdx = (state.ballSkinIdx + 1) % BALL_SKINS.length;
    syncUI();
    showToast(BALL_SKINS[state.ballSkinIdx].name, '', 950);
  });

  dom.btnGuide.addEventListener('click', () => {
    sound.playPop();
    state.showGuide = !state.showGuide;
    syncUI();
  });

  dom.btnFramesQuick.addEventListener('click', () => {
    sound.playPop();
    state.totalFrames = state.totalFrames === 10 ? 5 : 10;
    startNewMatch();
    showToast(`משחק ${state.totalFrames} פריימים!`, '', 1100);
  });

  dom.btnRestart.addEventListener('click', () => { sound.unlock(); startNewMatch(); });

  let pendingMode = state.mode, pendingDiff = state.diff, pendingTheme = state.theme;
  function syncModalChoices() {
    pendingMode = state.mode; pendingDiff = state.diff; pendingTheme = state.theme;
    dom.modeChoices.querySelectorAll('.choice-card').forEach(b => b.classList.toggle('selected', b.dataset.mode === pendingMode));
    dom.diffChoices.querySelectorAll('.choice-card').forEach(b => b.classList.toggle('selected', b.dataset.diff === pendingDiff));
    dom.themeChoices.querySelectorAll('.choice-card').forEach(b => b.classList.toggle('selected', b.dataset.theme === pendingTheme));
    dom.aiConfigWrap.style.display = pendingMode === 'ai' ? 'block' : 'none';
  }

  dom.modeChoices.addEventListener('click', (e) => {
    const b = e.target.closest('.choice-card');
    if (!b) return;
    pendingMode = b.dataset.mode;
    dom.modeChoices.querySelectorAll('.choice-card').forEach(el => el.classList.toggle('selected', el === b));
    dom.aiConfigWrap.style.display = pendingMode === 'ai' ? 'block' : 'none';
  });
  dom.diffChoices.addEventListener('click', (e) => {
    const b = e.target.closest('.choice-card');
    if (!b) return;
    pendingDiff = b.dataset.diff;
    dom.diffChoices.querySelectorAll('.choice-card').forEach(el => el.classList.toggle('selected', el === b));
  });
  dom.themeChoices.addEventListener('click', (e) => {
    const b = e.target.closest('.choice-card');
    if (!b) return;
    pendingTheme = b.dataset.theme;
    dom.themeChoices.querySelectorAll('.choice-card').forEach(el => el.classList.toggle('selected', el === b));
  });

  dom.btnPlayNow.addEventListener('click', () => {
    sound.unlock();
    state.mode = pendingMode; state.diff = pendingDiff; state.theme = pendingTheme;
    dom.setupModal.classList.add('hidden');
    startNewMatch();
  });
  dom.btnRematch.addEventListener('click', () => { sound.unlock(); startNewMatch(); });
  dom.btnEndMenu.addEventListener('click', () => {
    dom.endModal.classList.add('hidden');
    syncStatsModal(); syncModalChoices();
    dom.setupModal.classList.remove('hidden');
  });

  // --------------------------------------------------------------------------
  // 13. BOOT & 60 FPS RENDER LOOP
  // --------------------------------------------------------------------------
  syncStatsModal();
  syncModalChoices();
  syncUI();

  let lastTs = performance.now();
  function loop(ts) {
    const dt = Math.min(0.04, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    stepPhysics(dt);
    renderAlley();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
