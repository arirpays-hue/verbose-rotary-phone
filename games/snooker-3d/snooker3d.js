/* ============================================================================
 * OmniBeat Snooker Club 3D — High-Craft 3D Room Sprite Engine
 * Live Real-Time Analog Wall Clock + Real-Time Sky Window + Live Wall Scoreboard
 * Swaying Brass Pendant Lamps + 176 PBR 3D Ball Frames + Follow/Screw/English Spin
 * Official Snooker Rules (6/10/15 Reds) + 4 Dedicated AI Engines + Streamed Audio
 * ============================================================================ */
(() => {
  'use strict';

  // --------------------------------------------------------------------------
  // 1. OFFICIAL SNOOKER TABLE GEOMETRY (2:1 Tournament Ratio) & ROOM THEMES
  // --------------------------------------------------------------------------
  const TABLE = {
    halfW: 0.88,
    halfH: 1.76,
    baulkY: 1.04,       // Baulk line near bottom (player end)
    dRadius: 0.29,      // Official baulk "D" semicircle radius
    ballR: 0.0445,      // Sized for crisp visibility & silky mobile touch aiming
    cornerPocketR: 0.098,
    sidePocketR: 0.092
  };

  // Official 6 Pockets (Top-Left, Top-Right, Mid-Left, Mid-Right, Bot-Left, Bot-Right)
  const POCKETS = [
    { x: -TABLE.halfW - 0.015, y: -TABLE.halfH - 0.015, r: TABLE.cornerPocketR, corner: true },
    { x:  TABLE.halfW + 0.015, y: -TABLE.halfH - 0.015, r: TABLE.cornerPocketR, corner: true },
    { x: -TABLE.halfW - 0.030, y:  0.0,                 r: TABLE.sidePocketR,   corner: false },
    { x:  TABLE.halfW + 0.030, y:  0.0,                 r: TABLE.sidePocketR,   corner: false },
    { x: -TABLE.halfW - 0.015, y:  TABLE.halfH + 0.015, r: TABLE.cornerPocketR, corner: true },
    { x:  TABLE.halfW + 0.015, y:  TABLE.halfH + 0.015, r: TABLE.cornerPocketR, corner: true }
  ];

  // Official Color Spots (y: -halfH is Top/Black end, +halfH is Bottom/Baulk end)
  const COLOR_DEFS = {
    red:    { name: 'אדום',  val: 1, row: 0, hex: '#dc2626', spot: { x: 0, y: -1.04 } },
    yellow: { name: 'צהוב',  val: 2, row: 1, hex: '#eab308', spot: { x:  TABLE.dRadius, y: TABLE.baulkY } },
    green:  { name: 'ירוק',  val: 3, row: 2, hex: '#16a34a', spot: { x: -TABLE.dRadius, y: TABLE.baulkY } },
    brown:  { name: 'חום',   val: 4, row: 3, hex: '#92400e', spot: { x:  0,             y: TABLE.baulkY } },
    blue:   { name: 'כחול',  val: 5, row: 4, hex: '#2563eb', spot: { x:  0,             y: 0.0 } },
    pink:   { name: 'ורוד',  val: 6, row: 5, hex: '#ec4899', spot: { x:  0,             y: -0.82 } },
    black:  { name: 'שחור',  val: 7, row: 6, hex: '#1e293b', spot: { x:  0,             y: -1.44 } }
  };
  const CLEARANCE_ORDER = ['yellow', 'green', 'brown', 'blue', 'pink', 'black'];

  const CUE_ATLAS  = { cols: 8, rows: 8, cell: 76 };   // 64 true 3D Pro-Cup spotted cue ball frames!
  const BALL_ATLAS = { cols: 16, cell: 76 };           // 7 colors x 16 roll frames = 112 3D frames!

  const THEMES = {
    classic: {
      name: 'מועדון בריטי',
      shortName: 'קלאסי',
      roomKey: 'room_classic',
      railTop: '#6b3419',
      railMid: '#4c230f',
      railSkirt: '#2e1408',
      brass: '#e8be64',
      clothTop: '#10713c',
      clothBot: '#0c592f',
      cushionCol: '#094a26',
      texAlpha: 0.34,
      boardAccent: '#34d399'
    },
    royal: {
      name: 'רויאל בורדו',
      shortName: 'רויאל',
      roomKey: 'room_royal',
      railTop: '#5e2c18',
      railMid: '#3f1c0e',
      railSkirt: '#240f07',
      brass: '#f4ce76',
      clothTop: '#126b42',
      clothBot: '#0c5131',
      cushionCol: '#0a4428',
      texAlpha: 0.32,
      boardAccent: '#f4ce76'
    },
    midnight: {
      name: 'מידנייט לאונג׳',
      shortName: 'מידנייט',
      roomKey: 'room_midnight',
      railTop: '#313d58',
      railMid: '#1e273b',
      railSkirt: '#101624',
      brass: '#8cdcf8',
      clothTop: '#105c72',
      clothBot: '#0b4456',
      cushionCol: '#083746',
      texAlpha: 0.24,
      boardAccent: '#38e8ff'
    }
  };
  const THEME_KEYS = ['classic', 'royal', 'midnight'];

  // --------------------------------------------------------------------------
  // 2. DOM REFERENCES
  // --------------------------------------------------------------------------
  const canvas = document.getElementById('snookerCanvas');
  const ctx = canvas.getContext('2d');
  const dom = {
    roomStage: document.getElementById('roomStage'),
    stageToast: document.getElementById('stageToast'),
    topSub: document.getElementById('topSub'),
    btnView3d: document.getElementById('btnView3d'),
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
    targetSwatch: document.getElementById('targetSwatch'),
    targetLabel: document.getElementById('targetLabel'),
    evalP1Fill: document.getElementById('evalP1Fill'),
    breakBadge: document.getElementById('breakBadge'),
    powerRail: document.getElementById('powerRail'),
    powerTrack: document.getElementById('powerTrack'),
    powerFill: document.getElementById('powerFill'),
    powerKnob: document.getElementById('powerKnob'),
    powerLbl: document.getElementById('powerLbl'),
    spinPopover: document.getElementById('spinPopover'),
    spinPad: document.getElementById('spinPad'),
    spinDot: document.getElementById('spinDot'),
    btnSpinReset: document.getElementById('btnSpinReset'),
    botPlayerCard: document.getElementById('botPlayerCard'),
    botPlayerName: document.getElementById('botPlayerName'),
    redsLeftBadge: document.getElementById('redsLeftBadge'),
    botPlayerStatus: document.getElementById('botPlayerStatus'),
    botDelta: document.getElementById('botDelta'),
    botScore: document.getElementById('botScore'),
    btnSpin: document.getElementById('btnSpin'),
    spinBtnLbl: document.getElementById('spinBtnLbl'),
    btnFineAim: document.getElementById('btnFineAim'),
    btnGuide: document.getElementById('btnGuide'),
    btnRestart: document.getElementById('btnRestart'),
    setupModal: document.getElementById('setupModal'),
    btnCloseSetup: document.getElementById('btnCloseSetup'),
    modeChoices: document.getElementById('modeChoices'),
    aiConfigWrap: document.getElementById('aiConfigWrap'),
    diffChoices: document.getElementById('diffChoices'),
    rackChoices: document.getElementById('rackChoices'),
    themeChoices: document.getElementById('themeChoices'),
    statHighBreak: document.getElementById('statHighBreak'),
    statWins: document.getElementById('statWins'),
    statPots: document.getElementById('statPots'),
    btnPlayNow: document.getElementById('btnPlayNow'),
    endModal: document.getElementById('endModal'),
    endTitle: document.getElementById('endTitle'),
    endSub: document.getElementById('endSub'),
    endP1Num: document.getElementById('endP1Num'),
    endP2Num: document.getElementById('endP2Num'),
    endP1Lbl: document.getElementById('endP1Lbl'),
    endP2Lbl: document.getElementById('endP2Lbl'),
    endBestBreak: document.getElementById('endBestBreak'),
    endPots: document.getElementById('endPots'),
    endFouls: document.getElementById('endFouls'),
    btnRematch: document.getElementById('btnRematch'),
    btnEndMenu: document.getElementById('btnEndMenu')
  };

  // --------------------------------------------------------------------------
  // 3. 3D SPRITE & ROOM ATLAS LOADER (176 3D BALL FRAMES + 3 FULL CLUB ROOMS)
  // --------------------------------------------------------------------------
  let staticDirty = true;
  const SPRITES = {};
  const SPRITE_LIST = [
    ['cue_atlas',     'sprites/cue_ball_atlas.webp'],
    ['balls_atlas',   'sprites/snooker_balls_atlas.webp'],
    ['cue_stick',     'sprites/cue_stick.webp'],
    ['baize',         'sprites/baize_cloth.webp'],
    ['lamps',         'sprites/pendant_lamps.webp'],
    ['room_classic',  'sprites/room_classic.webp'],
    ['room_royal',    'sprites/room_royal.webp'],
    ['room_midnight', 'sprites/room_midnight.webp']
  ];
  for (const [k, src] of SPRITE_LIST) {
    const im = new Image();
    im.onload = () => { staticDirty = true; };
    im.src = src;
    SPRITES[k] = im;
  }
  function spriteReady(k) {
    const im = SPRITES[k];
    return im && im.complete && im.naturalWidth > 0;
  }

  // --------------------------------------------------------------------------
  // 4. REAL STREAMED EXTERNAL + OFFLINE SNOOKER SOUND ENGINE (sounds.json)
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
      this.lastClackMs = 0;
      this.lastCushMs = 0;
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
            const maxDur = cfg.maxDur || Math.min(1.5, buf.duration);
            this.buffers[key] = {
              buffer: buf,
              offset,
              dur: Math.min(maxDur, Math.max(0.05, buf.duration - offset)),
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
        const limit = Math.min(ch.length, Math.floor(sr * 0.40));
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
          const finalVol = Math.min(1.2, Math.max(0.04, vol * entry.gain));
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
          a.volume = Math.min(1, Math.max(0.04, vol * 0.82));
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
    playCueStrike(power, panX = 0) {
      if (this.muted) return;
      this.unlock();
      this.vibrate(Math.round(10 + power * 14));
      if (this.playSample('cue_strike', 0.40 + power * 0.58, 0.90 + power * 0.25, panX)) return;
      this.synthClack(920, 0.14 + power * 0.22, 0.045);
    }
    playBallHit(strength, panX = 0) {
      const now = performance.now();
      if (now - this.lastClackMs < 24) return;
      this.lastClackMs = now;
      if (this.muted) return;
      this.unlock();
      const s = clamp(strength, 0.08, 1.0);
      if (s > 0.52) this.vibrate(12);
      if (this.playSample('ball_hit', 0.22 + s * 0.78, 0.92 + s * 0.26 + (Math.random() - 0.5) * 0.06, panX)) return;
      this.synthClack(3150 + s * 900, 0.12 + s * 0.28, 0.032);
    }
    playCushion(strength, panX = 0) {
      const now = performance.now();
      if (now - this.lastCushMs < 36) return;
      this.lastCushMs = now;
      if (this.muted) return;
      this.unlock();
      const s = clamp(strength, 0.10, 1.0);
      if (this.playSample('cushion', 0.18 + s * 0.65, 0.85 + s * 0.22, panX)) return;
      this.synthClack(220 + s * 80, 0.10 + s * 0.20, 0.065);
    }
    playPocket(panX = 0) {
      if (this.muted) return;
      this.unlock();
      this.vibrate(24);
      if (this.playSample('pocket', 0.92, 0.95 + Math.random() * 0.12, panX)) return;
      this.synthClack(360, 0.26, 0.11);
    }
    playApplause() {
      if (this.muted) return;
      this.unlock();
      this.playSample('applause', 0.62, 1.0, 0);
    }
    playPop() {
      if (this.muted) return;
      this.unlock();
      this.playSample('ui_pop', 0.52, 1.05, 0);
    }
    synthClack(freq, gainVal, dur) {
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = freq > 1000 ? 'sine' : 'triangle';
      o.frequency.setValueAtTime(freq, t);
      o.frequency.exponentialRampToValueAtTime(Math.max(80, freq * 0.42), t + dur);
      g.gain.setValueAtTime(gainVal, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g); g.connect(this.ctx.destination);
      o.start(t); o.stop(t + dur + 0.01);
    }
  }
  const sound = new SoundEngine();

  // --------------------------------------------------------------------------
  // 5. FOUR SEPARATE DEDICATED SNOOKER AI ENGINES (Novice / Tactical / Master / Grandmaster)
  //    Shared geometric path/obstruction analyzer + 4 distinct decision brains!
  // --------------------------------------------------------------------------
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function rand(a, b) { return a + Math.random() * (b - a); }

  function segmentClear(ax, ay, bx, by, balls, ignoreIds, pad = TABLE.ballR * 1.98) {
    const dx = bx - ax, dy = by - ay;
    const len2 = dx * dx + dy * dy;
    if (len2 < 1e-6) return true;
    for (const b of balls) {
      if (b.potted || ignoreIds.has(b.id)) continue;
      const t = clamp(((b.x - ax) * dx + (b.y - ay) * dy) / len2, 0, 1);
      if (t <= 0.02 || t >= 0.98) continue;
      const cx = ax + dx * t, cy = ay + dy * t;
      if (Math.hypot(b.x - cx, b.y - cy) < pad) return false;
    }
    return true;
  }

  function evaluateAllDirectPots(cue, legalBalls, allBalls) {
    const candidates = [];
    for (const target of legalBalls) {
      for (const pk of POCKETS) {
        const tx = pk.x - target.x;
        const ty = pk.y - target.y;
        const dTP = Math.hypot(tx, ty);
        if (dTP < 0.04) continue;
        const ux = tx / dTP, uy = ty / dTP;
        // Ghost ball contact spot behind the object ball!
        const gx = target.x - ux * (TABLE.ballR * 2.0);
        const gy = target.y - uy * (TABLE.ballR * 2.0);
        if (Math.abs(gx) > TABLE.halfW - TABLE.ballR || Math.abs(gy) > TABLE.halfH - TABLE.ballR) continue;

        const cx = gx - cue.x, cy = gy - cue.y;
        const dCG = Math.hypot(cx, cy);
        if (dCG < 0.03) continue;
        const cux = cx / dCG, cuy = cy / dCG;
        const dot = cux * ux + cuy * uy; // cos(cutAngle): 1.0 = dead straight, 0.25 = thin 75° cut!
        if (dot < 0.22) continue;

        const ignore = new Set([cue.id, target.id]);
        if (!segmentClear(cue.x, cue.y, gx, gy, allBalls, ignore)) continue;
        if (!segmentClear(target.x, target.y, pk.x, pk.y, allBalls, ignore)) continue;

        const angle = Math.atan2(cy, cx);
        const basePower = clamp(0.32 + (dCG + dTP) * 0.22 + (1 - dot) * 0.28, 0.30, 0.94);
        candidates.push({
          target, pocket: pk, gx, gy, angle, dot, dCG, dTP, basePower,
          difficulty: (1 - dot) * 2.6 + (dCG + dTP) * 0.48
        });
      }
    }
    return candidates;
  }

  function planSafetyToBaulk(cue, legalBalls, allBalls, tight = false) {
    // Try gentle thin touch off a legal ball sending cue ball back toward baulk line (+y)!
    let best = null;
    for (const target of legalBalls) {
      const ignore = new Set([cue.id, target.id]);
      if (segmentClear(cue.x, cue.y, target.x, target.y, allBalls, ignore, TABLE.ballR * 1.92)) {
        const ang = Math.atan2(target.y - cue.y, target.x - cue.x);
        const dist = Math.hypot(target.x - cue.x, target.y - cue.y);
        // Clip edge slightly so cue drifts back toward safety when tight
        const clipOffset = tight ? (target.x >= 0 ? -0.045 : 0.045) : 0;
        const power = clamp(0.24 + dist * 0.16, 0.22, 0.56);
        if (!best || dist < best.dist) {
          best = { angle: ang + clipOffset, power, spinX: 0, spinY: tight ? -0.35 : 0, dist };
        }
      }
    }
    if (best) return best;
    // Escape from a snooker via 1-cushion bank off left or right rail!
    const t0 = legalBalls[0];
    if (t0) {
      for (const railX of [-TABLE.halfW + TABLE.ballR, TABLE.halfW - TABLE.ballR]) {
        const mirX = 2 * railX - t0.x;
        const ang = Math.atan2(t0.y - cue.y, mirX - cue.x);
        return { angle: ang, power: 0.62, spinX: 0, spinY: 0 };
      }
    }
    return { angle: -Math.PI * 0.5, power: 0.55, spinX: 0, spinY: 0 };
  }

  // ENGINE 1: NOVICE SNOOKER AI (ELO 850) — Simple pots, wide jitter, ignores position
  class NoviceSnookerAI {
    constructor() { this.id = 'novice'; this.name = 'AI מתחיל'; this.elo = 'ELO 850'; this.scoreMult = 1.0; }
    planShot(cue, legalBalls, allBalls, nextIsColor) {
      const pots = evaluateAllDirectPots(cue, legalBalls, allBalls);
      if (pots.length > 0) {
        pots.sort((a, b) => a.difficulty - b.difficulty);
        const pick = pots[Math.min(pots.length - 1, Math.floor(Math.random() * Math.min(3, pots.length)))];
        return {
          angle: pick.angle + rand(-0.095, 0.095),
          power: clamp(pick.basePower + rand(-0.14, 0.14), 0.28, 0.92),
          spinX: 0, spinY: 0, label: 'מכוון לכיס...'
        };
      }
      const s = planSafetyToBaulk(cue, legalBalls, allBalls, false);
      return { angle: s.angle + rand(-0.10, 0.10), power: s.power, spinX: 0, spinY: 0, label: 'מכה חופשית...' };
    }
  }

  // ENGINE 2: TACTICAL SNOOKER AI (ELO 1450) — Evaluates cut angles, prefers high-value colors, plays safeties
  class TacticalSnookerAI {
    constructor() { this.id = 'tactical'; this.name = 'AI טקטיקן'; this.elo = 'ELO 1450'; this.scoreMult = 1.4; }
    planShot(cue, legalBalls, allBalls, nextIsColor) {
      const pots = evaluateAllDirectPots(cue, legalBalls, allBalls);
      const viable = pots.filter(p => p.difficulty < 1.95);
      if (viable.length > 0) {
        viable.sort((a, b) => (a.difficulty - a.target.val * 0.08) - (b.difficulty - b.target.val * 0.08));
        const pick = viable[0];
        return {
          angle: pick.angle + rand(-0.036, 0.036),
          power: clamp(pick.basePower + rand(-0.06, 0.06), 0.30, 0.90),
          spinX: 0, spinY: rand(-0.15, 0.20), label: `מכוון ל${COLOR_DEFS[pick.target.type].name}...`
        };
      }
      const s = planSafetyToBaulk(cue, legalBalls, allBalls, true);
      return { angle: s.angle + rand(-0.04, 0.04), power: s.power, spinX: 0, spinY: -0.2, label: 'מכת הגנה טקטית...' };
    }
  }

  // ENGINE 3: MASTER SNOOKER AI (ELO 2050) — Plans break-building cue position with Follow/Screw spin!
  class MasterSnookerAI {
    constructor() { this.id = 'master'; this.name = 'AI אמן'; this.elo = 'ELO 2050'; this.scoreMult = 2.0; }
    planShot(cue, legalBalls, allBalls, nextIsColor) {
      const pots = evaluateAllDirectPots(cue, legalBalls, allBalls);
      const viable = pots.filter(p => p.difficulty < 2.35);
      if (viable.length > 0) {
        // Score each pot by ease + value + proximity to next optimal break zone (Black/Pink/Blue end!)
        viable.sort((a, b) => {
          const scoreA = a.target.val * 0.35 - a.difficulty * 1.15 - Math.abs(a.gy + 0.55) * 0.25;
          const scoreB = b.target.val * 0.35 - b.difficulty * 1.15 - Math.abs(b.gy + 0.55) * 0.25;
          return scoreB - scoreA;
        });
        const pick = viable[0];
        // Choose smart follow or screw spin to keep cue ball in the scoring zone!
        const spinY = pick.gy < -0.6 ? -0.45 : 0.38;
        return {
          angle: pick.angle + rand(-0.014, 0.014),
          power: clamp(pick.basePower, 0.30, 0.90),
          spinX: 0, spinY, label: `בונה ברייק על ${COLOR_DEFS[pick.target.type].name}...`
        };
      }
      const s = planSafetyToBaulk(cue, legalBalls, allBalls, true);
      return { angle: s.angle + rand(-0.018, 0.018), power: s.power, spinX: 0, spinY: -0.4, label: 'מניח סנוקר הגנתי...' };
    }
  }

  // ENGINE 4: GRANDMASTER CRUCIBLE AI (ELO 2550) — Surgical precision, top-value Black/Pink break building & tight snookers!
  class GrandmasterSnookerAI {
    constructor() { this.id = 'grandmaster'; this.name = 'אלוף קרוסיבל AI'; this.elo = 'ELO 2550'; this.scoreMult = 3.0; }
    planShot(cue, legalBalls, allBalls, nextIsColor) {
      const pots = evaluateAllDirectPots(cue, legalBalls, allBalls);
      if (pots.length > 0) {
        pots.sort((a, b) => {
          const scoreA = a.target.val * 0.55 - a.difficulty * 1.05 - Math.abs(a.gy + 0.85) * 0.30;
          const scoreB = b.target.val * 0.55 - b.difficulty * 1.05 - Math.abs(b.gy + 0.85) * 0.30;
          return scoreB - scoreA;
        });
        const pick = pots[0];
        const spinY = pick.dot > 0.82 ? (pick.gy < -0.5 ? -0.62 : 0.52) : 0.25;
        return {
          angle: pick.angle + rand(-0.004, 0.004),
          power: clamp(pick.basePower, 0.28, 0.94),
          spinX: 0, spinY, label: `צליפת קרוסיבל על ${COLOR_DEFS[pick.target.type].name}!`
        };
      }
      const s = planSafetyToBaulk(cue, legalBalls, allBalls, true);
      return { angle: s.angle + rand(-0.006, 0.006), power: s.power, spinX: 0, spinY: -0.55, label: 'סנוקר מדויק...' };
    }
  }

  const AI_ENGINES = {
    novice: new NoviceSnookerAI(),
    tactical: new TacticalSnookerAI(),
    master: new MasterSnookerAI(),
    grandmaster: new GrandmasterSnookerAI()
  };

  // --------------------------------------------------------------------------
  // 6. GAME STATE & PERSISTENT STATS
  // --------------------------------------------------------------------------
  const STATS_KEY = 'omnibeat_snooker_club_3d_stats_v1';
  function loadStats() {
    try {
      const s = JSON.parse(localStorage.getItem(STATS_KEY) || '{}');
      return { highBreak: s.highBreak || 0, wins: s.wins || 0, pots: s.pots || 0 };
    } catch (_) {
      return { highBreak: 0, wins: 0, pots: 0 };
    }
  }
  function saveStats(st) { try { localStorage.setItem(STATS_KEY, JSON.stringify(st)); } catch (_) {} }

  const state = {
    mode: 'ai',          // 'ai' | 'pvp'
    diff: 'tactical',    // 'novice' | 'tactical' | 'master' | 'grandmaster'
    rackReds: 6,         // 6 | 10 | 15
    theme: 'classic',    // 'classic' | 'royal' | 'midnight'
    view3d: true,
    view3dFactor: 1.0,
    showGuide: true,
    fineAim: false,
    frameOver: false,

    // Turn & Snooker Scoring State
    activePlayer: 0,     // 0 = You/P1, 1 = AI/P2
    scores: [0, 0],
    curBreak: 0,
    p1BestBreak: 0,
    p1Pots: 0,
    oppFouls: 0,
    // Snooker target rule state: 'red' | 'color' | 'clearance'
    targetMode: 'red',
    clearanceIdx: 0,     // Index into CLEARANCE_ORDER when all reds are gone!
    ballInHand: true,    // Place cue ball inside baulk D on opening break or after scratch!

    // Phases: 'aim' | 'ai_aim' | 'strike_anim' | 'rolling'
    phase: 'aim',
    phaseTimer: 0,
    balls: [],

    // Aiming, Cue Pullback & Spin/English
    aimAngle: -Math.PI * 0.5,
    pullPower: 0,        // 0..1 while pulling power bar or AI striking
    spinX: 0,            // -1 (left side) .. +1 (right side)
    spinY: 0,            // -1 (screw/backspin) .. +1 (follow/topspin)
    pendingShot: null,   // { angle, power, spinX, spinY } during 120ms cue snap-forward animation!
    strikeProg: 0,

    // Per-shot foul & pot tracking
    shotLog: {
      firstHit: null,
      potted: [],
      cueScratched: false
    },

    // Ambient floating dust motes in the warm billiard lamp cone
    motes: Array.from({ length: 18 }, () => ({
      x: Math.random(), y: Math.random() * 0.65,
      vx: (Math.random() - 0.5) * 0.015, vy: 0.004 + Math.random() * 0.010,
      r: 0.9 + Math.random() * 1.4, phase: Math.random() * Math.PI * 2
    })),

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

  function flashDelta(el, txt, isFoul = false) {
    el.textContent = txt;
    el.className = 'delta-pill show' + (isFoul ? ' foul' : '');
    setTimeout(() => el.classList.remove('show'), 1500);
  }

  function spawnSpark(x, y, col, count = 8) {
    for (let i = 0; i < count; i++) {
      if (state.particles.length >= 28) state.particles.shift();
      const a = Math.random() * Math.PI * 2;
      const spd = 0.25 + Math.random() * 0.75;
      state.particles.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, col, age: 0, maxAge: 0.28 + Math.random() * 0.14 });
    }
  }

  // --------------------------------------------------------------------------
  // 7. 3D SNOOKER ROOM PROJECTION + OFFSCREEN STATIC ROOM & TABLE CACHE
  // --------------------------------------------------------------------------
  let CW = 360, CH = 520, DPR = 1;
  let cachedRect = { left: 0, top: 0 };
  const staticCanvas = document.createElement('canvas');
  const sctx = staticCanvas.getContext('2d');

  // Room drawing rectangle (maps 720x960 room_*.webp onto canvas cleanly so clock/window/board align!)
  const roomBox = { x: 0, y: 0, w: 360, h: 520 };
  // Table perspective trapezoid bounds inside the lower 69% of the room!
  const geom = { cx: 180, topY: 165, botY: 505, topHalfW: 96, botHalfW: 158, padU: 0.068, padV: 0.044 };

  function refreshCanvasRect() {
    const r = canvas.getBoundingClientRect();
    cachedRect.left = r.left;
    cachedRect.top = r.top;
  }

  function resizeCanvas() {
    const rect = dom.roomStage.getBoundingClientRect();
    CW = Math.max(240, rect.width);
    CH = Math.max(280, rect.height);
    DPR = Math.min(window.devicePixelRatio || 1, 1.5);
    const pw = Math.round(CW * DPR), ph = Math.round(CH * DPR);
    canvas.width = pw; canvas.height = ph;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    staticCanvas.width = pw; staticCanvas.height = ph;
    sctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    staticDirty = true;
    refreshCanvasRect();
  }
  window.addEventListener('resize', resizeCanvas);
  window.addEventListener('scroll', refreshCanvasRect, { passive: true });
  resizeCanvas();

  function updateRoomAndTableGeometry() {
    const f3d = state.view3dFactor;
    // Map room sprite cleanly (cover width, anchored at top so back wall clock, scoreboard & window always show!)
    roomBox.w = CW;
    roomBox.h = Math.max(CH, CW * (960 / 720));
    roomBox.x = 0;
    roomBox.y = 0;

    // Reserve upper ~29% in 3D mode for the living club back wall (analog clock + scoreboard + real-time sky window + hanging lamps!)
    const topRoomPad = CH * (0.295 * f3d + 0.03 * (1 - f3d));
    const botPad = 14 + 10 * f3d;
    const availH = Math.max(160, CH - topRoomPad - botPad);
    const availW = CW - 54; // Leave clean margin for tactile power bar on right!
    const boardH = Math.min(availH, availW * 1.88);
    const botW = Math.min(availW * 0.96, boardH * (0.64 + 0.06 * f3d));
    const topW = botW * (1.0 - 0.28 * f3d);

    geom.cx = CW * 0.485; // Nudged slightly left of the right-hand power bar for perfect visual balance!
    geom.topY = topRoomPad + (availH - boardH) * 0.5;
    geom.botY = geom.topY + boardH;
    geom.topHalfW = topW * 0.5;
    geom.botHalfW = botW * 0.5;
  }

  function projectOuter(u, v) {
    const f3d = state.view3dFactor;
    const p = Math.pow(clamp(v, 0, 1), 1.0 + 0.22 * f3d);
    const halfW = geom.topHalfW + (geom.botHalfW - geom.topHalfW) * p;
    const y = geom.topY + (geom.botY - geom.topY) * p;
    const x = geom.cx + (u - 0.5) * 2 * halfW;
    return { x, y, scale: halfW, p };
  }

  function projectTable(tx, ty) {
    const u = geom.padU + ((tx + TABLE.halfW) / (2 * TABLE.halfW)) * (1 - geom.padU * 2);
    const v = geom.padV + ((ty + TABLE.halfH) / (2 * TABLE.halfH)) * (1 - geom.padV * 2);
    return projectOuter(u, v);
  }

  // Exact analytical inverse of projectTable so finger aiming & ball placement are 1:1 pixel-accurate!
  function screenToTable(sx, sy) {
    const f3d = state.view3dFactor;
    const h = Math.max(1, geom.botY - geom.topY);
    const p = clamp((sy - geom.topY) / h, 0.001, 0.999);
    const v = Math.pow(p, 1.0 / (1.0 + 0.22 * f3d));
    const halfW = geom.topHalfW + (geom.botHalfW - geom.topHalfW) * p;
    const u = 0.5 + (sx - geom.cx) / (2 * halfW);
    const nx = (u - geom.padU) / (1 - geom.padU * 2);
    const ny = (v - geom.padV) / (1 - geom.padV * 2);
    return {
      x: (nx * 2 - 1) * TABLE.halfW,
      y: (ny * 2 - 1) * TABLE.halfH
    };
  }

  // Helper to map normalized coordinates from the 720x960 room image onto canvas space!
  function roomPt(rx, ry) {
    return {
      x: roomBox.x + (rx / 720) * roomBox.w,
      y: roomBox.y + (ry / 960) * roomBox.h,
      sx: roomBox.w / 720,
      sy: roomBox.h / 960
    };
  }

  // --------------------------------------------------------------------------
  // 8. OFFICIAL SNOOKER RACK SETUP & RULES ENGINE
  // --------------------------------------------------------------------------
  function makeBall(id, type, x, y) {
    const def = type === 'cue' ? { val: 0, row: -1 } : COLOR_DEFS[type];
    return {
      id, type, val: def.val, row: def.row,
      x, y, vx: 0, vy: 0,
      spinX: 0, spinY: 0,
      pitch: Math.random() * Math.PI,
      yaw: Math.random() * Math.PI,
      rollFrame: Math.random() * 16,
      potted: false,
      dropAnim: 0
    };
  }

  function isSpotFree(x, y, ignoreId = -1) {
    const minD = TABLE.ballR * 2.08;
    for (const b of state.balls) {
      if (b.potted || b.id === ignoreId) continue;
      if (Math.hypot(b.x - x, b.y - y) < minD) return false;
    }
    return true;
  }

  function findFreeRespotCoord(ball) {
    const own = COLOR_DEFS[ball.type].spot;
    if (isSpotFree(own.x, own.y, ball.id)) return { x: own.x, y: own.y };
    // Official Snooker rule: highest available vacant color spot!
    for (const cname of ['black', 'pink', 'blue', 'brown', 'green', 'yellow']) {
      const sp = COLOR_DEFS[cname].spot;
      if (isSpotFree(sp.x, sp.y, ball.id)) return { x: sp.x, y: sp.y };
    }
    // Otherwise slide gently toward top cushion along center line from own spot
    for (let dy = -0.05; dy > -0.60; dy -= 0.04) {
      const ty = clamp(own.y + dy, -TABLE.halfH + TABLE.ballR * 2, TABLE.halfH - TABLE.ballR * 2);
      if (isSpotFree(own.x, ty, ball.id)) return { x: own.x, y: ty };
    }
    return { x: own.x, y: own.y };
  }

  function getCueBall() { return state.balls[0]; }
  function getRemainingReds() { return state.balls.filter(b => b.type === 'red' && !b.potted); }

  function getLegalTargetBalls() {
    if (state.targetMode === 'red') {
      return state.balls.filter(b => b.type === 'red' && !b.potted);
    }
    if (state.targetMode === 'color') {
      return state.balls.filter(b => b.type !== 'cue' && b.type !== 'red' && !b.potted);
    }
    const wantType = CLEARANCE_ORDER[state.clearanceIdx];
    return state.balls.filter(b => b.type === wantType && !b.potted);
  }

  function startNewFrame() {
    state.balls = [];
    let bid = 0;
    // 0: Official Spotted Pro-Cup Cue Ball placed inside baulk "D"
    state.balls.push(makeBall(bid++, 'cue', -0.10, TABLE.baulkY + 0.14));

    // Official 6 Color Balls on their exact spots!
    for (const cname of CLEARANCE_ORDER) {
      const sp = COLOR_DEFS[cname].spot;
      state.balls.push(makeBall(bid++, cname, sp.x, sp.y));
    }

    // Official Red Triangle packed directly behind the Pink spot!
    const rowsCount = state.rackReds === 15 ? 5 : (state.rackReds === 10 ? 4 : 3);
    const spD = TABLE.ballR * 2.04;
    const rowDy = spD * 0.875;
    const apexY = COLOR_DEFS.pink.spot.y - spD * 1.18;
    for (let r = 0; r < rowsCount; r++) {
      for (let c = 0; c <= r; c++) {
        const rx = (c - r * 0.5) * spD;
        const ry = apexY - r * rowDy;
        state.balls.push(makeBall(bid++, 'red', rx, ry));
      }
    }

    state.activePlayer = 0;
    state.scores = [0, 0];
    state.curBreak = 0;
    state.p1BestBreak = 0;
    state.p1Pots = 0;
    state.oppFouls = 0;
    state.targetMode = 'red';
    state.clearanceIdx = 0;
    state.ballInHand = true;
    state.frameOver = false;
    state.phase = 'aim';
    state.phaseTimer = 0;
    state.pullPower = 0;
    state.pendingShot = null;
    state.spinX = 0;
    state.spinY = 0;
    state.particles = [];
    state.aimAngle = Math.atan2(apexY - (TABLE.baulkY + 0.14), 0.12);

    syncSpinUI();
    dom.endModal.classList.add('hidden');
    syncUI();
    showToast('מכת פתיחה — מקם את הלבן ב-D ומשוך כוח!', '', 1550);
  }

  function executeCueStrike(angle, power, spinX, spinY) {
    state.ballInHand = false;
    state.pendingShot = { angle, power, spinX, spinY };
    state.strikeProg = 0;
    state.phase = 'strike_anim';
    syncUI();
  }

  function releaseCueImpulse() {
    const sh = state.pendingShot;
    state.pendingShot = null;
    if (!sh) { state.phase = 'aim'; return; }

    const cue = getCueBall();
    const speed = 0.72 + Math.pow(sh.power, 1.15) * 3.85;
    cue.vx = Math.cos(sh.angle) * speed;
    cue.vy = Math.sin(sh.angle) * speed;
    cue.spinX = sh.spinX;
    cue.spinY = sh.spinY;

    state.shotLog = { firstHit: null, potted: [], cueScratched: false };
    state.phase = 'rolling';
    state.pullPower = 0;
    updatePowerBarUI(0);
    sound.playCueStrike(sh.power, clamp(cue.x / TABLE.halfW, -0.8, 0.8));
    syncUI();
  }

  function resolveCompletedShot() {
    const log = state.shotLog;
    const p = state.activePlayer;
    const opp = 1 - p;
    const legalBalls = getLegalTargetBalls();
    const legalTypes = new Set(legalBalls.map(b => b.type));
    const redsLeftCount = getRemainingReds().length;

    let foulPts = 0;
    let foulReason = '';

    if (log.cueScratched) {
      foulPts = Math.max(4, ...log.potted.map(b => b.val || 4));
      foulReason = 'עבירה! הכדור הלבן נכנס לכיס';
    } else if (!log.firstHit) {
      const targetMin = legalBalls.length > 0 ? Math.max(4, legalBalls[0].val) : 4;
      foulPts = targetMin;
      foulReason = 'עבירה! החטאת את כל הכדורים';
    } else if (!legalTypes.has(log.firstHit.type)) {
      foulPts = Math.max(4, log.firstHit.val);
      foulReason = `עבירה! פגעת קודם ב${COLOR_DEFS[log.firstHit.type].name}`;
    } else {
      // Check if an illegal ball was potted!
      for (const pb of log.potted) {
        if (pb.type === 'cue') continue;
        if (!legalTypes.has(pb.type)) {
          foulPts = Math.max(foulPts, 4, pb.val);
          foulReason = `עבירה! הוכנס כדור לא חוקי (${COLOR_DEFS[pb.type].name})`;
        } else if (state.targetMode === 'color' && log.potted.filter(x => x.type !== 'cue').length > 1) {
          foulPts = Math.max(foulPts, 4, pb.val);
          foulReason = 'עבירה! שני צבעים הוכנסו יחד';
        }
      }
    }

    // Re-spot any potted colors if still in Red/Color phase (or on a Foul during clearance!)
    for (const pb of log.potted) {
      if (pb.type === 'cue') continue;
      const shouldRespot =
        (pb.type !== 'red' && (state.targetMode !== 'clearance' || foulPts > 0))
        || (pb.type !== 'red' && redsLeftCount > 0);
      if (shouldRespot) {
        const sp = findFreeRespotCoord(pb);
        pb.x = sp.x; pb.y = sp.y; pb.vx = 0; pb.vy = 0; pb.potted = false; pb.dropAnim = 0;
      }
    }

    // Re-place cue ball inside D on scratch!
    if (log.cueScratched) {
      const cue = getCueBall();
      cue.potted = false; cue.vx = 0; cue.vy = 0; cue.dropAnim = 0;
      cue.x = isSpotFree(-0.10, TABLE.baulkY + 0.14, cue.id) ? -0.10 : 0.10;
      cue.y = TABLE.baulkY + 0.14;
      state.ballInHand = true;
    }

    let keepTurn = false;
    if (foulPts > 0) {
      state.scores[opp] += foulPts;
      if (p === 1) state.oppFouls++;
      state.curBreak = 0;
      flashDelta(opp === 0 ? dom.botDelta : dom.topDelta, `+${foulPts} עבירה`, true);
      showToast(`${foulReason} (+${foulPts} ליריב)`, 'foul', 1750);
      // Reset next target mode for incoming player
      if (getRemainingReds().length > 0) {
        state.targetMode = 'red';
      } else {
        state.targetMode = 'clearance';
        advanceClearanceIndex();
      }
      state.activePlayer = opp;
    } else {
      const validPots = log.potted.filter(b => b.type !== 'cue');
      if (validPots.length > 0) {
        const pts = validPots.reduce((s, b) => s + b.val, 0);
        state.scores[p] += pts;
        state.curBreak += pts;
        if (p === 0) {
          state.p1Pots += validPots.length;
          state.stats.pots += validPots.length;
          if (state.curBreak > state.p1BestBreak) state.p1BestBreak = state.curBreak;
          if (state.curBreak > state.stats.highBreak) state.stats.highBreak = state.curBreak;
          saveStats(state.stats);
        }
        keepTurn = true;
        flashDelta(p === 0 ? dom.botDelta : dom.topDelta, `+${pts}`);
        const names = validPots.map(b => COLOR_DEFS[b.type].name).join(' + ');
        showToast(state.curBreak >= 15 ? `ברייק ${state.curBreak}! (${names} +${pts})` : `הכנסת ${names}! (+${pts})`, 'pot', 1500);
        if (state.curBreak >= 20 || validPots.some(b => b.val >= 6)) sound.playApplause();

        // Advance Snooker target mode!
        if (state.targetMode === 'red') {
          state.targetMode = 'color';
        } else if (state.targetMode === 'color') {
          if (getRemainingReds().length > 0) {
            state.targetMode = 'red';
          } else {
            state.targetMode = 'clearance';
            advanceClearanceIndex();
          }
        } else {
          advanceClearanceIndex();
        }
      } else {
        // Safe non-pot shot -> hand turn over!
        state.curBreak = 0;
        if (getRemainingReds().length > 0) {
          state.targetMode = 'red';
        } else {
          state.targetMode = 'clearance';
          advanceClearanceIndex();
        }
        state.activePlayer = opp;
      }
    }

    // Check Frame Over (all balls cleared!)
    const anyLeft = state.balls.some(b => b.type !== 'cue' && !b.potted);
    if (!anyLeft) {
      if (state.scores[0] === state.scores[1]) {
        // Official Re-Spotted Black Decider!
        const blk = state.balls.find(b => b.type === 'black');
        if (blk) {
          blk.potted = false; blk.x = COLOR_DEFS.black.spot.x; blk.y = COLOR_DEFS.black.spot.y; blk.vx = 0; blk.vy = 0;
          state.targetMode = 'clearance';
          state.clearanceIdx = CLEARANCE_ORDER.indexOf('black');
          showToast('תיקו! שחור מכריע חוזר לנקודה!', '', 1800);
        }
      } else {
        state.frameOver = true;
        syncUI();
        setTimeout(() => finishFrame(), 850);
        return;
      }
    }

    // Auto-point cue toward nearest legal ball for convenience!
    const cue = getCueBall();
    const targets = getLegalTargetBalls();
    if (targets.length > 0) {
      let near = targets[0], bestD = Infinity;
      for (const t of targets) {
        const d = Math.hypot(t.x - cue.x, t.y - cue.y);
        if (d < bestD) { bestD = d; near = t; }
      }
      state.aimAngle = Math.atan2(near.y - cue.y, near.x - cue.x);
    }

    if (state.mode === 'ai' && state.activePlayer === 1) {
      state.phase = 'ai_aim';
      state.phaseTimer = 0.85;
      // If AI got ball-in-hand, position cue ball cleanly in D!
      if (state.ballInHand) {
        cue.x = isSpotFree(0, TABLE.baulkY + 0.12, cue.id) ? 0 : -0.14;
        cue.y = TABLE.baulkY + 0.12;
        state.ballInHand = false;
      }
    } else {
      state.phase = 'aim';
      state.phaseTimer = 0;
    }
    syncUI();
  }

  function advanceClearanceIndex() {
    while (state.clearanceIdx < CLEARANCE_ORDER.length) {
      const want = CLEARANCE_ORDER[state.clearanceIdx];
      if (state.balls.some(b => b.type === want && !b.potted)) break;
      state.clearanceIdx++;
    }
  }

  function finishFrame() {
    const s0 = state.scores[0], s1 = state.scores[1];
    const ai = getActiveAI();
    const p1Won = s0 >= s1;

    if (state.mode === 'pvp') {
      dom.endTitle.textContent = s0 > s1 ? 'שחקן 1 ניצח בפריים!' : 'שחקן 2 ניצח בפריים!';
      dom.endSub.textContent = `תוצאת סיום: ${s0} : ${s1}`;
    } else if (p1Won) {
      dom.endTitle.textContent = 'ניצחון במועדון הסנוקר!';
      dom.endSub.textContent = `ניצחת את ${ai.name} (${ai.elo}) בתוצאה ${s0} : ${s1}!`;
      state.stats.wins++;
    } else {
      dom.endTitle.textContent = `${ai.name} ניצח בפריים`;
      dom.endSub.textContent = 'נסה לבנות ברייקים ארוכים עם סיבוב אחורי (Screw)!';
    }
    saveStats(state.stats);
    const bridgeScore = Math.round((s0 + state.p1BestBreak * 2) * (state.mode === 'ai' ? ai.scoreMult : 1.0));
    try {
      if (window.OmniBeatGameBridge && typeof window.OmniBeatGameBridge.saveBestScore === 'function') {
        window.OmniBeatGameBridge.saveBestScore(bridgeScore);
      }
    } catch (_) {}

    if (p1Won) sound.playApplause();
    dom.endP1Num.textContent = s0;
    dom.endP2Num.textContent = s1;
    dom.endP1Lbl.textContent = state.mode === 'pvp' ? 'שחקן 1' : 'אתה';
    dom.endP2Lbl.textContent = state.mode === 'pvp' ? 'שחקן 2' : ai.name;
    dom.endBestBreak.textContent = state.p1BestBreak;
    dom.endPots.textContent = state.p1Pots;
    dom.endFouls.textContent = state.oppFouls;
    dom.endModal.classList.remove('hidden');
    syncStatsModal();
  }

  // --------------------------------------------------------------------------
  // 9. 12-SUBSTEP TRUE SNOOKER PHYSICS (FOLLOW / SCREW / ENGLISH / POCKET JAWS)
  // --------------------------------------------------------------------------
  function stepPhysics(dt) {
    // Update ambient room dust motes & impact sparks
    for (const m of state.motes) {
      m.x = (m.x + m.vx * dt + 1) % 1;
      m.y += m.vy * dt;
      if (m.y > 0.65) { m.y = 0.04; m.x = Math.random(); }
      m.phase += dt * 1.6;
    }
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const sp = state.particles[i];
      sp.age += dt;
      if (sp.age >= sp.maxAge) { state.particles.splice(i, 1); continue; }
      sp.x += sp.vx * dt; sp.y += sp.vy * dt;
    }

    if (state.frameOver) return;

    if (state.phase === 'ai_aim') {
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) {
        const cue = getCueBall();
        const legal = getLegalTargetBalls();
        const plan = getActiveAI().planShot(cue, legal, state.balls, state.targetMode === 'red');
        state.aimAngle = plan.angle;
        state.pullPower = plan.power;
        if (plan.label) dom.topPlayerStatus.textContent = plan.label;
        executeCueStrike(plan.angle, plan.power, plan.spinX || 0, plan.spinY || 0);
      }
      return;
    }

    if (state.phase === 'strike_anim') {
      state.strikeProg += dt * 9.5;
      if (state.strikeProg >= 1.0) {
        releaseCueImpulse();
      }
      return;
    }

    if (state.phase !== 'rolling') return;

    const substeps = 12;
    const h = dt / substeps;
    const maxW = TABLE.halfW - TABLE.ballR;
    const maxH = TABLE.halfH - TABLE.ballR;
    let anyMoving = false;

    for (let s = 0; s < substeps; s++) {
      // 1. Move balls + Baize Friction + 3D Sphere Roll Integration
      for (const b of state.balls) {
        if (b.potted) continue;
        const spd = Math.hypot(b.vx, b.vy);
        if (spd > 0.002) {
          anyMoving = true;
          b.x += b.vx * h;
          b.y += b.vy * h;

          // True 3D spherical roll angles -> drives 64-frame Pro-Cup Cue Atlas & 16-frame Color Atlas!
          b.pitch = (b.pitch + (b.vy / TABLE.ballR) * h * 0.45 + b.spinY * h * 3.0) % Math.PI;
          b.yaw   = (b.yaw   + (b.vx / TABLE.ballR) * h * 0.45 + b.spinX * h * 3.2) % Math.PI;
          b.rollFrame = (b.rollFrame + (spd / TABLE.ballR) * h * 1.45) % BALL_ATLAS.cols;

          // Realistic Strachan tournament wool baize rolling deceleration
          const decel = (spd < 0.35 ? 0.62 : 0.46) * h;
          const newSpd = Math.max(0, spd - decel);
          const ratio = newSpd / spd;
          b.vx *= ratio;
          b.vy *= ratio;
          // Decay cue spin naturally over baize cloth
          b.spinX *= Math.pow(0.975, h * 60);
          b.spinY *= Math.pow(0.972, h * 60);
        } else {
          b.vx = 0; b.vy = 0; b.spinX = 0; b.spinY = 0;
        }
      }

      // 2. Pocket Drop Detection (all 6 corner & center leather pockets!)
      for (const b of state.balls) {
        if (b.potted) continue;
        for (const pk of POCKETS) {
          const d = Math.hypot(b.x - pk.x, b.y - pk.y);
          if (d < pk.r * 0.96) {
            b.potted = true;
            b.vx = 0; b.vy = 0;
            if (b.type === 'cue') {
              state.shotLog.cueScratched = true;
            } else {
              state.shotLog.potted.push(b);
            }
            spawnSpark(pk.x, pk.y, b.type === 'cue' ? '#f87171' : '#e8be64', 10);
            sound.playPocket(clamp(pk.x / TABLE.halfW, -0.85, 0.85));
            break;
          }
        }
      }

      // 3. Cushion Rebounds (respecting pocket mouth openings so balls enter cleanly!)
      for (const b of state.balls) {
        if (b.potted) continue;
        const nearCornerY = Math.abs(b.y) > TABLE.halfH - TABLE.cornerPocketR * 0.85;
        const nearSideY   = Math.abs(b.y) < TABLE.sidePocketR * 0.82;
        const nearCornerX = Math.abs(b.x) > TABLE.halfW - TABLE.cornerPocketR * 0.85;

        // Left / Right Cushions (skip inside pocket mouths!)
        if (!nearCornerY && !nearSideY) {
          if (b.x < -maxW) {
            b.x = -maxW;
            const imp = Math.abs(b.vx);
            b.vx = Math.abs(b.vx) * 0.82;
            // Side English bends cushion rebound!
            b.vy += b.spinX * imp * 0.24;
            b.spinX *= 0.45;
            if (imp > 0.14) sound.playCushion(imp / 3.2, -0.85);
          } else if (b.x > maxW) {
            b.x = maxW;
            const imp = Math.abs(b.vx);
            b.vx = -Math.abs(b.vx) * 0.82;
            b.vy -= b.spinX * imp * 0.24;
            b.spinX *= 0.45;
            if (imp > 0.14) sound.playCushion(imp / 3.2, 0.85);
          }
        }
        // Top / Bottom Cushions
        if (!nearCornerX) {
          if (b.y < -maxH) {
            b.y = -maxH;
            const imp = Math.abs(b.vy);
            b.vy = Math.abs(b.vy) * 0.82;
            b.vx -= b.spinX * imp * 0.24;
            b.spinX *= 0.45;
            if (imp > 0.14) sound.playCushion(imp / 3.2, clamp(b.x / TABLE.halfW, -0.7, 0.7));
          } else if (b.y > maxH) {
            b.y = maxH;
            const imp = Math.abs(b.vy);
            b.vy = -Math.abs(b.vy) * 0.82;
            b.vx += b.spinX * imp * 0.24;
            b.spinX *= 0.45;
            if (imp > 0.14) sound.playCushion(imp / 3.2, clamp(b.x / TABLE.halfW, -0.7, 0.7));
          }
        }
        // Hard safety clamp in extreme corner jaw
        b.x = clamp(b.x, -TABLE.halfW - 0.03, TABLE.halfW + 0.03);
        b.y = clamp(b.y, -TABLE.halfH - 0.03, TABLE.halfH + 0.03);
      }

      // 4. Elastic Ball-to-Ball Collisions + True Follow / Screw Spin Physics!
      const nB = state.balls.length;
      const minD = TABLE.ballR * 2.0;
      for (let i = 0; i < nB; i++) {
        const a = state.balls[i];
        if (a.potted) continue;
        for (let j = i + 1; j < nB; j++) {
          const c = state.balls[j];
          if (c.potted) continue;
          const dx = c.x - a.x, dy = c.y - a.y;
          const dist = Math.hypot(dx, dy);
          if (dist < minD && dist > 1e-5) {
            const nx = dx / dist, ny = dy / dist;
            const overlap = (minD - dist) * 0.502;
            a.x -= nx * overlap; a.y -= ny * overlap;
            c.x += nx * overlap; c.y += ny * overlap;

            const rvx = a.vx - c.vx, rvy = a.vy - c.vy;
            const vn = rvx * nx + rvy * ny;
            if (vn > 0) {
              // Record first object ball struck by the cue ball for official foul rules!
              if (a.type === 'cue' && !state.shotLog.firstHit) state.shotLog.firstHit = c;
              else if (c.type === 'cue' && !state.shotLog.firstHit) state.shotLog.firstHit = a;

              const e = 0.945; // Crisp high-restitution Aramith phenolic resin!
              const jImp = ((1 + e) * vn) * 0.5;
              a.vx -= jImp * nx; a.vy -= jImp * ny;
              c.vx += jImp * nx; c.vy += jImp * ny;

              // Follow (top-spin > 0) drives cue ball forward along collision normal;
              // Screw (back-spin < 0) pulls cue ball smoothly backward!
              if (a.type === 'cue' && Math.abs(a.spinY) > 0.05) {
                const kick = a.spinY * vn * 0.52;
                a.vx += nx * kick;
                a.vy += ny * kick;
                a.spinY *= 0.25;
              } else if (c.type === 'cue' && Math.abs(c.spinY) > 0.05) {
                const kick = c.spinY * vn * 0.52;
                c.vx -= nx * kick;
                c.vy -= ny * kick;
                c.spinY *= 0.25;
              }

              if (vn > 0.08) {
                sound.playBallHit(vn / 3.0, clamp((a.x + c.x) * 0.5 / TABLE.halfW, -0.85, 0.85));
                if (vn > 1.2) spawnSpark((a.x + c.x) * 0.5, (a.y + c.y) * 0.5, '#fff8dc', 5);
              }
            }
          }
        }
      }
    }

    if (!anyMoving) {
      resolveCompletedShot();
    }
  }

  // --------------------------------------------------------------------------
  // 10. UI SYNC (EVENT-DRIVEN — ZERO DOM THRASH!)
  // --------------------------------------------------------------------------
  function syncStatsModal() {
    dom.statHighBreak.textContent = state.stats.highBreak;
    dom.statWins.textContent = state.stats.wins;
    dom.statPots.textContent = state.stats.pots;
  }

  function syncSpinUI() {
    dom.spinDot.style.left = (50 + state.spinX * 38) + '%';
    dom.spinDot.style.top  = (50 - state.spinY * 38) + '%';
    const hasSpin = Math.hypot(state.spinX, state.spinY) > 0.12;
    dom.btnSpin.classList.toggle('active', hasSpin || !dom.spinPopover.classList.contains('hidden'));
    dom.spinBtnLbl.textContent = !hasSpin ? 'סיבוב' : (state.spinY > 0.22 ? 'פולו ↑' : (state.spinY < -0.22 ? 'סקרו ↓' : 'סייד ↔'));
  }

  function updatePowerBarUI(p) {
    const pct = clamp(p, 0, 1) * 100;
    dom.powerFill.style.height = pct + '%';
    dom.powerKnob.style.top = pct + '%';
    dom.powerLbl.textContent = pct > 3 ? `${Math.round(pct)}%` : 'כוח';
  }

  function syncUI() {
    const ai = getActiveAI();
    const isPvp = state.mode === 'pvp';
    const th = THEMES[state.theme] || THEMES.classic;

    dom.topSub.textContent = isPvp
      ? `2 שחקנים • ${state.rackReds} אדומים • ${th.name}`
      : `מול ${ai.name} (${ai.elo}) • ${state.rackReds} אדומים`;
    dom.themeTopLbl.textContent = th.shortName;
    dom.btnView3d.textContent = state.view3d ? '3D' : '2D';
    dom.btnView3d.classList.toggle('active', state.view3d);

    dom.topPlayerName.textContent = isPvp ? 'שחקן 2' : ai.name;
    dom.topEloBadge.textContent = isPvp ? 'מקומי' : ai.elo;
    dom.botPlayerName.textContent = isPvp ? 'שחקן 1' : 'אתה';

    dom.botScore.textContent = state.scores[0];
    dom.topScore.textContent = state.scores[1];
    dom.breakBadge.textContent = `ברייק: ${state.curBreak}`;

    const redsLeft = getRemainingReds().length;
    dom.redsLeftBadge.textContent = redsLeft > 0 ? `${redsLeft} אדומים` : 'שלב הצבעים';

    // Target Ball Swatch & Label
    if (state.targetMode === 'red') {
      dom.targetSwatch.style.background = COLOR_DEFS.red.hex;
      dom.targetLabel.textContent = 'מטרה: אדום (1)';
    } else if (state.targetMode === 'color') {
      dom.targetSwatch.style.background = 'conic-gradient(#eab308, #16a34a, #92400e, #2563eb, #ec4899, #1e293b)';
      dom.targetLabel.textContent = 'מטרה: כל צבע (2–7)';
    } else {
      const cname = CLEARANCE_ORDER[state.clearanceIdx] || 'black';
      const cd = COLOR_DEFS[cname];
      dom.targetSwatch.style.background = cd.hex;
      dom.targetLabel.textContent = `מטרה: ${cd.name} (${cd.val})`;
    }

    const p0Turn = !state.frameOver && state.activePlayer === 0;
    const p1Turn = !state.frameOver && state.activePlayer === 1;
    dom.botPlayerCard.classList.toggle('active-turn', p0Turn);
    dom.topPlayerCard.classList.toggle('active-turn', p1Turn);

    const canAct = !state.frameOver && state.phase === 'aim' && (isPvp || state.activePlayer === 0);
    dom.powerRail.classList.toggle('disabled', !canAct);

    dom.botPlayerStatus.textContent = state.frameOver
      ? 'הפריים הסתיים'
      : (p0Turn
          ? (state.ballInHand ? 'גרור את הלבן בתוך חצי-עיגול ה-D או משוך כוח' : (state.phase === 'aim' ? 'כוון על השולחן ומשוך את מד הכוח לחבטה' : 'הכדורים בתנועה...'))
          : 'ממתין לסיום תור היריב');

    dom.topPlayerStatus.textContent = state.frameOver
      ? 'הפריים הסתיים'
      : (p1Turn ? (isPvp ? 'תור שחקן 2 לחבוט!' : 'מנתח זווית וברייק...') : 'ממתין לתורו ליד השולחן');

    // Live Frame Advantage Bar
    const diff = state.scores[0] - state.scores[1];
    const prob = Math.round((1 / (1 + Math.exp(-diff / 22))) * 100);
    dom.evalP1Fill.style.width = clamp(prob, 8, 92) + '%';

    dom.btnFineAim.classList.toggle('active', state.fineAim);
    dom.btnGuide.classList.toggle('active', state.showGuide);
  }

  // --------------------------------------------------------------------------
  // 11. 60/120 FPS LIVING 3D SNOOKER CLUB ROOM RENDERER
  //     Static Table Cache + Live Real-Time Clock + Real-Time Sky Window +
  //     Live Wall Scoreboard + Gently Swaying Brass Pendant Lamps!
  // --------------------------------------------------------------------------
  function drawPolyOn(c, pts, fill, stroke = null, lw = 1) {
    c.beginPath();
    c.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) c.lineTo(pts[i].x, pts[i].y);
    c.closePath();
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); }
  }

  // Bake the static snooker table (mahogany legs, frame, emerald baize, markings, pockets) into staticCanvas!
  function rebuildStaticTable() {
    staticDirty = false;
    updateRoomAndTableGeometry();
    const c = sctx;
    c.clearRect(0, 0, CW, CH);

    const th = THEMES[state.theme] || THEMES.classic;
    const f3d = state.view3dFactor;

    const oTL = projectOuter(0, 0), oTR = projectOuter(1, 0), oBR = projectOuter(1, 1), oBL = projectOuter(0, 1);
    const skirtH = 12 + 22 * f3d;

    // 1. Soft Layered Floor Shadow beneath the Mahogany Snooker Table (zero blur!)
    for (let l = 0; l < 3; l++) {
      const pad = 4 + l * 7;
      const dy = 14 + l * 5;
      drawPolyOn(c, [
        { x: oTL.x - pad, y: oTL.y + dy },
        { x: oTR.x + pad, y: oTR.y + dy },
        { x: oBR.x + pad + 4, y: oBR.y + skirtH + dy },
        { x: oBL.x - pad - 4, y: oBL.y + skirtH + dy }
      ], l === 0 ? 'rgba(0,0,0,0.40)' : (l === 1 ? 'rgba(0,0,0,0.22)' : 'rgba(0,0,0,0.10)'));
    }

    // 2. Solid 3D Carved Mahogany Table Skirt + Front Corner Turned Legs (visible in 3D view!)
    if (skirtH > 2) {
      const skG = c.createLinearGradient(0, oBL.y, 0, oBL.y + skirtH);
      skG.addColorStop(0, th.railMid);
      skG.addColorStop(1, th.railSkirt);
      drawPolyOn(c, [
        oBL, oBR,
        { x: oBR.x - 5 * f3d, y: oBR.y + skirtH },
        { x: oBL.x + 5 * f3d, y: oBL.y + skirtH }
      ], skG, th.brass, 1.3);
      // Center decorative brass nameplate on front rail skirt
      const mX = (oBL.x + oBR.x) * 0.5;
      const mY = oBL.y + skirtH * 0.52;
      c.fillStyle = th.brass;
      c.fillRect(mX - 18, mY - 3, 36, 6);
    }

    // 3. Outer Mahogany Wooden Rails Frame + Brass Inlay Sight Diamonds!
    const frG = c.createLinearGradient(0, oTL.y, 0, oBL.y);
    frG.addColorStop(0, th.railTop);
    frG.addColorStop(0.5, th.railMid);
    frG.addColorStop(1, th.railTop);
    drawPolyOn(c, [oTL, oTR, oBR, oBL], frG, th.brass, 2.2);

    // Subtle brass rail sights along left/right mahogany rails
    c.fillStyle = th.brass;
    for (const vS of [0.25, 0.75]) {
      for (const uS of [0.032, 0.968]) {
        const sp = projectOuter(uS, vS);
        c.beginPath(); c.arc(sp.x, sp.y, 2.2, 0, Math.PI * 2); c.fill();
      }
    }

    // 4. Inner Emerald Tournament Wool Baize Surface + Beveled Cushions
    const rTL = projectTable(-TABLE.halfW, -TABLE.halfH);
    const rTR = projectTable( TABLE.halfW, -TABLE.halfH);
    const rBR = projectTable( TABLE.halfW,  TABLE.halfH);
    const rBL = projectTable(-TABLE.halfW,  TABLE.halfH);

    const clG = c.createLinearGradient(0, rTL.y, 0, rBL.y);
    clG.addColorStop(0, th.clothTop);
    clG.addColorStop(0.5, th.clothTop);
    clG.addColorStop(1, th.clothBot);
    drawPolyOn(c, [rTL, rTR, rBR, rBL], clG, th.cushionCol, 3.2);

    // Clipped Strachan Baize Cloth Micro-Texture + Warm Overhead Lamp Pool!
    c.save();
    drawPolyOn(c, [rTL, rTR, rBR, rBL], null);
    c.clip();
    if (spriteReady('baize')) {
      c.globalAlpha = th.texAlpha;
      c.drawImage(SPRITES.baize, rBL.x, rTL.y, rBR.x - rBL.x, rBL.y - rTL.y);
      c.globalAlpha = 1;
    }
    // Warm subtle overhead 3-lamp oval light sheen on baize
    const lpG = c.createRadialGradient(geom.cx, (rTL.y + rBL.y) * 0.46, 12, geom.cx, (rTL.y + rBL.y) * 0.48, (rBR.x - rBL.x) * 0.72);
    lpG.addColorStop(0, 'rgba(255, 246, 200, 0.14)');
    lpG.addColorStop(1, 'rgba(0, 0, 0, 0.18)');
    c.fillStyle = lpG;
    c.fillRect(rBL.x - 10, rTL.y - 10, (rBR.x - rBL.x) + 20, (rBL.y - rTL.y) + 20);
    c.restore();

    // 5. Official White Baulk Line, Baulk "D" Semicircle & Color Spots!
    const bL = projectTable(-TABLE.halfW, TABLE.baulkY);
    const bR = projectTable( TABLE.halfW, TABLE.baulkY);
    c.strokeStyle = 'rgba(238, 250, 242, 0.48)';
    c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(bL.x, bL.y); c.lineTo(bR.x, bR.y); c.stroke();

    // Official D-Arc extending toward bottom cushion (+y)!
    c.beginPath();
    for (let k = 0; k <= 24; k++) {
      const a = (k / 24) * Math.PI; // 0..pi -> +y (toward bottom rail)
      const pt = projectTable(Math.cos(a) * TABLE.dRadius, TABLE.baulkY + Math.sin(a) * TABLE.dRadius);
      if (k === 0) c.moveTo(pt.x, pt.y); else c.lineTo(pt.x, pt.y);
    }
    c.stroke();

    // Tiny white spot dots for Blue, Pink, Black, Brown, Green, Yellow
    c.fillStyle = 'rgba(255, 255, 255, 0.45)';
    for (const cname of CLEARANCE_ORDER) {
      const sp = COLOR_DEFS[cname].spot;
      const pt = projectTable(sp.x, sp.y);
      c.beginPath(); c.arc(pt.x, pt.y, 1.8, 0, Math.PI * 2); c.fill();
    }

    // 6. 6 Gleaming Brass Pocket Plates & Recessed Dark Leather Pockets!
    const ellY = 0.96 - 0.18 * f3d;
    for (const pk of POCKETS) {
      const pp = projectTable(pk.x, pk.y);
      const pr = pp.scale * pk.r * 0.96;
      // Outer antique brass surround
      c.fillStyle = th.brass;
      c.beginPath();
      c.ellipse(pp.x, pp.y, pr * 1.24, pr * 1.24 * ellY, 0, 0, Math.PI * 2);
      c.fill();
      // Deep dark pocket hole
      c.fillStyle = '#050709';
      c.beginPath();
      c.ellipse(pp.x, pp.y, pr, pr * ellY, 0, 0, Math.PI * 2);
      c.fill();
    }
  }

  // Dynamic Real-Time Sky Window (drawn behind transparent glass cutout in room_*.webp!)
  function renderLiveRealTimeSkyWindow(now, elapsedSec) {
    const w0 = roomPt(492, 74);
    const w1 = roomPt(596, 206);
    const ww = w1.x - w0.x, wh = w1.y - w0.y;
    const hr = now.getHours() + now.getMinutes() / 60.0;

    // Select real-world time-of-day sky palette!
    let topC, botC, isNight = false, isSunset = false;
    if (hr >= 6 && hr < 9.5) {
      topC = '#1d4ed8'; botC = '#fbbf24'; // Crisp Sunrise
    } else if (hr >= 9.5 && hr < 16.5) {
      topC = '#0284c7'; botC = '#bae6fd'; // Clear Afternoon Blue
    } else if (hr >= 16.5 && hr < 19.5) {
      topC = '#312e81'; botC = '#f97316'; isSunset = true; // Golden Sunset
    } else {
      topC = '#04081a'; botC = '#172554'; isNight = true; // Starry Night
    }

    const sg = ctx.createLinearGradient(0, w0.y, 0, w1.y);
    sg.addColorStop(0, topC);
    sg.addColorStop(1, botC);
    ctx.fillStyle = sg;
    ctx.fillRect(w0.x, w0.y, ww, wh);

    ctx.save();
    ctx.beginPath();
    ctx.rect(w0.x, w0.y, ww, wh);
    ctx.clip();

    if (isNight) {
      // Twinkling stars + glowing crescent moon!
      for (let i = 0; i < 14; i++) {
        const sx = w0.x + ((i * 37) % 100) * 0.01 * ww;
        const sy = w0.y + ((i * 53) % 72) * 0.01 * wh;
        ctx.fillStyle = '#e0f2fe';
        ctx.globalAlpha = 0.45 + 0.50 * Math.sin(elapsedSec * 2.1 + i * 1.7);
        ctx.fillRect(sx, sy, 1.8, 1.8);
      }
      ctx.globalAlpha = 0.95;
      const mx = w0.x + ww * 0.68, my = w0.y + wh * 0.30;
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath(); ctx.arc(mx, my, Math.max(5, ww * 0.12), 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = topC;
      ctx.beginPath(); ctx.arc(mx + ww * 0.05, my - ww * 0.03, Math.max(4.5, ww * 0.105), 0, Math.PI * 2); ctx.fill();
    } else {
      // Live Sun moving across the window arc according to actual daytime hour (6:00..19:30)!
      const dayFrac = clamp((hr - 6.0) / 13.5, 0.05, 0.95);
      const sunX = w0.x + ww * (0.14 + dayFrac * 0.72);
      const sunY = w0.y + wh * (0.72 - Math.sin(dayFrac * Math.PI) * 0.48);
      const sr = Math.max(6, ww * 0.13);
      ctx.fillStyle = isSunset ? 'rgba(251, 146, 60, 0.38)' : 'rgba(254, 240, 138, 0.34)';
      ctx.beginPath(); ctx.arc(sunX, sunY, sr * 1.8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = isSunset ? '#fed7aa' : '#fef08a';
      ctx.beginPath(); ctx.arc(sunX, sunY, sr, 0, Math.PI * 2); ctx.fill();

      // Softly drifting clouds across window glass!
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      for (let ci = 0; ci < 2; ci++) {
        const cx = w0.x + (((elapsedSec * (5 + ci * 3) + ci * 48) % (ww + 40)) - 20);
        const cy = w0.y + wh * (0.34 + ci * 0.28);
        ctx.beginPath();
        ctx.ellipse(cx, cy, ww * 0.24, wh * 0.07, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // Live Real-Time Analog Wall Clock Hands on Back-Left Club Wall!
  function renderLiveAnalogWallClock(now) {
    const c = roomPt(178, 134);
    const rad = 46 * Math.min(c.sx, c.sy);
    if (rad < 6) return;

    const ms = now.getMilliseconds();
    const sec = now.getSeconds() + ms / 1000.0;
    const min = now.getMinutes() + sec / 60.0;
    const hr  = (now.getHours() % 12) + min / 60.0;

    const aHr  = (hr  / 12) * Math.PI * 2 - Math.PI * 0.5;
    const aMin = (min / 60) * Math.PI * 2 - Math.PI * 0.5;
    const aSec = (sec / 60) * Math.PI * 2 - Math.PI * 0.5;

    ctx.save();
    ctx.lineCap = 'round';
    // Subtle hand shadows on ivory dial
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.lineWidth = Math.max(1.8, rad * 0.09);
    ctx.beginPath(); ctx.moveTo(c.x + 1, c.y + 1.5); ctx.lineTo(c.x + 1 + Math.cos(aHr) * rad * 0.54, c.y + 1.5 + Math.sin(aHr) * rad * 0.54); ctx.stroke();
    ctx.lineWidth = Math.max(1.4, rad * 0.065);
    ctx.beginPath(); ctx.moveTo(c.x + 1, c.y + 1.5); ctx.lineTo(c.x + 1 + Math.cos(aMin) * rad * 0.78, c.y + 1.5 + Math.sin(aMin) * rad * 0.78); ctx.stroke();

    // Hour Hand (Classic dark blued-steel club hand)
    ctx.strokeStyle = '#181410';
    ctx.lineWidth = Math.max(1.8, rad * 0.095);
    ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(c.x + Math.cos(aHr) * rad * 0.54, c.y + Math.sin(aHr) * rad * 0.54); ctx.stroke();

    // Minute Hand
    ctx.lineWidth = Math.max(1.4, rad * 0.065);
    ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(c.x + Math.cos(aMin) * rad * 0.78, c.y + Math.sin(aMin) * rad * 0.78); ctx.stroke();

    // Smooth Sweeping Crimson Second Hand + Counterweight!
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = Math.max(1.0, rad * 0.036);
    ctx.beginPath();
    ctx.moveTo(c.x - Math.cos(aSec) * rad * 0.18, c.y - Math.sin(aSec) * rad * 0.18);
    ctx.lineTo(c.x + Math.cos(aSec) * rad * 0.84, c.y + Math.sin(aSec) * rad * 0.84);
    ctx.stroke();

    // Brass Center Pin Cap
    ctx.fillStyle = '#e8be64';
    ctx.beginPath(); ctx.arc(c.x, c.y, Math.max(2, rad * 0.09), 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // Live Score & Current Break painted right onto the Wall-Mounted Mahogany Club Scoreboard!
  function renderLiveWallScoreboard(th) {
    const sb = roomPt(360, 152);
    const fsBig = Math.max(11, Math.round(24 * sb.sx));
    const fsSm  = Math.max(8,  Math.round(13 * sb.sx));
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 ${fsBig}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
    ctx.fillStyle = '#fbe2a4';
    ctx.fillText(`${state.scores[0]}  :  ${state.scores[1]}`, sb.x, sb.y);

    ctx.font = `800 ${fsSm}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
    ctx.fillStyle = th.boardAccent;
    const subTxt = state.curBreak > 0
      ? `BREAK ${state.curBreak}`
      : (state.targetMode === 'red' ? 'ON RED' : (state.targetMode === 'color' ? 'ON COLOR' : 'CLEARANCE'));
    ctx.fillText(subTxt, sb.x, sb.y + fsBig * 0.92);
    ctx.restore();
  }

  function renderAimGuide() {
    if (!state.showGuide || state.phase !== 'aim' || state.frameOver) return;
    if (state.mode === 'ai' && state.activePlayer === 1) return;

    const cue = getCueBall();
    if (!cue || cue.potted) return;

    const dx = Math.cos(state.aimAngle), dy = Math.sin(state.aimAngle);
    let bestT = 4.0;
    let hitBall = null;

    // Raycast cue ball sphere against cushions
    const maxW = TABLE.halfW - TABLE.ballR, maxH = TABLE.halfH - TABLE.ballR;
    if (dx > 1e-4) bestT = Math.min(bestT, (maxW - cue.x) / dx);
    else if (dx < -1e-4) bestT = Math.min(bestT, (-maxW - cue.x) / dx);
    if (dy > 1e-4) bestT = Math.min(bestT, (maxH - cue.y) / dy);
    else if (dy < -1e-4) bestT = Math.min(bestT, (-maxH - cue.y) / dy);

    // Raycast cue ball sphere against all standing object balls!
    const radSum = TABLE.ballR * 2.0;
    const radSum2 = radSum * radSum;
    for (const b of state.balls) {
      if (b.potted || b.id === cue.id) continue;
      const fx = b.x - cue.x, fy = b.y - cue.y;
      const proj = fx * dx + fy * dy;
      if (proj <= 0) continue;
      const d2 = fx * fx + fy * fy - proj * proj;
      if (d2 >= radSum2) continue;
      const tHit = proj - Math.sqrt(radSum2 - d2);
      if (tHit > 0.001 && tHit < bestT) {
        bestT = tHit;
        hitBall = b;
      }
    }

    const gx = cue.x + dx * bestT;
    const gy = cue.y + dy * bestT;
    const pCue = projectTable(cue.x, cue.y);
    const pGhost = projectTable(gx, gy);
    const ellY = 0.96 - 0.18 * state.view3dFactor;

    ctx.save();
    ctx.strokeStyle = 'rgba(255, 252, 232, 0.72)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(pCue.x, pCue.y);
    ctx.lineTo(pGhost.x, pGhost.y);
    ctx.stroke();
    ctx.setLineDash([]);

    // Ghost ball ring at exact impact point!
    const legalTypes = new Set(getLegalTargetBalls().map(b => b.type));
    const isLegalHit = !hitBall || legalTypes.has(hitBall.type);
    const gr = pGhost.scale * TABLE.ballR * 0.96;
    ctx.strokeStyle = isLegalHit ? 'rgba(251, 226, 164, 0.88)' : 'rgba(248, 113, 113, 0.90)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(pGhost.x, pGhost.y, gr, gr * ellY, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Object ball post-impact deflection vector!
    if (hitBall) {
      const nx = (hitBall.x - gx) / radSum;
      const ny = (hitBall.y - gy) / radSum;
      const pObj = projectTable(hitBall.x, hitBall.y);
      const pDir = projectTable(hitBall.x + nx * 0.42, hitBall.y + ny * 0.42);
      ctx.strokeStyle = isLegalHit ? '#34d399' : '#f87171';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(pObj.x, pObj.y);
      ctx.lineTo(pDir.x, pDir.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  function renderCueStick() {
    if (state.frameOver || (state.phase !== 'aim' && state.phase !== 'ai_aim' && state.phase !== 'strike_anim')) return;
    if (!spriteReady('cue_stick')) return;

    const cue = getCueBall();
    if (!cue || cue.potted) return;

    const pCue = projectTable(cue.x, cue.y);
    // Compute screen-space angle along the perspective table!
    const pAhead = projectTable(cue.x + Math.cos(state.aimAngle) * 0.16, cue.y + Math.sin(state.aimAngle) * 0.16);
    const screenAng = Math.atan2(pAhead.y - pCue.y, pAhead.x - pCue.x);

    // Pullback distance behind cue ball (snaps forward crisply during strike_anim!)
    const pullFactor = state.phase === 'strike_anim'
      ? Math.max(0, state.pendingShot.power * (1.0 - state.strikeProg * 1.15))
      : state.pullPower;
    const tipGap = pCue.scale * TABLE.ballR * 1.38 + pullFactor * Math.min(CW, CH) * 0.16;
    const stickLen = Math.min(CW * 0.72, 260);
    const stickH = Math.max(10, stickLen * (40 / 640));

    ctx.save();
    ctx.translate(pCue.x, pCue.y);
    // Rotate so cue extends BEHIND the cue ball (opposite to screenAng) while tip points right at cue ball!
    ctx.rotate(screenAng + Math.PI);
    // Soft shadow under cue stick
    ctx.fillStyle = 'rgba(0, 0, 0, 0.30)';
    ctx.fillRect(tipGap + 2, 4, stickLen * 0.85, stickH * 0.45);
    ctx.drawImage(SPRITES.cue_stick, tipGap, -stickH * 0.5, stickLen, stickH);
    ctx.restore();
  }

  function renderScene(dt, elapsedSec) {
    const target3d = state.view3d ? 1.0 : 0.0;
    if (Math.abs(target3d - state.view3dFactor) > 0.002) {
      state.view3dFactor += (target3d - state.view3dFactor) * (1 - Math.exp(-dt * 10.5));
      if (Math.abs(target3d - state.view3dFactor) <= 0.002) state.view3dFactor = target3d;
      staticDirty = true;
    }
    if (staticDirty) rebuildStaticTable();

    ctx.clearRect(0, 0, CW, CH);

    const th = THEMES[state.theme] || THEMES.classic;
    const now = new Date();

    // 1. LIVING 3D CLUB ROOM BACKDROP (with real-time sky behind window, live analog clock & live wall scoreboard!)
    if (state.view3dFactor > 0.05) {
      ctx.save();
      ctx.globalAlpha = clamp(state.view3dFactor, 0, 1);
      renderLiveRealTimeSkyWindow(now, elapsedSec);
      if (spriteReady(th.roomKey)) {
        ctx.drawImage(SPRITES[th.roomKey], roomBox.x, roomBox.y, roomBox.w, roomBox.h);
      }
      renderLiveAnalogWallClock(now);
      renderLiveWallScoreboard(th);
      ctx.restore();
    } else {
      ctx.fillStyle = '#070d0a';
      ctx.fillRect(0, 0, CW, CH);
    }

    // 2. Single-Blit Cached 3D Mahogany Snooker Table & Emerald Baize!
    ctx.drawImage(staticCanvas, 0, 0, CW, CH);

    // 3. Ball-in-Hand Subtle Pulsing D-Zone Glow
    if (state.ballInHand && state.phase === 'aim' && (state.mode === 'pvp' || state.activePlayer === 0)) {
      ctx.save();
      ctx.strokeStyle = 'rgba(52, 211, 153, ' + (0.45 + 0.35 * Math.sin(elapsedSec * 4.2)).toFixed(2) + ')';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (let k = 0; k <= 24; k++) {
        const a = (k / 24) * Math.PI;
        const pt = projectTable(Math.cos(a) * TABLE.dRadius, TABLE.baulkY + Math.sin(a) * TABLE.dRadius);
        if (k === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }

    // 4. Interactive Ghost-Ball Aiming & Deflection Guide
    renderAimGuide();

    // 5. Depth-Sorted 176-Frame True-3D Raytraced Snooker Balls (Back Y -> Front Y!)
    const activeBalls = state.balls.filter(b => !b.potted);
    activeBalls.sort((a, b) => a.y - b.y);
    const ellY = 0.96 - 0.16 * state.view3dFactor;

    for (let i = 0; i < activeBalls.length; i++) {
      const b = activeBalls[i];
      const pp = projectTable(b.x, b.y);
      const sz = pp.scale * TABLE.ballR * 2.18;

      // Ground contact shadow on baize
      ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
      ctx.beginPath();
      ctx.ellipse(pp.x + 1.5, pp.y + sz * 0.14, sz * 0.44, sz * 0.34 * ellY, 0, 0, Math.PI * 2);
      ctx.fill();

      if (b.type === 'cue' && spriteReady('cue_atlas')) {
        const normP = ((b.pitch % Math.PI) + Math.PI) % Math.PI;
        const normY = ((b.yaw   % Math.PI) + Math.PI) % Math.PI;
        const row = Math.floor((normP / Math.PI) * CUE_ATLAS.rows) % CUE_ATLAS.rows;
        const col = Math.floor((normY / Math.PI) * CUE_ATLAS.cols) % CUE_ATLAS.cols;
        ctx.drawImage(
          SPRITES.cue_atlas,
          col * CUE_ATLAS.cell, row * CUE_ATLAS.cell, CUE_ATLAS.cell, CUE_ATLAS.cell,
          pp.x - sz * 0.5, pp.y - sz * 0.54, sz, sz
        );
      } else if (b.type !== 'cue' && spriteReady('balls_atlas')) {
        const col = Math.floor(b.rollFrame) % BALL_ATLAS.cols;
        ctx.drawImage(
          SPRITES.balls_atlas,
          col * BALL_ATLAS.cell, b.row * BALL_ATLAS.cell, BALL_ATLAS.cell, BALL_ATLAS.cell,
          pp.x - sz * 0.5, pp.y - sz * 0.54, sz, sz
        );
      }
    }

    // 6. 3D Hand-Spliced Ash & Ebony Cue Stick
    renderCueStick();

    // 7. Impact & Pocket Sparks
    for (let i = 0; i < state.particles.length; i++) {
      const sp = state.particles[i];
      const pp = projectTable(sp.x, sp.y);
      const a = 1 - sp.age / sp.maxAge;
      ctx.fillStyle = sp.col;
      ctx.globalAlpha = a;
      ctx.beginPath();
      ctx.arc(pp.x, pp.y, Math.max(1.5, 3.2 * a), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 8. Gently Swaying Overhead Brass & Emerald Glass Pendant Lamps + Floating Warm Dust Motes (3D Room Mode!)
    if (state.view3dFactor > 0.15 && spriteReady('lamps')) {
      const swayX = Math.sin(elapsedSec * 0.72) * 3.8 * state.view3dFactor;
      const swayRot = Math.sin(elapsedSec * 0.72) * 0.012 * state.view3dFactor;
      const lW = CW * 0.56;
      const lH = lW * (130 / 520);
      ctx.save();
      ctx.globalAlpha = clamp(state.view3dFactor, 0, 1);
      ctx.translate(CW * 0.5 + swayX, 0);
      ctx.rotate(swayRot);
      ctx.drawImage(SPRITES.lamps, -lW * 0.5, -2, lW, lH);
      ctx.restore();

      // Subtle floating golden dust motes in the warm lamp light
      ctx.fillStyle = '#fef3c7';
      for (const m of state.motes) {
        ctx.globalAlpha = (0.14 + 0.18 * Math.sin(m.phase)) * state.view3dFactor;
        ctx.beginPath();
        ctx.arc(m.x * CW, m.y * CH * 0.55, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }

  // --------------------------------------------------------------------------
  // 12. PRECISION AIMING, BALL-IN-HAND, POWER RAIL & SPIN PAD CONTROLS
  // --------------------------------------------------------------------------
  function isHumanTurn() {
    if (state.frameOver || state.phase !== 'aim') return false;
    return state.mode === 'pvp' || state.activePlayer === 0;
  }

  let aimPtrId = null;
  let draggingCueBall = false;
  let lastPtrScreen = { x: 0, y: 0 };

  canvas.addEventListener('pointerdown', (e) => {
    sound.unlock();
    refreshCanvasRect();
    dom.spinPopover.classList.add('hidden');
    syncSpinUI();
    if (!isHumanTurn()) return;

    const sx = e.clientX - cachedRect.left;
    const sy = e.clientY - cachedRect.top;
    const tb = screenToTable(sx, sy);
    const cue = getCueBall();

    canvas.setPointerCapture(e.pointerId);
    aimPtrId = e.pointerId;
    lastPtrScreen = { x: sx, y: sy };

    // If Ball-in-Hand and user touches near cue ball -> drag cue ball inside the baulk D!
    if (state.ballInHand && Math.hypot(tb.x - cue.x, tb.y - cue.y) < TABLE.ballR * 3.8) {
      draggingCueBall = true;
      return;
    }
    draggingCueBall = false;
    if (!state.fineAim) {
      state.aimAngle = Math.atan2(tb.y - cue.y, tb.x - cue.x);
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId !== aimPtrId || !isHumanTurn()) return;
    const sx = e.clientX - cachedRect.left;
    const sy = e.clientY - cachedRect.top;
    const cue = getCueBall();

    if (draggingCueBall) {
      const tb = screenToTable(sx, sy);
      // Constrain cue ball strictly inside the official baulk "D" semicircle!
      let dx = tb.x;
      let dy = Math.max(0, tb.y - TABLE.baulkY);
      const d = Math.hypot(dx, dy);
      if (d > TABLE.dRadius - TABLE.ballR * 0.5) {
        const sc = (TABLE.dRadius - TABLE.ballR * 0.5) / d;
        dx *= sc; dy *= sc;
      }
      const nx = dx, ny = TABLE.baulkY + dy;
      if (isSpotFree(nx, ny, cue.id)) {
        cue.x = nx; cue.y = ny;
      }
      return;
    }

    if (state.fineAim) {
      // Micro-precision fine angular adjustment!
      const dScreenX = sx - lastPtrScreen.x;
      const dScreenY = sy - lastPtrScreen.y;
      state.aimAngle += (dScreenX * 0.0022 - dScreenY * 0.0014);
    } else {
      const tb = screenToTable(sx, sy);
      state.aimAngle = Math.atan2(tb.y - cue.y, tb.x - cue.x);
    }
    lastPtrScreen = { x: sx, y: sy };
  });

  function endAimPtr(e) {
    if (e.pointerId === aimPtrId) {
      aimPtrId = null;
      draggingCueBall = false;
    }
  }
  canvas.addEventListener('pointerup', endAimPtr);
  canvas.addEventListener('pointercancel', endAimPtr);

  // Tactile Side Power Pull-Back Bar
  let powerPtrId = null;
  function computePowerFromPointer(clientY) {
    const r = dom.powerTrack.getBoundingClientRect();
    return clamp((clientY - r.top) / Math.max(20, r.height), 0, 1);
  }
  dom.powerRail.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    sound.unlock();
    if (!isHumanTurn()) return;
    dom.spinPopover.classList.add('hidden');
    syncSpinUI();
    dom.powerRail.setPointerCapture(e.pointerId);
    powerPtrId = e.pointerId;
    state.pullPower = computePowerFromPointer(e.clientY);
    updatePowerBarUI(state.pullPower);
  });
  dom.powerRail.addEventListener('pointermove', (e) => {
    if (e.pointerId !== powerPtrId) return;
    state.pullPower = computePowerFromPointer(e.clientY);
    updatePowerBarUI(state.pullPower);
  });
  function releasePowerPtr(e) {
    if (e.pointerId !== powerPtrId) return;
    powerPtrId = null;
    const p = state.pullPower;
    if (p >= 0.07 && isHumanTurn()) {
      executeCueStrike(state.aimAngle, p, state.spinX, state.spinY);
    } else {
      state.pullPower = 0;
      updatePowerBarUI(0);
    }
  }
  dom.powerRail.addEventListener('pointerup', releasePowerPtr);
  dom.powerRail.addEventListener('pointercancel', releasePowerPtr);

  // Cue-Ball Spin / English Pad
  let spinPtrId = null;
  function setSpinFromPointer(e) {
    const r = dom.spinPad.getBoundingClientRect();
    let nx = ((e.clientX - r.left) / r.width - 0.5) * 2.2;
    let ny = -((e.clientY - r.top) / r.height - 0.5) * 2.2;
    const len = Math.hypot(nx, ny);
    if (len > 1) { nx /= len; ny /= len; }
    state.spinX = clamp(nx, -1, 1);
    state.spinY = clamp(ny, -1, 1);
    syncSpinUI();
  }
  dom.spinPad.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    dom.spinPad.setPointerCapture(e.pointerId);
    spinPtrId = e.pointerId;
    setSpinFromPointer(e);
  });
  dom.spinPad.addEventListener('pointermove', (e) => {
    if (e.pointerId === spinPtrId) setSpinFromPointer(e);
  });
  dom.spinPad.addEventListener('pointerup', () => { spinPtrId = null; });
  dom.btnSpinReset.addEventListener('click', () => {
    sound.playPop();
    state.spinX = 0; state.spinY = 0;
    syncSpinUI();
  });

  // Top & Bottom Dock Controls
  dom.btnView3d.addEventListener('click', () => {
    sound.playPop();
    state.view3d = !state.view3d;
    syncUI();
  });

  dom.btnTheme.addEventListener('click', () => {
    sound.playPop();
    state.theme = THEME_KEYS[(THEME_KEYS.indexOf(state.theme) + 1) % THEME_KEYS.length];
    staticDirty = true;
    syncModalChoices();
    syncUI();
    showToast(`חדר: ${THEMES[state.theme].name}`, '', 1050);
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

  dom.btnSpin.addEventListener('click', () => {
    sound.playPop();
    dom.spinPopover.classList.toggle('hidden');
    syncSpinUI();
  });

  dom.btnFineAim.addEventListener('click', () => {
    sound.playPop();
    state.fineAim = !state.fineAim;
    syncUI();
    showToast(state.fineAim ? 'מצב דיוק עדין מופעל' : 'כיוון רגיל', '', 950);
  });

  dom.btnGuide.addEventListener('click', () => {
    sound.playPop();
    state.showGuide = !state.showGuide;
    syncUI();
  });

  dom.btnRestart.addEventListener('click', () => {
    sound.unlock();
    startNewFrame();
  });

  // Setup Modal Selections
  let pendingMode = state.mode, pendingDiff = state.diff, pendingReds = state.rackReds, pendingTheme = state.theme;
  function syncModalChoices() {
    pendingMode = state.mode; pendingDiff = state.diff; pendingReds = state.rackReds; pendingTheme = state.theme;
    dom.modeChoices.querySelectorAll('.choice-card').forEach(b => b.classList.toggle('selected', b.dataset.mode === pendingMode));
    dom.diffChoices.querySelectorAll('.choice-card').forEach(b => b.classList.toggle('selected', b.dataset.diff === pendingDiff));
    dom.rackChoices.querySelectorAll('.choice-card').forEach(b => b.classList.toggle('selected', Number(b.dataset.reds) === pendingReds));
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
  dom.rackChoices.addEventListener('click', (e) => {
    const b = e.target.closest('.choice-card');
    if (!b) return;
    pendingReds = Number(b.dataset.reds);
    dom.rackChoices.querySelectorAll('.choice-card').forEach(el => el.classList.toggle('selected', el === b));
  });
  dom.themeChoices.addEventListener('click', (e) => {
    const b = e.target.closest('.choice-card');
    if (!b) return;
    pendingTheme = b.dataset.theme;
    dom.themeChoices.querySelectorAll('.choice-card').forEach(el => el.classList.toggle('selected', el === b));
  });

  dom.btnPlayNow.addEventListener('click', () => {
    sound.unlock();
    state.mode = pendingMode; state.diff = pendingDiff; state.rackReds = pendingReds; state.theme = pendingTheme;
    staticDirty = true;
    dom.setupModal.classList.add('hidden');
    startNewFrame();
  });
  dom.btnRematch.addEventListener('click', () => { sound.unlock(); startNewFrame(); });
  dom.btnEndMenu.addEventListener('click', () => {
    dom.endModal.classList.add('hidden');
    syncStatsModal(); syncModalChoices();
    dom.setupModal.classList.remove('hidden');
  });

  // --------------------------------------------------------------------------
  // 13. BOOT & LOCKED 60/120 FPS LOOP
  // --------------------------------------------------------------------------
  syncStatsModal();
  syncModalChoices();
  startNewFrame();

  let lastTs = performance.now();
  const bootTs = lastTs;
  function loop(ts) {
    const dt = Math.min(0.04, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    stepPhysics(dt);
    renderScene(dt, (ts - bootTs) / 1000);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
