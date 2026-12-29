/* ============================================================================
 * OmniBeat Bowling Pro 3D — 3D PBR Sprite Bowling Alley + 10-Pin Multi-Body Physics
 * 4 Dedicated AI Bowler Engines + Official 10-Frame Scoring + Streamed & Offline Audio
 * ============================================================================ */
(() => {
  'use strict';

  // --------------------------------------------------------------------------
  // 1. LANE DIMENSIONS (Meters) & 3 ALLEY THEMES
  //    Lane width = 1.06m (x ∈ [-0.53, +0.53]), Gutters x ∈ [-0.72, -0.53] & [0.53, 0.72]
  //    Foul line z = 0.0m, Headpin z = 18.2m, Pin deck z = 18.2m..19.3m
  // --------------------------------------------------------------------------
  const LANE = {
    halfW: 0.53,
    gutterOuter: 0.72,
    length: 19.8,
    headPinZ: 18.0,
    ballR: 0.112,
    pinR: 0.064
  };

  const THEMES = {
    maple: {
      name: 'מייפל קלאסי',
      shortName: 'מייפל',
      bgTop: '#070b14',
      bgMid: '#12182b',
      laneA: '#c68c44',
      laneB: '#a97230',
      gutterCol: '#131926',
      railGlow: '#38e8ff',
      arrowCol: 'rgba(65, 36, 12, 0.78)',
      texAlpha: 0.36
    },
    cosmic: {
      name: 'קוסמי ניאון',
      shortName: 'ניאון',
      bgTop: '#050414',
      bgMid: '#170a32',
      laneA: '#1e1646',
      laneB: '#161036',
      gutterCol: '#09061a',
      railGlow: '#e879f9',
      arrowCol: 'rgba(56, 232, 255, 0.85)',
      texAlpha: 0.12
    },
    royal: {
      name: 'רויאל כהה',
      shortName: 'רויאל',
      bgTop: '#060911',
      bgMid: '#121622',
      laneA: '#4e3524',
      laneB: '#3a2518',
      gutterCol: '#0b0e18',
      railGlow: '#f0ca72',
      arrowCol: 'rgba(240, 202, 114, 0.78)',
      texAlpha: 0.24
    }
  };
  const THEME_KEYS = ['maple', 'cosmic', 'royal'];

  const BALL_SKINS = [
    { key: 'ball_cyan',    name: 'כדור ציאן', src: 'sprites/ball_cyan.png' },
    { key: 'ball_gold',    name: 'כדור זהב',  src: 'sprites/ball_gold.png' },
    { key: 'ball_crimson', name: 'כדור אודם', src: 'sprites/ball_crimson.png' }
  ];

  // Official equilateral 10-pin rack layout (spacing = 0.305m)
  const PIN_SP = 0.285;
  const PIN_ROW_Z = 0.255;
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
  // 3. 3D SPRITE LOADER
  // --------------------------------------------------------------------------
  const SPRITES = {};
  const SPRITE_LIST = [
    ['pin_stand', 'sprites/pin_stand.png'],
    ['pin_fall', 'sprites/pin_fall.png'],
    ['ball_cyan', 'sprites/ball_cyan.png'],
    ['ball_crimson', 'sprites/ball_crimson.png'],
    ['ball_gold', 'sprites/ball_gold.png'],
    ['lane_maple', 'sprites/lane_maple.png'],
    ['ad_alley', 'sprites/ad_omnibeat_alley.png']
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
      this.playSample('roll', 0.78, 1.0, panX);
    }
    playPinCrash(heavy = false, panX = 0) {
      const now = performance.now();
      if (!heavy && now - this.lastPinMs < 55) return;
      this.lastPinMs = now;
      if (this.muted) return;
      this.unlock();
      this.vibrate(heavy ? 32 : 16);
      if (heavy) {
        if (this.playSample('pin_strike', 0.96, 1.0, panX)) return;
      }
      if (this.playSample('pin_hit', heavy ? 0.94 : 0.72, 0.92 + Math.random() * 0.22, panX)) return;
      this.playWoodKnock(heavy);
    }
    playGutter(panX = 0) {
      if (this.muted) return;
      this.unlock();
      this.vibrate(18);
      this.playSample('gutter', 0.82, 0.95, panX);
    }
    playCheer() {
      if (this.muted) return;
      this.unlock();
      this.playSample('cheer', 0.62, 1.0, 0);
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
      o.frequency.setValueAtTime(heavy ? 480 : 680, t);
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
  //    Each plans a live physical throw { startX, vx, vz, spin } based on standing pins!
  // --------------------------------------------------------------------------
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function rand(a, b) { return a + Math.random() * (b - a); }

  function solveThrowToTarget(startX, targetX, speedZ, spin) {
    // Ball starts at (startX, 0) and arrives at z = headPinZ in time T = headPinZ / speedZ
    // Lateral motion: x(T) = startX + vx*T + 0.5*spin*T^2 (where spin kicks in after oil break!)
    const T = LANE.headPinZ / speedZ;
    const hookFactor = 0.32 * spin * T * T;
    const vx = (targetX - startX - hookFactor) / T;
    return { startX, vx, vz: speedZ, spin };
  }

  function findSpareTargetX(standingPins) {
    if (standingPins.length === 0) return 0;
    if (standingPins.length === 10) return 0.068; // Classic 1-3 right-handed strike pocket!
    let sx = 0;
    for (const p of standingPins) sx += p.x;
    return sx / standingPins.length;
  }

  // ENGINE 1: NOVICE BOWLER (ELO 850) — Straight amateur rolls, wide aim jitter
  class NoviceBowlerAI {
    constructor() {
      this.id = 'novice';
      this.name = 'AI מתחיל';
      this.elo = 'ELO 850';
      this.scoreMult = 1.0;
    }
    planThrow(standingPins) {
      const target = findSpareTargetX(standingPins) + rand(-0.34, 0.34);
      const startX = clamp(rand(-0.22, 0.22), -0.36, 0.36);
      const speedZ = rand(10.8, 12.6);
      const spin = rand(-0.10, 0.10);
      return solveThrowToTarget(startX, target, speedZ, spin);
    }
  }

  // ENGINE 2: TACTICAL BOWLER (ELO 1450) — League bowler with light pocket hook & spare aim
  class TacticalBowlerAI {
    constructor() {
      this.id = 'tactical';
      this.name = 'AI טקטיקן';
      this.elo = 'ELO 1450';
      this.scoreMult = 1.4;
    }
    planThrow(standingPins) {
      const isFull = standingPins.length === 10;
      const target = findSpareTargetX(standingPins) + rand(-0.16, 0.16);
      const startX = isFull ? rand(0.08, 0.22) : clamp(-target * 0.45, -0.35, 0.35);
      const speedZ = rand(12.8, 14.4);
      const spin = isFull ? rand(-0.42, -0.22) : rand(-0.12, 0.12);
      return solveThrowToTarget(startX, target, speedZ, spin);
    }
  }

  // ENGINE 3: MASTER BOWLER (ELO 2050) — Pro Tour high-rev pocket curve & disciplined spares
  class MasterBowlerAI {
    constructor() {
      this.id = 'master';
      this.name = 'AI אמן';
      this.elo = 'ELO 2050';
      this.scoreMult = 2.0;
    }
    planThrow(standingPins) {
      const isFull = standingPins.length === 10;
      const target = (isFull ? 0.068 : findSpareTargetX(standingPins)) + rand(-0.075, 0.075);
      const startX = isFull ? rand(0.16, 0.28) : clamp(-target * 0.55, -0.38, 0.38);
      const speedZ = rand(14.4, 15.8);
      const spin = isFull ? rand(-0.78, -0.52) : (Math.abs(target) > 0.25 ? -Math.sign(target) * 0.18 : 0);
      return solveThrowToTarget(startX, target, speedZ, spin);
    }
  }

  // ENGINE 4: GRANDMASTER BOWLER (ELO 2550) — PBA Champion precision pocket cranker & split converter!
  class GrandmasterBowlerAI {
    constructor() {
      this.id = 'grandmaster';
      this.name = 'AI רב-אמן';
      this.elo = 'ELO 2550';
      this.scoreMult = 3.0;
    }
    planThrow(standingPins) {
      const isFull = standingPins.length === 10;
      const pocket = (Math.random() < 0.85 ? 0.065 : -0.065);
      const target = (isFull ? pocket : findSpareTargetX(standingPins)) + rand(-0.028, 0.028);
      const startX = isFull ? (Math.sign(pocket) * 0.26) : clamp(-target * 0.62, -0.40, 0.40);
      const speedZ = rand(15.6, 16.8);
      const spin = isFull ? (-Math.sign(pocket) * rand(0.82, 1.02)) : 0;
      return solveThrowToTarget(startX, target, speedZ, spin);
    }
  }

  const AI_ENGINES = {
    novice: new NoviceBowlerAI(),
    tactical: new TacticalBowlerAI(),
    master: new MasterBowlerAI(),
    grandmaster: new GrandmasterBowlerAI()
  };

  // --------------------------------------------------------------------------
  // 6. OFFICIAL BOWLING SCORING ENGINE (Supports 10 Frames or 5-Frame Quick Blitz!)
  // --------------------------------------------------------------------------
  function createPlayerMatch(totalFrames) {
    return {
      rolls: [],
      frameIdx: 0,
      rollInFrame: 0,
      done: false,
      strikes: 0,
      spares: 0,
      bestRoll: 0,
      totalFrames
    };
  }

  function computeScorecard(rolls, totalFrames) {
    const frames = [];
    let r = 0;
    let runningTotal = 0;

    for (let f = 0; f < totalFrames; f++) {
      const isLast = (f === totalFrames - 1);
      if (!isLast) {
        const r1 = rolls[r];
        if (r1 === undefined) {
          frames.push({ idx: f + 1, sym: ['', ''], total: null });
          continue;
        }
        if (r1 === 10) {
          const b1 = rolls[r + 1], b2 = rolls[r + 2];
          let tot = null;
          if (b1 !== undefined && b2 !== undefined) {
            runningTotal += 10 + b1 + b2;
            tot = runningTotal;
          }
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
              if (b1 !== undefined) {
                runningTotal += 10 + b1;
                tot = runningTotal;
              }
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
        // Final frame (allows up to 3 rolls on strike or spare!)
        const r1 = rolls[r], r2 = rolls[r + 1], r3 = rolls[r + 2];
        const syms = [];
        if (r1 !== undefined) syms.push(r1 === 10 ? 'X' : (r1 === 0 ? '-' : String(r1)));
        if (r2 !== undefined) {
          if (r1 < 10 && r1 + r2 === 10) syms.push('/');
          else syms.push(r2 === 10 ? 'X' : (r2 === 0 ? '-' : String(r2)));
        }
        if (r3 !== undefined) {
          if (r1 === 10 && r2 < 10 && r2 + r3 === 10) syms.push('/');
          else syms.push(r3 === 10 ? 'X' : (r3 === 0 ? '-' : String(r3)));
        }
        let tot = null;
        if (r1 !== undefined && r2 !== undefined) {
          const needsThird = (r1 === 10) || (r1 + r2 === 10);
          if (!needsThird) {
            runningTotal += r1 + r2;
            tot = runningTotal;
          } else if (r3 !== undefined) {
            runningTotal += r1 + r2 + r3;
            tot = runningTotal;
          }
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
  function saveStats(st) {
    try { localStorage.setItem(STATS_KEY, JSON.stringify(st)); } catch (_) {}
  }

  function createFreshPins() {
    return RACK_COORDS.map(c => ({
      id: c.id,
      x: c.x, z: c.z, y: 0,
      vx: 0, vz: 0, vy: 0,
      tilt: 0, vTilt: 0,
      rot: 0, vRot: 0,
      down: false,
      removed: false
    }));
  }

  const state = {
    mode: 'ai',          // 'ai' | 'pvp'
    diff: 'tactical',    // 'novice' | 'tactical' | 'master' | 'grandmaster'
    totalFrames: 10,     // 10 | 5
    theme: 'maple',      // 'maple' | 'cosmic' | 'royal'
    ballSkinIdx: 0,
    showGuide: true,
    matchOver: false,

    players: [createPlayerMatch(10), createPlayerMatch(10)],
    activePlayer: 0,     // 0 = You/P1, 1 = AI/P2

    // Turn phases: 'aim' | 'ai_prep' | 'rolling' | 'settling'
    phase: 'aim',
    phaseTimer: 0,
    pins: createFreshPins(),
    pinsStandingAtStart: 10,

    // Ball 3D physical state
    ball: {
      x: 0, z: 0.6, y: LANE.ballR,
      vx: 0, vz: 0, spin: 0,
      rotAngle: 0,
      inGutter: false,
      crashedDeck: false,
      trail: []
    },

    // Touch drag-and-flick launch state
    drag: {
      active: false,
      pointerId: null,
      points: [],        // { x, y, t }
      aimPreviewVx: 0,
      aimPreviewSpin: 0,
      aimPower: 0
    },

    shake: 0,
    particles: [],
    toastTimer: null,
    stats: loadStats()
  };

  function getActiveAI() {
    return AI_ENGINES[state.diff] || AI_ENGINES.tactical;
  }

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

  function spawnParticles(x, y, z, color, count = 16) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 0.6 + Math.random() * 2.2;
      state.particles.push({
        x, y, z,
        vx: Math.cos(a) * spd,
        vy: 0.8 + Math.random() * 2.2,
        vz: Math.sin(a) * spd,
        color,
        age: 0,
        maxAge: 0.45 + Math.random() * 0.25
      });
    }
  }

  // --------------------------------------------------------------------------
  // 8. 3D PERSPECTIVE ALLEY CAMERA PROJECTION
  // --------------------------------------------------------------------------
  let CW = 360, CH = 480, DPR = 1;
  const CAM = { eyeY: 1.35, eyeZ: -3.25, fov: 440, horY: 100 };

  function resizeCanvas() {
    const rect = dom.alleyStage.getBoundingClientRect();
    CW = Math.max(240, rect.width);
    CH = Math.max(280, rect.height);
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(CW * DPR);
    canvas.height = Math.round(CH * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    updateCamera();
  }
  window.addEventListener('resize', resizeCanvas);

  function updateCamera() {
    // Fit lane + twin gutters cleanly at foul line (z = 0) with deep vanishing perspective to pin deck (z = 19.2)!
    const distFoul = -CAM.eyeZ;
    const halfPxAtFoul = Math.min(CW * 0.44, CH * 0.42);
    CAM.fov = (halfPxAtFoul * distFoul) / LANE.gutterOuter;
    CAM.horY = CH * 0.25;
  }
  resizeCanvas();

  function project3D(wx, wy, wz) {
    const dz = Math.max(0.55, wz - CAM.eyeZ);
    const scale = CAM.fov / dz;
    const sx = CW * 0.5 + wx * scale;
    const sy = CAM.horY - (wy - CAM.eyeY) * scale;
    return { x: sx, y: sy, scale, dz };
  }

  function screenXToLaneX(sx) {
    const sc = CAM.fov / (0.6 - CAM.eyeZ);
    return clamp((sx - CW * 0.5) / sc, -LANE.halfW + 0.08, LANE.halfW - 0.08);
  }

  // --------------------------------------------------------------------------
  // 9. MATCH LIFECYCLE, TURN TRANSITIONS & 10-PIN PHYSICS
  // --------------------------------------------------------------------------
  function resetBallAtApproach(startX = 0) {
    state.ball.x = clamp(startX, -LANE.halfW + 0.08, LANE.halfW - 0.08);
    state.ball.z = 0.55;
    state.ball.y = LANE.ballR;
    state.ball.vx = 0;
    state.ball.vz = 0;
    state.ball.spin = 0;
    state.ball.inGutter = false;
    state.ball.crashedDeck = false;
    state.ball.trail = [];
  }

  function startNewMatch() {
    state.players = [createPlayerMatch(state.totalFrames), createPlayerMatch(state.totalFrames)];
    state.activePlayer = 0;
    state.matchOver = false;
    state.pins = createFreshPins();
    state.pinsStandingAtStart = 10;
    state.particles = [];
    state.shake = 0;
    resetBallAtApproach(0);
    state.phase = 'aim';
    state.phaseTimer = 0;
    dom.endModal.classList.add('hidden');
    syncUI();
    showToast('עלה למסלול — החלק למעלה לזריקה!', '', 1300);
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

  function finishCurrentRoll() {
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
      showToast('STRIKE! מכה מושלמת!', 'strike', 1650);
      flashDelta(isP1 ? dom.botDelta : dom.topDelta, 'STRIKE!');
      sound.playCheer();
    } else if (isSpare) {
      pl.spares++;
      showToast('SPARE! ניקוי מושלם!', 'strike', 1500);
      flashDelta(isP1 ? dom.botDelta : dom.topDelta, 'SPARE /');
      sound.playCheer();
    } else if (isGutter) {
      showToast('לתעלה! ללא ניקוד', 'gutter', 1200);
    } else {
      showToast(`הופלו ${knockedNow} פינים`, '', 1150);
      flashDelta(isP1 ? dom.botDelta : dom.topDelta, '+' + knockedNow);
    }

    // Advance bowling frame rules (including 10th/final frame bonus rolls!)
    let frameFinished = false;
    let resetRack = false;

    if (!isLastFrame) {
      if (pl.rollInFrame === 0) {
        if (knockedNow === 10) {
          frameFinished = true;
          resetRack = true;
        } else {
          pl.rollInFrame = 1;
          // Clear fallen pins only!
          for (const p of state.pins) if (p.down) p.removed = true;
        }
      } else {
        frameFinished = true;
        resetRack = true;
      }
    } else {
      // Final Frame Rules!
      if (pl.rollInFrame === 0) {
        pl.rollInFrame = 1;
        if (knockedNow === 10) resetRack = true;
        else for (const p of state.pins) if (p.down) p.removed = true;
      } else if (pl.rollInFrame === 1) {
        const prevRoll = pl.rolls[pl.rolls.length - 2];
        const earnedBonus = (prevRoll === 10) || (prevRoll + knockedNow === 10);
        if (earnedBonus) {
          pl.rollInFrame = 2;
          if (knockedNow === 10 || (prevRoll < 10 && prevRoll + knockedNow === 10)) resetRack = true;
          else for (const p of state.pins) if (p.down) p.removed = true;
        } else {
          frameFinished = true;
          resetRack = true;
        }
      } else {
        frameFinished = true;
        resetRack = true;
      }
    }

    if (frameFinished) {
      pl.frameIdx++;
      pl.rollInFrame = 0;
      if (pl.frameIdx >= state.totalFrames) pl.done = true;
      // Switch active bowler if other player isn't done
      const other = 1 - state.activePlayer;
      if (!state.players[other].done) state.activePlayer = other;
      resetRack = true;
    }

    // Check if BOTH players finished all frames -> Match Over!
    if (state.players[0].done && state.players[1].done) {
      state.matchOver = true;
      syncUI();
      setTimeout(() => finishMatch(), 900);
      return;
    }

    if (resetRack) state.pins = createFreshPins();
    resetBallAtApproach(0);

    if (state.mode === 'ai' && state.activePlayer === 1) {
      state.phase = 'ai_prep';
      state.phaseTimer = 0.85;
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
    dom.endP1Img.src = BALL_SKINS[state.ballSkinIdx].src;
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

  function stepPhysics(dt) {
    state.shake = Math.max(0, state.shake - dt * 3.5);
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.age += dt;
      if (p.age >= p.maxAge) { state.particles.splice(i, 1); continue; }
      p.vy -= 6.5 * dt;
      p.x += p.vx * dt;
      p.y = Math.max(0.02, p.y + p.vy * dt);
      p.z += p.vz * dt;
    }

    if (state.matchOver) return;

    if (state.phase === 'ai_prep') {
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) {
        const standing = state.pins.filter(p => !p.removed && !p.down);
        const plan = getActiveAI().planThrow(standing);
        launchBall(plan.startX, plan.vx, plan.vz, plan.spin);
      }
      return;
    }

    if (state.phase !== 'rolling' && state.phase !== 'settling') return;

    const b = state.ball;
    const substeps = 6;
    const h = dt / substeps;

    for (let s = 0; s < substeps; s++) {
      // Advance bowling ball
      if (b.z < LANE.length + 1.2) {
        if (!b.inGutter) {
          // Oiled front half -> dry backend hook! Spin bites harder past z = 8m!
          const dryGrip = b.z > 6.5 ? 1.15 : 0.35;
          b.vx += b.spin * dryGrip * h;
          b.x += b.vx * h;
          b.z += b.vz * h;
          b.rotAngle += b.vz * h * 4.5;

          // Check gutter drop!
          if (Math.abs(b.x) > LANE.halfW + 0.015) {
            b.inGutter = true;
            b.x = Math.sign(b.x) * (LANE.halfW + 0.095);
            b.vx = 0;
            b.spin = 0;
            sound.playGutter(clamp(b.x / LANE.gutterOuter, -0.85, 0.85));
          }
        } else {
          // Rolls straight down the dark gutter channel
          b.z += b.vz * 0.92 * h;
          b.rotAngle += b.vz * h * 3.8;
        }
      }

      // Ball-to-Pin Elastic Collisions (massive ball momentum transfers cleanly to pins!)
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
            pin.x = b.x + nx * (minD + 0.004);
            pin.z = b.z + nz * (minD + 0.004);

            const impactSpd = Math.hypot(b.vx, b.vz);
            const scatter = 0.85 + Math.random() * 0.35;
            pin.vx += nx * impactSpd * 0.68 * scatter + b.vx * 0.35;
            pin.vz += nz * impactSpd * 0.68 * scatter + b.vz * 0.25;
            pin.vy = Math.max(pin.vy, 1.4 + Math.random() * 1.4);
            pin.vTilt = (nx >= 0 ? 1 : -1) * (6.5 + Math.random() * 5.0);
            pin.vRot = (Math.random() - 0.5) * 14;
            pin.down = true;

            // Ball only slightly deflected (heavy 15lb ball!)
            b.vx -= nx * 0.22;
            b.vz = Math.max(4.5, b.vz * 0.955);

            if (!b.crashedDeck) {
              b.crashedDeck = true;
              const isPocket = Math.abs(b.x) < 0.16 && impactSpd > 11.5;
              state.shake = isPocket ? 0.55 : 0.30;
              sound.playPinCrash(isPocket, clamp(pin.x / LANE.halfW, -0.8, 0.8));
              spawnParticles(pin.x, 0.25, pin.z, '#f8de9d', isPocket ? 22 : 12);
            } else {
              sound.playPinCrash(false, clamp(pin.x / LANE.halfW, -0.8, 0.8));
            }
          }
        }
      }

      // Pin-to-Pin Domino Chain Reactions!
      for (let i = 0; i < state.pins.length; i++) {
        const a = state.pins[i];
        if (a.removed) continue;
        for (let j = i + 1; j < state.pins.length; j++) {
          const c = state.pins[j];
          if (c.removed) continue;
          const dx = c.x - a.x;
          const dz = c.z - a.z;
          const dist = Math.hypot(dx, dz);
          const minD = LANE.pinR * 2.18;
          if (dist < minD && dist > 1e-4) {
            const nx = dx / dist;
            const nz = dz / dist;
            const overlap = (minD - dist) * 0.5;
            a.x -= nx * overlap; a.z -= nz * overlap;
            c.x += nx * overlap; c.z += nz * overlap;

            const rvx = a.vx - c.vx;
            const rvz = a.vz - c.vz;
            const vn = rvx * nx + rvz * nz;
            if (vn > 0) {
              const imp = vn * 0.82;
              a.vx -= nx * imp * 0.45; a.vz -= nz * imp * 0.45;
              c.vx += nx * imp * 0.92; c.vz += nz * imp * 0.92;
              if (Math.hypot(c.vx, c.vz) > 0.65) {
                c.down = true;
                c.vy = Math.max(c.vy, 0.8 + Math.random() * 0.8);
                c.vTilt = (nx >= 0 ? 1 : -1) * (5.5 + Math.random() * 4.5);
                sound.playPinCrash(false, clamp(c.x / LANE.halfW, -0.8, 0.8));
              }
              if (Math.hypot(a.vx, a.vz) > 0.65 && !a.down) {
                a.down = true;
                a.vTilt = (-nx >= 0 ? 1 : -1) * 5.5;
              }
            }
          }
        }
      }

      // Advance moving/tumbling pins + side kickback walls on pin deck!
      for (const pin of state.pins) {
        if (pin.removed) continue;
        if (pin.down || Math.abs(pin.vx) > 0.02 || Math.abs(pin.vz) > 0.02) {
          pin.x += pin.vx * h;
          pin.z += pin.vz * h;
          pin.vy -= 9.5 * h;
          pin.y = Math.max(0, pin.y + pin.vy * h);
          if (pin.y === 0 && pin.vy < 0) pin.vy = Math.abs(pin.vy) * 0.35;
          pin.vx *= Math.pow(0.95, h * 60);
          pin.vz *= Math.pow(0.95, h * 60);
          pin.tilt = clamp(pin.tilt + pin.vTilt * h, -1.55, 1.55);
          pin.rot += pin.vRot * h;
          // Bounce off wooden pin-deck side kickbacks (causes classic messenger strikes!)
          if (Math.abs(pin.x) > LANE.gutterOuter - 0.05) {
            pin.x = Math.sign(pin.x) * (LANE.gutterOuter - 0.05);
            pin.vx = -pin.vx * 0.62;
          }
          if (pin.z > LANE.length + 0.9) {
            pin.vz *= 0.4;
          }
        }
      }
    }

    // Trail recording
    if (state.phase === 'rolling' && !b.inGutter && b.z < LANE.length) {
      b.trail.push({ x: b.x, z: b.z });
      if (b.trail.length > 22) b.trail.shift();
    }

    // Transition rolling -> settling once ball passes pin deck
    if (state.phase === 'rolling' && b.z >= LANE.length + 0.6) {
      state.phase = 'settling';
      state.phaseTimer = 1.15;
    } else if (state.phase === 'settling') {
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) {
        finishCurrentRoll();
      }
    }
  }

  // --------------------------------------------------------------------------
  // 10. UI SYNC (Scorecard Strip, Advantage Bar & Cards)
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
    dom.botBallImg.src = BALL_SKINS[state.ballSkinIdx].src;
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
          ? (state.phase === 'aim' ? 'גרור ימינה/שמאלה והחלק למעלה לזריקה' : 'הכדור על המסלול...')
          : 'ממתין לסיום התור של היריב');

    dom.topPlayerStatus.textContent = state.matchOver
      ? 'המשחק הסתיים'
      : (p1Turn
          ? (isPvp ? 'תור שחקן 2 לזרוק!' : 'מכוון לפוקט וזורק...')
          : 'ממתין לתורו במסלול');

    // Live Advantage Bar
    const diff = sc0.score - sc1.score;
    const prob = Math.round((1 / (1 + Math.exp(-diff / 28))) * 100);
    dom.evalP1Fill.style.width = clamp(prob, 8, 92) + '%';
    if (Math.abs(prob - 50) <= 4) dom.evalLabel.textContent = 'שוויון 50%';
    else if (prob > 50) dom.evalLabel.textContent = `יתרון ${prob}%`;
    else dom.evalLabel.textContent = `${isPvp ? 'שחקן 2' : 'AI'} ${100 - prob}%`;

    // Render Official Bowling Scorecard Strip for the active player (or P1 on finish)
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
  // 11. 3D BOWLING ALLEY RENDER LOOP (60 FPS)
  // --------------------------------------------------------------------------
  function drawPoly(pts, fill, stroke = null, lw = 1) {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
  }

  function renderAlley() {
    ctx.clearRect(0, 0, CW, CH);
    ctx.save();

    if (state.shake > 0.01) {
      const mag = state.shake * 8.5;
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }

    const th = THEMES[state.theme] || THEMES.maple;
    const farY = project3D(0, 0, LANE.length).y;

    // 1. Alley Backdrop Wall & Ceiling Glow
    const bg = ctx.createLinearGradient(0, 0, 0, CH);
    bg.addColorStop(0, th.bgTop);
    bg.addColorStop(0.45, th.bgMid);
    bg.addColorStop(1, '#050811');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, CW, CH);

    // 2. Overhead OmniBeat Lanes LED Marquee above the Pin Deck!
    const mL = project3D(-LANE.gutterOuter * 1.18, 1.48, LANE.length);
    const mR = project3D( LANE.gutterOuter * 1.18, 1.48, LANE.length);
    const mW = mR.x - mL.x;
    const mH = Math.max(28, mW * 0.175);
    const mY = Math.max(8, mL.y - mH * 0.65);

    // Pin deck dark recess hood beneath marquee
    const hoodL = project3D(-LANE.gutterOuter, 0, LANE.length);
    const hoodR = project3D( LANE.gutterOuter, 0, LANE.length);
    ctx.fillStyle = '#080c16';
    ctx.fillRect(hoodL.x, mY + mH - 2, hoodR.x - hoodL.x, Math.max(20, hoodL.y - (mY + mH) + 8));
    ctx.strokeStyle = th.railGlow;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 1.6;
    ctx.strokeRect(hoodL.x, mY + mH - 2, hoodR.x - hoodL.x, Math.max(20, hoodL.y - (mY + mH) + 4));
    ctx.globalAlpha = 1;

    if (spriteReady('ad_alley')) {
      ctx.save();
      ctx.shadowColor = th.railGlow;
      ctx.shadowBlur = 14;
      ctx.drawImage(SPRITES.ad_alley, mL.x, mY, mW, mH);
      ctx.restore();
    }

    // 3. Perspective Gutters (Left & Right) + Neon Bumper Rails!
    const gL_F = project3D(-LANE.gutterOuter, 0, LANE.length);
    const gL_N = project3D(-LANE.gutterOuter, 0, -1.5);
    const lL_F = project3D(-LANE.halfW, 0, LANE.length);
    const lL_N = project3D(-LANE.halfW, 0, -1.5);
    const lR_F = project3D( LANE.halfW, 0, LANE.length);
    const lR_N = project3D( LANE.halfW, 0, -1.5);
    const gR_F = project3D( LANE.gutterOuter, 0, LANE.length);
    const gR_N = project3D( LANE.gutterOuter, 0, -1.5);

    drawPoly([gL_F, lL_F, lL_N, gL_N], th.gutterCol);
    drawPoly([lR_F, gR_F, gR_N, lR_N], th.gutterCol);

    // Glowing Neon Alley Side Rails
    ctx.save();
    ctx.strokeStyle = th.railGlow;
    ctx.shadowColor = th.railGlow;
    ctx.shadowBlur = 10;
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(gL_F.x, gL_F.y); ctx.lineTo(gL_N.x, gL_N.y); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(gR_F.x, gR_F.y); ctx.lineTo(gR_N.x, gR_N.y); ctx.stroke();
    ctx.restore();

    // 4. Main Varnished Maple Bowling Lane Surface
    const laneGrad = ctx.createLinearGradient(0, lL_F.y, 0, CH);
    laneGrad.addColorStop(0, th.laneB);
    laneGrad.addColorStop(0.5, th.laneA);
    laneGrad.addColorStop(1, th.laneB);
    drawPoly([lL_F, lR_F, lR_N, lL_N], laneGrad, 'rgba(255, 240, 200, 0.35)', 1.5);

    // Clipped wood plank grain + oil-sheen highlight down the center!
    ctx.save();
    drawPoly([lL_F, lR_F, lR_N, lL_N], null);
    ctx.clip();
    if (spriteReady('lane_maple')) {
      ctx.globalAlpha = th.texAlpha;
      ctx.drawImage(SPRITES.lane_maple, lL_N.x, lL_F.y, lR_N.x - lL_N.x, CH - lL_F.y);
      ctx.globalAlpha = 1;
    }
    // Perspective lane boards
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.14)';
    ctx.lineWidth = 1;
    for (let k = -5; k <= 5; k++) {
      const bx = (k / 6) * LANE.halfW;
      const a = project3D(bx, 0, LANE.length), c = project3D(bx, 0, -1.5);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(c.x, c.y); ctx.stroke();
    }
    // Glossy overhead lane oil reflection!
    const oilGrad = ctx.createLinearGradient(CW * 0.35, lL_F.y, CW * 0.65, CH);
    oilGrad.addColorStop(0, 'rgba(255, 250, 235, 0.16)');
    oilGrad.addColorStop(0.5, 'rgba(255, 250, 235, 0.04)');
    oilGrad.addColorStop(1, 'rgba(255, 250, 235, 0.12)');
    ctx.fillStyle = oilGrad;
    ctx.fillRect(0, lL_F.y, CW, CH - lL_F.y);
    ctx.restore();

    // 5. Foul Line & Official 7 Target Arrows on the Lane
    const fL = project3D(-LANE.halfW, 0, 1.35), fR = project3D(LANE.halfW, 0, 1.35);
    ctx.strokeStyle = 'rgba(248, 113, 113, 0.65)';
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(fL.x, fL.y); ctx.lineTo(fR.x, fR.y); ctx.stroke();

    ctx.fillStyle = th.arrowCol;
    for (let i = -3; i <= 3; i++) {
      const ax = i * 0.135;
      const az = 5.4 + (3 - Math.abs(i)) * 0.45;
      const tip = project3D(ax, 0, az + 0.55);
      const bl = project3D(ax - 0.032, 0, az);
      const br = project3D(ax + 0.032, 0, az);
      drawPoly([tip, bl, br], th.arrowCol);
    }

    // 6. Interactive Curved Aim Guide (during aim / drag-flick!)
    if (state.showGuide && state.phase === 'aim' && !state.matchOver) {
      const b = state.ball;
      const pvVx = state.drag.active ? state.drag.aimPreviewVx : 0;
      const pvSp = state.drag.active ? state.drag.aimPreviewSpin : 0;
      ctx.save();
      ctx.strokeStyle = state.drag.active ? '#38e8ff' : 'rgba(248, 222, 157, 0.58)';
      ctx.lineWidth = state.drag.active ? 3.2 : 2.0;
      ctx.setLineDash([7, 7]);
      ctx.beginPath();
      const steps = 16;
      const estVz = 14.2;
      for (let i = 0; i <= steps; i++) {
        const z = b.z + (LANE.headPinZ - b.z) * (i / steps);
        const t = (z - b.z) / estVz;
        const x = clamp(b.x + pvVx * t + 0.30 * pvSp * t * t, -LANE.halfW + 0.04, LANE.halfW - 0.04);
        const pt = project3D(x, 0.02, z);
        if (i === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // 7. Rolling Ball Energy Trail
    const b = state.ball;
    if (b.trail.length > 1) {
      for (let i = 0; i < b.trail.length; i++) {
        const tp = b.trail[i];
        const frac = (i + 1) / b.trail.length;
        const sp = project3D(tp.x, 0.02, tp.z);
        const r = sp.scale * LANE.ballR * (0.35 + frac * 0.60);
        ctx.save();
        ctx.fillStyle = `rgba(56, 232, 255, ${(frac * 0.28).toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(sp.x, sp.y, r, r * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // 8. Depth-Sorted 3D Sprites (Back Z -> Front Z: 10 Pins + Bowling Ball!)
    const drawList = [];
    for (const pin of state.pins) {
      if (!pin.removed) drawList.push({ kind: 'pin', z: pin.z, ref: pin });
    }
    if (b.z < LANE.length + 0.85) {
      drawList.push({ kind: 'ball', z: b.z, ref: b });
    }
    drawList.sort((a, bItem) => bItem.z - a.z);

    const activeBallKey = state.activePlayer === 1 ? 'ball_crimson' : BALL_SKINS[state.ballSkinIdx].key;

    for (const item of drawList) {
      if (item.kind === 'pin') {
        const pin = item.ref;
        const gP = project3D(pin.x, 0, pin.z);
        const aP = project3D(pin.x, pin.y, pin.z);
        const pinH = gP.scale * 0.44;
        const pinW = pinH * 0.52;

        // Ground shadow
        ctx.save();
        ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
        ctx.beginPath();
        ctx.ellipse(gP.x, gP.y + 1, pinW * 0.42, pinW * 0.16, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        if (Math.abs(pin.tilt) > 0.55 && spriteReady('pin_fall')) {
          const sz = pinH * 0.92;
          ctx.save();
          ctx.translate(aP.x, aP.y - sz * 0.32);
          ctx.rotate(pin.rot + (pin.tilt < 0 ? Math.PI : 0));
          ctx.drawImage(SPRITES.pin_fall, -sz * 0.5, -sz * 0.5, sz, sz);
          ctx.restore();
        } else if (spriteReady('pin_stand')) {
          ctx.save();
          ctx.translate(aP.x, aP.y);
          ctx.rotate(pin.tilt * 0.85);
          ctx.drawImage(SPRITES.pin_stand, -pinW * 0.5, -pinH * 0.95, pinW, pinH);
          ctx.restore();
        }
      } else {
        const gP = project3D(b.x, 0, b.z);
        const aP = project3D(b.x, b.y, b.z);
        const sz = aP.scale * LANE.ballR * 2.15;

        // Soft cast shadow on maple lane
        ctx.save();
        ctx.fillStyle = 'rgba(0, 0, 0, 0.46)';
        ctx.beginPath();
        ctx.ellipse(gP.x + 2, gP.y + 3, sz * 0.46, sz * 0.20, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        if (spriteReady(activeBallKey)) {
          ctx.save();
          ctx.translate(aP.x, aP.y);
          ctx.rotate(b.rotAngle * (b.spin >= 0 ? 1 : -1) * 0.35 + b.rotAngle * 0.25);
          ctx.drawImage(SPRITES[activeBallKey], -sz * 0.5, -sz * 0.5, sz, sz);
          ctx.restore();
        }
      }
    }

    // 9. Strike / Impact Spark Particles
    for (const p of state.particles) {
      const pp = project3D(p.x, p.y, p.z);
      const alpha = 1 - p.age / p.maxAge;
      ctx.save();
      ctx.fillStyle = p.color;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(pp.x, pp.y, Math.max(1.5, pp.scale * 0.025 * alpha), 0, Math.PI * 2);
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
    // Allow horizontal ball alignment immediately on touch near bottom approach!
    if (pt.y > CH * 0.58) {
      state.ball.x = screenXToLaneX(pt.x);
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!state.drag.active || e.pointerId !== state.drag.pointerId) return;
    const pt = getCanvasPos(e);
    const now = performance.now();
    state.drag.points.push({ x: pt.x, y: pt.y, t: now });
    if (state.drag.points.length > 24) state.drag.points.shift();

    const first = state.drag.points[0];
    const dy = first.y - pt.y; // Positive when swiping UPWARD toward pins!
    if (dy < 26) {
      // Horizontal alignment mode
      state.ball.x = screenXToLaneX(pt.x);
      state.drag.aimPreviewVx = 0;
      state.drag.aimPreviewSpin = 0;
    } else {
      // Aiming & hook curvature preview!
      const dx = pt.x - first.x;
      state.drag.aimPreviewVx = clamp((dx / Math.max(80, CW * 0.45)) * 1.45, -1.5, 1.5);
      // Detect mid-swipe curve for natural hook spin!
      const mid = state.drag.points[Math.floor(state.drag.points.length * 0.5)];
      const curvePx = (pt.x - mid.x) - (mid.x - first.x);
      state.drag.aimPreviewSpin = clamp((curvePx / Math.max(60, CW * 0.35)) * 1.65, -1.25, 1.25);
    }
  });

  function handlePointerRelease(e) {
    if (!state.drag.active || e.pointerId !== state.drag.pointerId) return;
    state.drag.active = false;
    state.drag.pointerId = null;

    const pts = state.drag.points;
    if (pts.length < 2) return;
    const first = pts[0];
    const last = pts[pts.length - 1];
    const dy = first.y - last.y; // Must swipe upward to throw!
    if (dy < 36) return;

    const dtSec = Math.max(0.06, (last.t - first.t) / 1000);
    const swipeSpeed = dy / dtSec; // px/sec
    const powerNorm = clamp((swipeSpeed - 220) / 1400, 0.15, 1.0);
    const speedZ = 10.6 + powerNorm * 6.8; // 10.6 to 17.4 m/s!

    const dx = last.x - first.x;
    const vx = clamp((dx / Math.max(90, CW * 0.46)) * 1.55, -1.65, 1.65);

    const mid = pts[Math.floor(pts.length * 0.5)];
    const curvePx = (last.x - mid.x) - (mid.x - first.x);
    const spin = clamp((curvePx / Math.max(65, CW * 0.36)) * 1.75, -1.35, 1.35);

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

  dom.btnCloseSetup.addEventListener('click', () => {
    dom.setupModal.classList.add('hidden');
  });

  // Bottom Dock Controls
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

  dom.btnRestart.addEventListener('click', () => {
    sound.unlock();
    startNewMatch();
  });

  // Setup Modal Selections
  let pendingMode = state.mode;
  let pendingDiff = state.diff;
  let pendingTheme = state.theme;

  function syncModalChoices() {
    pendingMode = state.mode;
    pendingDiff = state.diff;
    pendingTheme = state.theme;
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
    state.mode = pendingMode;
    state.diff = pendingDiff;
    state.theme = pendingTheme;
    dom.setupModal.classList.add('hidden');
    startNewMatch();
  });

  dom.btnRematch.addEventListener('click', () => {
    sound.unlock();
    startNewMatch();
  });

  dom.btnEndMenu.addEventListener('click', () => {
    dom.endModal.classList.add('hidden');
    syncStatsModal();
    syncModalChoices();
    dom.setupModal.classList.remove('hidden');
  });

  // --------------------------------------------------------------------------
  // 13. BOOT & 60 FPS LOOP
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
