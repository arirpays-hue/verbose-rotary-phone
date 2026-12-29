/* ============================================================================
 * OmniBeat Royal Sling Puck 3D — Photorealistic 3D Sprite Tabletop Arena
 * 8-Substep Continuous 60 FPS Elastic Physics + Carved Bridge Gate Occlusion
 * 4 Dedicated AI Engines (Novice / Tactical / Master / Grandmaster) + 2P Touch
 * Real Streamed External & Offline Wood/Rubber/Billiard Audio (sounds.json)
 * ============================================================================ */
(() => {
  'use strict';

  // --------------------------------------------------------------------------
  // 1. LOGICAL TABLETOP DIMENSIONS & 3 PREMIUM WOOD THEMES
  // --------------------------------------------------------------------------
  const BOARD = {
    halfW: 1.0,
    halfH: 1.56,
    puckR: 0.118,
    slotHalfW: 0.258,        // Center gate opening (2.18x puck diameter!)
    divHalfThick: 0.056,     // Carved wooden center divider wall thickness
    bandY: 1.12,             // Rest Y position of top (-bandY) and bottom (+bandY) elastic bands
    maxPullY: 1.44           // Max back-stretch limit inside back wall
  };

  const THEMES = {
    oak: {
      name: 'אלון מלכותי',
      shortName: 'אלון',
      woodKey: 'wood_oak',
      frameOuter: '#4a2b17',
      frameTop: '#6b3f22',
      frameApron: '#361d0f',
      frameTrim: '#f0ca72',
      divBody: '#522f18',
      divTop: '#7a4928',
      divArch: '#8f5832',
      lineColor: 'rgba(255, 240, 200, 0.24)',
      bandP1: '#f59e0b',
      bandP1Core: '#fef3c7',
      bandP2: '#38bdf8',
      bandP2Core: '#e0f2fe',
      slotGlow: 'rgba(240, 202, 114, 0.28)'
    },
    walnut: {
      name: 'אגוז קלאסי',
      shortName: 'אגוז',
      woodKey: 'wood_walnut',
      frameOuter: '#27140c',
      frameTop: '#3e2214',
      frameApron: '#1b0d07',
      frameTrim: '#e5be72',
      divBody: '#2b160c',
      divTop: '#4c2a19',
      divArch: '#5e3520',
      lineColor: 'rgba(240, 202, 114, 0.22)',
      bandP1: '#fb7185',
      bandP1Core: '#ffe4e6',
      bandP2: '#38e8ff',
      bandP2Core: '#ecfeff',
      slotGlow: 'rgba(229, 190, 114, 0.26)'
    },
    ebony: {
      name: 'הובנה וניאון',
      shortName: 'הובנה',
      woodKey: 'wood_ebony',
      frameOuter: '#0c111d',
      frameTop: '#162033',
      frameApron: '#070a12',
      frameTrim: '#38e8ff',
      divBody: '#0f172a',
      divTop: '#1e293b',
      divArch: '#27354d',
      lineColor: 'rgba(56, 232, 255, 0.22)',
      bandP1: '#f43f5e',
      bandP1Core: '#fecdd3',
      bandP2: '#38e8ff',
      bandP2Core: '#cffafe',
      slotGlow: 'rgba(56, 232, 255, 0.34)'
    }
  };
  const THEME_KEYS = ['oak', 'walnut', 'ebony'];

  // --------------------------------------------------------------------------
  // 2. DOM REFERENCES
  // --------------------------------------------------------------------------
  const canvas = document.getElementById('slingCanvas');
  const ctx = canvas.getContext('2d');
  const dom = {
    boardStage: document.getElementById('boardStage'),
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
    p2RoundPips: document.getElementById('p2RoundPips'),
    p2Pucks: document.getElementById('p2Pucks'),
    botPlayerCard: document.getElementById('botPlayerCard'),
    botPlayerName: document.getElementById('botPlayerName'),
    shotCountBadge: document.getElementById('shotCountBadge'),
    botPlayerStatus: document.getElementById('botPlayerStatus'),
    p1RoundPips: document.getElementById('p1RoundPips'),
    p1Pucks: document.getElementById('p1Pucks'),
    evalP1Fill: document.getElementById('evalP1Fill'),
    evalLabel: document.getElementById('evalLabel'),
    historyRibbon: document.getElementById('historyRibbon'),
    btnPause: document.getElementById('btnPause'),
    pauseIcoWrap: document.getElementById('pauseIcoWrap'),
    pauseLbl: document.getElementById('pauseLbl'),
    btnAimLine: document.getElementById('btnAimLine'),
    btnTurbo: document.getElementById('btnTurbo'),
    turboLbl: document.getElementById('turboLbl'),
    btnRestart: document.getElementById('btnRestart'),
    setupModal: document.getElementById('setupModal'),
    btnCloseSetup: document.getElementById('btnCloseSetup'),
    modeChoices: document.getElementById('modeChoices'),
    aiDiffSection: document.getElementById('aiDiffSection'),
    diffChoices: document.getElementById('diffChoices'),
    themeChoices: document.getElementById('themeChoices'),
    roundsChoices: document.getElementById('roundsChoices'),
    statWins: document.getElementById('statWins'),
    statBestTime: document.getElementById('statBestTime'),
    statSwishes: document.getElementById('statSwishes'),
    btnPlayNow: document.getElementById('btnPlayNow'),
    endModal: document.getElementById('endModal'),
    endTitle: document.getElementById('endTitle'),
    endSub: document.getElementById('endSub'),
    endP1Num: document.getElementById('endP1Num'),
    endP2Num: document.getElementById('endP2Num'),
    endP1Lbl: document.getElementById('endP1Lbl'),
    endP2Lbl: document.getElementById('endP2Lbl'),
    endTimeVal: document.getElementById('endTimeVal'),
    endShotsVal: document.getElementById('endShotsVal'),
    endSwishVal: document.getElementById('endSwishVal'),
    btnRematch: document.getElementById('btnRematch'),
    btnEndMenu: document.getElementById('btnEndMenu')
  };

  // --------------------------------------------------------------------------
  // 3. 3D SPRITE LOADER
  // --------------------------------------------------------------------------
  const SPRITES = {};
  const SPRITE_LIST = [
    ['puck_p1', 'sprites/puck_p1_3d.png'],
    ['puck_p2', 'sprites/puck_p2_3d.png'],
    ['wood_oak', 'sprites/wood_oak.png'],
    ['wood_walnut', 'sprites/wood_walnut.png'],
    ['wood_ebony', 'sprites/wood_ebony.png'],
    ['brass_peg', 'sprites/brass_peg.png'],
    ['omnibeat_icon', 'sprites/omnibeat_icon.png']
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
  // 4. REAL STREAMED EXTERNAL + OFFLINE WOOD/RUBBER/BILLIARD AUDIO ENGINE
  // --------------------------------------------------------------------------
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.manifest = null;
      this.buffers = {};
      this.htmlFallback = {};
      this.loadingStarted = false;
      this.lastClackAt = 0;
      this.lastWallAt = 0;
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
            const maxDur = cfg.maxDur || Math.min(1.6, buf.duration);
            this.buffers[key] = {
              buffer: buf,
              offset,
              dur: Math.min(maxDur, Math.max(0.05, buf.duration - offset)),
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
          src.playbackRate.setValueAtTime(Math.max(0.65, Math.min(1.85, rate)), t);
          const g = this.ctx.createGain();
          const finalVol = Math.min(1.25, Math.max(0.05, vol * entry.gain));
          const playDur = entry.dur / Math.max(0.65, rate);
          g.gain.setValueAtTime(finalVol, t);
          if (playDur > 0.035) {
            g.gain.setValueAtTime(finalVol, t + Math.max(0.01, playDur - 0.022));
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
          a.volume = Math.min(1, Math.max(0.05, vol * 0.8));
          a.playbackRate = Math.max(0.75, Math.min(1.4, rate));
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
    playElasticSnap(power = 0.8, panX = 0) {
      if (this.muted) return;
      this.unlock();
      this.vibrate(Math.round(12 + power * 14));
      if (!this.playSample('sling_snap', 0.65 + power * 0.38, 0.90 + power * 0.32, panX)) {
        this.playSynthTwang(150 + power * 90, 0.14, 0.25);
      }
    }
    playBandStretch(panX = 0) {
      if (this.muted) return;
      this.unlock();
      this.playSample('band_stretch', 0.35, 1.05, panX);
    }
    playPuckClack(intensity = 0.7, panX = 0) {
      if (this.muted) return;
      const now = performance.now();
      if (now - this.lastClackAt < 38) return;
      this.lastClackAt = now;
      this.unlock();
      if (intensity > 0.55) this.vibrate(10);
      if (!this.playSample('puck_clack', 0.32 + intensity * 0.68, 0.92 + Math.random() * 0.22, panX)) {
        this.playSynthTwang(520, 0.06, 0.22 * intensity);
      }
    }
    playWallHit(intensity = 0.6, isGate = false, panX = 0) {
      if (this.muted) return;
      const now = performance.now();
      if (now - this.lastWallAt < 42) return;
      this.lastWallAt = now;
      this.unlock();
      const key = isGate ? 'gate_hit' : 'wall_hit';
      if (!this.playSample(key, 0.28 + intensity * 0.68, 0.92 + Math.random() * 0.18, panX)) {
        this.playSynthTwang(260, 0.07, 0.18 * intensity);
      }
    }
    playSlotPass(byPlayer = true) {
      if (this.muted) return;
      this.unlock();
      if (byPlayer) this.vibrate(18);
      this.playSample('slot_pass', 0.78, byPlayer ? 1.15 : 0.88, 0);
    }
    playRoundWin(playerWon) {
      if (this.muted) return;
      this.unlock();
      this.vibrate(playerWon ? 40 : 24);
      this.playSample('round_win', 0.88, playerWon ? 1.05 : 0.82, 0);
    }
    playMatchEnd(playerWon) {
      if (this.muted) return;
      this.unlock();
      this.vibrate(playerWon ? 55 : 28);
      if (playerWon) {
        this.playSample('round_win', 0.92, 1.08, 0);
        setTimeout(() => this.playSample('cheer', 0.62, 1.0, 0), 260);
      } else {
        this.playSample('wall_hit', 0.85, 0.75, 0);
      }
    }
    playUiClick() {
      if (this.muted) return;
      this.unlock();
      this.playSample('ui_click', 0.55, 1.05, 0);
    }
    playSynthTwang(freq, dur, vol) {
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(freq, t);
      o.frequency.exponentialRampToValueAtTime(freq * 0.45, t + dur);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur + 0.01);
      o.connect(g); g.connect(this.ctx.destination);
      o.start(t); o.stop(t + dur + 0.02);
    }
  }
  const sound = new SoundEngine();

  // --------------------------------------------------------------------------
  // 5. SHARED ELASTIC LAUNCH MATH & RAYCAST HELPERS (USED BY PLAYER + ALL 4 AI!)
  // --------------------------------------------------------------------------
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function rand(a, b) { return a + Math.random() * (b - a); }

  // Exact slingshot velocity for a puck pulled back behind the elastic band on either side!
  // side = +1 (bottom P1, fires UP -y) | side = -1 (top P2/AI, fires DOWN +y)
  function computeSlingVelocity(px, py, side, turboMult = 1.0) {
    const restY = side * BOARD.bandY;
    const pullDepth = Math.max(0, side * py - (BOARD.bandY - 0.04));
    const stretchFrac = clamp(pullDepth / (BOARD.maxPullY - BOARD.bandY + 0.04), 0, 1);
    if (stretchFrac < 0.06) return { vx: 0, vy: 0, power: 0, speed: 0 };

    // Realistic braided rubber-band force:
    // Pull depth controls launch power; horizontal offset steers smoothly across the slot & bank angles!
    const dirX = -px * 0.86;
    const dirY = -side * (pullDepth + 0.24) * 2.55;
    const len = Math.hypot(dirX, dirY) || 1;
    const speed = (2.8 + stretchFrac * 5.65) * turboMult;
    return {
      vx: (dirX / len) * speed,
      vy: (dirY / len) * speed,
      power: stretchFrac,
      speed
    };
  }

  // Inverse solver for AI: given desired launch angle/target (tx, ty) from a chosen pullY,
  // find the exact pullX on the top band so computeSlingVelocity() aims dead-on at (tx, ty)!
  function solveTopPullForTarget(targetX, targetY, pullY) {
    const pullDepth = Math.max(0.08, Math.abs(pullY) - (BOARD.bandY - 0.04));
    const dirY = (pullDepth + 0.24) * 2.55; // positive downward (+y)
    // We want ray from (px, pullY) with direction (-0.86*px, dirY) to pass through (targetX, targetY):
    // targetX = px + (-0.86*px) * ((targetY - pullY) / dirY)
    // targetX = px * (1 - 0.86 * (targetY - pullY) / dirY)
    const dtY = (targetY - pullY) / dirY;
    const denom = 1.0 - 0.86 * dtY;
    let px = Math.abs(denom) > 0.08 ? (targetX / denom) : (-targetX * 0.5);
    return clamp(px, -BOARD.halfW + BOARD.puckR + 0.06, BOARD.halfW - BOARD.puckR - 0.06);
  }

  // Check if direct corridor from (sx, sy) to (tx, ty) is unobstructed by other pucks
  function countBlockersOnSegment(pucks, skipId, sx, sy, tx, ty) {
    const dx = tx - sx, dy = ty - sy;
    const len2 = dx * dx + dy * dy + 1e-6;
    let blockers = 0;
    const clearR = BOARD.puckR * 2.05;
    for (const p of pucks) {
      if (p.id === skipId) continue;
      const t = clamp(((p.x - sx) * dx + (p.y - sy) * dy) / len2, 0.04, 0.96);
      const cx = sx + dx * t;
      const cy = sy + dy * t;
      if (Math.hypot(p.x - cx, p.y - cy) < clearR) blockers++;
    }
    return blockers;
  }

  // --------------------------------------------------------------------------
  // 6. FOUR COMPLETELY SEPARATE DEDICATED AI ENGINE CLASSES (Top Half, y < 0)
  //    Each engine decides WHICH puck to grab, WHERE to pull it on the elastic band,
  //    how long to aim/stretch (visually stretching the top band!), and when to SNAP!
  // --------------------------------------------------------------------------
  function getTopPucks(pucks) {
    return pucks.filter(p => p.y < -0.02 && !p.grabbedBy);
  }

  // ENGINE 1: NOVICE AI (ELO 850) — Slow Casual Rhythm, Naive Pick, Slight Aim Drift
  class NoviceSlingAI {
    constructor() {
      this.id = 'novice';
      this.name = 'AI מתחיל';
      this.elo = 'ELO 850';
      this.scoreMult = 1.0;
      this.thinkCooldown = 1.1;
      this.statusText = 'בוחר דיסקית...';
    }
    reset() { this.thinkCooldown = 0.85; this.statusText = 'מתכונן לסיבוב'; }
    chooseShot(pucks, turboMult) {
      const cands = getTopPucks(pucks);
      if (cands.length === 0) return null;
      // Pick closest puck to back band naively
      cands.sort((a, b) => a.y - b.y);
      const pk = cands[0];
      const pullY = -rand(1.24, 1.35);
      // Slight human-like aim error (±0.22 around slot center)
      const aimX = rand(-0.22, 0.22);
      const pullX = solveTopPullForTarget(aimX, 0.0, pullY);
      this.statusText = 'מותח גומייה...';
      return {
        puck: pk,
        pullX,
        pullY,
        dragDur: rand(0.46, 0.62) / turboMult,
        holdDur: rand(0.24, 0.38) / turboMult,
        nextWait: rand(0.68, 1.05) / turboMult,
        shotNote: 'ירייה רגועה'
      };
    }
  }

  // ENGINE 2: TACTICAL AI (ELO 1450) — Clear-Lane Selector + Slot Jam Breaker
  class TacticalSlingAI {
    constructor() {
      this.id = 'tactical';
      this.name = 'AI טקטיקן';
      this.elo = 'ELO 1450';
      this.scoreMult = 1.4;
      this.thinkCooldown = 0.7;
      this.statusText = 'סורק את הלוח';
    }
    reset() { this.thinkCooldown = 0.55; this.statusText = 'דרוך לשיגור'; }
    chooseShot(pucks, turboMult) {
      const cands = getTopPucks(pucks);
      if (cands.length === 0) return null;

      // Prefer a puck near the band with a clean lane to center slot!
      let best = cands[0], bestScore = -999;
      for (const p of cands) {
        const blocks = countBlockersOnSegment(pucks, p.id, p.x, -1.36, 0, 0);
        const spdPen = Math.hypot(p.vx, p.vy) * 0.4;
        const sc = -blocks * 3.0 - Math.abs(p.x) * 0.6 - spdPen + (p.y < -0.75 ? 1.2 : 0);
        if (sc > bestScore) { bestScore = sc; best = p; }
      }

      // Check if another puck is sitting right in front of the slot -> fire straight into it to blast it through!
      const jamPuck = cands.find(p => p.id !== best.id && Math.abs(p.x) < 0.24 && p.y > -0.42);
      const pullY = -rand(1.32, 1.41);
      let aimX = rand(-0.08, 0.08);
      let status = 'מכוון ישר לחריץ!';
      if (jamPuck) {
        aimX = clamp(jamPuck.x * 0.7, -0.15, 0.15);
        status = 'מפוצץ פקק בחריץ!';
      }
      const pullX = solveTopPullForTarget(aimX, 0.0, pullY);
      this.statusText = status;
      return {
        puck: best,
        pullX,
        pullY,
        dragDur: rand(0.32, 0.44) / turboMult,
        holdDur: rand(0.14, 0.22) / turboMult,
        nextWait: rand(0.38, 0.60) / turboMult,
        shotNote: status
      };
    }
  }

  // ENGINE 3: MASTER AI (ELO 2050) — Raycast Sniping + 1-Wall Bank Shots Through Slot!
  class MasterSlingAI {
    constructor() {
      this.id = 'master';
      this.name = 'AI אמן';
      this.elo = 'ELO 2050';
      this.scoreMult = 2.0;
      this.thinkCooldown = 0.45;
      this.statusText = 'מנתח זווית בנק';
    }
    reset() { this.thinkCooldown = 0.36; this.statusText = 'מוכן לצליפה'; }
    chooseShot(pucks, turboMult) {
      const cands = getTopPucks(pucks);
      if (cands.length === 0) return null;

      // Sort stationary/slower pucks near back half first
      cands.sort((a, b) => (Math.hypot(a.vx, a.vy) * 0.6 + a.y) - (Math.hypot(b.vx, b.vy) * 0.6 + b.y));
      const pk = cands[0];
      const pullY = -rand(1.37, 1.43);

      // Test direct shot across 3 tight slot lanes: center, left-inside, right-inside
      const directLanes = [0.0, -0.09, 0.09];
      let chosenPullX = null;
      let status = 'צליפה ישירה לחריץ!';

      for (const lx of directLanes) {
        const pxTest = solveTopPullForTarget(lx, 0.0, pullY);
        if (countBlockersOnSegment(pucks, pk.id, pxTest, pullY, lx, 0.0) === 0) {
          chosenPullX = pxTest;
          break;
        }
      }

      // If direct center lane is clogged, compute a crisp 1-wall bank shot!
      if (chosenPullX === null) {
        const wallX = pk.x >= 0 ? (BOARD.halfW - BOARD.puckR) : -(BOARD.halfW - BOARD.puckR);
        // Mirror target (0, 0) across wallX -> mirrored X = 2*wallX
        const bankPullX = solveTopPullForTarget(wallX * 1.92, 0.0, pullY);
        chosenPullX = bankPullX;
        status = 'יריית בנק מהקיר!';
      }

      this.statusText = status;
      return {
        puck: pk,
        pullX: chosenPullX,
        pullY,
        dragDur: rand(0.22, 0.31) / turboMult,
        holdDur: rand(0.08, 0.13) / turboMult,
        nextWait: rand(0.22, 0.36) / turboMult,
        shotNote: status
      };
    }
  }

  // ENGINE 4: GRANDMASTER AI (ELO 2550) — Rapid-Fire Billiard Double-Clears + Incoming Shot Intercepts!
  class GrandmasterSlingAI {
    constructor() {
      this.id = 'grandmaster';
      this.name = 'AI רב-אמן';
      this.elo = 'ELO 2550';
      this.scoreMult = 3.0;
      this.thinkCooldown = 0.25;
      this.statusText = 'נעול על החריץ';
    }
    reset() { this.thinkCooldown = 0.24; this.statusText = 'מצב רב-אמן פעיל'; }
    chooseShot(pucks, turboMult) {
      const cands = getTopPucks(pucks);
      if (cands.length === 0) return null;

      // Pick fastest-to-load puck
      let pk = cands[0], bestRank = 999;
      for (const p of cands) {
        const r = Math.hypot(p.vx, p.vy) * 0.5 + (p.y + 1.45) * 0.8 + Math.abs(p.x) * 0.25;
        if (r < bestRank) { bestRank = r; pk = p; }
      }

      const pullY = -BOARD.maxPullY + 0.015; // Maximum kinetic elastic power!
      let targetX = rand(-0.04, 0.04);
      let status = 'טיל רב-אמן לחריץ!';

      // 1. Check for incoming fast player puck crossing slot -> INTERCEPT SNIPE!
      const incoming = pucks.find(p => p.id !== pk.id && p.vy < -2.2 && p.y > -0.35 && p.y < 0.75 && Math.abs(p.x) < 0.32);
      if (incoming) {
        targetX = clamp(incoming.x + incoming.vx * 0.14, -0.16, 0.16);
        status = 'יירוט אווירי בחריץ!';
      } else {
        // 2. Check for billiard combo double-clear (a puck idling right in front of the slot!)
        const slotIdle = cands.find(p => p.id !== pk.id && p.y > -0.45 && Math.abs(p.x) < 0.22);
        if (slotIdle) {
          targetX = clamp(slotIdle.x * 0.88, -0.14, 0.14);
          status = 'קומבו ביליארד כפול!';
        } else {
          // 3. Find cleanest exact zero-blocker snipe lane
          for (const lx of [0.0, -0.07, 0.07, -0.11, 0.11]) {
            const tx = solveTopPullForTarget(lx, 0.0, pullY);
            if (countBlockersOnSegment(pucks, pk.id, tx, pullY, lx, 0.0) === 0) {
              targetX = lx;
              break;
            }
          }
        }
      }

      const pullX = solveTopPullForTarget(targetX, 0.0, pullY);
      this.statusText = status;
      return {
        puck: pk,
        pullX,
        pullY,
        dragDur: rand(0.15, 0.21) / turboMult,
        holdDur: rand(0.04, 0.08) / turboMult,
        nextWait: rand(0.14, 0.23) / turboMult,
        shotNote: status
      };
    }
  }

  const AI_ENGINES = {
    novice: new NoviceSlingAI(),
    tactical: new TacticalSlingAI(),
    master: new MasterSlingAI(),
    grandmaster: new GrandmasterSlingAI()
  };

  // --------------------------------------------------------------------------
  // 7. GAME STATE & PERSISTENT STATS
  // --------------------------------------------------------------------------
  const STATS_KEY = 'omnibeat_sling_puck_3d_stats_v1';
  function loadStats() {
    try {
      const s = JSON.parse(localStorage.getItem(STATS_KEY) || '{}');
      return { wins: s.wins || 0, bestTime: s.bestTime || 0, swishes: s.swishes || 0 };
    } catch (_) {
      return { wins: 0, bestTime: 0, swishes: 0 };
    }
  }
  function saveStats(st) {
    try { localStorage.setItem(STATS_KEY, JSON.stringify(st)); } catch (_) {}
  }

  const state = {
    mode: 'ai',          // 'ai' | 'pvp'
    diff: 'tactical',    // 'novice' | 'tactical' | 'master' | 'grandmaster'
    theme: 'oak',        // 'oak' | 'walnut' | 'ebony'
    targetRounds: 2,     // 1, 2 (Best of 3), 3 (Best of 5)
    showAimLine: true,
    turbo: false,
    paused: false,
    matchOver: false,
    roundPauseTimer: 0,

    p1Rounds: 0,
    p2Rounds: 0,
    p1Shots: 0,
    p1Swishes: 0,
    roundElapsed: 0,
    matchElapsed: 0,
    eventLog: [],

    pucks: [],
    // Active grabs: { p1: { pointerId, puck, pullX, pullY, lastX, lastY, vx, vy }, p2: ... }
    grabs: { p1: null, p2: null },
    // AI active animated pull state
    aiAction: null,      // { puck, stage:'drag'|'hold', t, dur, startX, startY, pullX, pullY, holdDur, nextWait }

    // Damped spring vibration state for top & bottom elastic bands after release!
    bandVib: {
      p1: { amp: 0, phase: 0, x: 0 },
      p2: { amp: 0, phase: 0, x: 0 }
    },

    // Visual FX
    shake: 0,
    slotFlash: 0,
    slotFlashColor: '#f0ca72',
    sparks: [],
    ripples: [],
    toastTimer: null,
    stats: loadStats()
  };

  function getActiveAI() {
    return AI_ENGINES[state.diff] || AI_ENGINES.tactical;
  }

  function showToast(msg, ms = 1400) {
    dom.stageToast.textContent = msg;
    dom.stageToast.classList.add('show');
    if (state.toastTimer) clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => dom.stageToast.classList.remove('show'), ms);
  }

  function addSparks(x, y, color, count = 10, spdScale = 1.0) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (0.7 + Math.random() * 2.4) * spdScale;
      state.sparks.push({
        x, y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        color,
        age: 0,
        maxAge: 0.25 + Math.random() * 0.20
      });
    }
  }

  function addRipple(x, y, color, maxR = 0.26) {
    state.ripples.push({ x, y, color, age: 0, maxAge: 0.30, maxR });
  }

  // --------------------------------------------------------------------------
  // 8. TRUE 3D PERSPECTIVE TABLETOP PROJECTION (ELEVATED WOODEN BOX VIEW!)
  // --------------------------------------------------------------------------
  let CW = 360, CH = 480, DPR = 1;
  const CAM = { topW: 240, botW: 320, topY: 28, botY: 430, wallH: 22 };

  function resizeCanvas() {
    const rect = dom.boardStage.getBoundingClientRect();
    CW = Math.max(220, rect.width);
    CH = Math.max(240, rect.height);
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(CW * DPR);
    canvas.height = Math.round(CH * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    updateCamMetrics();
  }
  window.addEventListener('resize', resizeCanvas);

  function updateCamMetrics() {
    const padX = Math.max(14, CW * 0.055);
    const padTop = 12;
    const padBot = 24;
    const availW = CW - padX * 2;
    const availH = CH - padTop - padBot;

    const aspect = (BOARD.halfW * 2) / (BOARD.halfH * 2); // 2.0 / 3.12 = 0.641
    let boardH = availH;
    let botW = boardH * aspect * 1.10;
    if (botW > availW) {
      botW = availW;
      boardH = Math.min(availH, botW / (aspect * 1.06));
    }
    CAM.botW = botW;
    CAM.topW = botW * 0.80; // Crisp 3D tabletop perspective taper!
    CAM.topY = (CH - boardH) * 0.44;
    CAM.botY = CAM.topY + boardH;
    CAM.wallH = Math.max(14, Math.min(26, boardH * 0.052));
  }
  resizeCanvas();

  function projectBoard(ax, ay) {
    const t = (ay + BOARD.halfH) / (BOARD.halfH * 2); // 0 = far top edge, 1 = near bottom edge
    const k = 1.24;
    const perspT = (t * k) / (1 + (k - 1) * t);
    const halfWAtY = (CAM.topW + (CAM.botW - CAM.topW) * perspT) * 0.5;
    const sx = CW * 0.5 + (ax / BOARD.halfW) * halfWAtY;
    const sy = CAM.topY + (CAM.botY - CAM.topY) * perspT;
    const scale = halfWAtY / BOARD.halfW;
    return { x: sx, y: sy, scale, t: perspT };
  }

  function screenToBoard(sx, sy) {
    const perspT = clamp((sy - CAM.topY) / Math.max(1, CAM.botY - CAM.topY), -0.05, 1.05);
    const k = 1.24;
    const denom = k - (k - 1) * perspT;
    const t = clamp(perspT / Math.max(0.1, denom), 0, 1);
    const ay = t * (BOARD.halfH * 2) - BOARD.halfH;
    const halfWAtY = (CAM.topW + (CAM.botW - CAM.topW) * clamp(perspT, 0, 1)) * 0.5;
    const ax = clamp(((sx - CW * 0.5) / Math.max(1, halfWAtY)) * BOARD.halfW, -BOARD.halfW, BOARD.halfW);
    return { x: ax, y: ay };
  }

  // --------------------------------------------------------------------------
  // 9. ROUND SETUP, MATCH FLOW & 8-SUBSTEP CONTINUOUS PHYSICS ENGINE
  // --------------------------------------------------------------------------
  function setupRoundPucks() {
    state.pucks = [];
    state.grabs.p1 = null;
    state.grabs.p2 = null;
    state.aiAction = null;
    state.roundElapsed = 0;
    state.bandVib.p1.amp = 0;
    state.bandVib.p2.amp = 0;

    // 5 Crimson Pucks cleanly arranged on Bottom Half (P1) + 5 Sapphire Pucks on Top Half (P2/AI)
    const p1Pos = [
      [-0.64, 0.52], [0.64, 0.52],
      [-0.42, 0.86], [0.00, 0.82], [0.42, 0.86]
    ];
    const p2Pos = [
      [-0.64, -0.52], [0.64, -0.52],
      [-0.42, -0.86], [0.00, -0.82], [0.42, -0.86]
    ];
    let id = 1;
    for (const [x, y] of p1Pos) {
      state.pucks.push({ id: id++, skin: 'p1', x, y, vx: 0, vy: 0, prevSide: 1, grabbedBy: null, trail: [] });
    }
    for (const [x, y] of p2Pos) {
      state.pucks.push({ id: id++, skin: 'p2', x, y, vx: 0, vy: 0, prevSide: -1, grabbedBy: null, trail: [] });
    }
    getActiveAI().reset();
    syncUI();
  }

  function startNewMatch() {
    state.p1Rounds = 0;
    state.p2Rounds = 0;
    state.p1Shots = 0;
    state.p1Swishes = 0;
    state.matchElapsed = 0;
    state.eventLog = [];
    state.paused = false;
    state.matchOver = false;
    state.roundPauseTimer = 0;
    state.sparks = [];
    state.ripples = [];
    state.shake = 0;
    dom.endModal.classList.add('hidden');
    setupRoundPucks();
    sound.playUiClick();
    showToast('צא לדרך! נקה את כל הדיסקיות דרך החריץ', 1500);
  }

  function countSidePucks() {
    let p1 = 0, p2 = 0;
    for (const pk of state.pucks) {
      if (pk.y >= 0) p1++;
      else p2++;
    }
    return { p1, p2 };
  }

  function triggerRoundWin(winner) {
    if (state.roundPauseTimer > 0 || state.matchOver) return;
    state.grabs.p1 = null;
    state.grabs.p2 = null;
    state.aiAction = null;
    for (const p of state.pucks) p.grabbedBy = null;

    if (winner === 'p1') {
      state.p1Rounds++;
      const tSec = state.roundElapsed.toFixed(1);
      if (state.stats.bestTime === 0 || state.roundElapsed < state.stats.bestTime) {
        state.stats.bestTime = Number(tSec);
        saveStats(state.stats);
      }
      state.eventLog.push({ num: state.eventLog.length + 1, side: 'p1', text: `ניצחת סיבוב (${tSec} שנ׳)` });
      addSparks(0, 0, '#f0ca72', 28, 1.35);
      addSparks(0, 0, '#f43f5e', 18, 1.2);
      sound.playRoundWin(true);
      showToast(`סיבוב שלך ב-${tSec} שניות!`, 1550);
    } else {
      state.p2Rounds++;
      const who = state.mode === 'pvp' ? 'שחקן 2' : getActiveAI().name;
      state.eventLog.push({ num: state.eventLog.length + 1, side: 'p2', text: `${who} ניקה את הלוח` });
      addSparks(0, 0, '#38e8ff', 24, 1.25);
      sound.playRoundWin(false);
      showToast(`${who} ניצח בסיבוב!`, 1450);
    }

    state.shake = 0.72;
    syncUI();

    if (state.p1Rounds >= state.targetRounds || state.p2Rounds >= state.targetRounds) {
      state.matchOver = true;
      setTimeout(() => finishMatch(), 950);
    } else {
      state.roundPauseTimer = 1.65;
    }
  }

  function finishMatch() {
    const p1Won = state.p1Rounds > state.p2Rounds;
    const ai = getActiveAI();
    const totalSec = state.matchElapsed.toFixed(1);

    if (state.mode === 'pvp') {
      dom.endTitle.textContent = p1Won ? 'שחקן 1 (אדום) ניצח!' : 'שחקן 2 (כחול) ניצח!';
      dom.endSub.textContent = `ניצחון ${state.p1Rounds} : ${state.p2Rounds} בקרב סלינג פאק מהיר!`;
      sound.playMatchEnd(true);
    } else if (p1Won) {
      dom.endTitle.textContent = 'ניצחון מלכותי!';
      dom.endSub.textContent = `גברת על ${ai.name} (${ai.elo}) בתוצאה ${state.p1Rounds} : ${state.p2Rounds}!`;
      state.stats.wins++;
      saveStats(state.stats);
      const speedBonus = Math.max(0, Math.round(350 - state.matchElapsed * 5));
      const bridgeScore = Math.round((state.p1Rounds * 220 + state.p1Swishes * 35 + speedBonus) * ai.scoreMult);
      try {
        if (window.OmniBeatGameBridge && typeof window.OmniBeatGameBridge.saveBestScore === 'function') {
          window.OmniBeatGameBridge.saveBestScore(bridgeScore);
        }
      } catch (_) {}
      sound.playMatchEnd(true);
    } else {
      dom.endTitle.textContent = `${ai.name} ניצח`;
      dom.endSub.textContent = 'נסה לכוון קצר ומהיר ישר למרכז החריץ — משחק חוזר!';
      sound.playMatchEnd(false);
    }

    dom.endP1Num.textContent = state.p1Rounds;
    dom.endP2Num.textContent = state.p2Rounds;
    dom.endP1Lbl.textContent = state.mode === 'pvp' ? 'שחקן 1 (אדום)' : 'אתה (אדום)';
    dom.endP2Lbl.textContent = state.mode === 'pvp' ? 'שחקן 2 (כחול)' : ai.name;
    dom.endTimeVal.textContent = totalSec;
    dom.endShotsVal.textContent = state.p1Shots;
    dom.endSwishVal.textContent = state.p1Swishes;
    dom.endModal.classList.remove('hidden');
    syncStatsModal();
  }

  function stepAI(dt, turboMult) {
    if (state.mode !== 'ai') return;
    const ai = getActiveAI();

    if (!state.aiAction) {
      ai.thinkCooldown -= dt;
      if (ai.thinkCooldown <= 0) {
        const plan = ai.chooseShot(state.pucks, turboMult);
        if (plan) {
          plan.puck.grabbedBy = 'ai';
          plan.puck.vx = 0;
          plan.puck.vy = 0;
          state.aiAction = {
            puck: plan.puck,
            stage: 'drag',
            t: 0,
            dur: plan.dragDur,
            startX: plan.puck.x,
            startY: plan.puck.y,
            pullX: plan.pullX,
            pullY: plan.pullY,
            holdDur: plan.holdDur,
            nextWait: plan.nextWait
          };
          syncUI();
        } else {
          ai.thinkCooldown = 0.12;
        }
      }
      return;
    }

    const act = state.aiAction;
    const pk = act.puck;
    if (!pk || pk.grabbedBy !== 'ai') {
      state.aiAction = null;
      return;
    }

    act.t += dt;
    if (act.stage === 'drag') {
      const f = clamp(act.t / Math.max(0.05, act.dur), 0, 1);
      // Smooth ease-out pull backward into the top elastic cord!
      const e = 1 - (1 - f) * (1 - f);
      pk.x = act.startX + (act.pullX - act.startX) * e;
      pk.y = act.startY + (act.pullY - act.startY) * e;
      if (f >= 1) {
        act.stage = 'hold';
        act.t = 0;
      }
    } else if (act.stage === 'hold') {
      pk.x = act.pullX;
      pk.y = act.pullY;
      if (act.t >= act.holdDur) {
        // SNAP RELEASE!
        const launch = computeSlingVelocity(pk.x, pk.y, -1, turboMult);
        pk.vx = launch.vx;
        pk.vy = launch.vy;
        pk.grabbedBy = null;
        state.bandVib.p2 = { amp: 0.15 + launch.power * 0.22, phase: 0, x: pk.x };
        sound.playElasticSnap(launch.power, clamp(pk.x, -0.85, 0.85));
        addSparks(pk.x, pk.y, '#38e8ff', 8, 0.85);
        ai.thinkCooldown = act.nextWait;
        state.aiAction = null;
        syncUI();
      }
    }
  }

  function stepPhysics(dt) {
    // Decay FX & elastic cord vibrations
    state.shake = Math.max(0, state.shake - dt * 3.5);
    state.slotFlash = Math.max(0, state.slotFlash - dt * 2.8);
    for (const k of ['p1', 'p2']) {
      const bv = state.bandVib[k];
      if (bv.amp > 0.002) {
        bv.phase += dt * 44;
        bv.amp *= Math.exp(-dt * 8.5);
      } else {
        bv.amp = 0;
      }
    }
    for (let i = state.sparks.length - 1; i >= 0; i--) {
      const sp = state.sparks[i];
      sp.age += dt;
      if (sp.age >= sp.maxAge) { state.sparks.splice(i, 1); continue; }
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vx *= 0.94;
      sp.vy *= 0.94;
    }
    for (let i = state.ripples.length - 1; i >= 0; i--) {
      const rp = state.ripples[i];
      rp.age += dt;
      if (rp.age >= rp.maxAge) state.ripples.splice(i, 1);
    }

    if (state.paused || state.matchOver) return;

    if (state.roundPauseTimer > 0) {
      state.roundPauseTimer -= dt;
      if (state.roundPauseTimer <= 0) {
        state.roundPauseTimer = 0;
        setupRoundPucks();
        sound.playUiClick();
        showToast('סיבוב חדש — שגר!', 1100);
      }
      return;
    }

    state.roundElapsed += dt;
    state.matchElapsed += dt;

    const turboMult = state.turbo ? 1.24 : 1.0;
    stepAI(dt, turboMult);

    const substeps = 8;
    const h = dt / substeps;
    const maxSpd = 9.2 * turboMult;
    const limX = BOARD.halfW - BOARD.puckR;
    const limY = BOARD.halfH - BOARD.puckR;
    const divY = BOARD.divHalfThick + BOARD.puckR;
    const pucks = state.pucks;
    let slotCrossedThisFrame = false;

    for (let s = 0; s < substeps; s++) {
      // 1. Advance free pucks with authentic lacquered wood sliding friction
      const drag = Math.pow(0.968, h * 60);
      for (const p of pucks) {
        if (p.grabbedBy) continue;
        p.vx *= drag;
        p.vy *= drag;
        const spd = Math.hypot(p.vx, p.vy);
        if (spd < 0.04) {
          p.vx = 0; p.vy = 0;
        } else if (spd > maxSpd) {
          const sc = maxSpd / spd;
          p.vx *= sc; p.vy *= sc;
        }
        p.x += p.vx * h;
        p.y += p.vy * h;
      }

      // 2. Puck-to-Puck Elastic Hardwood Collisions (all pairs!)
      const minD = BOARD.puckR * 2;
      for (let i = 0; i < pucks.length; i++) {
        const a = pucks[i];
        for (let j = i + 1; j < pucks.length; j++) {
          const b = pucks[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy);
          if (dist < minD && dist > 1e-5) {
            const nx = dx / dist;
            const ny = dy / dist;
            const overlap = minD - dist + 0.001;

            // If one puck is currently grabbed by a player/AI, push ONLY the free puck away!
            if (a.grabbedBy && !b.grabbedBy) {
              b.x += nx * overlap;
              b.y += ny * overlap;
            } else if (b.grabbedBy && !a.grabbedBy) {
              a.x -= nx * overlap;
              a.y -= ny * overlap;
            } else if (!a.grabbedBy && !b.grabbedBy) {
              a.x -= nx * overlap * 0.5;
              a.y -= ny * overlap * 0.5;
              b.x += nx * overlap * 0.5;
              b.y += ny * overlap * 0.5;
            } else {
              continue;
            }

            const rvx = b.vx - a.vx;
            const rvy = b.vy - a.vy;
            const vn = rvx * nx + rvy * ny;
            if (vn < 0) {
              const rest = 0.88;
              const imp = -(1 + rest) * vn;
              if (!a.grabbedBy && !b.grabbedBy) {
                a.vx -= nx * imp * 0.5;
                a.vy -= ny * imp * 0.5;
                b.vx += nx * imp * 0.5;
                b.vy += ny * imp * 0.5;
              } else if (!b.grabbedBy) {
                b.vx += nx * imp * 0.9;
                b.vy += ny * imp * 0.9;
              } else if (!a.grabbedBy) {
                a.vx -= nx * imp * 0.9;
                a.vy -= ny * imp * 0.9;
              }
              const hitSpd = Math.abs(vn);
              if (hitSpd > 0.65) {
                const inten = clamp(hitSpd / 5.5, 0.2, 1.0);
                sound.playPuckClack(inten, clamp((a.x + b.x) * 0.5, -0.85, 0.85));
                if (hitSpd > 1.8) {
                  addSparks((a.x + b.x) * 0.5, (a.y + b.y) * 0.5, '#f0ca72', 5, 0.75);
                }
              }
            }
          }
        }
      }

      // 3. Outer Wooden Walls + Center Carved Divider Barrier + Rounded Slot Gate Corners!
      for (const p of pucks) {
        if (p.grabbedBy) continue;

        // Left & Right Walls
        if (p.x < -limX) {
          p.x = -limX;
          const spd = Math.abs(p.vx);
          p.vx = Math.abs(p.vx) * 0.82;
          if (spd > 0.75) {
            sound.playWallHit(clamp(spd / 5.0, 0.18, 1.0), false, -0.8);
            addSparks(-BOARD.halfW + 0.02, p.y, '#e5be72', 4, 0.6);
          }
        } else if (p.x > limX) {
          p.x = limX;
          const spd = Math.abs(p.vx);
          p.vx = -Math.abs(p.vx) * 0.82;
          if (spd > 0.75) {
            sound.playWallHit(clamp(spd / 5.0, 0.18, 1.0), false, 0.8);
            addSparks(BOARD.halfW - 0.02, p.y, '#e5be72', 4, 0.6);
          }
        }

        // Top & Bottom Back Walls (with gentle elastic cushion bounce when a fast puck hits opponent's band!)
        if (p.y < -limY) {
          p.y = -limY;
          const spd = Math.abs(p.vy);
          p.vy = Math.abs(p.vy) * 0.78;
          if (spd > 0.75) sound.playWallHit(clamp(spd / 5.0, 0.18, 1.0), false, clamp(p.x, -0.8, 0.8));
        } else if (p.y > limY) {
          p.y = limY;
          const spd = Math.abs(p.vy);
          p.vy = -Math.abs(p.vy) * 0.78;
          if (spd > 0.75) sound.playWallHit(clamp(spd / 5.0, 0.18, 1.0), false, clamp(p.x, -0.8, 0.8));
        }

        // Center Divider Solid Left & Right Wings (|x| >= slotHalfW)
        if (Math.abs(p.x) > BOARD.slotHalfW - 0.005) {
          if (Math.abs(p.y) < divY) {
            const sideSign = p.y >= 0 ? 1 : -1;
            p.y = sideSign * divY;
            const spd = Math.abs(p.vy);
            p.vy = sideSign * Math.abs(p.vy) * 0.78;
            if (spd > 0.75) {
              sound.playWallHit(clamp(spd / 5.0, 0.2, 1.0), true, clamp(p.x, -0.8, 0.8));
              addSparks(p.x, sideSign * BOARD.divHalfThick, '#f0ca72', 5, 0.7);
            }
          }
        }

        // 4 Rounded Wooden Corner Caps framing the Center Slot (prevents snagging & creates realistic glancing bounces!)
        const capR = BOARD.puckR + 0.018;
        for (const cx of [-BOARD.slotHalfW, BOARD.slotHalfW]) {
          for (const cy of [-BOARD.divHalfThick + 0.016, BOARD.divHalfThick - 0.016]) {
            const dx = p.x - cx;
            const dy = p.y - cy;
            const dist = Math.hypot(dx, dy);
            if (dist < capR && dist > 1e-5) {
              const nx = dx / dist;
              const ny = dy / dist;
              p.x = cx + nx * capR;
              p.y = cy + ny * capR;
              const dot = p.vx * nx + p.vy * ny;
              if (dot < 0) {
                p.vx -= 1.82 * dot * nx;
                p.vy -= 1.82 * dot * ny;
                const spd = Math.abs(dot);
                if (spd > 0.7) {
                  sound.playWallHit(clamp(spd / 4.8, 0.25, 1.0), true, clamp(cx, -0.8, 0.8));
                  addSparks(cx, cy, '#fef3c7', 5, 0.75);
                }
              }
            }
          }
        }
      }
    }

    // 4. Track Clean Slot Crossings + Trails + Round Victory Condition!
    for (const p of pucks) {
      const spd = Math.hypot(p.vx, p.vy);
      if (spd > 1.8 && !p.grabbedBy) {
        p.trail.push({ x: p.x, y: p.y, spd });
        if (p.trail.length > 10) p.trail.shift();
      } else if (p.trail.length > 0) {
        p.trail.shift();
      }

      // Detect full crossing of the center gate (y crosses past ±0.16!)
      if (p.prevSide === 1 && p.y < -0.14) {
        p.prevSide = -1;
        slotCrossedThisFrame = true;
        state.p1Swishes++;
        state.stats.swishes++;
        state.slotFlash = 1.0;
        state.slotFlashColor = '#f59e0b';
        addRipple(0, 0, '#f0ca72', 0.34);
        sound.playSlotPass(true);
      } else if (p.prevSide === -1 && p.y > 0.14) {
        p.prevSide = 1;
        slotCrossedThisFrame = true;
        state.slotFlash = 1.0;
        state.slotFlashColor = '#38e8ff';
        addRipple(0, 0, '#38e8ff', 0.34);
        sound.playSlotPass(false);
      }
    }

    if (slotCrossedThisFrame) {
      saveStats(state.stats);
      syncUI();
    }

    // Check Win Condition: 0 pucks remaining on your half (and none currently being held there!)
    const counts = countSidePucks();
    if (counts.p1 === 0) {
      triggerRoundWin('p1');
    } else if (counts.p2 === 0) {
      triggerRoundWin('p2');
    }
  }

  // --------------------------------------------------------------------------
  // 10. UI SYNC
  // --------------------------------------------------------------------------
  function syncStatsModal() {
    dom.statWins.textContent = state.stats.wins;
    dom.statBestTime.textContent = state.stats.bestTime > 0 ? state.stats.bestTime.toFixed(1) : '--';
    dom.statSwishes.textContent = state.stats.swishes;
  }

  function syncUI() {
    const ai = getActiveAI();
    const th = THEMES[state.theme] || THEMES.oak;
    const { p1, p2 } = countSidePucks();
    const roundsLabel = state.targetRounds === 1 ? 'סיבוב 1' : (state.targetRounds === 2 ? 'הטוב מ-3' : 'הטוב מ-5');

    dom.topSub.textContent = state.mode === 'pvp'
      ? `דו-קרב 2 שחקנים • ${roundsLabel}`
      : `מול ${ai.name} (${ai.elo}) • ${roundsLabel}`;
    dom.themeTopLbl.textContent = th.shortName;

    dom.topPlayerName.textContent = state.mode === 'pvp' ? 'שחקן 2 (כחול)' : ai.name;
    dom.topEloBadge.textContent = state.mode === 'pvp' ? 'מולטי-טאץ׳' : ai.elo;
    dom.botPlayerName.textContent = state.mode === 'pvp' ? 'שחקן 1 (אדום)' : 'אתה (אדום)';

    dom.p1Pucks.textContent = p1;
    dom.p2Pucks.textContent = p2;
    dom.shotCountBadge.textContent = `${state.p1Shots} שיגורים`;

    dom.topPlayerStatus.textContent = state.paused
      ? 'המשחק מושהה'
      : (state.mode === 'pvp' ? 'משוך דיסקית אחורה לגומייה ושחרר' : ai.statusText);

    dom.botPlayerStatus.textContent = p1 <= 2 && p1 > 0
      ? `עוד ${p1} דיסקיות בלבד לניצחון!`
      : 'משוך דיסקית אחורה לגומייה ושחרר דרך החריץ';

    // Highlight whoever is closer to clearing their side!
    dom.botPlayerCard.classList.toggle('p1-lead', p1 <= p2);
    dom.topPlayerCard.classList.toggle('p2-lead', p2 < p1);

    // Render Round Pips
    const renderPips = (won, cls) => {
      let s = '';
      for (let i = 0; i < state.targetRounds; i++) {
        s += `<span class="r-pip ${i < won ? cls : ''}"></span>`;
      }
      return s;
    };
    dom.p1RoundPips.innerHTML = renderPips(state.p1Rounds, 'won-p1');
    dom.p2RoundPips.innerHTML = renderPips(state.p2Rounds, 'won-p2');

    // Live Clearance Balance Bar (fewer pucks on your side = larger advantage!)
    const total = Math.max(1, p1 + p2);
    const p1AdvPct = Math.round((p2 / total) * 100);
    dom.evalP1Fill.style.width = clamp(p1AdvPct, 6, 94) + '%';
    if (p1 === p2) dom.evalLabel.textContent = `שוויון ${p1} : ${p2}`;
    else if (p1 < p2) dom.evalLabel.textContent = `יתרון לך (${p1} נותרו)`;
    else dom.evalLabel.textContent = `יתרון ליריב (${p2})`;

    // Event Ribbon
    if (state.eventLog.length === 0) {
      dom.historyRibbon.innerHTML = '<span class="hist-chip">0 דיסקיות בצד שלך = ניצחון בסיבוב!</span>';
    } else {
      const rec = state.eventLog.slice(-8);
      dom.historyRibbon.innerHTML = rec.map((ev, i) => {
        const cls = i === rec.length - 1 ? 'hist-chip latest' : 'hist-chip';
        return `<span class="${cls}"><i class="hist-dot ${ev.side}"></i>${ev.num}. ${ev.text}</span>`;
      }).join('');
      dom.historyRibbon.scrollLeft = -9999;
    }

    // Dock states
    dom.pauseIcoWrap.innerHTML = state.paused
      ? '<svg class="svg-ico" viewBox="0 0 24 24" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"/></svg>'
      : '<svg class="svg-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>';
    dom.pauseLbl.textContent = state.paused ? 'המשך' : 'השהה';
    dom.btnPause.classList.toggle('active', state.paused);
    dom.btnAimLine.classList.toggle('active', state.showAimLine);
    dom.btnTurbo.classList.toggle('active', state.turbo);
    dom.turboLbl.textContent = state.turbo ? 'טורבו' : 'רגיל';
  }

  // --------------------------------------------------------------------------
  // 11. 3D WOODEN TABLETOP RENDERER (WOOD GRAIN + ELASTIC BANDS + ARCH GATE OCCLUSION!)
  // --------------------------------------------------------------------------
  function renderBoard() {
    ctx.clearRect(0, 0, CW, CH);
    ctx.save();

    if (state.shake > 0.01) {
      const mag = state.shake * 7.5;
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }

    const th = THEMES[state.theme] || THEMES.oak;
    const tl = projectBoard(-BOARD.halfW, -BOARD.halfH);
    const tr = projectBoard( BOARD.halfW, -BOARD.halfH);
    const bl = projectBoard(-BOARD.halfW,  BOARD.halfH);
    const br = projectBoard( BOARD.halfW,  BOARD.halfH);
    const rail = Math.max(10, (CAM.botW) * 0.044);

    // 1. Soft Tabletop Ambient Drop Shadow
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.filter = 'blur(14px)';
    ctx.beginPath();
    ctx.moveTo(tl.x - rail - 6, tl.y + 8);
    ctx.lineTo(tr.x + rail + 6, tr.y + 8);
    ctx.lineTo(br.x + rail + 14, br.y + CAM.wallH + 14);
    ctx.lineTo(bl.x - rail - 14, bl.y + CAM.wallH + 14);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // 2. Front 3D Wooden Box Apron Thickness
    ctx.fillStyle = th.frameApron;
    ctx.beginPath();
    ctx.moveTo(bl.x - rail, bl.y + rail * 0.7);
    ctx.lineTo(br.x + rail, br.y + rail * 0.7);
    ctx.lineTo(br.x + rail, br.y + rail * 0.7 + CAM.wallH);
    ctx.lineTo(bl.x - rail, bl.y + rail * 0.7 + CAM.wallH);
    ctx.closePath();
    ctx.fill();

    // 3. Outer Beveled Hardwood Frame
    ctx.fillStyle = th.frameTop;
    ctx.strokeStyle = th.frameTrim;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(tl.x - rail * 0.82, tl.y - rail * 0.65);
    ctx.lineTo(tr.x + rail * 0.82, tr.y - rail * 0.65);
    ctx.lineTo(br.x + rail, br.y + rail * 0.72);
    ctx.lineTo(bl.x - rail, bl.y + rail * 0.72);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 4. Inner Recessed Wooden Playing Bed (Clipped Texture + Inner Wall Depth Shadows!)
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(tl.x, tl.y);
    ctx.lineTo(tr.x, tr.y);
    ctx.lineTo(br.x, br.y);
    ctx.lineTo(bl.x, bl.y);
    ctx.closePath();
    ctx.clip();

    if (spriteReady(th.woodKey)) {
      ctx.drawImage(SPRITES[th.woodKey], bl.x - 10, tl.y - 4, (br.x - bl.x) + 20, (bl.y - tl.y) + 8);
    } else {
      ctx.fillStyle = '#8b5e34';
      ctx.fillRect(bl.x, tl.y, br.x - bl.x, bl.y - tl.y);
    }

    // Warm overhead studio spotlight + recessed inner frame shadow around edges
    const bedGlow = ctx.createRadialGradient(CW * 0.5, (tl.y + bl.y) * 0.48, 12, CW * 0.5, (tl.y + bl.y) * 0.5, (br.x - bl.x) * 0.65);
    bedGlow.addColorStop(0, 'rgba(255, 244, 214, 0.14)');
    bedGlow.addColorStop(1, 'rgba(0, 0, 0, 0.28)');
    ctx.fillStyle = bedGlow;
    ctx.fillRect(bl.x, tl.y, br.x - bl.x, bl.y - tl.y);

    // Subtle burned-wood inlays (center circle, launch zones, OmniBeat emblem watermark)
    const cMid = projectBoard(0, 0);
    ctx.strokeStyle = th.lineColor;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(cMid.x, cMid.y, cMid.scale * 0.34, cMid.scale * 0.28, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Slot center flash glow when a puck zips through!
    if (state.slotFlash > 0.02) {
      const sg = ctx.createRadialGradient(cMid.x, cMid.y, 4, cMid.x, cMid.y, cMid.scale * 0.52);
      sg.addColorStop(0, state.slotFlashColor);
      sg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.save();
      ctx.globalAlpha = state.slotFlash * 0.55;
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(cMid.x, cMid.y, cMid.scale * 0.52, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Subtle OmniBeat wood-engraved medallion in both halves
    if (spriteReady('omnibeat_icon')) {
      for (const wy of [-0.56, 0.56]) {
        const wp = projectBoard(0, wy);
        const ws = wp.scale * 0.26;
        ctx.save();
        ctx.globalAlpha = 0.14;
        ctx.drawImage(SPRITES.omnibeat_icon, wp.x - ws * 0.5, wp.y - ws * 0.5, ws, ws);
        ctx.restore();
      }
    }

    // Subtle inner rail drop-shadow along top/left/right wooden walls
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(tl.x, tl.y);
    ctx.lineTo(tr.x, tr.y);
    ctx.lineTo(br.x, br.y);
    ctx.lineTo(bl.x, bl.y);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();

    // 5. Ripples on wooden surface
    for (const rp of state.ripples) {
      const p = projectBoard(rp.x, rp.y);
      const frac = rp.age / rp.maxAge;
      ctx.save();
      ctx.strokeStyle = rp.color;
      ctx.globalAlpha = (1 - frac) * 0.72;
      ctx.lineWidth = 2.6 * (1 - frac * 0.5);
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.scale * rp.maxR * frac, p.scale * rp.maxR * frac * 0.85, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 6. Aiming Trajectory Guide Line (when player stretches a puck behind the elastic band!)
    if (state.showAimLine) {
      const drawAimFor = (grabObj, side) => {
        if (!grabObj || !grabObj.puck) return;
        const pk = grabObj.puck;
        const launch = computeSlingVelocity(pk.x, pk.y, side, state.turbo ? 1.24 : 1.0);
        if (launch.power < 0.08) return;

        // Trace trajectory ray forward with 1 wall reflection so player sees exact snipe / bank shot!
        let rx = pk.x, ry = pk.y;
        let dvx = launch.vx / launch.speed, dvy = launch.vy / launch.speed;
        const pts = [{ x: rx, y: ry }];
        const step = 0.04;
        let bounces = 0;
        const maxSteps = Math.round(32 + launch.power * 34);
        const lx = BOARD.halfW - BOARD.puckR;
        for (let k = 0; k < maxSteps; k++) {
          rx += dvx * step;
          ry += dvy * step;
          if (rx < -lx) { rx = -lx; dvx = Math.abs(dvx); bounces++; }
          else if (rx > lx) { rx = lx; dvx = -Math.abs(dvx); bounces++; }
          // Stop preview if it hits solid divider wing
          if (Math.abs(ry) < BOARD.divHalfThick + BOARD.puckR && Math.abs(rx) > BOARD.slotHalfW) {
            pts.push({ x: rx, y: ry });
            break;
          }
          if (Math.abs(ry) > BOARD.halfH - 0.12 || bounces > 1) {
            pts.push({ x: rx, y: ry });
            break;
          }
          if (k % 2 === 0) pts.push({ x: rx, y: ry });
        }

        ctx.save();
        ctx.strokeStyle = side === 1 ? 'rgba(250, 204, 88, 0.84)' : 'rgba(56, 232, 255, 0.84)';
        ctx.lineWidth = 2.6;
        ctx.setLineDash([7, 6]);
        ctx.beginPath();
        pts.forEach((pt, idx) => {
          const sp = projectBoard(pt.x, pt.y);
          if (idx === 0) ctx.moveTo(sp.x, sp.y);
          else ctx.lineTo(sp.x, sp.y);
        });
        ctx.stroke();
        ctx.setLineDash([]);
        // End target dot
        const last = projectBoard(pts[pts.length - 1].x, pts[pts.length - 1].y);
        ctx.fillStyle = side === 1 ? '#fde047' : '#38e8ff';
        ctx.beginPath();
        ctx.arc(last.x, last.y, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      };
      drawAimFor(state.grabs.p1, 1);
      if (state.mode === 'pvp') drawAimFor(state.grabs.p2, -1);
    }

    // Helper: Draw a Braided Elastic Band (Top or Bottom) — stretches taut around pulled puck OR vibrates on release!
    const drawElasticBand = (side) => {
      const restY = side * BOARD.bandY;
      const pL = projectBoard(-BOARD.halfW, restY);
      const pR = projectBoard( BOARD.halfW, restY);

      // Find if a puck is currently stretching this side's band!
      let pullPuck = null;
      if (side === 1 && state.grabs.p1 && state.grabs.p1.puck && state.grabs.p1.puck.y > BOARD.bandY - 0.06) {
        pullPuck = state.grabs.p1.puck;
      } else if (side === -1) {
        if (state.grabs.p2 && state.grabs.p2.puck && state.grabs.p2.puck.y < -BOARD.bandY + 0.06) {
          pullPuck = state.grabs.p2.puck;
        } else if (state.aiAction && state.aiAction.puck && state.aiAction.puck.y < -BOARD.bandY + 0.06) {
          pullPuck = state.aiAction.puck;
        }
      }

      const outerCol = side === 1 ? th.bandP1 : th.bandP2;
      const coreCol = side === 1 ? th.bandP1Core : th.bandP2Core;
      const bandThick = Math.max(4.5, pL.scale * 0.044);

      const drawCordPath = (yOff) => {
        ctx.beginPath();
        ctx.moveTo(pL.x, pL.y + yOff);
        if (pullPuck) {
          // Wrap cleanly behind the back edge of the pulled puck!
          const backP = projectBoard(pullPuck.x, pullPuck.y + side * (BOARD.puckR * 0.88));
          ctx.lineTo(backP.x, backP.y + yOff);
          ctx.lineTo(pR.x, pR.y + yOff);
        } else {
          const vib = state.bandVib[side === 1 ? 'p1' : 'p2'];
          if (vib.amp > 0.002) {
            const vOff = Math.sin(vib.phase) * vib.amp * pL.scale;
            const midP = projectBoard(vib.x * 0.5, restY);
            ctx.quadraticCurveTo(midP.x, midP.y + vOff + yOff, pR.x, pR.y + yOff);
          } else {
            ctx.lineTo(pR.x, pR.y + yOff);
          }
        }
        ctx.stroke();
      };

      // Band ground shadow
      ctx.save();
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.36)';
      ctx.lineWidth = bandThick + 1.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      drawCordPath(5);

      // Outer braided elastic jacket
      ctx.strokeStyle = outerCol;
      ctx.lineWidth = bandThick;
      if (pullPuck) {
        ctx.shadowColor = outerCol;
        ctx.shadowBlur = 10;
      }
      drawCordPath(0);

      // Inner taut highlight sheen
      ctx.shadowBlur = 0;
      ctx.strokeStyle = coreCol;
      ctx.lineWidth = Math.max(1.5, bandThick * 0.32);
      drawCordPath(-1);
      ctx.restore();

      // Brass anchor pegs on both side walls!
      if (spriteReady('brass_peg')) {
        const pegS = Math.max(12, pL.scale * 0.12);
        ctx.drawImage(SPRITES.brass_peg, pL.x - pegS * 0.5, pL.y - pegS * 0.5, pegS, pegS);
        ctx.drawImage(SPRITES.brass_peg, pR.x - pegS * 0.5, pR.y - pegS * 0.5, pegS, pegS);
      }
    };

    // Draw TOP elastic band first (back-to-front depth order)
    drawElasticBand(-1);

    // 7. Helper to draw a 3D Puck Sprite + Motion Trail + Contact Shadow
    const drawPuck = (p) => {
      // Speed streak trail
      if (p.trail.length > 1) {
        for (let i = 0; i < p.trail.length; i++) {
          const tp = p.trail[i];
          const frac = (i + 1) / p.trail.length;
          const sp = projectBoard(tp.x, tp.y);
          const r = sp.scale * BOARD.puckR * (0.45 + frac * 0.45);
          ctx.save();
          ctx.fillStyle = p.skin === 'p1'
            ? `rgba(245, 158, 11, ${(frac * 0.28).toFixed(3)})`
            : `rgba(56, 232, 255, ${(frac * 0.28).toFixed(3)})`;
          ctx.beginPath();
          ctx.ellipse(sp.x, sp.y, r, r * 0.86, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      const sp = projectBoard(p.x, p.y);
      const drawSz = sp.scale * BOARD.puckR * 2.30;
      const isGrabbed = Boolean(p.grabbedBy);

      // Soft contact shadow directly on wood
      ctx.save();
      ctx.fillStyle = isGrabbed ? 'rgba(0, 0, 0, 0.48)' : 'rgba(0, 0, 0, 0.36)';
      ctx.beginPath();
      ctx.ellipse(sp.x + 2, sp.y + drawSz * 0.14, drawSz * 0.45, drawSz * 0.36, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Subtle grab halo ring when pulled
      if (isGrabbed) {
        ctx.save();
        ctx.strokeStyle = p.grabbedBy === 'p1' ? 'rgba(250, 204, 88, 0.78)' : 'rgba(56, 232, 255, 0.78)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(sp.x, sp.y, drawSz * 0.54, drawSz * 0.46, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      const sprKey = p.skin === 'p1' ? 'puck_p1' : 'puck_p2';
      if (spriteReady(sprKey)) {
        const liftY = isGrabbed ? -3 : 0;
        ctx.drawImage(SPRITES[sprKey], sp.x - drawSz * 0.5, sp.y - drawSz * 0.5 + liftY, drawSz, drawSz);
      }
    };

    // Sort all 10 pucks back-to-front by Y so closer pucks naturally overlap further pucks!
    const sortedPucks = state.pucks.slice().sort((a, b) => a.y - b.y);

    // Draw pucks BEHIND or INSIDE the center divider first (y <= 0.14)
    for (const p of sortedPucks) {
      if (p.y <= 0.14) drawPuck(p);
    }

    // 8. 3D CARVED WOODEN CENTER DIVIDER + ELEVATED ARCH GATE (OCCLUDES PUCKS PASSING THROUGH SLOT!)
    const dBackL  = projectBoard(-BOARD.halfW, -BOARD.divHalfThick);
    const dBackSL = projectBoard(-BOARD.slotHalfW, -BOARD.divHalfThick);
    const dBackSR = projectBoard( BOARD.slotHalfW, -BOARD.divHalfThick);
    const dBackR  = projectBoard( BOARD.halfW, -BOARD.divHalfThick);

    const dFrontL  = projectBoard(-BOARD.halfW,  BOARD.divHalfThick);
    const dFrontSL = projectBoard(-BOARD.slotHalfW,  BOARD.divHalfThick);
    const dFrontSR = projectBoard( BOARD.slotHalfW,  BOARD.divHalfThick);
    const dFrontR  = projectBoard( BOARD.halfW,  BOARD.divHalfThick);
    const barElev = Math.max(12, dFrontL.scale * 0.125);

    const drawDividerWing = (b0, b1, f0, f1) => {
      // Drop shadow cast forward onto wood bed
      ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
      ctx.beginPath();
      ctx.moveTo(f0.x, f0.y);
      ctx.lineTo(f1.x, f1.y);
      ctx.lineTo(f1.x, f1.y + 7);
      ctx.lineTo(f0.x, f0.y + 7);
      ctx.closePath();
      ctx.fill();

      // Vertical front face of wooden divider pillar
      ctx.fillStyle = th.divBody;
      ctx.beginPath();
      ctx.moveTo(f0.x, f0.y - barElev);
      ctx.lineTo(f1.x, f1.y - barElev);
      ctx.lineTo(f1.x, f1.y);
      ctx.lineTo(f0.x, f0.y);
      ctx.closePath();
      ctx.fill();

      // Elevated top beveled cap of wooden divider pillar
      ctx.fillStyle = th.divTop;
      ctx.strokeStyle = th.frameTrim;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(b0.x, b0.y - barElev);
      ctx.lineTo(b1.x, b1.y - barElev);
      ctx.lineTo(f1.x, f1.y - barElev);
      ctx.lineTo(f0.x, f0.y - barElev);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    };

    drawDividerWing(dBackL, dBackSL, dFrontL, dFrontSL);
    drawDividerWing(dBackSR, dBackR, dFrontSR, dFrontR);

    // Carved Elevated Wooden Bridge Lintels OVER the center slot (true 3D pass-under gate illusion!)
    const archH = Math.max(6, barElev * 0.56);
    ctx.save();
    ctx.fillStyle = th.divArch;
    ctx.strokeStyle = th.frameTrim;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(dBackSL.x - 4, dBackSL.y - barElev - 2);
    ctx.lineTo(dBackSR.x + 4, dBackSR.y - barElev - 2);
    ctx.lineTo(dFrontSR.x + 4, dFrontSR.y - barElev + archH * 0.4);
    ctx.lineTo(dFrontSL.x - 4, dFrontSL.y - barElev + archH * 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Draw pucks IN FRONT of the center divider (y > 0.14)
    for (const p of sortedPucks) {
      if (p.y > 0.14) drawPuck(p);
    }

    // Draw BOTTOM elastic band cleanly in foreground!
    drawElasticBand(1);

    // 9. Wood & Gold Impact Sparks
    for (const sp of state.sparks) {
      const p = projectBoard(sp.x, sp.y);
      const a = 1 - sp.age / sp.maxAge;
      ctx.save();
      ctx.fillStyle = sp.color;
      ctx.globalAlpha = a;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(1.5, p.scale * 0.022 * a), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  // --------------------------------------------------------------------------
  // 12. MULTI-TOUCH & MOUSE SLINGSHOT CONTROLS
  // --------------------------------------------------------------------------
  function getCanvasPos(e) {
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  function findNearestGrabbablePuck(bx, by, side) {
    let best = null, bestD = BOARD.puckR * 2.35; // Generous finger hit target!
    for (const p of state.pucks) {
      if (p.grabbedBy) continue;
      if (side === 1 && p.y < 0.04) continue;
      if (side === -1 && p.y > -0.04) continue;
      const d = Math.hypot(p.x - bx, p.y - by);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  }

  canvas.addEventListener('pointerdown', (e) => {
    sound.unlock();
    if (state.paused || state.matchOver || state.roundPauseTimer > 0) return;

    const pt = getCanvasPos(e);
    const bp = screenToBoard(pt.x, pt.y);
    const side = (state.mode === 'pvp' && bp.y < 0) ? -1 : 1;
    const key = side === 1 ? 'p1' : 'p2';
    if (state.grabs[key]) return;

    const pk = findNearestGrabbablePuck(bp.x, bp.y, side);
    if (!pk) return;

    pk.grabbedBy = key;
    pk.vx = 0;
    pk.vy = 0;
    state.grabs[key] = {
      pointerId: e.pointerId,
      puck: pk,
      side,
      lastX: pk.x,
      lastY: pk.y,
      vx: 0,
      vy: 0,
      stretched: false
    };
    try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
  });

  canvas.addEventListener('pointermove', (e) => {
    if (state.paused || state.matchOver) return;
    const g = (state.grabs.p1 && state.grabs.p1.pointerId === e.pointerId) ? state.grabs.p1
            : (state.grabs.p2 && state.grabs.p2.pointerId === e.pointerId) ? state.grabs.p2 : null;
    if (!g) return;

    const pt = getCanvasPos(e);
    const bp = screenToBoard(pt.x, pt.y);
    const pk = g.puck;
    const lx = BOARD.halfW - BOARD.puckR - 0.01;
    const nx = clamp(bp.x, -lx, lx);
    const ny = g.side === 1
      ? clamp(bp.y, BOARD.divHalfThick + BOARD.puckR + 0.02, BOARD.maxPullY)
      : clamp(bp.y, -BOARD.maxPullY, -(BOARD.divHalfThick + BOARD.puckR + 0.02));

    g.vx = (nx - g.lastX) * 28;
    g.vy = (ny - g.lastY) * 28;
    g.lastX = nx;
    g.lastY = ny;
    pk.x = nx;
    pk.y = ny;

    const nowStretched = (g.side * pk.y) > (BOARD.bandY + 0.05);
    if (nowStretched && !g.stretched) {
      g.stretched = true;
      sound.playBandStretch(clamp(pk.x, -0.85, 0.85));
    } else if (!nowStretched) {
      g.stretched = false;
    }
  });

  function releasePointer(e) {
    const key = (state.grabs.p1 && state.grabs.p1.pointerId === e.pointerId) ? 'p1'
              : (state.grabs.p2 && state.grabs.p2.pointerId === e.pointerId) ? 'p2' : null;
    if (!key) return;
    const g = state.grabs[key];
    const pk = g.puck;
    state.grabs[key] = null;
    pk.grabbedBy = null;

    const turboMult = state.turbo ? 1.24 : 1.0;
    const launch = computeSlingVelocity(pk.x, pk.y, g.side, turboMult);

    if (launch.power >= 0.08) {
      // ELASTIC SLINGSHOT LAUNCH!
      pk.vx = launch.vx;
      pk.vy = launch.vy;
      state.bandVib[key] = { amp: 0.14 + launch.power * 0.24, phase: 0, x: pk.x };
      if (key === 'p1') {
        state.p1Shots++;
        syncUI();
      }
      sound.playElasticSnap(launch.power, clamp(pk.x, -0.85, 0.85));
      addSparks(pk.x, pk.y, key === 'p1' ? '#f59e0b' : '#38e8ff', Math.round(6 + launch.power * 8), 0.75 + launch.power * 0.45);
    } else {
      // Gentle reposition flick if released in front of the elastic band
      pk.vx = clamp(g.vx * 0.45, -3.2, 3.2);
      pk.vy = clamp(g.vy * 0.45, -3.2, 3.2);
    }
  }
  canvas.addEventListener('pointerup', releasePointer);
  canvas.addEventListener('pointercancel', releasePointer);

  // --------------------------------------------------------------------------
  // 13. UI BUTTONS & MODAL HANDLERS
  // --------------------------------------------------------------------------
  dom.btnTheme.addEventListener('click', () => {
    sound.playUiClick();
    const idx = (THEME_KEYS.indexOf(state.theme) + 1) % THEME_KEYS.length;
    state.theme = THEME_KEYS[idx];
    syncModalChoices();
    syncUI();
    showToast(`לוח עץ: ${THEMES[state.theme].name}`, 1000);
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

  dom.btnPause.addEventListener('click', () => {
    if (state.matchOver) return;
    state.paused = !state.paused;
    syncUI();
  });

  dom.btnAimLine.addEventListener('click', () => {
    sound.playUiClick();
    state.showAimLine = !state.showAimLine;
    syncUI();
  });

  dom.btnTurbo.addEventListener('click', () => {
    sound.playUiClick();
    state.turbo = !state.turbo;
    syncUI();
    showToast(state.turbo ? 'מצב טורבו — גומיות על-מהירות!' : 'מצב מהירות רגילה', 1000);
  });

  dom.btnRestart.addEventListener('click', () => {
    sound.unlock();
    startNewMatch();
  });

  // Setup modal state
  let pendingMode = state.mode;
  let pendingDiff = state.diff;
  let pendingTheme = state.theme;
  let pendingRounds = state.targetRounds;

  function syncModalChoices() {
    pendingMode = state.mode;
    pendingDiff = state.diff;
    pendingTheme = state.theme;
    pendingRounds = state.targetRounds;
    dom.modeChoices.querySelectorAll('.choice-card').forEach(b => b.classList.toggle('selected', b.dataset.mode === pendingMode));
    dom.diffChoices.querySelectorAll('.choice-card').forEach(b => b.classList.toggle('selected', b.dataset.diff === pendingDiff));
    dom.themeChoices.querySelectorAll('.choice-card').forEach(b => b.classList.toggle('selected', b.dataset.theme === pendingTheme));
    dom.roundsChoices.querySelectorAll('.choice-card').forEach(b => b.classList.toggle('selected', Number(b.dataset.rounds) === pendingRounds));
    dom.aiDiffSection.style.display = pendingMode === 'ai' ? '' : 'none';
  }

  dom.modeChoices.addEventListener('click', (e) => {
    const b = e.target.closest('.choice-card');
    if (!b) return;
    pendingMode = b.dataset.mode;
    dom.modeChoices.querySelectorAll('.choice-card').forEach(el => el.classList.toggle('selected', el === b));
    dom.aiDiffSection.style.display = pendingMode === 'ai' ? '' : 'none';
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

  dom.roundsChoices.addEventListener('click', (e) => {
    const b = e.target.closest('.choice-card');
    if (!b) return;
    pendingRounds = Number(b.dataset.rounds);
    dom.roundsChoices.querySelectorAll('.choice-card').forEach(el => el.classList.toggle('selected', el === b));
  });

  dom.btnPlayNow.addEventListener('click', () => {
    sound.unlock();
    state.mode = pendingMode;
    state.diff = pendingDiff;
    state.theme = pendingTheme;
    state.targetRounds = pendingRounds;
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
  // 14. BOOT & 60 FPS RENDER LOOP
  // --------------------------------------------------------------------------
  syncStatsModal();
  syncModalChoices();
  state.paused = true;
  setupRoundPucks();
  syncUI();

  let lastTs = performance.now();
  function loop(ts) {
    const dt = Math.min(0.035, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    stepPhysics(dt);
    renderBoard();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
