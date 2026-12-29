/* ============================================================================
 * OmniBeat Keeper Pro 3D — Photorealistic 3D Sprite Penalty Goalkeeper
 * Scrolling OmniBeat Stadium LED Boards + 4 Dedicated Striker AI Engines
 * Real Magnus Curve Physics + Rippling Net + Streamed & Offline Sports Audio
 * ============================================================================ */
(() => {
  'use strict';

  // --------------------------------------------------------------------------
  // 1. FIFA 3D GOAL & PITCH CONSTANTS + 3 STADIUM ATMOSPHERES
  //    Goal width: 7.32m (x ∈ [-3.66, +3.66]) | Crossbar height: 2.44m (y ∈ [0, 2.44])
  //    Penalty spot: z = 11.0m | Goal line: z = 0.0m | Perimeter LED wall: z = 16.5m
  // --------------------------------------------------------------------------
  const GOAL = {
    halfW: 3.20,
    height: 2.90,
    postR: 0.085,
    ballR: 0.195,
    spotZ: 5.5,
    ledZ: 8.6,
    gloveReachX: 0.64,
    gloveReachY: 0.50
  };

  const ATMOSPHERES = {
    night: {
      name: 'לילה באלופות',
      shortName: 'לילה',
      skyTop: '#050a16',
      skyMid: '#0d1a33',
      skyHor: '#172b4c',
      standBg: '#0c1424',
      grassA: '#0f6a33',
      grassB: '#0c592a',
      floodlightAlpha: 0.28,
      ledGlow: 1.0,
      crowdFlashes: true
    },
    sunset: {
      name: 'שקיעת דרבי',
      shortName: 'שקיעה',
      skyTop: '#1b1130',
      skyMid: '#5a2842',
      skyHor: '#d97736',
      standBg: '#23162a',
      grassA: '#177535',
      grassB: '#12612b',
      floodlightAlpha: 0.18,
      ledGlow: 0.92,
      crowdFlashes: true
    },
    day: {
      name: 'יום קלאסי',
      shortName: 'יום',
      skyTop: '#1d4ed8',
      skyMid: '#38bdf8',
      skyHor: '#bae6fd',
      standBg: '#1e293b',
      grassA: '#1c8c42',
      grassB: '#167636',
      floodlightAlpha: 0.05,
      ledGlow: 0.78,
      crowdFlashes: false
    }
  };
  const ATMOS_KEYS = ['night', 'sunset', 'day'];
  const MODE_KEYS = ['shootout', 'survival', 'practice'];
  const MODE_LABELS = { shootout: 'דו-קרב 5', survival: 'הישרדות', practice: 'אימון' };

  // --------------------------------------------------------------------------
  // 2. DOM REFERENCES
  // --------------------------------------------------------------------------
  const canvas = document.getElementById('pitchCanvas');
  const ctx = canvas.getContext('2d');
  const dom = {
    stadiumStage: document.getElementById('stadiumStage'),
    stageToast: document.getElementById('stageToast'),
    topSub: document.getElementById('topSub'),
    btnAtmos: document.getElementById('btnAtmos'),
    atmosTopLbl: document.getElementById('atmosTopLbl'),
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
    botPlayerName: document.getElementById('botPlayerName'),
    speedBadge: document.getElementById('speedBadge'),
    botPlayerStatus: document.getElementById('botPlayerStatus'),
    botDelta: document.getElementById('botDelta'),
    botScore: document.getElementById('botScore'),
    kickDots: document.getElementById('kickDots'),
    evalSaveFill: document.getElementById('evalSaveFill'),
    evalLabel: document.getElementById('evalLabel'),
    historyRibbon: document.getElementById('historyRibbon'),
    btnPause: document.getElementById('btnPause'),
    pauseIcoWrap: document.getElementById('pauseIcoWrap'),
    pauseLbl: document.getElementById('pauseLbl'),
    btnModeQuick: document.getElementById('btnModeQuick'),
    modeQuickLbl: document.getElementById('modeQuickLbl'),
    btnAimAssist: document.getElementById('btnAimAssist'),
    assistLbl: document.getElementById('assistLbl'),
    btnRestart: document.getElementById('btnRestart'),
    setupModal: document.getElementById('setupModal'),
    btnCloseSetup: document.getElementById('btnCloseSetup'),
    diffChoices: document.getElementById('diffChoices'),
    modeChoices: document.getElementById('modeChoices'),
    atmosChoices: document.getElementById('atmosChoices'),
    statSaves: document.getElementById('statSaves'),
    statStreak: document.getElementById('statStreak'),
    statFastest: document.getElementById('statFastest'),
    btnPlayNow: document.getElementById('btnPlayNow'),
    endModal: document.getElementById('endModal'),
    endTitle: document.getElementById('endTitle'),
    endSub: document.getElementById('endSub'),
    endSavesNum: document.getElementById('endSavesNum'),
    endGoalsNum: document.getElementById('endGoalsNum'),
    endAiLbl: document.getElementById('endAiLbl'),
    endMaxKmh: document.getElementById('endMaxKmh'),
    endCatches: document.getElementById('endCatches'),
    endBestStreak: document.getElementById('endBestStreak'),
    btnRematch: document.getElementById('btnRematch'),
    btnEndMenu: document.getElementById('btnEndMenu')
  };

  // --------------------------------------------------------------------------
  // 3. 3D SPRITE LOADER (Soccer Ball x4, Gloves x2, Striker x3, OmniBeat LED x2, Grass)
  // --------------------------------------------------------------------------
  const SPRITES = {};
  const SPRITE_LIST = [
    ['ball_atlas', 'sprites/ball_atlas.png'],
    ['glove_l', 'sprites/glove_left.png'],
    ['glove_r', 'sprites/glove_right.png'],
    ['glove_l_catch', 'sprites/glove_left_catch.png'],
    ['glove_r_catch', 'sprites/glove_right_catch.png'],
    ['striker_atlas_0', 'sprites/striker_atlas_0.png'],
    ['striker_atlas_1', 'sprites/striker_atlas_1.png'],
    ['ads_atlas_0', 'sprites/ads_atlas_0.jpg'],
    ['ads_atlas_1', 'sprites/ads_atlas_1.jpg'],
    ['ads_atlas_2', 'sprites/ads_atlas_2.jpg'],
    ['stad_night', 'sprites/stadium_night.jpg'],
    ['stad_sunset', 'sprites/stadium_sunset.jpg'],
    ['stad_day', 'sprites/stadium_day.jpg'],
    ['grass', 'sprites/grass_turf.jpg'],
    ['prop_tv', 'sprites/prop_tv_camera.png'],
    ['prop_phot', 'sprites/prop_photographer.png']
  ];
  const BALL_ATLAS = { cols: 6, rows: 2, cellSize: 152, count: 12 };
  const AD_ATLAS = { perAtlas: 12, count: 36, w: 768, h: 108 };
  const AD_GLOW_COLS = [
    'rgba(116, 178, 255,', 'rgba(226, 232, 240,', 'rgba(249, 115, 22,', 'rgba(56, 168, 255,',
    'rgba(239, 68, 68,',   'rgba(245, 158, 11,',  'rgba(203, 213, 225,', 'rgba(250, 204, 21,',
    'rgba(30, 215, 96,',   'rgba(192, 132, 252,', 'rgba(245, 200, 66,',  'rgba(239, 68, 68,',
    'rgba(180, 46, 108,',  'rgba(56, 189, 248,',  'rgba(132, 204, 22,',  'rgba(56, 189, 248,',
    'rgba(249, 115, 22,',  'rgba(234, 198, 92,',  'rgba(52, 211, 153,',  'rgba(74, 222, 128,',
    'rgba(163, 255, 18,',  'rgba(56, 189, 248,',  'rgba(226, 232, 240,', 'rgba(239, 68, 68,',
    'rgba(240, 198, 92,',  'rgba(239, 68, 68,',   'rgba(250, 204, 21,',  'rgba(56, 232, 255,',
    'rgba(247, 182, 24,',  'rgba(240, 202, 114,', 'rgba(239, 68, 68,',   'rgba(96, 165, 250,',
    'rgba(239, 68, 68,',   'rgba(249, 115, 22,',  'rgba(250, 204, 21,',  'rgba(34, 197, 94,'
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
  // 3b. 64-FRAME REAL PHOTOGRAPHIC STRIKER SPRITE ATLAS ENGINE (2x 8x4 = 64 FRAMES)
  //     + Dynamic horizontal mirroring for left/right kicks & feints = 96+ poses!
  // --------------------------------------------------------------------------
  const STRIKER_ATLAS = { cols: 8, rows: 4, cellW: 168, cellH: 208, footRatio: 200 / 208 };
  const STRIKER_CLIPS = {
    idle:       [0, 1, 2, 3, 4, 3, 2, 5],
    confident:  [6, 0, 1, 2, 3, 5],
    run:        [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23],
    feintLeft:  [24, 25, 26, 27, 28, 27, 26],
    feintRight: [29, 30, 31, 32, 33, 32, 31],
    stutter:    [34, 35, 34, 36],
    windup:     [36, 37, 40, 41, 42, 43, 44, 45],
    kickPower:  [46, 47, 48, 49, 52, 53, 54, 55],
    kickCurve:  [46, 48, 50, 51, 53, 54, 55],
    kickPanenka:[38, 39, 50, 52, 7],
    celebFist:  [56, 57, 56, 58, 59],
    celebSlide: [57, 56, 60, 60, 60],
    celebRoar:  [58, 59, 58, 57],
    reactShock: [61, 61, 62, 62],
    reactClap:  [63, 63, 6, 0]
  };

  function drawStrikerFrame(frameIdx, footX, footY, renderH, flipX) {
    const idx = ((frameIdx | 0) % 64 + 64) % 64;
    const atlasKey = idx < 32 ? 'striker_atlas_0' : 'striker_atlas_1';
    if (!spriteReady(atlasKey)) return;
    const localIdx = idx < 32 ? idx : (idx - 32);
    const col = localIdx % STRIKER_ATLAS.cols;
    const row = Math.floor(localIdx / STRIKER_ATLAS.cols);
    const sx = col * STRIKER_ATLAS.cellW;
    const sy = row * STRIKER_ATLAS.cellH;
    const drawW = renderH * (STRIKER_ATLAS.cellW / STRIKER_ATLAS.cellH);
    ctx.save();
    ctx.translate(footX, footY);
    if (flipX) ctx.scale(-1, 1);
    ctx.drawImage(
      SPRITES[atlasKey],
      sx, sy, STRIKER_ATLAS.cellW, STRIKER_ATLAS.cellH,
      -drawW * 0.5, -renderH * STRIKER_ATLAS.footRatio, drawW, renderH
    );
    ctx.restore();
  }

  // --------------------------------------------------------------------------
  // 4. REAL STREAMED EXTERNAL + OFFLINE SPORTS AUDIO ENGINE (sounds.json)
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
          src.playbackRate.setValueAtTime(Math.max(0.65, Math.min(1.75, rate)), t);
          const g = this.ctx.createGain();
          const finalVol = Math.min(1.2, Math.max(0.05, vol * entry.gain));
          const playDur = entry.dur / Math.max(0.65, rate);
          g.gain.setValueAtTime(finalVol, t);
          if (playDur > 0.04) {
            g.gain.setValueAtTime(finalVol, t + Math.max(0.01, playDur - 0.025));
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
    // Realistic Referee Pea-Whistle (trill-modulated dual sine)
    playRefereeWhistle() {
      if (this.muted) return;
      this.unlock();
      if (!this.ctx) return;
      try {
        const t = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const lfo = this.ctx.createOscillator();
        const lfoGain = this.ctx.createGain();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(2880, t);
        osc.frequency.linearRampToValueAtTime(3040, t + 0.16);
        lfo.frequency.setValueAtTime(34, t);
        lfoGain.gain.setValueAtTime(110, t);
        lfo.connect(lfoGain);
        lfoGain.connect(osc.frequency);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.16, t + 0.025);
        gain.gain.setValueAtTime(0.15, t + 0.22);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.30);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(t); lfo.start(t);
        osc.stop(t + 0.32); lfo.stop(t + 0.32);
      } catch (_) {}
    }
    playKick(power = 0.8) {
      if (this.muted) return;
      this.unlock();
      this.vibrate(14);
      if (this.playSample('kick', 0.72 + power * 0.28, 0.92 + power * 0.18, 0)) return;
      this.playThump(165, 58, 0.11, 0.35);
    }
    playSave(isCleanCatch, panX = 0) {
      if (this.muted) return;
      this.unlock();
      this.vibrate(isCleanCatch ? 32 : 24);
      if (isCleanCatch) {
        if (!this.playSample('glove_catch', 0.95, 1.02, panX)) this.playThump(240, 90, 0.08, 0.32);
      } else {
        if (!this.playSample('glove_parry', 0.95, 1.08, panX)) this.playThump(300, 120, 0.09, 0.30);
      }
      setTimeout(() => this.playSample('crowd_cheer', 0.62, 1.0, 0), 140);
    }
    playPostClang(panX = 0) {
      if (this.muted) return;
      this.unlock();
      this.vibrate(28);
      this.playSample('post_clang', 0.95, 1.18, panX);
      if (!this.ctx) return;
      // Add metallic ring harmonic overtone for realistic aluminum goalpost PING!
      const t = this.ctx.currentTime;
      [620, 1180].forEach((f, idx) => {
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(idx === 0 ? 0.18 : 0.09, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
        o.connect(g); g.connect(this.ctx.destination);
        o.start(t); o.stop(t + 0.45);
      });
    }
    playGoalConceded(panX = 0) {
      if (this.muted) return;
      this.unlock();
      this.vibrate(38);
      if (!this.playSample('net_goal', 0.95, 0.96, panX)) this.playThump(130, 48, 0.22, 0.32);
    }
    playUiPop() {
      if (this.muted) return;
      this.unlock();
      this.playSample('ui_pop', 0.55, 1.05, 0);
    }
    playThump(f1, f2, dur, vol) {
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(f1, t);
      o.frequency.exponentialRampToValueAtTime(f2, t + dur);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur + 0.01);
      o.connect(g); g.connect(this.ctx.destination);
      o.start(t); o.stop(t + dur + 0.02);
    }
  }
  const sound = new SoundEngine();

  // --------------------------------------------------------------------------
  // 5. FOUR SEPARATE DEDICATED STRIKER AI ENGINES (Novice / Tactical / Master / Grandmaster)
  //    Each returns a complete 3D shot plan:
  //    { targetX, targetY, flightTime, curveAx, dipAy, shotLabel, feintSign, stutterDelay, statusText }
  // --------------------------------------------------------------------------
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function rand(a, b) { return a + Math.random() * (b - a); }

  // ENGINE 1: NOVICE STRIKER (ELO 850) — Honest Run-Up, Straight Gentle Shots
  class NoviceStrikerAI {
    constructor() {
      this.id = 'novice';
      this.name = 'חלוץ AI מתחיל';
      this.elo = 'ELO 850';
      this.scoreMult = 1.0;
    }
    planShot(keeper, history) {
      const side = Math.random() < 0.5 ? -1 : 1;
      const targetX = side * rand(0.85, 2.25);
      const targetY = rand(0.55, 1.95);
      const flightTime = rand(0.84, 0.98);
      return {
        targetX,
        targetY,
        flightTime,
        curveAx: 0.0,
        dipAy: 0.0,
        feintSign: Math.sign(targetX),
        stutterDelay: 0.0,
        shotLabel: 'בעיטה ישרה',
        statusText: targetX < 0 ? 'מכוון לשמאל...' : 'מכוון לימין...'
      };
    }
  }

  // ENGINE 2: TACTICAL STRIKER (ELO 1450) — Corner Hunter + Mild Curlers
  class TacticalStrikerAI {
    constructor() {
      this.id = 'tactical';
      this.name = 'חלוץ AI טקטיקן';
      this.elo = 'ELO 1450';
      this.scoreMult = 1.4;
    }
    planShot(keeper, history) {
      const side = Math.random() < 0.5 ? -1 : 1;
      const high = Math.random() < 0.48;
      const targetX = side * rand(1.75, 2.82);
      const targetY = high ? rand(1.80, 2.52) : rand(0.38, 1.08);
      const useCurve = Math.random() < 0.45;
      const curveAx = useCurve ? (-side * rand(2.4, 4.2)) : 0;
      const flightTime = rand(0.68, 0.80);
      return {
        targetX,
        targetY,
        flightTime,
        curveAx,
        dipAy: 0,
        feintSign: Math.random() < 0.7 ? side : -side,
        stutterDelay: 0,
        shotLabel: useCurve ? 'בעיטה מסובבת' : (high ? 'פינה גבוהה' : 'שטוחה לפינה'),
        statusText: useCurve ? 'מתכנן סיבוב לפינה...' : 'בוחן את הפינות...'
      };
    }
  }

  // ENGINE 3: MASTER STRIKER (ELO 2050) — Reads Keeper Lean + Banana Curves + Panenka Chips!
  class MasterStrikerAI {
    constructor() {
      this.id = 'master';
      this.name = 'חלוץ AI אמן';
      this.elo = 'ELO 2050';
      this.scoreMult = 2.0;
    }
    planShot(keeper, history) {
      const keeperBias = Math.abs(keeper.x) > 0.42 ? Math.sign(keeper.x) : 0;
      const side = keeperBias !== 0 && Math.random() < 0.78 ? -keeperBias : (Math.random() < 0.5 ? -1 : 1);
      const roll = Math.random();

      if (roll < 0.18) {
        return {
          targetX: rand(-0.60, 0.60),
          targetY: rand(1.95, 2.55),
          flightTime: rand(0.96, 1.08),
          curveAx: 0,
          dipAy: -3.2,
          feintSign: side,
          stutterDelay: 0.16,
          shotLabel: 'פננקה קשתית',
          statusText: 'מסתיר את כיוון הבעיטה...'
        };
      }
      if (roll < 0.58) {
        const targetX = side * rand(2.25, 2.96);
        const targetY = rand(1.15, 2.58);
        return {
          targetX,
          targetY,
          flightTime: rand(0.58, 0.68),
          curveAx: side * rand(4.8, 7.2),
          dipAy: -1.4,
          feintSign: -side,
          stutterDelay: 0.12,
          shotLabel: 'בננה לחיבור',
          statusText: 'מכין בעיטת בננה!'
        };
      }
      return {
        targetX: side * rand(2.15, 2.92),
        targetY: Math.random() < 0.55 ? rand(1.95, 2.58) : rand(0.32, 0.90),
        flightTime: rand(0.54, 0.63),
        curveAx: -side * rand(1.8, 3.2),
        dipAy: 0,
        feintSign: -side,
        stutterDelay: 0.08,
        shotLabel: 'טיל לפינה',
        statusText: 'מריץ תנופה חזקה!'
      };
    }
  }

  // ENGINE 4: GRANDMASTER STRIKER (ELO 2550) — Adaptive Habit Exploitation + Stutter Feint + Trivela / Top-Bins!
  class GrandmasterStrikerAI {
    constructor() {
      this.id = 'grandmaster';
      this.name = 'חלוץ AI רב-אמן';
      this.elo = 'ELO 2550';
      this.scoreMult = 3.0;
    }
    planShot(keeper, history) {
      const recent = history.slice(-6);
      let leftCount = 0, rightCount = 0, highCount = 0, lowCount = 0;
      for (const h of recent) {
        if (h.diveX < -0.45) leftCount++;
        else if (h.diveX > 0.45) rightCount++;
        if (h.diveY > 1.45) highCount++;
        else lowCount++;
      }

      let side = Math.random() < 0.5 ? -1 : 1;
      if (Math.abs(keeper.x) > 0.35) {
        side = -Math.sign(keeper.x);
      } else if (leftCount - rightCount >= 2) {
        side = 1;
      } else if (rightCount - leftCount >= 2) {
        side = -1;
      }

      const preferHigh = lowCount >= highCount;
      const roll = Math.random();

      if (roll < 0.16) {
        return {
          targetX: rand(-0.55, 0.55),
          targetY: rand(2.05, 2.62),
          flightTime: 1.00,
          curveAx: rand(-1.1, 1.1),
          dipAy: -4.0,
          feintSign: side,
          stutterDelay: 0.28,
          shotLabel: 'פננקה רב-אמן',
          statusText: 'עצירת נשימה והטעיה!'
        };
      }
      if (roll < 0.55) {
        const targetX = side * rand(2.42, 3.02);
        const targetY = preferHigh ? rand(2.02, 2.64) : rand(0.32, 0.88);
        return {
          targetX,
          targetY,
          flightTime: rand(0.49, 0.58),
          curveAx: side * rand(6.4, 9.0),
          dipAy: -2.2,
          feintSign: -side,
          stutterDelay: 0.24,
          shotLabel: 'טריבלה לחיבור!',
          statusText: 'הטעיית גוף + טריבלה!'
        };
      }
      return {
        targetX: side * rand(2.35, 2.98),
        targetY: preferHigh ? rand(2.12, 2.65) : rand(0.34, 0.98),
        flightTime: rand(0.47, 0.55),
        curveAx: (Math.random() < 0.5 ? -1 : 1) * rand(4.2, 6.4),
        dipAy: -3.2,
        feintSign: -side,
        stutterDelay: 0.18,
        shotLabel: 'פגז נאקל-בול!',
        statusText: 'נעול על החיבורים!'
      };
    }
  }

  const AI_ENGINES = {
    novice: new NoviceStrikerAI(),
    tactical: new TacticalStrikerAI(),
    master: new MasterStrikerAI(),
    grandmaster: new GrandmasterStrikerAI()
  };

  // --------------------------------------------------------------------------
  // 6. GAME STATE & PERSISTENT STATS
  // --------------------------------------------------------------------------
  const STATS_KEY = 'omnibeat_keeper_pro_3d_stats_v1';
  function loadStats() {
    try {
      const s = JSON.parse(localStorage.getItem(STATS_KEY) || '{}');
      return { totalSaves: s.totalSaves || 0, bestStreak: s.bestStreak || 0, fastestSave: s.fastestSave || 0 };
    } catch (_) {
      return { totalSaves: 0, bestStreak: 0, fastestSave: 0 };
    }
  }
  function saveStats(st) {
    try { localStorage.setItem(STATS_KEY, JSON.stringify(st)); } catch (_) {}
  }

  const state = {
    diff: 'tactical',    // 'novice' | 'tactical' | 'master' | 'grandmaster'
    mode: 'shootout',    // 'shootout' | 'survival' | 'practice'
    atmos: 'night',      // 'night' | 'sunset' | 'day'
    showTrail: true,
    paused: false,
    matchOver: false,

    saves: 0,
    goalsConceded: 0,
    cleanCatches: 0,
    streak: 0,
    bestStreakMatch: 0,
    fastestSaveMatch: 0,
    lastShotKmh: 0,
    kickResults: [],     // 'save' | 'goal'
    shotLog: [],
    diveHistory: [],     // { diveX, diveY } for Grandmaster adaptive AI!

    // Kick state machine: 'ready' -> 'runup' -> 'flight' -> 'resolved'
    phase: 'ready',
    phaseTimer: 0,
    shotPlan: null,
    strikerX: 0,
    strikerZ: 7.45,
    strikerPose: 'idle',
    strikerFrame: 0,
    strikerMirror: false,
    strikerAnimClock: 0,
    strikerKickClip: 'kickPower',
    strikerReactClip: 'celebFist',

    // 3D Ball physics state
    ball: {
      x: 0, y: GOAL.ballR, z: GOAL.spotZ,
      vx: 0, vy: 0, vz: 0,
      ax: 0, ay: 0,
      spinAngle: 0, spinPhase: 0,
      caught: false,
      trail: []
    },

    // Goalkeeper 3D Gloves state
    keeper: {
      x: 0, y: 1.05,
      tx: 0, ty: 1.05,
      vx: 0, vy: 0,
      diveTilt: 0,
      catchGrip: 0,      // 0 = open ready, 1 = gripping ball
      pointerActive: false,
      impactFlash: 0
    },

    // Stadium LED scroll & dynamic FX
    ledScroll: 0,
    slowMoTimer: 0,
    shake: 0,
    netRipple: { active: 0, x: 0, y: 1.2 },
    impactMarker: null,  // { x, y, type, age }
    particles: [],
    crowdFlashes: [],
    toastTimer: null,
    stats: loadStats()
  };

  // Pre-seed ambient stadium camera flashes
  for (let i = 0; i < 16; i++) {
    state.crowdFlashes.push({ u: Math.random(), v: Math.random(), phase: Math.random() * 10, speed: 1.5 + Math.random() * 3.5 });
  }

  function getActiveAI() {
    return AI_ENGINES[state.diff] || AI_ENGINES.tactical;
  }

  function showToast(msg, kind = '', ms = 1450) {
    dom.stageToast.textContent = msg;
    dom.stageToast.className = 'stage-toast show' + (kind ? ' ' + kind : '');
    if (state.toastTimer) clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => dom.stageToast.classList.remove('show'), ms);
  }

  function flashDelta(el, txt) {
    el.textContent = txt;
    el.classList.add('show');
    setTimeout(() => el.classList.remove('show'), 1400);
  }

  function spawnParticles(wx, wy, wz, color, count = 18) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 1.4 + Math.random() * 4.2;
      state.particles.push({
        x: wx, y: wy, z: wz,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd + 1.2,
        vz: (Math.random() - 0.3) * 2.4,
        color,
        age: 0,
        maxAge: 0.42 + Math.random() * 0.22
      });
    }
  }

  // --------------------------------------------------------------------------
  // 7. TRUE 3D PERSPECTIVE CAMERA PROJECTION (FIRST-PERSON GOALKEEPER POV!)
  //    Goal line (z=0) frames the canvas cleanly; penalty spot is at z=11m;
  //    OmniBeat LED perimeter boards sit crisply across the pitch horizon at z=16.8m!
  // --------------------------------------------------------------------------
  let CW = 360, CH = 480, DPR = 1;
  const CAM = {
    eyeX: 0.0,
    eyeY: 1.52,
    eyeZ: -5.60,
    fovX: 1.0,
    fovY: 1.0,
    horizonY: 150,
    zoomBoost: 1.0
  };

  function resizeCanvas() {
    const rect = dom.stadiumStage.getBoundingClientRect();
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
    // Telephoto close-up stadium broadcast lens:
    // Goal fills ~94% of width and ~72% of height; goal line sits cleanly at bottom (90% H) with ZERO wasted grass!
    const distGoal = -CAM.eyeZ; // 5.60m telephoto focal distance -> striker & ball look HUGE and right in front of you!
    const scaleXGoal = (CW * 0.468) / GOAL.halfW;
    const scaleYGoal = (CH * 0.72) / GOAL.height;
    CAM.fovX = scaleXGoal * distGoal;
    CAM.fovY = Math.min(scaleYGoal, scaleXGoal * 1.92) * distGoal;
    const scaleYEff = CAM.fovY / distGoal;
    CAM.horizonY = CH * 0.905 - CAM.eyeY * scaleYEff;
  }
  resizeCanvas();

  function project3D(wx, wy, wz) {
    const dz = Math.max(0.65, wz - CAM.eyeZ);
    const sxScale = (CAM.fovX * CAM.zoomBoost) / dz;
    const syScale = (CAM.fovY * CAM.zoomBoost) / dz;
    const scale = (sxScale + syScale) * 0.5;
    const sx = CW * 0.5 + (wx - CAM.eyeX) * sxScale;
    const sy = CAM.horizonY - (wy - CAM.eyeY) * syScale;
    return { x: sx, y: sy, scale, sxScale, syScale, dz };
  }

  // Exact analytical inverse on the goal plane (z = 0) for 1:1 glove touch/dive aiming!
  function screenToGoalPlane(sx, sy) {
    const dz = -CAM.eyeZ;
    const sxScale = (CAM.fovX * CAM.zoomBoost) / dz;
    const syScale = (CAM.fovY * CAM.zoomBoost) / dz;
    const wx = CAM.eyeX + (sx - CW * 0.5) / sxScale;
    const wy = CAM.eyeY - (sy - CAM.horizonY) / syScale;
    return {
      x: clamp(wx, -GOAL.halfW + 0.22, GOAL.halfW - 0.22),
      y: clamp(wy, 0.24, GOAL.height - 0.16)
    };
  }

  // --------------------------------------------------------------------------
  // 8. MATCH LIFECYCLE, PENALTY SEQUENCE & 3D BALL PHYSICS
  // --------------------------------------------------------------------------
  function prepareNextKick() {
    state.phase = 'ready';
    state.phaseTimer = 0.72;
    state.shotPlan = null;
    state.strikerX = -0.32;
    state.strikerZ = 7.45;
    state.strikerPose = 'idle';
    state.strikerFrame = 0;
    state.strikerMirror = false;
    state.strikerAnimClock = 0;

    state.ball.x = 0;
    state.ball.y = GOAL.ballR;
    state.ball.z = GOAL.spotZ;
    state.ball.vx = 0; state.ball.vy = 0; state.ball.vz = 0;
    state.ball.ax = 0; state.ball.ay = 0;
    state.ball.caught = false;
    state.ball.trail = [];
    state.keeper.catchGrip = 0;
    syncUI();
  }

  function startNewMatch() {
    state.saves = 0;
    state.goalsConceded = 0;
    state.cleanCatches = 0;
    state.streak = 0;
    state.bestStreakMatch = 0;
    state.fastestSaveMatch = 0;
    state.lastShotKmh = 0;
    state.kickResults = [];
    state.shotLog = [];
    state.diveHistory = [];
    state.paused = false;
    state.matchOver = false;
    state.slowMoTimer = 0;
    state.shake = 0;
    state.netRipple.active = 0;
    state.impactMarker = null;
    state.particles = [];

    state.keeper.x = 0; state.keeper.y = 1.25;
    state.keeper.tx = 0; state.keeper.ty = 1.25;
    state.keeper.vx = 0; state.keeper.vy = 0;
    state.keeper.diveTilt = 0;

    dom.endModal.classList.add('hidden');
    prepareNextKick();
    sound.playRefereeWhistle();
    showToast('השופט שורק — עצור את הבעיטה!', '', 1300);
  }

  function launchPlannedShot() {
    const plan = state.shotPlan;
    const b = state.ball;
    const T = plan.flightTime;
    const g = -9.81;

    // Solve exact initial velocity (vx, vy, vz) so ball hits (targetX, targetY, 0) at time T
    // under Magnus curve acceleration `curveAx` and gravity + topspin dip (`g + dipAy`)!
    const totalAy = g + (plan.dipAy || 0);
    b.x = 0;
    b.y = GOAL.ballR;
    b.z = GOAL.spotZ;
    b.ax = plan.curveAx || 0;
    b.ay = totalAy;
    b.vx = (plan.targetX - b.x - 0.5 * b.ax * T * T) / T;
    b.vy = (plan.targetY - b.y - 0.5 * b.ay * T * T) / T;
    b.vz = -GOAL.spotZ / T;
    b.caught = false;
    b.trail = [];

    // Realistic FIFA penalty velocity in km/h calibrated from 11m equivalent flight time!
    const equivMps = 11.0 / Math.max(0.42, T);
    state.lastShotKmh = Math.round(clamp(equivMps * 4.45 + Math.abs(b.ax) * 1.4, 68, 136));

    state.strikerPose = 'kick';
    const lbl = (plan.shotLabel || '');
    if (lbl.includes('פננקה')) state.strikerKickClip = 'kickPanenka';
    else if (Math.abs(plan.curveAx || 0) >= 3.2) state.strikerKickClip = 'kickCurve';
    else state.strikerKickClip = 'kickPower';
    // Mirror naturally for left-footed/opposite-side strikes!
    state.strikerMirror = (plan.targetX < -1.1 && Math.random() < 0.65);
    state.strikerAnimClock = 0;
    state.phase = 'flight';
    state.phaseTimer = 0;
    sound.playKick(clamp((state.lastShotKmh - 65) / 65, 0.3, 1.0));
    spawnParticles(0, 0.12, GOAL.spotZ, '#e2e8f0', 10);
    syncUI();
  }

  function recordOutcome(isSave, isCleanCatch, hitPost) {
    state.phase = 'resolved';
    state.phaseTimer = 1.38;
    const kmh = state.lastShotKmh;
    const label = state.shotPlan ? state.shotPlan.shotLabel : 'בעיטה';
    const panX = clamp(state.ball.x / GOAL.halfW, -0.85, 0.85);

    state.diveHistory.push({ diveX: state.keeper.x, diveY: state.keeper.y });
    if (state.diveHistory.length > 10) state.diveHistory.shift();

    if (isSave) {
      state.saves++;
      state.streak++;
      if (state.streak > state.bestStreakMatch) state.bestStreakMatch = state.streak;
      if (kmh > state.fastestSaveMatch) state.fastestSaveMatch = kmh;
      if (isCleanCatch) state.cleanCatches++;

      state.stats.totalSaves++;
      if (state.streak > state.stats.bestStreak) state.stats.bestStreak = state.streak;
      if (kmh > state.stats.fastestSave) state.stats.fastestSave = kmh;
      saveStats(state.stats);

      state.kickResults.push('save');
      state.strikerMirror = false;
      state.strikerAnimClock = 0;
      state.strikerReactClip = (isCleanCatch || state.lastShotKmh >= 112) ? 'reactShock' : (Math.random() < 0.65 ? 'reactShock' : 'reactClap');
      state.keeper.impactFlash = 1.0;
      state.slowMoTimer = 0.13;
      state.shake = isCleanCatch ? 0.38 : 0.52;
      state.impactMarker = { x: state.ball.x, y: state.ball.y, type: 'save', age: 0 };

      const toastMsg = hitPost
        ? `קורה והצלה! ${kmh} קמ"ש`
        : (isCleanCatch ? `תפיסה מושלמת! ${kmh} קמ"ש` : `הדיפת ענק לקרן! ${kmh} קמ"ש`);
      showToast(toastMsg, 'save', 1450);
      flashDelta(dom.botDelta, isCleanCatch ? 'CATCH!' : 'SAVE!');
      state.shotLog.push({ num: state.shotLog.length + 1, kind: 'save', text: `${isCleanCatch ? 'תפיסה' : 'הדיפה'} • ${label} (${kmh})` });

      if (hitPost) sound.playPostClang(panX);
      else sound.playSave(isCleanCatch, panX);
      spawnParticles(state.ball.x, state.ball.y, 0.05, '#34d399', 22);
      spawnParticles(state.ball.x, state.ball.y, 0.05, '#38e8ff', 12);
    } else {
      state.goalsConceded++;
      state.streak = 0;
      state.kickResults.push('goal');
      state.strikerMirror = false;
      state.strikerAnimClock = 0;
      const celebs = ['celebFist', 'celebSlide', 'celebRoar'];
      state.strikerReactClip = celebs[Math.floor(Math.random() * celebs.length)];
      state.netRipple = { active: 1.0, x: state.ball.x, y: state.ball.y };
      state.shake = 0.65;
      state.impactMarker = { x: state.ball.x, y: state.ball.y, type: 'goal', age: 0 };

      showToast(`שער! ${label} • ${kmh} קמ"ש`, 'goal', 1350);
      flashDelta(dom.topDelta, 'GOAL');
      state.shotLog.push({ num: state.shotLog.length + 1, kind: 'goal', text: `גול • ${label} (${kmh})` });

      sound.playGoalConceded(panX);
      spawnParticles(state.ball.x, state.ball.y, -0.4, '#f87171', 18);
    }

    // Check match completion based on mode
    const isMatchEnd =
      (state.mode === 'shootout' && state.kickResults.length >= 5) ||
      (state.mode === 'survival' && state.goalsConceded >= 3);

    syncUI();
    if (isMatchEnd) {
      state.matchOver = true;
      setTimeout(() => finishMatch(), 950);
    }
  }

  function finishMatch() {
    const ai = getActiveAI();
    const won = state.mode === 'shootout'
      ? (state.saves >= 3)
      : (state.saves >= 5);

    if (state.mode === 'shootout') {
      dom.endTitle.textContent = won ? 'ניצחון בין הקורות!' : 'החלוץ ניצח בדו-קרב';
      dom.endSub.textContent = won
        ? `עצרת ${state.saves} מתוך 5 פנדלים מול ${ai.name} (${ai.elo})!`
        : `${ai.name} הכניע אותך ${state.goalsConceded} פעמים — נסה דו-קרב חוזר!`;
    } else {
      dom.endTitle.textContent = `הישרדות הסתיימה — ${state.saves} עצירות!`;
      dom.endSub.textContent = `רצף שיא של ${state.bestStreakMatch} עצירות מול ${ai.name}`;
    }

    const bridgeScore = Math.round((state.saves * 150 + state.cleanCatches * 70 + state.bestStreakMatch * 90) * ai.scoreMult);
    try {
      if (window.OmniBeatGameBridge && typeof window.OmniBeatGameBridge.saveBestScore === 'function') {
        window.OmniBeatGameBridge.saveBestScore(bridgeScore);
      }
    } catch (_) {}

    if (won) sound.playSave(true, 0);
    dom.endSavesNum.textContent = state.saves;
    dom.endGoalsNum.textContent = state.goalsConceded;
    dom.endAiLbl.textContent = ai.name;
    dom.endMaxKmh.textContent = state.fastestSaveMatch;
    dom.endCatches.textContent = state.cleanCatches;
    dom.endBestStreak.textContent = state.bestStreakMatch;
    dom.endModal.classList.remove('hidden');
    syncStatsModal();
  }

  function stepSimulation(rawDt) {
    // Micro slow-motion highlight on heroic saves!
    if (state.slowMoTimer > 0) {
      state.slowMoTimer = Math.max(0, state.slowMoTimer - rawDt);
    }
    const dt = state.slowMoTimer > 0 ? rawDt * 0.34 : rawDt;

    // Scroll OmniBeat LED boards continuously (even on title/pause for live stadium feel!)
    state.ledScroll = (state.ledScroll + rawDt * 0.145) % AD_ATLAS.count;

    // Decay visual effects
    state.shake = Math.max(0, state.shake - rawDt * 3.0);
    state.keeper.impactFlash = Math.max(0, state.keeper.impactFlash - rawDt * 3.4);
    state.netRipple.active = Math.max(0, state.netRipple.active - rawDt * 1.45);
    if (state.impactMarker) {
      state.impactMarker.age += rawDt;
      if (state.impactMarker.age > 1.35) state.impactMarker = null;
    }

    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.age += dt;
      if (p.age >= p.maxAge) { state.particles.splice(i, 1); continue; }
      p.vy -= 9.5 * dt;
      p.x += p.vx * dt;
      p.y = Math.max(0.02, p.y + p.vy * dt);
      p.z += p.vz * dt;
    }

    if (state.paused || state.matchOver) return;

    // Smooth ultra-responsive 3D goalkeeper glove movement & dive lean
    const kp = state.keeper;
    const followRate = kp.pointerActive ? 22.0 : 14.0;
    const alpha = 1 - Math.exp(-rawDt * followRate);
    const nx = kp.x + (kp.tx - kp.x) * alpha;
    const ny = kp.y + (kp.ty - kp.y) * alpha;
    kp.vx = (nx - kp.x) / Math.max(0.001, rawDt);
    kp.vy = (ny - kp.y) / Math.max(0.001, rawDt);
    kp.x = nx;
    kp.y = ny;

    // Realistic ergonomic dive tilt + subtle close-up POV camera lean & rush zoom!
    const targetTilt = clamp(kp.x * 0.15 + kp.vx * 0.045, -0.58, 0.58);
    kp.diveTilt += (targetTilt - kp.diveTilt) * (1 - Math.exp(-rawDt * 14));

    const focusX = state.phase === 'flight'
      ? (kp.x * 0.55 + state.ball.x * 0.45) * 0.14
      : kp.x * 0.10;
    const targetZoom = state.phase === 'flight'
      ? (1.0 + clamp(1 - state.ball.z / GOAL.spotZ, 0, 1) * 0.045)
      : (state.slowMoTimer > 0 ? 1.055 : 1.0);
    CAM.eyeX += (clamp(focusX, -0.55, 0.55) - CAM.eyeX) * (1 - Math.exp(-rawDt * 7.5));
    CAM.zoomBoost += (targetZoom - CAM.zoomBoost) * (1 - Math.exp(-rawDt * 8.0));

    // Penalty kick state machine + 64-Frame Real-Striker High-FPS Animation Driver!
    state.strikerAnimClock += dt;
    if (state.phase === 'ready') {
      state.phaseTimer -= dt;
      const idleClip = state.goalsConceded > state.saves ? STRIKER_CLIPS.confident : STRIKER_CLIPS.idle;
      const iIdx = Math.min(idleClip.length - 1, Math.floor(state.strikerAnimClock * 10));
      state.strikerFrame = idleClip[iIdx];
      state.strikerMirror = false;
      if (state.phaseTimer <= 0) {
        state.shotPlan = getActiveAI().planShot(kp, state.diveHistory);
        state.phase = 'runup';
        state.phaseTimer = 0.82 + (state.shotPlan.stutterDelay || 0);
        state.runupDuration = state.phaseTimer;
        state.strikerAnimClock = 0;
        state.strikerPose = 'run';
        syncUI();
      }
    } else if (state.phase === 'runup') {
      state.phaseTimer -= dt;
      const prog = clamp(1 - state.phaseTimer / Math.max(0.1, state.runupDuration), 0, 1);
      const stutter = state.shotPlan && state.shotPlan.stutterDelay > 0.14 && prog > 0.44 && prog < 0.64;
      const effProg = stutter ? 0.48 : prog;
      const feintSign = state.shotPlan ? state.shotPlan.feintSign : 0;
      state.strikerX = -0.34 + (feintSign * 0.24 + 0.26) * effProg;
      state.strikerZ = 7.45 - (7.45 - (GOAL.spotZ + 0.32)) * effProg;

      if (prog > 0.72) {
        // 8-frame explosive plant & deep backswing wind-up!
        const wClip = STRIKER_CLIPS.windup;
        const wFrac = clamp((prog - 0.72) / 0.28, 0, 0.999);
        state.strikerFrame = wClip[Math.floor(wFrac * wClip.length)];
        state.strikerMirror = (state.shotPlan && state.shotPlan.targetX < -1.1);
        state.strikerPose = 'windup';
      } else if (stutter) {
        // Deceptive stutter-step / open-hip fake!
        const sClip = STRIKER_CLIPS.stutter;
        state.strikerFrame = sClip[Math.floor(state.strikerAnimClock * 16) % sClip.length];
        state.strikerMirror = feintSign < 0;
        state.strikerPose = 'stutter';
      } else if (prog > 0.34 && Math.abs(feintSign) > 0.1 && (state.diff === 'master' || state.diff === 'grandmaster')) {
        // Curved angled approach leaning into body feint!
        const fClip = feintSign < 0 ? STRIKER_CLIPS.feintLeft : STRIKER_CLIPS.feintRight;
        state.strikerFrame = fClip[Math.floor(state.strikerAnimClock * 18) % fClip.length];
        state.strikerMirror = false;
        state.strikerPose = 'feint';
      } else {
        // 16-frame smooth 24 FPS photographic front-sprint run-up!
        const rClip = STRIKER_CLIPS.run;
        state.strikerFrame = rClip[Math.floor(state.strikerAnimClock * 24) % rClip.length];
        state.strikerMirror = false;
        state.strikerPose = 'run';
      }

      if (state.phaseTimer <= 0) {
        launchPlannedShot();
      }
    } else if (state.phase === 'flight') {
      state.phaseTimer += dt;
      const kClip = STRIKER_CLIPS[state.strikerKickClip] || STRIKER_CLIPS.kickPower;
      const kIdx = Math.min(kClip.length - 1, Math.floor(state.strikerAnimClock * 22));
      state.strikerFrame = kClip[kIdx];
      if (state.phaseTimer > 0.14) state.strikerPose = 'follow';
      const b = state.ball;
      const prevZ = b.z;
      const prevX = b.x;
      const prevY = b.y;

      b.vx += b.ax * dt;
      b.vy += b.ay * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;

      // Ground bounce if shot dips low before goal line
      if (b.y < GOAL.ballR) {
        b.y = GOAL.ballR;
        b.vy = Math.abs(b.vy) * 0.55;
      }

      // Dynamic 3D rotation spin animation
      const spinSpd = 10 + Math.abs(b.ax) * 2.2 + Math.abs(b.vz) * 0.4;
      b.spinAngle += spinSpd * dt;
      b.spinPhase = Math.floor(b.spinAngle * 3.2) % BALL_ATLAS.count;

      if (state.showTrail) {
        b.trail.push({ x: b.x, y: b.y, z: b.z });
        if (b.trail.length > 16) b.trail.shift();
      }

      // Exact goal-plane crossing check (z crosses 0.0m!)
      if (prevZ >= 0 && b.z <= 0) {
        const frac = prevZ / Math.max(1e-5, prevZ - b.z);
        const crossX = prevX + (b.x - prevX) * frac;
        const crossY = prevY + (b.y - prevY) * frac;
        b.x = crossX;
        b.y = crossY;
        b.z = 0;

        // 1. Check collision with Goalkeeper's 3D Gloves!
        const dx = (crossX - kp.x) / (GOAL.gloveReachX + GOAL.ballR);
        const dy = (crossY - kp.y) / (GOAL.gloveReachY + GOAL.ballR);
        const normDist = Math.hypot(dx, dy);

        if (normDist <= 1.0) {
          const isCleanCatch = normDist <= 0.62 && state.lastShotKmh < 118;
          if (isCleanCatch) {
            b.caught = true;
            b.vx = 0; b.vy = 0; b.vz = 0;
            kp.catchGrip = 1.0;
          } else {
            // Dramatic fingertip parry away from goal!
            const outX = Math.sign(crossX - kp.x || (crossX >= 0 ? 1 : -1));
            b.vx = outX * (4.2 + Math.random() * 2.4);
            b.vy = 3.2 + Math.random() * 2.2;
            b.vz = 5.5 + Math.random() * 2.5;
            b.ax = 0;
            b.ay = -9.81;
          }
          recordOutcome(true, isCleanCatch, false);
          return;
        }

        // 2. Check Post / Crossbar metallic ricochet!
        const hitLeftPost = Math.abs(crossX + GOAL.halfW) < 0.16 && crossY <= GOAL.height + 0.16;
        const hitRightPost = Math.abs(crossX - GOAL.halfW) < 0.16 && crossY <= GOAL.height + 0.16;
        const hitBar = Math.abs(crossY - GOAL.height) < 0.16 && Math.abs(crossX) <= GOAL.halfW + 0.16;
        if (hitLeftPost || hitRightPost || hitBar) {
          b.vx = -b.vx * 0.65 + (Math.random() - 0.5) * 3.0;
          b.vy = Math.abs(b.vy) * 0.55 + 2.4;
          b.vz = 6.2;
          b.ax = 0;
          b.ay = -9.81;
          recordOutcome(true, false, true);
          return;
        }

        // 3. Inside Goal Frame -> GOAL CONCEDED!
        if (Math.abs(crossX) < GOAL.halfW && crossY < GOAL.height && crossY >= 0) {
          b.vx *= 0.32;
          b.vy *= 0.32;
          b.vz = -2.4;
          b.ax = 0;
          b.ay = -6.0;
          recordOutcome(false, false, false);
          return;
        } else {
          // Shot missed wide or over bar!
          recordOutcome(true, false, false);
          return;
        }
      }
    } else if (state.phase === 'resolved') {
      const rc = STRIKER_CLIPS[state.strikerReactClip] || STRIKER_CLIPS.celebFist;
      const rIdx = Math.min(rc.length - 1, Math.floor(state.strikerAnimClock * 6.5));
      state.strikerFrame = rc[rIdx];
      const b = state.ball;
      if (b.caught) {
        // Ball stays cradled cleanly between both 3D gloves!
        b.x = kp.x;
        b.y = kp.y + 0.04;
        b.z = 0.06;
      } else {
        b.vy += b.ay * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.z += b.vz * dt;
        if (b.y < GOAL.ballR) {
          b.y = GOAL.ballR;
          b.vy = Math.abs(b.vy) * 0.45;
          b.vx *= 0.85;
          b.vz *= 0.85;
        }
        // Stop ball cleanly inside rear net
        if (b.z < -1.6) {
          b.z = -1.6;
          b.vz = Math.abs(b.vz) * 0.25;
          b.vx *= 0.65;
        }
        b.spinAngle += 6 * dt;
        b.spinPhase = Math.floor(b.spinAngle * 3.2) % BALL_ATLAS.count;
      }

      state.phaseTimer -= rawDt;
      if (state.phaseTimer <= 0 && !state.matchOver) {
        prepareNextKick();
      }
    }
  }

  // --------------------------------------------------------------------------
  // 9. UI SYNC (Vector Broadcast Scoreboard, Penalty Dots & Shot Ribbon)
  // --------------------------------------------------------------------------
  function syncStatsModal() {
    dom.statSaves.textContent = state.stats.totalSaves;
    dom.statStreak.textContent = state.stats.bestStreak;
    dom.statFastest.textContent = state.stats.fastestSave;
  }

  function syncUI() {
    const ai = getActiveAI();
    const atm = ATMOSPHERES[state.atmos] || ATMOSPHERES.night;

    dom.topSub.textContent = `מול ${ai.name} (${ai.elo}) • ${MODE_LABELS[state.mode]}`;
    dom.atmosTopLbl.textContent = atm.shortName;
    dom.topPlayerName.textContent = ai.name;
    dom.topEloBadge.textContent = ai.elo;
    dom.topScore.textContent = state.goalsConceded;
    dom.botScore.textContent = state.saves;
    dom.speedBadge.textContent = state.lastShotKmh + ' קמ"ש';

    dom.topPlayerStatus.textContent = state.paused
      ? 'המשחק מושהה'
      : (state.shotPlan ? state.shotPlan.statusText : 'מתמקם בנקודת הפנדל...');

    if (state.mode === 'survival') {
      const livesLeft = Math.max(0, 3 - state.goalsConceded);
      dom.botPlayerStatus.textContent = `נותרו ${livesLeft} פסילות • רצף עצירות: ${state.streak}`;
    } else {
      dom.botPlayerStatus.textContent = state.streak >= 2
        ? `לוהט בין הקורות! רצף ${state.streak} עצירות`
        : 'גרור או הקש על השער לזינוק ועצירה';
    }

    dom.botPlayerCard.classList.toggle('active-lead', state.saves >= state.goalsConceded);
    dom.topPlayerCard.classList.toggle('striker-lead', state.goalsConceded > state.saves);

    // Penalty / Lives Broadcast Dots
    const totalDots = state.mode === 'survival' ? 3 : 5;
    let dotsHtml = '';
    if (state.mode === 'survival') {
      for (let i = 0; i < 3; i++) {
        const lost = i < state.goalsConceded;
        dotsHtml += `<span class="k-dot ${lost ? 'goal' : 'save'}"></span>`;
      }
    } else {
      const shown = state.mode === 'practice' ? state.kickResults.slice(-5) : state.kickResults;
      for (let i = 0; i < totalDots; i++) {
        const res = shown[i];
        const cls = res === 'save' ? 'save' : (res === 'goal' ? 'goal' : (i === shown.length && !state.matchOver ? 'current' : ''));
        dotsHtml += `<span class="k-dot ${cls}"></span>`;
      }
    }
    dom.kickDots.innerHTML = dotsHtml;

    // Live Save-Rate Momentum Bar
    const total = state.saves + state.goalsConceded;
    const pct = total === 0 ? 50 : Math.round((state.saves / total) * 100);
    dom.evalSaveFill.style.width = clamp(pct, 8, 92) + '%';
    dom.evalLabel.textContent = total === 0 ? 'עצירות 50%' : `עצירות ${pct}%`;

    // Shot Log Ribbon
    if (state.shotLog.length === 0) {
      dom.historyRibbon.innerHTML = '<span class="hist-chip">מוכן לבעיטת הפתיחה • עקוב אחרי הכדור</span>';
    } else {
      const recent = state.shotLog.slice(-10);
      dom.historyRibbon.innerHTML = recent.map((s, i) => {
        const cls = i === recent.length - 1 ? 'hist-chip latest' : 'hist-chip';
        return `<span class="${cls}"><i class="hist-dot ${s.kind}"></i>${s.num}. ${s.text}</span>`;
      }).join('');
      dom.historyRibbon.scrollLeft = -9999;
    }

    // Vector Pause/Play Icon
    dom.pauseIcoWrap.innerHTML = state.paused
      ? '<svg class="svg-ico" viewBox="0 0 24 24" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"/></svg>'
      : '<svg class="svg-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>';
    dom.pauseLbl.textContent = state.paused ? 'המשך' : 'השהה';
    dom.btnPause.classList.toggle('active', state.paused);
    dom.modeQuickLbl.textContent = MODE_LABELS[state.mode];
    dom.btnAimAssist.classList.toggle('active', state.showTrail);
  }

  // --------------------------------------------------------------------------
  // 10. 3D STADIUM RENDERER (OMNIBEAT LED BOARDS + GRASS + NET + 3D SPRITES)
  // --------------------------------------------------------------------------
  function renderStadium(nowSec) {
    ctx.clearRect(0, 0, CW, CH);
    ctx.save();

    if (state.shake > 0.01) {
      const mag = state.shake * 8.0;
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }

    const atm = ATMOSPHERES[state.atmos] || ATMOSPHERES.night;
    const ledBaseP = project3D(0, 0, GOAL.ledZ);
    const horY = ledBaseP.y;

    // 1-3. Photorealistic Multi-Tier Curved Stadium Panorama Backdrop (with parallax camera sway!)
    const stadKey = state.atmos === 'sunset' ? 'stad_sunset' : (state.atmos === 'day' ? 'stad_day' : 'stad_night');
    const panOffX = -CAM.eyeX * 18;
    if (spriteReady(stadKey)) {
      ctx.drawImage(SPRITES[stadKey], panOffX - 24, 0, CW + 48, horY + 4);
    } else {
      ctx.fillStyle = atm.skyTop;
      ctx.fillRect(0, 0, CW, horY + 4);
    }

    // Live Ambient Stadium Crowd Camera Flashes across the stands
    if (atm.crowdFlashes) {
      const standTop = horY * 0.32;
      const standH = horY - standTop;
      for (const fl of state.crowdFlashes) {
        const pulse = Math.pow(Math.max(0, Math.sin(nowSec * fl.speed + fl.phase)), 18);
        if (pulse > 0.14) {
          ctx.fillStyle = `rgba(255, 255, 255, ${(pulse * 0.90).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(fl.u * CW, standTop + fl.v * (standH * 0.65), 2.2 + pulse * 4.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // 4. 36-BRAND SCROLLING STADIUM PERIMETER LED WALL (3 Compact Atlases: OmniBeat x4 + 32 Global Brands!)
    const ledH = Math.max(38, Math.min(58, CH * 0.126));
    const ledTopY = horY - ledH;
    const activeBrandIdx = Math.floor(state.ledScroll + 0.35) % AD_ATLAS.count;
    const activeGlowPrefix = AD_GLOW_COLS[activeBrandIdx] || AD_GLOW_COLS[0];
    const ledReflect = ctx.createLinearGradient(0, horY, 0, horY + 34);
    ledReflect.addColorStop(0, `${activeGlowPrefix} ${(0.30 * atm.ledGlow).toFixed(3)})`);
    ledReflect.addColorStop(1, `${activeGlowPrefix} 0)`);

    if (spriteReady('ads_atlas_0')) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, ledTopY, CW, ledH);
      ctx.clip();
      const tileW = Math.max(CW * 0.88, ledH * 6.8);
      const baseIdx = Math.floor(state.ledScroll);
      const fracOff = (state.ledScroll - baseIdx) * tileW;
      // Only draw the 4 visible boards in viewport (O(1) super-fast even with 36 brands!)
      for (let d = -1; d <= 2; d++) {
        const xPos = d * tileW - fracOff + panOffX * 0.6;
        if (xPos > CW + 30 || xPos + tileW < -30) continue;
        const bIdx = ((baseIdx + d) % AD_ATLAS.count + AD_ATLAS.count) % AD_ATLAS.count;
        const atlasIdx = Math.floor(bIdx / AD_ATLAS.perAtlas);
        const rowIdx = bIdx % AD_ATLAS.perAtlas;
        const aKey = 'ads_atlas_' + atlasIdx;
        if (spriteReady(aKey)) {
          ctx.drawImage(
            SPRITES[aKey],
            0, rowIdx * AD_ATLAS.h, AD_ATLAS.w, AD_ATLAS.h,
            xPos, ledTopY, tileW, ledH
          );
          ctx.fillStyle = 'rgba(4, 8, 16, 0.78)';
          ctx.fillRect(xPos, ledTopY, 2, ledH);
        }
      }
      if (atm.ledGlow < 0.95) {
        ctx.fillStyle = `rgba(0, 0, 0, ${(1 - atm.ledGlow) * 0.28})`;
        ctx.fillRect(0, ledTopY, CW, ledH);
      }
      ctx.restore();
      ctx.fillStyle = 'rgba(226, 232, 240, 0.45)';
      ctx.fillRect(0, ledTopY - 1.5, CW, 1.5);
      ctx.fillStyle = 'rgba(5, 10, 18, 0.85)';
      ctx.fillRect(0, horY, CW, 2.5);
    }

    // 5. Photorealistic FIFA Mowed Grass Pitch (perspective-mapped real turf photography + atmospheric tint!)
    if (spriteReady('grass')) {
      const pitchH = Math.max(1, CH - horY + 2);
      ctx.drawImage(SPRITES.grass, panOffX * 0.4 - 16, horY, CW + 32, pitchH);
      // Subtle atmosphere lighting tint on the real grass (cool floodlight night / warm sunset / bright day)
      const grassTint = ctx.createLinearGradient(0, horY, 0, CH);
      if (state.atmos === 'night') {
        grassTint.addColorStop(0, 'rgba(6, 24, 34, 0.34)');
        grassTint.addColorStop(0.5, 'rgba(6, 28, 20, 0.14)');
        grassTint.addColorStop(1, 'rgba(4, 14, 18, 0.30)');
      } else if (state.atmos === 'sunset') {
        grassTint.addColorStop(0, 'rgba(120, 48, 24, 0.24)');
        grassTint.addColorStop(0.6, 'rgba(60, 26, 12, 0.08)');
        grassTint.addColorStop(1, 'rgba(18, 12, 22, 0.22)');
      } else {
        grassTint.addColorStop(0, 'rgba(255, 255, 235, 0.08)');
        grassTint.addColorStop(1, 'rgba(8, 28, 16, 0.10)');
      }
      ctx.fillStyle = grassTint;
      ctx.fillRect(0, horY, CW, pitchH);
    } else {
      ctx.fillStyle = atm.grassA;
      ctx.fillRect(0, horY, CW, CH - horY);
    }
    // Dynamic brand-colored LED reflection glow cast onto edge of turf!
    ctx.fillStyle = ledReflect;
    ctx.fillRect(0, horY, CW, 34);

    // 5b. Photorealistic Sideline Broadcast TV Camera (Left) & Kneeling Sports Photographer (Right)!
    if (spriteReady('prop_tv')) {
      const tvP = project3D(-4.15, 0, GOAL.ledZ - 0.55);
      const tvH = Math.max(38, tvP.syScale * 1.48);
      const tvW = tvH * (SPRITES.prop_tv.naturalWidth / Math.max(1, SPRITES.prop_tv.naturalHeight));
      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
      ctx.beginPath();
      ctx.ellipse(tvP.x, tvP.y + 1, tvW * 0.42, tvW * 0.12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.drawImage(SPRITES.prop_tv, tvP.x - tvW * 0.5, tvP.y - tvH * 0.96, tvW, tvH);
      // Live pulsing red broadcast On-Air tally light!
      const recPulse = 0.55 + 0.45 * Math.sin(nowSec * 5.2);
      ctx.fillStyle = `rgba(255, 45, 55, ${recPulse.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(tvP.x + tvW * 0.04, tvP.y - tvH * 0.84, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    if (spriteReady('prop_phot')) {
      const phP = project3D(4.25, 0, GOAL.ledZ - 0.65);
      const phH = Math.max(34, phP.syScale * 1.24);
      const phW = phH * (SPRITES.prop_phot.naturalWidth / Math.max(1, SPRITES.prop_phot.naturalHeight));
      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
      ctx.beginPath();
      ctx.ellipse(phP.x, phP.y + 1, phW * 0.40, phW * 0.12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.drawImage(SPRITES.prop_phot, phP.x - phW * 0.5, phP.y - phH * 0.96, phW, phH);
      // Camera lens strobe flash right when you make a heroic save!
      if (state.keeper.impactFlash > 0.45) {
        const fa = (state.keeper.impactFlash - 0.45) / 0.55;
        ctx.fillStyle = `rgba(255, 255, 255, ${(fa * 0.92).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(phP.x - phW * 0.36, phP.y - phH * 0.78, 6 + fa * 10, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 6. Crisp Chalk Pitch Lines (Goal Line, 6-Yard Box, 18-Yard Penalty Area, Penalty Arc & Spot!)
    ctx.save();
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.76)';
    ctx.lineWidth = 2.4;
    const drawLine3D = (x0, z0, x1, z1) => {
      const a = project3D(x0, 0, z0), b = project3D(x1, 0, z1);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    };
    // Goal line
    drawLine3D(-14, 0, 14, 0);
    // 6-yard goal area box & 18-yard penalty box scaled cleanly for close-up telephoto view
    drawLine3D(-4.2, 0, -4.2, 3.2);
    drawLine3D( 4.2, 0,  4.2, 3.2);
    drawLine3D(-4.2, 3.2, 4.2, 3.2);
    drawLine3D(-7.8, 0, -7.8, 7.8);
    drawLine3D( 7.8, 0,  7.8, 7.8);
    drawLine3D(-7.8, 7.8, 7.8, 7.8);

    // Penalty Spot
    const spotP = project3D(0, 0, GOAL.spotZ);
    ctx.fillStyle = 'rgba(248, 250, 252, 0.94)';
    ctx.beginPath();
    ctx.ellipse(spotP.x, spotP.y, Math.max(6, spotP.sxScale * 0.22), Math.max(2.5, spotP.syScale * 0.06), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 7. Photorealistic 64-Frame Real Football Striker (exact foot-anchored shadow & sprite!)
    const stP = project3D(state.strikerX, 0, state.strikerZ);
    const stH = stP.syScale * 2.08;
    const stW = stH * (STRIKER_ATLAS.cellW / STRIKER_ATLAS.cellH);
    ctx.save();
    // Soft realistic stadium dual-floodlight ground shadow directly beneath cleats!
    const shGrad = ctx.createRadialGradient(stP.x, stP.y + 2, 2, stP.x, stP.y + 2, stW * 0.36);
    shGrad.addColorStop(0, 'rgba(0, 0, 0, 0.54)');
    shGrad.addColorStop(0.65, 'rgba(0, 0, 0, 0.24)');
    shGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = shGrad;
    ctx.beginPath();
    ctx.ellipse(stP.x, stP.y + 2, stW * 0.38, stW * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    drawStrikerFrame(state.strikerFrame, stP.x, stP.y + 2, stH, state.strikerMirror);

    // 8. Ball Motion Trail (when flying toward goal!)
    const b = state.ball;
    if (state.showTrail && b.trail.length > 1 && state.phase === 'flight') {
      for (let i = 0; i < b.trail.length; i++) {
        const tp = b.trail[i];
        const frac = (i + 1) / b.trail.length;
        const sp = project3D(tp.x, tp.y, tp.z);
        const r = Math.max(2, sp.scale * GOAL.ballR * (0.35 + frac * 0.65));
        ctx.save();
        ctx.fillStyle = `rgba(56, 232, 255, ${(frac * 0.32).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // Helper: Draw 3D Soccer Ball Sprite with Dynamic Ground Shadow!
    const drawBall = () => {
      const bGround = project3D(b.x, 0, b.z);
      const bAir = project3D(b.x, b.y, b.z);
      const bSize = Math.max(16, bAir.scale * GOAL.ballR * 2.38);

      // Dynamic Ground Shadow (shrinks & fades as ball rises into air!)
      const hFactor = clamp(1 - b.y / 3.2, 0.25, 1.0);
      ctx.save();
      ctx.fillStyle = `rgba(0, 0, 0, ${(0.45 * hFactor).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(bGround.x, bGround.y + 1, bSize * 0.42 * hFactor, bSize * 0.14 * hFactor, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      if (spriteReady('ball_atlas')) {
        const bIdx = ((b.spinPhase | 0) % BALL_ATLAS.count + BALL_ATLAS.count) % BALL_ATLAS.count;
        const bc = bIdx % BALL_ATLAS.cols;
        const br = Math.floor(bIdx / BALL_ATLAS.cols);
        ctx.save();
        ctx.translate(bAir.x, bAir.y);
        ctx.rotate(b.spinAngle * 0.38);
        ctx.drawImage(
          SPRITES.ball_atlas,
          bc * BALL_ATLAS.cellSize, br * BALL_ATLAS.cellSize, BALL_ATLAS.cellSize, BALL_ATLAS.cellSize,
          -bSize * 0.5, -bSize * 0.5, bSize, bSize
        );
        ctx.restore();
      }
    };

    // Draw ball BEHIND gloves if it is still further away (z > 0.12)
    if (b.z > 0.12) drawBall();

    // 9. 3D Goal Frame (Left Post, Right Post, Crossbar) + Dynamic Rippling Goal Net Sides!
    const pBL = project3D(-GOAL.halfW, 0, 0);
    const pTL = project3D(-GOAL.halfW, GOAL.height, 0);
    const pTR = project3D( GOAL.halfW, GOAL.height, 0);
    const pBR = project3D( GOAL.halfW, 0, 0);

    // Subtle Side & Top Net Mesh Framing the Goal Mouth (ripples on Goal!)
    ctx.save();
    const rip = state.netRipple.active;
    const waveOff = rip > 0 ? Math.sin(nowSec * 36) * rip * 10 : 0;
    ctx.strokeStyle = rip > 0 ? `rgba(248, 113, 113, ${(0.22 + rip * 0.45).toFixed(3)})` : 'rgba(248, 250, 252, 0.16)';
    ctx.lineWidth = 1.2;
    // Vertical depth cords on left/right side nets
    for (let v = 1; v <= 3; v++) {
      const vf = v / 4;
      ctx.beginPath();
      ctx.moveTo(pTL.x * (1 - vf), pTL.y - vf * 10);
      ctx.lineTo(pBL.x * (1 - vf), pBL.y + vf * 10);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(pTR.x + (CW - pTR.x) * vf, pTR.y - vf * 10);
      ctx.lineTo(pBR.x + (CW - pBR.x) * vf, pBR.y + vf * 10);
      ctx.stroke();
    }
    // Left side net cords
    for (let i = 0; i <= 8; i++) {
      const f = i / 8;
      const yG = pTL.y + (pBL.y - pTL.y) * f;
      ctx.beginPath();
      ctx.moveTo(pTL.x, yG);
      ctx.quadraticCurveTo(pTL.x * 0.45, yG + waveOff * 0.5, 0, yG + (f - 0.5) * 18);
      ctx.stroke();
    }
    // Right side net cords
    for (let i = 0; i <= 7; i++) {
      const f = i / 7;
      const yG = pTR.y + (pBR.y - pTR.y) * f;
      ctx.beginPath();
      ctx.moveTo(pTR.x, yG);
      ctx.quadraticCurveTo(CW - (CW - pTR.x) * 0.45, yG + waveOff * 0.5, CW, yG + (f - 0.5) * 18);
      ctx.stroke();
    }
    // Top roof net cords
    for (let i = 0; i <= 10; i++) {
      const f = i / 10;
      const xG = pTL.x + (pTR.x - pTL.x) * f;
      ctx.beginPath();
      ctx.moveTo(xG, pTL.y);
      ctx.lineTo(xG + (f - 0.5) * 28, Math.max(0, pTL.y - 36 + waveOff * 0.35));
      ctx.stroke();
    }
    ctx.restore();

    // 3D Cylindrical Metallic Goalposts & Crossbar
    const postW = Math.max(7, pTL.scale * GOAL.postR * 1.65);
    const drawPost = (x0, y0, x1, y1, horiz) => {
      ctx.save();
      const grad = horiz
        ? ctx.createLinearGradient(0, y0 - postW * 0.5, 0, y0 + postW * 0.5)
        : ctx.createLinearGradient(x0 - postW * 0.5, 0, x0 + postW * 0.5, 0);
      grad.addColorStop(0, '#94a3b8');
      grad.addColorStop(0.38, '#ffffff');
      grad.addColorStop(0.72, '#e2e8f0');
      grad.addColorStop(1, '#64748b');
      ctx.strokeStyle = grad;
      ctx.lineWidth = postW;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
      ctx.restore();
    };
    drawPost(pBL.x, pBL.y, pTL.x, pTL.y, false);
    drawPost(pBR.x, pBR.y, pTR.x, pTR.y, false);
    drawPost(pTL.x, pTL.y, pTR.x, pTR.y, true);

    // 10. Impact Crossing Marker (brief glowing ring showing exact save/goal point)
    if (state.impactMarker) {
      const im = state.impactMarker;
      const ip = project3D(im.x, im.y, 0);
      const t = clamp(im.age / 1.35, 0, 1);
      ctx.save();
      ctx.strokeStyle = im.type === 'save' ? '#34d399' : '#f87171';
      ctx.globalAlpha = (1 - t) * 0.85;
      ctx.lineWidth = 3 * (1 - t * 0.5);
      ctx.beginPath();
      ctx.arc(ip.x, ip.y, 14 + t * 28, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 11. 3D PRO GOALKEEPER GLOVES (LEFT & RIGHT — ARTICULATED DIVE & CATCH!)
    const kp = state.keeper;
    const kpP = project3D(kp.x, kp.y, 0);
    const glSize = Math.max(64, kpP.scale * 0.94);
    const sep = glSize * (0.44 - kp.catchGrip * 0.14); // Gloves pull together when gripping ball!

    // Subtle target zone glow behind gloves when user touches or right on save
    if (kp.pointerActive || kp.impactFlash > 0.05) {
      ctx.save();
      const gAlpha = kp.impactFlash > 0.05 ? kp.impactFlash * 0.42 : 0.14;
      ctx.fillStyle = kp.impactFlash > 0.05
        ? `rgba(52, 211, 153, ${gAlpha.toFixed(3)})`
        : `rgba(56, 232, 255, ${gAlpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(kpP.x, kpP.y, glSize * 0.92, glSize * 0.62, kp.diveTilt * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const drawGlove = (sprKey, offsetX, offsetY, tiltOffset) => {
      if (!spriteReady(sprKey)) return;
      ctx.save();
      ctx.translate(kpP.x + offsetX, kpP.y + offsetY);
      ctx.rotate(kp.diveTilt + tiltOffset);
      // Soft drop shadow
      ctx.shadowColor = 'rgba(0, 0, 0, 0.52)';
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = 6;
      ctx.drawImage(SPRITES[sprKey], -glSize * 0.5, -glSize * 0.5, glSize, glSize);
      ctx.restore();
    };
    const useCatchGlove = kp.catchGrip > 0.3 || kp.impactFlash > 0.15;
    const tiltY = Math.sin(kp.diveTilt) * sep * 0.45;
    drawGlove(useCatchGlove && spriteReady('glove_l_catch') ? 'glove_l_catch' : 'glove_l', -sep, -tiltY, -0.14 + kp.catchGrip * 0.12);
    drawGlove(useCatchGlove && spriteReady('glove_r_catch') ? 'glove_r_catch' : 'glove_r',  sep,  tiltY,  0.14 - kp.catchGrip * 0.12);

    // Draw ball IN FRONT of gloves when caught or right at/behind goal plane (z <= 0.12)
    if (b.z <= 0.12) drawBall();

    // 12. 3D Save / Post / Net Sparks
    for (const p of state.particles) {
      const pp = project3D(p.x, p.y, p.z);
      const alpha = 1 - p.age / p.maxAge;
      ctx.save();
      ctx.fillStyle = p.color;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(pp.x, pp.y, Math.max(1.6, pp.scale * 0.032 * alpha), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  // --------------------------------------------------------------------------
  // 11. TOUCH / MOUSE CONTROLS & UI EVENT HANDLERS
  // --------------------------------------------------------------------------
  function getCanvasPos(e) {
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  function aimKeeperAtEvent(e) {
    const pt = getCanvasPos(e);
    const gp = screenToGoalPlane(pt.x, pt.y);
    state.keeper.tx = gp.x;
    state.keeper.ty = gp.y;
  }

  canvas.addEventListener('pointerdown', (e) => {
    sound.unlock();
    if (state.paused || state.matchOver) return;
    state.keeper.pointerActive = true;
    canvas.setPointerCapture(e.pointerId);
    aimKeeperAtEvent(e);
  });

  canvas.addEventListener('pointermove', (e) => {
    if (state.paused || state.matchOver) return;
    if (state.keeper.pointerActive || e.pointerType === 'mouse') {
      aimKeeperAtEvent(e);
    }
  });

  function endKeeperTouch() {
    state.keeper.pointerActive = false;
  }
  canvas.addEventListener('pointerup', endKeeperTouch);
  canvas.addEventListener('pointercancel', endKeeperTouch);

  // Top Bar Controls
  dom.btnAtmos.addEventListener('click', () => {
    sound.playUiPop();
    const idx = (ATMOS_KEYS.indexOf(state.atmos) + 1) % ATMOS_KEYS.length;
    state.atmos = ATMOS_KEYS[idx];
    syncModalChoices();
    syncUI();
    showToast(`אווירת אצטדיון: ${ATMOSPHERES[state.atmos].name}`, '', 1050);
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

  // Bottom Dock Controls
  dom.btnPause.addEventListener('click', () => {
    if (state.matchOver) return;
    state.paused = !state.paused;
    syncUI();
  });

  dom.btnModeQuick.addEventListener('click', () => {
    sound.playUiPop();
    const idx = (MODE_KEYS.indexOf(state.mode) + 1) % MODE_KEYS.length;
    state.mode = MODE_KEYS[idx];
    syncModalChoices();
    startNewMatch();
    showToast(`מצב משחק: ${MODE_LABELS[state.mode]}`, '', 1100);
  });

  dom.btnAimAssist.addEventListener('click', () => {
    sound.playUiPop();
    state.showTrail = !state.showTrail;
    syncUI();
  });

  dom.btnRestart.addEventListener('click', () => {
    sound.unlock();
    startNewMatch();
  });

  // Setup Modal Selections
  let pendingDiff = state.diff;
  let pendingMode = state.mode;
  let pendingAtmos = state.atmos;

  function syncModalChoices() {
    pendingDiff = state.diff;
    pendingMode = state.mode;
    pendingAtmos = state.atmos;
    dom.diffChoices.querySelectorAll('.choice-card').forEach(b => b.classList.toggle('selected', b.dataset.diff === pendingDiff));
    dom.modeChoices.querySelectorAll('.choice-card').forEach(b => b.classList.toggle('selected', b.dataset.mode === pendingMode));
    dom.atmosChoices.querySelectorAll('.choice-card').forEach(b => b.classList.toggle('selected', b.dataset.atmos === pendingAtmos));
  }

  dom.diffChoices.addEventListener('click', (e) => {
    const b = e.target.closest('.choice-card');
    if (!b) return;
    pendingDiff = b.dataset.diff;
    dom.diffChoices.querySelectorAll('.choice-card').forEach(el => el.classList.toggle('selected', el === b));
  });

  dom.modeChoices.addEventListener('click', (e) => {
    const b = e.target.closest('.choice-card');
    if (!b) return;
    pendingMode = b.dataset.mode;
    dom.modeChoices.querySelectorAll('.choice-card').forEach(el => el.classList.toggle('selected', el === b));
  });

  dom.atmosChoices.addEventListener('click', (e) => {
    const b = e.target.closest('.choice-card');
    if (!b) return;
    pendingAtmos = b.dataset.atmos;
    dom.atmosChoices.querySelectorAll('.choice-card').forEach(el => el.classList.toggle('selected', el === b));
  });

  dom.btnPlayNow.addEventListener('click', () => {
    sound.unlock();
    state.diff = pendingDiff;
    state.mode = pendingMode;
    state.atmos = pendingAtmos;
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
  // 12. BOOT & 60 FPS RENDER LOOP
  // --------------------------------------------------------------------------
  syncStatsModal();
  syncModalChoices();
  state.paused = true; // Gentle live-scrolling stadium preview behind setup modal!
  prepareNextKick();
  syncUI();

  let lastTs = performance.now();
  function loop(ts) {
    const dt = Math.min(0.04, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    stepSimulation(dt);
    renderStadium(ts / 1000);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
