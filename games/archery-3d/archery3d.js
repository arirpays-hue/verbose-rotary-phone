/* ============================================================================
 * OmniBeat Archery Pro 3D — 3D Sprite Illusion + Real Streamed Audio + 4 AI Archers
 * Powered by separate ProceduralRangeGenerator (range_generator.js)
 * ============================================================================ */
(() => {
  'use strict';

  const RangeGen = window.OmniBeatRangeGenerator;

  // --------------------------------------------------------------------------
  // 1. DOM REFERENCES
  // --------------------------------------------------------------------------
  const canvas = document.getElementById('rangeCanvas');
  const ctx = canvas.getContext('2d', { alpha: false });
  const dom = {
    rangeStage: document.getElementById('rangeStage'),
    stageToast: document.getElementById('stageToast'),
    topSub: document.getElementById('topSub'),
    btnNewRange: document.getElementById('btnNewRange'),
    btnSound: document.getElementById('btnSound'),
    soundSvg: document.getElementById('soundSvg'),
    btnMenu: document.getElementById('btnMenu'),
    leftCardLbl: document.getElementById('leftCardLbl'),
    playerScoreVal: document.getElementById('playerScoreVal'),
    goalSub: document.getElementById('goalSub'),
    midCardLbl: document.getElementById('midCardLbl'),
    distVal: document.getElementById('distVal'),
    biomeSub: document.getElementById('biomeSub'),
    rightCardLbl: document.getElementById('rightCardLbl'),
    rightVal: document.getElementById('rightVal'),
    rightSub: document.getElementById('rightSub'),
    windArrowSvg: document.getElementById('windArrowSvg'),
    windTxt: document.getElementById('windTxt'),
    lastShotTxt: document.getElementById('lastShotTxt'),
    seedChip: document.getElementById('seedChip'),
    btnSteady: document.getElementById('btnSteady'),
    btnZoomScope: document.getElementById('btnZoomScope'),
    btnWindGuide: document.getElementById('btnWindGuide'),
    btnRestart: document.getElementById('btnRestart'),
    setupModal: document.getElementById('setupModal'),
    btnCloseSetup: document.getElementById('btnCloseSetup'),
    modeChoices: document.getElementById('modeChoices'),
    diffChoices: document.getElementById('diffChoices'),
    statCleared: document.getElementById('statCleared'),
    statBullseyes: document.getElementById('statBullseyes'),
    statBestScore: document.getElementById('statBestScore'),
    btnPlayNow: document.getElementById('btnPlayNow'),
    endModal: document.getElementById('endModal'),
    starsRow: document.getElementById('starsRow'),
    endTitle: document.getElementById('endTitle'),
    endSub: document.getElementById('endSub'),
    endPlayerPts: document.getElementById('endPlayerPts'),
    endLeftLbl: document.getElementById('endLeftLbl'),
    endGoalOrAi: document.getElementById('endGoalOrAi'),
    endMidLbl: document.getElementById('endMidLbl'),
    endBullCnt: document.getElementById('endBullCnt'),
    btnNextStage: document.getElementById('btnNextStage'),
    btnNextLbl: document.getElementById('btnNextLbl'),
    btnEndMenu: document.getElementById('btnEndMenu')
  };

  // --------------------------------------------------------------------------
  // 2. 3D SPRITE ATLAS & PANORAMA LOADER (176+ Elements + 4 Backdrops!)
  // --------------------------------------------------------------------------
  const SPRITES = {};
  const SPR_FILES = {
    bg_meadow:  'sprites/bg_meadow.webp',
    bg_alpine:  'sprites/bg_alpine.webp',
    bg_desert:  'sprites/bg_desert.webp',
    bg_stadium: 'sprites/bg_stadium.webp',
    env:        'sprites/env_elements_atlas.webp',
    targets:    'sprites/targets_atlas.webp',
    bow:        'sprites/bow_draw_atlas.webp',
    fx:         'sprites/fx_arrow_atlas.webp'
  };
  for (const [k, src] of Object.entries(SPR_FILES)) {
    const im = new Image();
    im.src = src;
    SPRITES[k] = im;
  }
  function ready(k) { const im = SPRITES[k]; return im && im.complete && im.naturalWidth > 0; }

  // --------------------------------------------------------------------------
  // 3. REAL STREAMED EXTERNAL + OFFLINE AUDIO ENGINE (sounds.json)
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
        .then((mf) => { if (mf) { this.manifest = mf; this.loadAllFromManifest(mf); } })
        .catch(() => {});
    }
    async loadAllFromManifest(mf) {
      for (const [key, cfg] of Object.entries(mf)) {
        if (this.buffers[key]) continue;
        const candidates = [];
        if (cfg.local) candidates.push(cfg.local);
        if (!this.isOfflineHost && Array.isArray(cfg.urls)) for (const u of cfg.urls) candidates.push(u);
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
            const maxDur = cfg.maxDur || Math.min(1.5, buf.duration);
            this.buffers[key] = { buffer: buf, offset, dur: Math.min(maxDur, Math.max(0.05, buf.duration - offset)), gain: cfg.gain || 0.78 };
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
        const limit = Math.min(ch.length, Math.floor(sr * 0.42));
        for (let i = 0; i < limit; i += 4) if (Math.abs(ch[i]) > 0.025) return Math.max(0, (i - Math.floor(sr * 0.002)) / sr);
      } catch (_) {}
      return 0;
    }
    playSample(key, vol = 0.8, rate = 1.0) {
      const entry = this.buffers[key];
      if (entry && this.ctx) {
        try {
          const t = this.ctx.currentTime;
          const src = this.ctx.createBufferSource();
          src.buffer = entry.buffer;
          src.playbackRate.setValueAtTime(Math.max(0.6, Math.min(1.8, rate)), t);
          const g = this.ctx.createGain();
          const fv = Math.min(1.15, Math.max(0.04, vol * entry.gain));
          const pd = entry.dur / Math.max(0.6, rate);
          g.gain.setValueAtTime(fv, t);
          if (pd > 0.04) {
            g.gain.setValueAtTime(fv, t + Math.max(0.01, pd - 0.025));
            g.gain.exponentialRampToValueAtTime(0.001, t + pd);
          }
          src.connect(g); g.connect(this.ctx.destination);
          src.start(t, entry.offset, entry.dur + 0.01);
          return true;
        } catch (_) {}
      }
      const fb = this.htmlFallback[key];
      if (fb) {
        try {
          const a = new Audio(fb);
          a.volume = Math.min(1, Math.max(0.05, vol * 0.8));
          a.playbackRate = Math.max(0.7, Math.min(1.4, rate));
          a.play().catch(() => {});
          return true;
        } catch (_) {}
      }
      return false;
    }
    vibrate(ms) {
      try {
        if (window.OmniBeatGameBridge && typeof window.OmniBeatGameBridge.vibrate === 'function') window.OmniBeatGameBridge.vibrate(ms);
        else if (navigator.vibrate) navigator.vibrate(ms);
      } catch (_) {}
    }
    playDraw() { if (!this.muted) { this.unlock(); if (!this.playSample('bow_draw', 0.48, 1.05)) this.synth(210, 0.05, 0.09); } }
    playRelease() { if (!this.muted) { this.unlock(); this.vibrate(14); if (!this.playSample('arrow_release', 0.85, 1.06)) this.synth(540, 0.11, 0.09); } }
    playHit(pts) {
      if (this.muted) return;
      this.unlock();
      this.vibrate(pts >= 9 ? 30 : 18);
      if (!this.playSample('target_hit', 0.88, 0.94 + pts * 0.015)) this.synth(260, 0.12, 0.08);
      if (pts >= 10) setTimeout(() => this.playSample('bullseye', 0.88, 1.05), 55);
    }
    playBalloon() { if (!this.muted) { this.unlock(); this.vibrate(18); if (!this.playSample('balloon_pop', 0.84, 1.2)) this.synth(780, 0.10, 0.06); } }
    playClang() { if (!this.muted) { this.unlock(); this.vibrate(26); if (!this.playSample('shield_clang', 0.82, 1.0)) this.synth(420, 0.14, 0.16); } }
    playCheer() { if (!this.muted) { this.unlock(); this.playSample('crowd_cheer', 0.82, 1.0); } }
    synth(freq, vol, dur) {
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g); g.connect(this.ctx.destination);
      o.start(t); o.stop(t + dur + 0.01);
    }
  }
  const sound = new SoundEngine();

  // --------------------------------------------------------------------------
  // 4. FOUR SEPARATE DEDICATED AI ARCHER ENGINES (For Vs AI Duel Mode!)
  // --------------------------------------------------------------------------
  function gaussianRand() {
    let u = 0, v = 0;
    while (u === 0) u = Math.random();
    while (v === 0) v = Math.random();
    return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
  }

  class NoviceArcherAI {
    constructor() { this.id = 'novice'; this.name = 'קשת מתחיל AI'; this.elo = 'ELO 800'; }
    shootAt(course, windX) {
      // Weak wind compensation + wide grouping
      const errX = gaussianRand() * course.target.radius * 0.56 + windX * 0.006;
      const errY = gaussianRand() * course.target.radius * 0.56;
      return { offX: errX, offY: errY };
    }
  }

  class TacticalArcherAI {
    constructor() { this.id = 'tactical'; this.name = 'קשת טקטי AI'; this.elo = 'ELO 1400'; }
    shootAt(course, windX) {
      const errX = gaussianRand() * course.target.radius * 0.36 + windX * 0.0025;
      const errY = gaussianRand() * course.target.radius * 0.36;
      return { offX: errX, offY: errY };
    }
  }

  class MasterArcherAI {
    constructor() { this.id = 'master'; this.name = 'קשת אמן AI'; this.elo = 'ELO 2000'; }
    shootAt(course, windX) {
      const errX = gaussianRand() * course.target.radius * 0.22 + windX * 0.001;
      const errY = gaussianRand() * course.target.radius * 0.22;
      return { offX: errX, offY: errY };
    }
  }

  class GrandmasterArcherAI {
    constructor() { this.id = 'grandmaster'; this.name = 'אלוף אולימפי AI'; this.elo = 'ELO 2600'; }
    shootAt(course) {
      // Pinpoint Olympic grouping right around the golden X-ring!
      const errX = gaussianRand() * course.target.radius * 0.13;
      const errY = gaussianRand() * course.target.radius * 0.13;
      return { offX: errX, offY: errY };
    }
  }

  const AI_ARCHERS = {
    novice: new NoviceArcherAI(),
    tactical: new TacticalArcherAI(),
    master: new MasterArcherAI(),
    grandmaster: new GrandmasterArcherAI()
  };

  // --------------------------------------------------------------------------
  // 5. GAME STATE & PERSISTENT STATS
  // --------------------------------------------------------------------------
  const STATS_KEY = 'omnibeat_archery_pro_3d_stats_v1';
  function loadStats() {
    try {
      const s = JSON.parse(localStorage.getItem(STATS_KEY) || '{}');
      return { cleared: s.cleared || 0, bullseyes: s.bullseyes || 0, bestScore: s.bestScore || 0 };
    } catch (_) { return { cleared: 0, bullseyes: 0, bestScore: 0 }; }
  }
  function saveStats(st) { try { localStorage.setItem(STATS_KEY, JSON.stringify(st)); } catch (_) {} }

  const state = {
    mode: 'endless',     // 'endless' | 'duel' | 'blitz'
    diff: 'medium',      // 'easy' | 'medium' | 'hard' | 'expert' | 'master'
    stage: 1,
    seed: (Date.now() & 0xFFFFFF) ^ 0xA3C1,
    course: null,

    // Scores & Quiver
    stageScore: 0,
    totalScore: 0,
    aiScore: 0,
    arrowsLeft: 6,
    bullseyesStage: 0,
    bullStreak: 0,
    blitzTime: 45,
    paused: true,
    stageOver: false,
    wonStage: true,

    // Aiming & Bow Draw Physics
    aiming: false,
    pointerId: null,
    aimX: 0, aimY: 0,          // normalized range coords around center (0,0)
    dragBaseX: 0, dragBaseY: 0,
    aimStartX: 0, aimStartY: 0,
    drawCharge: 0,             // 0..1 bow tension
    zoomFactor: 0,             // 0..1 smooth optical zoom while drawing
    steadyTimer: 0,            // 0..3.5s calm-breath stabilizer
    steadyMode: false,
    zoomEnabled: true,
    windGuideEnabled: true,
    windNowX: 0,
    windNowY: 0,

    // Active Flying Arrows, Embedded Arrows on Target & FX Bursts
    flyingArrows: [],
    stuckArrows: [],           // { relX, relY, isAi } relative to target center!
    fxBursts: [],              // { x, y, isGold, age, maxAge, label }

    toastTimer: null,
    stats: loadStats()
  };

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

  function showToast(msg, kind = '', ms = 1400) {
    dom.stageToast.textContent = msg;
    dom.stageToast.className = 'stage-toast show' + (kind ? ' ' + kind : '');
    if (state.toastTimer) clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => dom.stageToast.classList.remove('show'), ms);
  }

  // --------------------------------------------------------------------------
  // 6. CANVAS RESIZE
  // --------------------------------------------------------------------------
  let CW = 360, CH = 460, DPR = 1;
  function resizeCanvas() {
    const r = dom.rangeStage.getBoundingClientRect();
    CW = Math.max(240, r.width);
    CH = Math.max(240, r.height);
    DPR = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(CW * DPR);
    canvas.height = Math.round(CH * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();

  // --------------------------------------------------------------------------
  // 7. COURSE LOADING, BALLISTIC SHOT & SCORING
  // --------------------------------------------------------------------------
  function loadCourse(stageNum, freshSeed = true) {
    state.stage = stageNum;
    if (freshSeed) {
      state.seed = ((state.seed * 1664525 + 1013904223) >>> 0) ^ (Date.now() & 0xFFFF);
    }
    state.course = RangeGen.generateCourse(state.diff, stageNum, state.seed);
    state.stageScore = 0;
    state.aiScore = 0;
    state.arrowsLeft = state.mode === 'blitz' ? 99 : state.course.arrows;
    state.bullseyesStage = 0;
    state.bullStreak = 0;
    if (state.mode === 'blitz') state.blitzTime = 45;
    state.stageOver = false;
    state.wonStage = true;

    state.aiming = false;
    state.drawCharge = 0;
    state.zoomFactor = 0;
    state.aimX = 0; state.aimY = 0;
    state.windNowX = state.course.windBaseX;
    state.windNowY = state.course.windBaseY;
    state.flyingArrows = [];
    state.stuckArrows = [];
    state.fxBursts = [];

    dom.endModal.classList.add('hidden');
    syncUI();
  }

  function startSession() {
    state.totalScore = 0;
    state.paused = false;
    loadCourse(1, true);
    showToast(`מגרש #1 • ${state.course.biome.name} (${state.course.distanceM}m)`, 'gold', 1550);
  }

  function scoreTargetHit(relX, relY, radius) {
    const dNorm = Math.hypot(relX, relY) / Math.max(0.01, radius);
    if (dNorm > 1.04) return 0;
    if (dNorm <= 0.14) return 10; // Inner X-Ring Bullseye!
    if (dNorm <= 0.28) return 10;
    if (dNorm <= 0.44) return 9;
    if (dNorm <= 0.60) return 8;
    if (dNorm <= 0.76) return 7;
    if (dNorm <= 0.90) return 6;
    return 5;
  }

  function launchPlayerArrow() {
    if (state.paused || state.stageOver || !state.course) return;
    if (state.arrowsLeft <= 0 && state.mode !== 'blitz') return;
    if (state.drawCharge < 0.22) {
      state.drawCharge = 0;
      return;
    }

    const c = state.course;
    if (state.mode !== 'blitz') state.arrowsLeft--;

    // Real 3D ballistic arrow flight time scales with distanceM (0.34s at 15m -> 0.76s at 100m!)
    const flightDur = clamp(0.28 + c.distanceM * 0.0046, 0.34, 0.78);
    // Gravity drop if under-drawn + horizontal crosswind drift!
    const underDrawDrop = (1.0 - state.drawCharge) * 0.16;
    const distScale = c.distanceM / 50.0;
    const windDriftX = state.windNowX * 0.0125 * distScale;
    const windDriftY = state.windNowY * 0.0065 * distScale + underDrawDrop;

    const landX = state.aimX + windDriftX;
    const landY = state.aimY + windDriftY;

    state.flyingArrows.push({
      startX: state.aimX * 0.25,
      startY: 0.42,
      endX: landX,
      endY: landY,
      t: 0,
      dur: flightDur,
      arcH: 0.06 + distScale * 0.055,
      isAi: false
    });

    state.drawCharge = 0;
    sound.playRelease();
    syncUI();
  }

  function scheduleAiDuelShot() {
    if (state.mode !== 'duel' || state.stageOver || !state.course) return;
    const c = state.course;
    const ai = AI_ARCHERS[c.diff.aiTier] || AI_ARCHERS.tactical;
    setTimeout(() => {
      if (state.stageOver || state.paused || state.course !== c) return;
      const shot = ai.shootAt(c, state.windNowX);
      const flightDur = clamp(0.32 + c.distanceM * 0.0042, 0.36, 0.74);
      state.flyingArrows.push({
        startX: -0.22,
        startY: 0.42,
        endX: c.target.x + shot.offX,
        endY: c.target.y + shot.offY,
        t: 0,
        dur: flightDur,
        arcH: 0.075,
        isAi: true
      });
      sound.playRelease();
    }, 520);
  }

  function resolveArrowLanding(arr) {
    const c = state.course;
    const t = c.target;

    // 1. Check Bonus Balloons first (only for Player!)
    if (!arr.isAi) {
      for (const bl of c.balloons) {
        if (bl.popped) continue;
        const bx = bl.baseX;
        const by = bl.baseY + Math.sin(performance.now() * 0.001 * bl.bobSpeed + bl.phase) * 0.035;
        if (Math.hypot(arr.endX - bx, arr.endY - by) <= 0.068) {
          bl.popped = true;
          bl.popAge = 0.001;
          state.stageScore += 8;
          state.totalScore += Math.round(8 * c.diff.scoreMult);
          if (state.mode === 'blitz') state.blitzTime += 4;
          sound.playBalloon();
          state.fxBursts.push({ x: bx, y: by, isGold: true, age: 0, maxAge: 0.55, label: state.mode === 'blitz' ? '+8 • +4s' : '+8 בונוס!' });
          showToast(state.mode === 'blitz' ? 'בלון בונוס! +8 נק׳ ו-+4 שניות!' : 'בלון בונוס! +8 נקודות!', 'gold', 1100);
          syncUI();
          checkEndOfStage();
          return;
        }
      }
    }

    // 2. Check Protective Oscillating Steel Shield Blocker!
    if (c.shield) {
      const shX = t.x + Math.sin(performance.now() * 0.001 * c.shield.speed + c.shield.phase) * c.shield.ampX;
      const shY = t.y;
      if (Math.abs(arr.endX - shX) <= c.shield.w * 0.55 && Math.abs(arr.endY - shY) <= c.shield.h * 0.55) {
        sound.playClang();
        state.fxBursts.push({ x: arr.endX, y: arr.endY, isGold: false, age: 0, maxAge: 0.50, label: 'נחסם במגן!' });
        if (!arr.isAi) {
          state.bullStreak = 0;
          dom.lastShotTxt.textContent = 'החץ פגע במגן הפלדה!';
          showToast('נחסם במגן הפלדה! תזמן את הירי!', 'warn', 1100);
          if (state.mode === 'duel') scheduleAiDuelShot();
        }
        syncUI();
        checkEndOfStage();
        return;
      }
    }

    // 3. Check 3D Target Impact!
    const relX = arr.endX - t.x;
    const relY = arr.endY - t.y;
    const pts = scoreTargetHit(relX, relY, t.radius);

    if (pts > 0) {
      t.recoil = 1.0;
      state.stuckArrows.push({ relX, relY, isAi: arr.isAi });
      if (state.stuckArrows.length > 14) state.stuckArrows.shift();
      sound.playHit(pts);

      const isBull = pts >= 10;
      state.fxBursts.push({ x: arr.endX, y: arr.endY, isGold: isBull, age: 0, maxAge: 0.62, label: isBull ? 'BULLSEYE! +10' : `+${pts}` });

      if (arr.isAi) {
        state.aiScore += pts;
        dom.lastShotTxt.textContent = `ה-AI פגע: +${pts} נק׳`;
      } else {
        state.stageScore += pts;
        state.totalScore += Math.round(pts * c.diff.scoreMult);
        if (isBull) {
          state.bullseyesStage++;
          state.bullStreak++;
          state.stats.bullseyes++;
          saveStats(state.stats);
          showToast(state.bullStreak >= 2 ? `בול פגיעה ברצף ×${state.bullStreak}! (+10)` : 'בול פגיעה מושלם! +10', 'gold', 1150);
        } else {
          state.bullStreak = 0;
        }
        dom.lastShotTxt.textContent = isBull ? 'פגיעה אחרונה: 10 (בול!)' : `פגיעה אחרונה: ${pts} נק׳`;
        if (state.mode === 'duel') scheduleAiDuelShot();
      }
    } else {
      // Missed target
      if (arr.isAi) {
        dom.lastShotTxt.textContent = 'ה-AI החטיא את המטרה!';
      } else {
        state.bullStreak = 0;
        dom.lastShotTxt.textContent = 'החטאה — בדוק את כיוון הרוח!';
        showToast('החטאה! פצה על הרוח והגובה', 'warn', 1000);
        if (state.mode === 'duel') scheduleAiDuelShot();
      }
    }

    syncUI();
    checkEndOfStage();
  }

  function checkEndOfStage() {
    if (state.stageOver || state.mode === 'blitz') return;
    if (state.arrowsLeft > 0) return;
    if (state.flyingArrows.length > 0) return;
    // In duel mode, wait briefly for AI's final arrow if still pending
    const waitMs = state.mode === 'duel' ? 950 : 650;
    setTimeout(() => {
      if (state.stageOver || state.arrowsLeft > 0 || state.flyingArrows.length > 0) return;
      finishStage();
    }, waitMs);
  }

  function finishStage() {
    if (state.stageOver) return;
    state.stageOver = true;
    const c = state.course;

    let won = false;
    let stars = 0;
    if (state.mode === 'duel') {
      won = state.stageScore >= state.aiScore;
      stars = state.stageScore > state.aiScore + 8 ? 3 : (won ? 2 : 0);
      dom.endLeftLbl.textContent = 'הניקוד שלך';
      dom.endMidLbl.textContent = (AI_ARCHERS[c.diff.aiTier] || AI_ARCHERS.tactical).name;
      dom.endGoalOrAi.textContent = state.aiScore;
    } else if (state.mode === 'blitz') {
      won = state.stageScore >= 40;
      stars = state.stageScore >= 110 ? 3 : (state.stageScore >= 70 ? 2 : (won ? 1 : 0));
      dom.endLeftLbl.textContent = 'ניקוד צלף';
      dom.endMidLbl.textContent = 'יעד מינימלי';
      dom.endGoalOrAi.textContent = '40';
    } else {
      won = state.stageScore >= c.passGoal;
      stars = state.stageScore >= c.passGoal + 10 ? 3 : (state.stageScore >= c.passGoal + 4 ? 2 : (won ? 1 : 0));
      dom.endLeftLbl.textContent = 'הניקוד שלך';
      dom.endMidLbl.textContent = 'יעד המגרש';
      dom.endGoalOrAi.textContent = c.passGoal;
    }

    state.wonStage = won;
    if (won) {
      state.stats.cleared++;
      if (state.totalScore > state.stats.bestScore) state.stats.bestScore = state.totalScore;
      saveStats(state.stats);
      try {
        if (window.OmniBeatGameBridge && typeof window.OmniBeatGameBridge.saveBestScore === 'function') {
          window.OmniBeatGameBridge.saveBestScore(state.stats.bestScore);
        }
      } catch (_) {}
      sound.playCheer();
    }

    const svgs = dom.starsRow.querySelectorAll('.star-svg');
    svgs.forEach((el, idx) => el.classList.toggle('lit', idx < stars));
    dom.endTitle.textContent = won
      ? (state.mode === 'duel' ? 'ניצחת בדו-קרב!' : `מגרש #${state.stage} הושלם!`)
      : (state.mode === 'duel' ? 'ה-AI ניצח בדו-קרב' : 'לא הגעת ליעד המגרש');
    dom.endSub.textContent = `${c.biome.name} • מרחק ${c.distanceM}m • זרע ${c.seedHex}`;
    dom.endPlayerPts.textContent = state.stageScore;
    dom.endBullCnt.textContent = state.bullseyesStage;
    dom.btnNextLbl.textContent = won ? `למגרש הבא (#${state.stage + 1})` : 'נסה מגרש חדש';
    dom.endModal.classList.remove('hidden');
    syncStatsModal();
  }

  // --------------------------------------------------------------------------
  // 8. 60/120 FPS PHYSICS & 3D SPRITE RANGE RENDERER
  // --------------------------------------------------------------------------
  function stepSim(dt, nowSec) {
    const c = state.course;
    if (!c) return;

    // Live wind gusts (smooth sinusoidal turbulence!)
    state.windNowX = c.windBaseX + Math.sin(nowSec * 0.85) * c.gustAmp;
    state.windNowY = c.windBaseY + Math.cos(nowSec * 0.62) * (c.gustAmp * 0.35);

    // Move target smoothly according to procedural pattern
    const t = c.target;
    const ph = nowSec * t.speed + t.phase;
    if (t.motion === 'slow_h' || t.motion === 'rail_h') {
      t.x = Math.sin(ph) * t.ampX;
      t.y = 0;
    } else if (t.motion === 'bob_v') {
      t.x = 0;
      t.y = Math.sin(ph) * t.ampY;
    } else if (t.motion === 'pendulum') {
      t.x = Math.sin(ph) * t.ampX;
      t.y = Math.abs(Math.cos(ph)) * 0.055 - 0.025;
    } else if (t.motion === 'figure8') {
      t.x = Math.sin(ph) * t.ampX;
      t.y = Math.sin(ph * 2) * t.ampY;
    } else if (t.motion === 'orbit') {
      t.x = Math.cos(ph) * t.ampX * 0.85;
      t.y = Math.sin(ph) * t.ampY;
    } else {
      t.x = 0; t.y = 0;
    }
    t.recoil = Math.max(0, t.recoil - dt * 3.8);

    // Update sky drifting birds & clouds
    for (const p of c.props) {
      if (p.driftSpeed) {
        p.u += p.driftSpeed * dt;
        if (p.u > 0.56) p.u = -0.56;
        if (p.u < -0.56) p.u = 0.56;
      }
    }

    // Popped balloons animation
    for (const bl of c.balloons) {
      if (bl.popped && bl.popAge < 0.42) bl.popAge += dt;
    }

    if (state.paused || state.stageOver) return;

    // Blitz countdown
    if (state.mode === 'blitz') {
      state.blitzTime -= dt;
      if (state.blitzTime <= 0) {
        state.blitzTime = 0;
        syncUI();
        finishStage();
        return;
      }
    }

    // Steady-breath timer
    if (state.steadyTimer > 0) {
      state.steadyTimer = Math.max(0, state.steadyTimer - dt);
      if (state.steadyTimer <= 0) { state.steadyMode = false; syncUI(); }
    }

    // Smooth Bow Draw Charge & Optical Scope Zoom!
    if (state.aiming) {
      state.drawCharge = Math.min(1, state.drawCharge + dt * 1.45);
      const targetZoom = state.zoomEnabled ? 1 : 0;
      state.zoomFactor += (targetZoom - state.zoomFactor) * (1 - Math.exp(-dt * 8.5));
      // Subtle realistic breathing sway (reduced 80% when Steady mode is active!)
      const swayMul = state.steadyMode ? 0.18 : 1.0;
      state.aimX = clamp(state.aimX + Math.sin(nowSec * 2.3) * c.diff.swayAmp * swayMul * dt * 2.4, -0.44, 0.44);
      state.aimY = clamp(state.aimY + Math.cos(nowSec * 1.9) * c.diff.swayAmp * swayMul * dt * 2.4, -0.34, 0.28);
    } else {
      state.zoomFactor += (0 - state.zoomFactor) * (1 - Math.exp(-dt * 10));
    }

    // Update Flying Arrows
    for (let i = state.flyingArrows.length - 1; i >= 0; i--) {
      const a = state.flyingArrows[i];
      a.t += dt;
      if (a.t >= a.dur) {
        state.flyingArrows.splice(i, 1);
        resolveArrowLanding(a);
      }
    }

    // Update Impact FX Bursts
    for (let i = state.fxBursts.length - 1; i >= 0; i--) {
      state.fxBursts[i].age += dt;
      if (state.fxBursts[i].age >= state.fxBursts[i].maxAge) state.fxBursts.splice(i, 1);
    }
  }

  function drawAtlasCell(atlasKey, cellW, cellH, row, col, dx, dy, dw, dh) {
    if (!ready(atlasKey)) return;
    ctx.drawImage(SPRITES[atlasKey], col * cellW, row * cellH, cellW, cellH, dx, dy, dw, dh);
  }

  function renderRange(nowSec) {
    const c = state.course;
    if (!c) return;

    const minDim = Math.min(CW, CH);
    // Smooth Optical Scope Zoom centered toward aiming point!
    const zoom = 1.0 + state.zoomFactor * 0.36;
    const focusX = CW * 0.5 + state.aimX * minDim * 0.48;
    const focusY = CH * 0.48 + state.aimY * minDim * 0.48;

    ctx.save();
    ctx.translate(CW * 0.5, CH * 0.5);
    ctx.scale(zoom, zoom);
    ctx.translate(-(CW * 0.5 + (focusX - CW * 0.5) * state.zoomFactor * 0.55), -(CH * 0.5 + (focusY - CH * 0.5) * state.zoomFactor * 0.55));

    // 1. Panoramic Biome Backdrop
    const bgKey = c.biome.bgKey;
    if (ready(bgKey)) {
      ctx.drawImage(SPRITES[bgKey], 0, 0, CW, CH);
    } else {
      ctx.fillStyle = '#0c1628';
      ctx.fillRect(0, 0, CW, CH);
    }

    const horY = CH * 0.50;
    const groundSpan = CH - horY;

    // 2. Render Depth-Sorted Procedural 3D Scenery Props (Far -> Mid)
    const targetZ = 0.56;
    for (let i = 0; i < c.props.length; i++) {
      const p = c.props[i];
      if (p.z > targetZ) continue;
      renderSingleProp(p, nowSec, horY, groundSpan, minDim);
    }

    // 3. Render Bonus Floating Balloons
    for (const bl of c.balloons) {
      const bx = CW * 0.5 + bl.baseX * minDim;
      const by = CH * 0.48 + (bl.baseY + Math.sin(nowSec * bl.bobSpeed + bl.phase) * 0.035) * minDim;
      const bSz = minDim * 0.145;
      if (!bl.popped) {
        drawAtlasCell('env', 96, 96, 6, bl.colorIdx, bx - bSz * 0.5, by - bSz * 0.5, bSz, bSz);
      } else if (bl.popAge < 0.40) {
        ctx.save();
        ctx.globalAlpha = 1 - bl.popAge / 0.40;
        drawAtlasCell('env', 96, 96, 6, 4 + bl.colorIdx, bx - bSz * 0.65, by - bSz * 0.65, bSz * 1.3, bSz * 1.3);
        ctx.restore();
      }
    }

    // 4. Render 3D Target Stand + Moving 3D Target (with 8 Perspective/Recoil Frames!)
    const t = c.target;
    const tx = CW * 0.5 + t.x * minDim;
    const ty = CH * 0.49 + t.y * minDim;
    const tPx = t.radius * minDim * 2.0;

    // Target Stand (Tripod or Moving Steel Rail!)
    const standCol = t.standType === 'rail' ? 1 : 0;
    const standSz = tPx * 1.18;
    drawAtlasCell('env', 96, 96, 7, standCol, tx - standSz * 0.5, ty + tPx * 0.04, standSz, standSz);

    // Pick 3D yaw/recoil frame from targets_atlas.webp (4 target styles x 8 frames!)
    let tCol = 0;
    if (t.recoil > 0.5) tCol = 6;
    else if (t.recoil > 0.12) tCol = 7;
    else if (Math.abs(t.x) > 0.14) tCol = 2;
    else if (Math.abs(t.x) > 0.06) tCol = 1;
    const recoilScale = 1.0 - t.recoil * 0.05;
    drawAtlasCell('targets', 112, 112, t.style, tCol, tx - tPx * 0.5 * recoilScale, ty - tPx * 0.5 * recoilScale, tPx * recoilScale, tPx * recoilScale);

    // 5. Render Embedded Arrows stuck inside the Moving Target!
    for (const sa of state.stuckArrows) {
      const sx = tx + sa.relX * minDim;
      const sy = ty + sa.relY * minDim;
      const aLen = minDim * 0.065;
      ctx.strokeStyle = sa.isAi ? '#f4b848' : '#e2e8f0';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx - aLen * 0.48, sy + aLen * 0.55);
      ctx.stroke();
      // Fletching tail
      ctx.fillStyle = sa.isAi ? '#f87171' : '#38e8ff';
      ctx.beginPath();
      ctx.arc(sx - aLen * 0.48, sy + aLen * 0.55, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // 6. Render Protective Oscillating Steel Shield Blocker (Hard/Expert/Master)
    if (c.shield) {
      const shX = tx + Math.sin(nowSec * c.shield.speed + c.shield.phase) * c.shield.ampX * minDim;
      const shW = c.shield.w * minDim * 1.15;
      const shH = c.shield.h * minDim * 1.15;
      drawAtlasCell('env', 96, 96, 7, 7, shX - shW * 0.5, ty - shH * 0.5, shW, shH);
    }

    // 7. Render Near Foreground Scenery Props (z > targetZ)
    for (let i = 0; i < c.props.length; i++) {
      const p = c.props[i];
      if (p.z <= targetZ) continue;
      renderSingleProp(p, nowSec, horY, groundSpan, minDim);
    }

    // 8. Render Flying 3D Arrows (16-Frame Receding Fletching Spin!)
    for (const fa of state.flyingArrows) {
      const u = clamp(fa.t / fa.dur, 0, 1);
      const ax = CW * 0.5 + (fa.startX + (fa.endX - fa.startX) * u) * minDim;
      const ay = CH * 0.49 + (fa.startY + (fa.endY - fa.startY) * u - Math.sin(u * Math.PI) * fa.arcH) * minDim;
      const frame = Math.min(15, (u * 16) | 0);
      const sz = minDim * (0.20 * (1 - u * 0.62));
      drawAtlasCell('fx', 72, 72, (frame / 8) | 0, frame % 8, ax - sz * 0.5, ay - sz * 0.5, sz, sz);
    }

    // 9. Render Impact Starburst FX & Floating Score Callouts
    for (const fx of state.fxBursts) {
      const u = fx.age / fx.maxAge;
      const sx = CW * 0.5 + fx.x * minDim;
      const sy = CH * 0.49 + fx.y * minDim;
      const bCol = Math.min(7, (u * 8) | 0);
      const bSz = minDim * 0.19;
      drawAtlasCell('fx', 72, 72, fx.isGold ? 2 : 3, bCol, sx - bSz * 0.5, sy - bSz * 0.5, bSz, bSz);

      ctx.save();
      ctx.globalAlpha = 1 - u * 0.85;
      ctx.font = '900 15px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = fx.isGold ? '#fbe3a5' : '#38e8ff';
      ctx.fillText(fx.label, sx, sy - 18 - u * 26);
      ctx.restore();
    }

    ctx.restore();

    // 10. SCREEN-SPACE OPTICAL CROSSHAIR RETICLE + WIND DRIFT INDICATOR + 16-FRAME 3D BOW!
    if (!state.paused && !state.stageOver) {
      const rx = CW * 0.5 + state.aimX * minDim * (1 + state.zoomFactor * 0.16);
      const ry = CH * 0.49 + state.aimY * minDim * (1 + state.zoomFactor * 0.16);

      // Subtle scope vignette when zoomed in
      if (state.zoomFactor > 0.05) {
        const vg = ctx.createRadialGradient(CW * 0.5, CH * 0.5, minDim * 0.34, CW * 0.5, CH * 0.5, Math.max(CW, CH) * 0.65);
        vg.addColorStop(0, 'rgba(4, 8, 16, 0)');
        vg.addColorStop(1, `rgba(4, 8, 16, ${(state.zoomFactor * 0.48).toFixed(3)})`);
        ctx.fillStyle = vg;
        ctx.fillRect(0, 0, CW, CH);
      }

      // Draw crisp Olympic Reticle (shrinks smoothly as drawCharge reaches 100%!)
      const retR = 26 - state.drawCharge * 11;
      ctx.save();
      ctx.strokeStyle = state.drawCharge >= 0.92 ? '#34d399' : '#38e8ff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(rx, ry, retR, 0, Math.PI * 2);
      ctx.stroke();

      // Tension progress ring around crosshair
      if (state.drawCharge > 0.02) {
        ctx.strokeStyle = '#f0ca72';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(rx, ry, retR + 5, -Math.PI * 0.5, -Math.PI * 0.5 + state.drawCharge * Math.PI * 2);
        ctx.stroke();
      }
      // Center pinpoint dot
      ctx.fillStyle = '#f87171';
      ctx.beginPath();
      ctx.arc(rx, ry, 2.5, 0, Math.PI * 2);
      ctx.fill();

      // Live Wind-Drift Compensation Hint Dot (if Wind Guide is enabled!)
      if (state.windGuideEnabled && state.aiming && Math.abs(state.windNowX) > 0.4) {
        const distScale = c.distanceM / 50.0;
        const predDx = state.windNowX * 0.0125 * distScale * minDim * (1 + state.zoomFactor * 0.16);
        ctx.strokeStyle = 'rgba(240, 202, 114, 0.72)';
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx + predDx, ry);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#f0ca72';
        ctx.beginPath();
        ctx.arc(rx + predDx, ry, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Foreground 16-Frame 3D Recurve Bow Sprite (bottom-right corner, tracks draw tension!)
      const bFrame = Math.min(15, Math.round(state.drawCharge * 15));
      const bw = Math.min(148, minDim * 0.34);
      const bh = bw * (180 / 140);
      drawAtlasCell('bow', 140, 180, (bFrame / 8) | 0, bFrame % 8, CW - bw * 0.92, CH - bh * 0.88 + state.drawCharge * 10, bw, bh);
    }
  }

  function renderSingleProp(p, nowSec, horY, groundSpan, minDim) {
    if (p.kind === 'sky' || p.kind === 'bird') {
      const px = CW * 0.5 + p.u * CW;
      const py = CH * p.skyY;
      const sz = minDim * 0.15 * p.scale;
      const col = p.kind === 'bird' ? (4 + (((nowSec * 5 + p.phase) | 0) & 1)) : p.col;
      drawAtlasCell('env', 96, 96, 5, col, px - sz * 0.5, py - sz * 0.5, sz, sz);
      return;
    }

    // Perspective ground projection: z ∈ [0.14..0.92]
    const persp = 0.36 + p.z * 0.92;
    const py = horY + Math.pow(p.z, 1.35) * groundSpan;
    const px = CW * 0.5 + p.u * CW * (0.48 + p.z * 0.86);
    const sz = minDim * 0.21 * persp * p.scale;

    let col = p.col;
    if (p.kind === 'windflag') {
      const absW = Math.abs(state.windNowX);
      const strIdx = absW < 1.5 ? 0 : (absW < 3.5 ? 1 : (absW < 6.0 ? 2 : 3));
      const flutter = ((nowSec * (4 + absW) | 0) & 1) ? 0 : (strIdx > 0 ? -1 : 0);
      col = (state.windNowX >= 0 ? 0 : 4) + Math.max(0, strIdx + flutter);
    }

    const cellSz = p.atlas === 'fx' ? 72 : 96;
    drawAtlasCell(p.atlas, cellSz, cellSz, p.row, col, px - sz * 0.5, py - sz * 0.92, sz, sz);
  }

  // --------------------------------------------------------------------------
  // 9. UI SYNC & CONTROLS (Touch/Mouse Hold-Drag-Release!)
  // --------------------------------------------------------------------------
  function syncStatsModal() {
    dom.statCleared.textContent = state.stats.cleared;
    dom.statBullseyes.textContent = state.stats.bullseyes;
    dom.statBestScore.textContent = state.stats.bestScore;
  }

  let lastWindUiMs = 0;
  function syncWindLight(ts) {
    if (ts - lastWindUiMs < 200) return;
    lastWindUiMs = ts;
    const wx = state.windNowX;
    dom.windTxt.textContent = `רוח: ${Math.abs(wx).toFixed(1)} מ/ש`;
    dom.windArrowSvg.style.transform = wx >= 0 ? 'rotate(0deg)' : 'rotate(180deg)';
    if (state.mode === 'blitz') {
      const sec = Math.ceil(state.blitzTime);
      dom.rightVal.textContent = `${sec}s`;
      dom.rightVal.classList.toggle('warn', sec <= 10);
    }
  }

  function syncUI() {
    const c = state.course;
    if (!c) return;
    const modeName = state.mode === 'endless' ? 'מגרשים אינסופיים' : (state.mode === 'duel' ? 'דו-קרב AI' : 'צלף זמן');
    dom.topSub.textContent = `${modeName} • ${c.diff.name} • ${c.biome.name}`;
    dom.playerScoreVal.textContent = state.stageScore;

    if (state.mode === 'duel') {
      const ai = AI_ARCHERS[c.diff.aiTier] || AI_ARCHERS.tactical;
      dom.goalSub.textContent = `${ai.name}: ${state.aiScore}`;
    } else if (state.mode === 'blitz') {
      dom.goalSub.textContent = `סה״כ: ${state.totalScore}`;
    } else {
      dom.goalSub.textContent = `יעד: ${c.passGoal} נק׳`;
    }

    dom.midCardLbl.textContent = `מגרש #${state.stage}`;
    dom.distVal.textContent = `${c.distanceM}m`;
    dom.biomeSub.textContent = c.biome.name;

    if (state.mode === 'blitz') {
      dom.rightCardLbl.textContent = 'זמן נותר';
      dom.rightVal.textContent = `${Math.ceil(state.blitzTime)}s`;
    } else {
      dom.rightCardLbl.textContent = 'חצים נותרו';
      dom.rightVal.textContent = state.arrowsLeft;
      dom.rightVal.classList.remove('warn');
    }
    dom.rightSub.textContent = `רצף בול: ${state.bullStreak}`;
    dom.seedChip.textContent = c.seedHex;

    dom.btnSteady.classList.toggle('active', state.steadyMode);
    dom.btnZoomScope.classList.toggle('active', state.zoomEnabled);
    dom.btnWindGuide.classList.toggle('active', state.windGuideEnabled);
  }

  canvas.addEventListener('pointerdown', (e) => {
    sound.unlock();
    if (state.paused || state.stageOver) return;
    if (state.arrowsLeft <= 0 && state.mode !== 'blitz') return;
    canvas.setPointerCapture(e.pointerId);
    state.pointerId = e.pointerId;
    state.aiming = true;
    state.drawCharge = 0.08;
    state.dragBaseX = e.clientX;
    state.dragBaseY = e.clientY;
    state.aimStartX = state.aimX;
    state.aimStartY = state.aimY;
    sound.playDraw();
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!state.aiming || e.pointerId !== state.pointerId) return;
    const minDim = Math.min(CW, CH);
    const sens = state.zoomEnabled ? 0.72 : 1.0;
    const dx = (e.clientX - state.dragBaseX) / minDim * sens;
    const dy = (e.clientY - state.dragBaseY) / minDim * sens;
    state.aimX = clamp(state.aimStartX + dx, -0.44, 0.44);
    state.aimY = clamp(state.aimStartY + dy, -0.34, 0.28);
  });

  function onReleasePtr(e) {
    if (e.pointerId !== state.pointerId) return;
    state.pointerId = null;
    if (state.aiming) {
      state.aiming = false;
      launchPlayerArrow();
    }
  }
  canvas.addEventListener('pointerup', onReleasePtr);
  canvas.addEventListener('pointercancel', onReleasePtr);

  // Buttons & Modals
  dom.btnNewRange.addEventListener('click', () => {
    sound.unlock();
    loadCourse(state.stage, true);
    showToast(`מגרש פרוצדורלי חדש: ${state.course.biome.name} (${state.course.distanceM}m)`, 'gold', 1200);
  });

  dom.btnSound.addEventListener('click', () => {
    sound.muted = !sound.muted;
    dom.soundSvg.innerHTML = sound.muted
      ? '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/>'
      : '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a9.5 9.5 0 0 1 0 14"/>';
  });

  dom.btnMenu.addEventListener('click', () => {
    state.paused = true;
    syncStatsModal(); syncModalChoices();
    dom.setupModal.classList.remove('hidden');
  });
  dom.btnCloseSetup.addEventListener('click', () => {
    dom.setupModal.classList.add('hidden');
    state.paused = false;
  });

  dom.btnSteady.addEventListener('click', () => {
    state.steadyMode = true;
    state.steadyTimer = 4.0;
    syncUI();
    showToast('ייצוב נשימה פעיל ל-4 שניות!', 'gold', 1000);
  });
  dom.btnZoomScope.addEventListener('click', () => {
    state.zoomEnabled = !state.zoomEnabled;
    syncUI();
    showToast(state.zoomEnabled ? 'זום אופטי במתיחה פעיל' : 'זום אופטי כבוי', '', 900);
  });
  dom.btnWindGuide.addEventListener('click', () => {
    state.windGuideEnabled = !state.windGuideEnabled;
    syncUI();
    showToast(state.windGuideEnabled ? 'מד פיצוי רוח פעיל' : 'מצב מקצוענים — ללא מד רוח', '', 950);
  });
  dom.btnRestart.addEventListener('click', () => {
    sound.unlock();
    loadCourse(state.stage, false);
  });

  let pendingMode = state.mode, pendingDiff = state.diff;
  function syncModalChoices() {
    pendingMode = state.mode; pendingDiff = state.diff;
    dom.modeChoices.querySelectorAll('.choice-card').forEach(b => b.classList.toggle('selected', b.dataset.mode === pendingMode));
    dom.diffChoices.querySelectorAll('.choice-card').forEach(b => b.classList.toggle('selected', b.dataset.diff === pendingDiff));
  }
  dom.modeChoices.addEventListener('click', (e) => {
    const b = e.target.closest('.choice-card');
    if (!b) return;
    pendingMode = b.dataset.mode;
    dom.modeChoices.querySelectorAll('.choice-card').forEach(el => el.classList.toggle('selected', el === b));
  });
  dom.diffChoices.addEventListener('click', (e) => {
    const b = e.target.closest('.choice-card');
    if (!b) return;
    pendingDiff = b.dataset.diff;
    dom.diffChoices.querySelectorAll('.choice-card').forEach(el => el.classList.toggle('selected', el === b));
  });

  dom.btnPlayNow.addEventListener('click', () => {
    sound.unlock();
    state.mode = pendingMode; state.diff = pendingDiff;
    dom.setupModal.classList.add('hidden');
    startSession();
  });
  dom.btnNextStage.addEventListener('click', () => {
    sound.unlock();
    if (state.wonStage) loadCourse(state.stage + 1, true);
    else loadCourse(state.stage, true);
  });
  dom.btnEndMenu.addEventListener('click', () => {
    dom.endModal.classList.add('hidden');
    syncStatsModal(); syncModalChoices();
    dom.setupModal.classList.remove('hidden');
  });

  // --------------------------------------------------------------------------
  // 10. BOOT & 60/120 FPS LOOP
  // --------------------------------------------------------------------------
  syncStatsModal();
  syncModalChoices();
  loadCourse(1, true);
  state.paused = true;

  let lastTs = performance.now();
  const bootTs = lastTs;
  function loop(ts) {
    const dt = Math.min(0.04, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    const nowSec = (ts - bootTs) / 1000;
    stepSim(dt, nowSec);
    syncWindLight(ts);
    renderRange(nowSec);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
