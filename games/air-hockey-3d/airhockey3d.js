/* ============================================================================
 * Royal Air Hockey 3D — Photorealistic 3D Sprite Arena + 4 Dedicated AI Engines
 * 8-Substep Elastic Physics + Multi-Touch 2P + Streamed External & Offline Audio
 * ============================================================================ */
(() => {
  'use strict';

  // --------------------------------------------------------------------------
  // 1. ARENA DIMENSIONS (Normalized Logical Coordinates) & 3 LUXURY THEMES
  //    x ∈ [-1, +1] (width = 2.0), y ∈ [-1.62, +1.62] (height = 3.24)
  //    Top goal (AI / P2): y = -1.62 | Bottom goal (You / P1): y = +1.62
  // --------------------------------------------------------------------------
  const ARENA = {
    halfW: 1.0,
    halfH: 1.62,
    goalHalfW: 0.365,
    cornerR: 0.24,
    puckR: 0.088,
    malletR: 0.145
  };

  const THEMES = {
    royal: {
      name: 'אולם רויאל',
      frameTop: '#242d44',
      frameDark: '#131928',
      frameSkirt: '#0b0f1a',
      rinkTop: '#121b2e',
      rinkBot: '#0c1322',
      lineCol: 'rgba(229, 190, 114, 0.42)',
      lineStrong: '#e5be72',
      airDot: 'rgba(229, 190, 114, 0.10)',
      goalTop: '#38bdf8',
      goalBot: '#f87171',
      glowTint: 'rgba(229, 190, 114, 0.13)',
      texAlpha: 0.08
    },
    ice: {
      name: 'קרח אולימפי',
      frameTop: '#2f3d56',
      frameDark: '#1c2638',
      frameSkirt: '#111824',
      rinkTop: '#dcebf7',
      rinkBot: '#bfd8ee',
      lineCol: 'rgba(220, 38, 38, 0.45)',
      lineStrong: '#2563eb',
      airDot: 'rgba(30, 58, 138, 0.10)',
      goalTop: '#2563eb',
      goalBot: '#dc2626',
      glowTint: 'rgba(147, 197, 253, 0.16)',
      texAlpha: 0.14
    },
    cyber: {
      name: 'ניאון סייבר',
      frameTop: '#1f1636',
      frameDark: '#120c24',
      frameSkirt: '#090614',
      rinkTop: '#0d1024',
      rinkBot: '#080917',
      lineCol: 'rgba(34, 211, 238, 0.48)',
      lineStrong: '#22d3ee',
      airDot: 'rgba(232, 121, 249, 0.12)',
      goalTop: '#22d3ee',
      goalBot: '#f43f5e',
      glowTint: 'rgba(34, 211, 238, 0.14)',
      texAlpha: 0.08
    }
  };
  const THEME_KEYS = ['royal', 'ice', 'cyber'];
  const TARGET_STEPS = [5, 7, 11];

  // --------------------------------------------------------------------------
  // 2. DOM REFERENCES
  // --------------------------------------------------------------------------
  const canvas = document.getElementById('arenaCanvas');
  const ctx = canvas.getContext('2d');
  const dom = {
    arenaStage: document.getElementById('arenaStage'),
    stageToast: document.getElementById('stageToast'),
    topSub: document.getElementById('topSub'),
    btnView3d: document.getElementById('btnView3d'),
    btnTheme: document.getElementById('btnTheme'),
    btnSound: document.getElementById('btnSound'),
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
    evalP1Fill: document.getElementById('evalP1Fill'),
    evalLabel: document.getElementById('evalLabel'),
    historyRibbon: document.getElementById('historyRibbon'),
    btnPause: document.getElementById('btnPause'),
    pauseIco: document.getElementById('pauseIco'),
    pauseLbl: document.getElementById('pauseLbl'),
    btnTurbo: document.getElementById('btnTurbo'),
    turboLbl: document.getElementById('turboLbl'),
    btnTarget: document.getElementById('btnTarget'),
    targetLbl: document.getElementById('targetLbl'),
    btnRestart: document.getElementById('btnRestart'),
    setupModal: document.getElementById('setupModal'),
    btnCloseSetup: document.getElementById('btnCloseSetup'),
    modeChoices: document.getElementById('modeChoices'),
    aiConfigWrap: document.getElementById('aiConfigWrap'),
    diffChoices: document.getElementById('diffChoices'),
    targetChoices: document.getElementById('targetChoices'),
    themeChoices: document.getElementById('themeChoices'),
    statWins: document.getElementById('statWins'),
    statStreak: document.getElementById('statStreak'),
    statTopKmh: document.getElementById('statTopKmh'),
    btnPlayNow: document.getElementById('btnPlayNow'),
    endModal: document.getElementById('endModal'),
    endCrown: document.getElementById('endCrown'),
    endTitle: document.getElementById('endTitle'),
    endSub: document.getElementById('endSub'),
    endP1Num: document.getElementById('endP1Num'),
    endP2Num: document.getElementById('endP2Num'),
    endP1Lbl: document.getElementById('endP1Lbl'),
    endP2Lbl: document.getElementById('endP2Lbl'),
    endMaxKmh: document.getElementById('endMaxKmh'),
    endSaves: document.getElementById('endSaves'),
    endSmashes: document.getElementById('endSmashes'),
    btnRematch: document.getElementById('btnRematch'),
    btnEndMenu: document.getElementById('btnEndMenu')
  };

  // --------------------------------------------------------------------------
  // 3. 3D RAYMARCHED SPRITE LOADER
  // --------------------------------------------------------------------------
  const SPRITES = {};
  const SPRITE_LIST = [
    ['mallet_p1', 'sprites/mallet_player_3d.png'],
    ['mallet_p2', 'sprites/mallet_ai_3d.png'],
    ['puck', 'sprites/puck_3d.png'],
    ['puck_fire', 'sprites/puck_fire_3d.png'],
    ['rink', 'sprites/rink_surface.png']
  ];
  let staticDirty = true;
  for (const [k, src] of SPRITE_LIST) {
    const im = new Image();
    if (k === 'rink') im.onload = () => { staticDirty = true; };
    im.src = src;
    SPRITES[k] = im;
  }
  function spriteReady(k) {
    const im = SPRITES[k];
    return im && im.complete && im.naturalWidth > 0;
  }

  // --------------------------------------------------------------------------
  // 4. STREAMED EXTERNAL + OFFLINE STUDIO SOUND ENGINE (sounds.json)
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
      this.lastWallMs = 0;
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
          if (Math.abs(ch[i]) > 0.030) return Math.max(0, (i - Math.floor(sr * 0.002)) / sr);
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
          const finalVol = Math.min(1.2, Math.max(0.05, vol * entry.gain));
          const playDur = entry.dur / Math.max(0.65, rate);
          g.gain.setValueAtTime(finalVol, t);
          if (playDur > 0.04) {
            g.gain.setValueAtTime(finalVol, t + Math.max(0.01, playDur - 0.025));
            g.gain.exponentialRampToValueAtTime(0.001, t + playDur);
          }
          if (typeof this.ctx.createStereoPanner === 'function') {
            const p = this.ctx.createStereoPanner();
            p.pan.setValueAtTime(Math.max(-0.82, Math.min(0.82, panX)), t);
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
    playMalletHit(intensity = 0.7, panX = 0, isSmash = false) {
      if (this.muted) return;
      this.unlock();
      this.vibrate(isSmash ? 30 : Math.round(14 + intensity * 10));
      if (isSmash) {
        this.playSample('smash', 0.96, 1.05, panX);
        this.playSample('mallet_hit', 0.92, 1.26, panX);
        return;
      }
      const rate = 0.92 + intensity * 0.36 + (Math.random() - 0.5) * 0.06;
      if (this.playSample('mallet_hit', 0.45 + intensity * 0.55, rate, panX)) return;
      this.playTone(720 + intensity * 260, 260, 0.06, 0.28);
    }
    playWallHit(intensity = 0.5, panX = 0) {
      const now = performance.now();
      if (now - this.lastWallMs < 38) return;
      this.lastWallMs = now;
      if (this.muted) return;
      this.unlock();
      if (intensity > 0.55) this.vibrate(10);
      const rate = 0.96 + intensity * 0.38;
      if (this.playSample('wall', 0.32 + intensity * 0.58, rate, panX)) return;
      this.playTone(940, 420, 0.045, 0.16);
    }
    playGoal(playerScored) {
      if (this.muted) return;
      this.unlock();
      this.vibrate(playerScored ? 42 : 24);
      if (playerScored) {
        if (!this.playSample('goal_player', 0.90, 1.0, 0)) this.playNotes([523.25, 659.25, 783.99, 1046.5], 0.18);
      } else {
        if (!this.playSample('goal_ai', 0.85, 0.82, 0)) this.playNotes([392, 329.63, 261.63], 0.16);
      }
    }
    playMatchEnd(playerWon) {
      if (this.muted) return;
      this.unlock();
      this.vibrate(playerWon ? 50 : 24);
      if (playerWon) {
        this.playSample('goal_player', 0.92, 1.0, 0);
        setTimeout(() => this.playSample('cheer', 0.65, 1.0, 0), 260);
      } else {
        this.playNotes([392, 349.23, 293.66], 0.18);
      }
    }
    playWhistle() {
      if (this.muted) return;
      this.unlock();
      this.playSample('whistle', 0.65, 1.08, 0);
    }
    playTone(f1, f2, dur, vol) {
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
    playNotes(freqs, vol = 0.16) {
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      freqs.forEach((f, i) => {
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = 'triangle';
        const st = t + i * 0.08;
        o.frequency.setValueAtTime(f, st);
        g.gain.setValueAtTime(vol, st);
        g.gain.exponentialRampToValueAtTime(0.001, st + 0.24);
        o.connect(g); g.connect(this.ctx.destination);
        o.start(st); o.stop(st + 0.26);
      });
    }
  }
  const sound = new SoundEngine();

  // --------------------------------------------------------------------------
  // 5. FOUR SEPARATE DEDICATED AI ENGINES (Novice / Tactical / Master / Grandmaster)
  // --------------------------------------------------------------------------
  function clamp(v, a, b) {
    return v < a ? a : (v > b ? b : v);
  }

  // Analytic wall-bank bounce predictor: exact X where puck crosses targetY after 0..N wall rebounds!
  function predictPuckXAtY(puck, targetY, maxBounces = 3) {
    if (Math.abs(puck.vy) < 0.08) return puck.x;
    const dt = (targetY - puck.y) / puck.vy;
    if (dt < 0 || dt > 2.2) return puck.x;
    const minX = -ARENA.halfW + ARENA.puckR;
    const maxX = ARENA.halfW - ARENA.puckR;
    const span = maxX - minX;
    let rawX = puck.x + puck.vx * dt;
    let bounces = 0;
    while ((rawX < minX || rawX > maxX) && bounces < maxBounces) {
      if (rawX < minX) rawX = minX + (minX - rawX);
      else if (rawX > maxX) rawX = maxX - (rawX - maxX);
      bounces++;
    }
    return clamp(rawX, minX, maxX);
  }

  // Shared Wall & Corner Recovery Intelligence for ALL 4 AI Engines:
  // 1) If AI just pinched/bounced puck near a rail, back off cleanly so puck rolls free.
  // 2) If puck sits near a side wall or top corner in AI's half, approach from ABOVE/OUTSIDE
  //    to scoop it cleanly INWARD & DOWNWARD toward the player — NEVER pushing it into the wall!
  function resolveAiWallAndCorner(ai, puck, baseMaxSpd) {
    // Active retreat cooldown right after releasing a wall pinch
    if (ai.retreatTimer > 0) {
      return {
        tx: clamp(puck.x * 0.35, -0.42, 0.42),
        ty: clamp(Math.max(puck.y + 0.38, -1.12), -1.18, -0.42),
        maxSpd: baseMaxSpd * 1.12,
        status: 'מתארגן מחדש'
      };
    }

    if (puck.y >= -0.02) return null;

    const nearSideWall = Math.abs(puck.x) > (ARENA.halfW - 0.30);
    const nearTopWall = puck.y < (-ARENA.halfH + 0.34);
    const nearCorner = nearSideWall && nearTopWall;

    if (!nearSideWall && !nearTopWall) return null;

    const sgnX = puck.x >= 0 ? 1 : -1;
    const dist = Math.hypot(ai.x - puck.x, ai.y - puck.y);

    // If puck is tucked deep in top-left or top-right corner
    if (nearCorner) {
      // If AI is already crowding/pinning the corner from inside, step back first!
      const aiCrowdingFromInside = dist < 0.34 && (ai.y > puck.y + 0.04 || Math.abs(ai.x) < Math.abs(puck.x) - 0.03);
      if (aiCrowdingFromInside) {
        ai.retreatTimer = 0.28;
        return {
          tx: -sgnX * 0.22,
          ty: -1.02,
          maxSpd: baseMaxSpd * 1.15,
          status: 'משחרר מהפינה'
        };
      }
      // Safe scoop: position slightly ABOVE/BELOW? In top corner, swipe from center-top edge outward->downward
      // so contact normal pushes puck cleanly DOWN-INWARD into open rink!
      const approachX = clamp(puck.x - sgnX * 0.06, -ARENA.halfW + ARENA.malletR, ARENA.halfW - ARENA.malletR);
      const approachY = clamp(puck.y - 0.14, -ARENA.halfH + ARENA.malletR, -0.35);
      // If mallet is already above/behind the corner puck, drive down-inward cleanly!
      if (ai.y <= puck.y + 0.04 && dist < 0.30) {
        return {
          tx: puck.x - sgnX * 0.32,
          ty: puck.y + 0.42,
          maxSpd: baseMaxSpd * 1.15,
          status: 'מחלץ מהפינה!'
        };
      }
      return { tx: approachX, ty: approachY, maxSpd: baseMaxSpd, status: 'עוקף את הפינה' };
    }

    // Side-wall rail puck (far left or far right rail in AI half)
    if (nearSideWall) {
      // If AI is below the puck or pushing straight sideways into the wall, loop ABOVE it first!
      if (ai.y > puck.y - 0.04) {
        return {
          tx: clamp(puck.x - sgnX * 0.26, -ARENA.halfW + ARENA.malletR + 0.04, ARENA.halfW - ARENA.malletR - 0.04),
          ty: clamp(puck.y - 0.26, -ARENA.halfH + ARENA.malletR + 0.04, -0.32),
          maxSpd: baseMaxSpd * 1.08,
          status: 'עוקף לאגף'
        };
      }
      // AI is already above the rail puck: slice down & slightly inward so puck rockets away from wall!
      return {
        tx: clamp(puck.x - sgnX * 0.05, -ARENA.halfW + ARENA.malletR, ARENA.halfW - ARENA.malletR),
        ty: clamp(puck.y + 0.16, -ARENA.halfH + ARENA.malletR + 0.06, -ARENA.malletR - 0.03),
        maxSpd: baseMaxSpd * 1.10,
        status: 'מעיף מהקיר! ⚡'
      };
    }

    // Near top back wall (outside goal mouth): sweep sideways/downward safely, NEVER into own net!
    if (nearTopWall && Math.abs(puck.x) > ARENA.goalHalfW * 0.72) {
      if (ai.y > puck.y + 0.08 && Math.abs(ai.x - puck.x) < 0.24) {
        // Step aside toward goal side so we don't jam it into back wall
        return {
          tx: clamp(puck.x - sgnX * 0.30, -0.45, 0.45),
          ty: -1.16,
          maxSpd: baseMaxSpd * 1.08,
          status: 'מפנה קו שער'
        };
      }
      return {
        tx: clamp(puck.x + sgnX * 0.04, -ARENA.halfW + ARENA.malletR, ARENA.halfW - ARENA.malletR),
        ty: clamp(puck.y + 0.18, -ARENA.halfH + ARENA.malletR, -0.30),
        maxSpd: baseMaxSpd,
        status: 'מרחיק מהשער'
      };
    }

    return null;
  }

  // ENGINE 1: NOVICE (ELO 850) — Casual Learner (forgiving speed, smart wall/corner clearance)
  class NoviceAirHockeyAI {
    constructor() {
      this.id = 'novice';
      this.name = 'AI מתחיל';
      this.elo = 'ELO 850';
      this.scoreMult = 1.0;
      this.wobblePhase = 0;
      this.statusText = 'משחק רגוע';
    }
    computeTarget(dt, ai, puck, player) {
      this.wobblePhase += dt * 2.1;
      const wobble = Math.sin(this.wobblePhase) * 0.12;
      const maxSpd = 2.15;

      const wallFix = resolveAiWallAndCorner(ai, puck, maxSpd);
      if (wallFix) {
        this.statusText = wallFix.status;
        return { tx: wallFix.tx, ty: wallFix.ty, maxSpd: wallFix.maxSpd };
      }

      let tx = 0, ty = -1.24;
      if (puck.y < -0.05) {
        if (puck.y < ai.y - 0.05) {
          // Move around behind puck instead of hitting own goal
          tx = clamp(puck.x + (puck.x >= 0 ? -0.26 : 0.26), -0.78, 0.78);
          ty = clamp(puck.y - 0.20, -ARENA.halfH + ARENA.malletR + 0.06, -0.40);
          this.statusText = 'חוזר להגנה';
        } else {
          tx = puck.x + wobble;
          ty = clamp(puck.y + 0.06, -ARENA.halfH + ARENA.malletR + 0.08, -ARENA.malletR - 0.06);
          this.statusText = 'מתקרב לדיסקית';
        }
      } else {
        tx = puck.x * 0.48 + wobble * 0.6;
        ty = -1.24;
        this.statusText = 'מגן על השער';
      }
      return { tx, ty, maxSpd };
    }
  }

  // ENGINE 2: TACTICAL (ELO 1450) — Solid Crease Defender + Direct Strikes + Wall Clearance
  class TacticalAirHockeyAI {
    constructor() {
      this.id = 'tactical';
      this.name = 'AI טקטיקן';
      this.elo = 'ELO 1450';
      this.scoreMult = 1.4;
      this.statusText = 'מגן על השער';
    }
    computeTarget(dt, ai, puck, player) {
      const maxSpd = 3.20;
      const wallFix = resolveAiWallAndCorner(ai, puck, maxSpd);
      if (wallFix) {
        this.statusText = wallFix.status;
        return { tx: wallFix.tx, ty: wallFix.ty, maxSpd: wallFix.maxSpd };
      }

      let tx = 0, ty = -1.28;
      if (puck.y < -0.04) {
        if (puck.y < ai.y - 0.04) {
          tx = puck.x + (puck.x > 0 ? -0.26 : 0.26);
          ty = clamp(puck.y - 0.18, -ARENA.halfH + ARENA.malletR + 0.05, -0.4);
          this.statusText = 'חוזר להגנה';
        } else {
          tx = puck.x + (puck.x > 0 ? -0.04 : 0.04);
          ty = clamp(puck.y + 0.08, -ARENA.halfH + ARENA.malletR + 0.10, -ARENA.malletR - 0.04);
          this.statusText = 'תוקף לשער!';
        }
      } else if (puck.vy < -0.4) {
        const predX = predictPuckXAtY(puck, -1.26, 1);
        tx = clamp(predX, -ARENA.goalHalfW - 0.18, ARENA.goalHalfW + 0.18);
        ty = -1.26;
        this.statusText = 'מתכונן לעצירה';
      } else {
        tx = clamp(puck.x * 0.55, -0.45, 0.45);
        ty = -1.22;
        this.statusText = 'שומר עמדה';
      }
      return { tx, ty, maxSpd };
    }
  }

  // ENGINE 3: MASTER (ELO 2050) — Wall-Bounce Predictor + Angled Corner Strikes + Smart Wall Scoop
  class MasterAirHockeyAI {
    constructor() {
      this.id = 'master';
      this.name = 'AI אמן';
      this.elo = 'ELO 2050';
      this.scoreMult = 2.0;
      this.statusText = 'מנתח זווית';
    }
    computeTarget(dt, ai, puck, player) {
      const maxSpd = 4.45;
      const wallFix = resolveAiWallAndCorner(ai, puck, maxSpd);
      if (wallFix) {
        this.statusText = wallFix.status;
        return { tx: wallFix.tx, ty: wallFix.ty, maxSpd: wallFix.maxSpd };
      }

      let tx = 0, ty = -1.26;
      const puckBehind = puck.y < ai.y - 0.03;
      if (puck.y < 0.02) {
        if (puckBehind) {
          const sideSign = puck.x >= 0 ? -1 : 1;
          tx = clamp(puck.x + sideSign * 0.28, -ARENA.halfW + ARENA.malletR + 0.05, ARENA.halfW - ARENA.malletR - 0.05);
          ty = -ARENA.halfH + ARENA.malletR + 0.06;
          this.statusText = 'חסימה מהירה!';
        } else {
          const openCornerX = player.x > 0 ? -0.24 : 0.24;
          const dx = openCornerX - puck.x;
          const dy = ARENA.halfH - puck.y;
          const len = Math.hypot(dx, dy) || 1;
          tx = puck.x - (dx / len) * 0.075;
          ty = puck.y - (dy / len) * 0.065;
          this.statusText = 'יריית זווית חדה! ⚡';
        }
      } else if (puck.vy < -0.25) {
        const predX = predictPuckXAtY(puck, -1.22, 2);
        tx = clamp(predX, -ARENA.goalHalfW - 0.24, ARENA.goalHalfW + 0.24);
        ty = -1.22;
        this.statusText = 'מחשב ריבאונד';
      } else {
        tx = clamp(puck.x * 0.62, -0.48, 0.48);
        ty = -1.16;
        this.statusText = 'דרוך להתקפה';
      }
      return { tx, ty, maxSpd };
    }
  }

  // ENGINE 4: GRANDMASTER (ELO 2550) — Multi-Bounce Raycast + Bank Shots + Power Smashes + Corner Mastery
  class GrandmasterAirHockeyAI {
    constructor() {
      this.id = 'grandmaster';
      this.name = 'AI רב-אמן';
      this.elo = 'ELO 2550';
      this.scoreMult = 3.0;
      this.statusText = 'נעול על המטרה';
    }
    computeTarget(dt, ai, puck, player) {
      const maxSpd = 5.90;
      const wallFix = resolveAiWallAndCorner(ai, puck, maxSpd);
      if (wallFix) {
        this.statusText = wallFix.status;
        return { tx: wallFix.tx, ty: wallFix.ty, maxSpd: wallFix.maxSpd };
      }

      let tx = 0, ty = -1.28;
      const puckSpd = Math.hypot(puck.vx, puck.vy);
      const puckBehind = puck.y < ai.y - 0.02;

      if (puck.y < 0.06) {
        if (puckBehind) {
          const guardX = clamp(puck.x * 0.7, -ARENA.goalHalfW, ARENA.goalHalfW);
          tx = Math.abs(puck.x - guardX) < 0.18 ? (puck.x >= 0 ? puck.x - 0.25 : puck.x + 0.25) : guardX;
          ty = -ARENA.halfH + ARENA.malletR + 0.05;
          this.statusText = 'הצלה על קו השער!';
        } else {
          let targetGoalX = player.x >= 0 ? -0.27 : 0.27;
          if (Math.abs(player.x - targetGoalX) < 0.26) {
            targetGoalX = player.x >= 0 ? -1.45 : 1.45;
          }
          const predY = clamp(puck.y + puck.vy * 0.055, -ARENA.halfH + ARENA.malletR + 0.08, -ARENA.malletR - 0.03);
          const predX = clamp(puck.x + puck.vx * 0.055, -ARENA.halfW + ARENA.puckR, ARENA.halfW - ARENA.puckR);
          const dx = targetGoalX - predX;
          const dy = ARENA.halfH - predY;
          const len = Math.hypot(dx, dy) || 1;
          const distToPuck = Math.hypot(ai.x - predX, ai.y - predY);

          if (distToPuck < 0.34) {
            tx = predX + (dx / len) * 0.14;
            ty = predY + (dy / len) * 0.14;
            this.statusText = 'סמאש רב-אמן! 🔥';
          } else {
            tx = predX - (dx / len) * 0.09;
            ty = predY - (dy / len) * 0.09;
            this.statusText = 'תוקף בפינה פתוחה!';
          }
        }
      } else if (puck.vy < -0.15) {
        const interceptY = puckSpd > 3.6 ? -1.30 : -1.16;
        const predX = predictPuckXAtY(puck, interceptY, 4);
        tx = clamp(predX, -ARENA.goalHalfW - 0.26, ARENA.goalHalfW + 0.26);
        ty = interceptY;
        this.statusText = 'חוסם מסלול מדויק';
      } else {
        tx = clamp(puck.x * 0.58, -0.42, 0.42);
        ty = -1.18;
        this.statusText = 'נעול על המטרה';
      }
      return { tx, ty, maxSpd };
    }
  }

  const AI_ENGINES = {
    novice: new NoviceAirHockeyAI(),
    tactical: new TacticalAirHockeyAI(),
    master: new MasterAirHockeyAI(),
    grandmaster: new GrandmasterAirHockeyAI()
  };

  // --------------------------------------------------------------------------
  // 6. GAME STATE & PERSISTENT STATS
  // --------------------------------------------------------------------------
  const STATS_KEY = 'omnibeat_royal_airhockey3d_stats_v1';
  function loadStats() {
    try {
      const s = JSON.parse(localStorage.getItem(STATS_KEY) || '{}');
      return { wins: s.wins || 0, streak: s.streak || 0, bestStreak: s.bestStreak || 0, topKmh: s.topKmh || 0 };
    } catch (_) {
      return { wins: 0, streak: 0, bestStreak: 0, topKmh: 0 };
    }
  }
  function saveStats(st) {
    try { localStorage.setItem(STATS_KEY, JSON.stringify(st)); } catch (_) {}
  }

  const state = {
    mode: 'ai',          // 'ai' | 'pvp'
    diff: 'tactical',    // 'novice' | 'tactical' | 'master' | 'grandmaster'
    targetGoals: 7,      // 5 | 7 | 11
    turbo: false,
    theme: 'royal',
    view3d: true,
    view3dFactor: 1.0,
    paused: false,
    matchOver: false,

    p1Score: 0,
    p2Score: 0,
    maxKmhMatch: 0,
    lastKmh: 0,
    p1Saves: 0,
    p1Smashes: 0,
    eventLog: [],

    // Entities in logical arena space
    puck: { x: 0, y: 0.35, vx: 0, vy: 0, trail: [], stuckTime: 0, anchorX: 0, anchorY: 0.35 },
    p1: { x: 0, y: 1.18, tx: 0, ty: 1.18, vx: 0, vy: 0, pointerId: null, recoil: 0, hitFxCd: 0, retreatTimer: 0 },
    p2: { x: 0, y: -1.18, tx: 0, ty: -1.18, vx: 0, vy: 0, pointerId: null, recoil: 0, hitFxCd: 0, retreatTimer: 0 },

    // Goal pause & visual FX
    goalPauseTimer: 0,
    goalFlashTop: 0,
    goalFlashBot: 0,
    shake: 0,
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

  function flashDelta(el, txt) {
    el.textContent = txt;
    el.classList.add('show');
    setTimeout(() => el.classList.remove('show'), 1400);
  }

  function addSparks(x, y, color, count = 10, speedMul = 1.0) {
    const cap = Math.min(count, 16);
    for (let i = 0; i < cap; i++) {
      if (state.sparks.length >= 36) state.sparks.shift();
      const a = Math.random() * Math.PI * 2;
      const spd = (0.7 + Math.random() * 2.2) * speedMul;
      state.sparks.push({
        x, y, z: 0.04,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        vz: 0.4 + Math.random() * 1.1,
        color,
        age: 0,
        maxAge: 0.30 + Math.random() * 0.14
      });
    }
  }

  function addRipple(x, y, color, maxRad = 0.32) {
    if (state.ripples.length >= 6) state.ripples.shift();
    state.ripples.push({ x, y, color, maxRad, age: 0, maxAge: 0.34 });
  }

  // --------------------------------------------------------------------------
  // 7. 3D PERSPECTIVE ARENA PROJECTION & EXACT INVERSE PICKING
  // --------------------------------------------------------------------------
  let CW = 360, CH = 480, DPR = 1;
  let cachedCanvasRect = { left: 0, top: 0 };
  const staticCanvas = document.createElement('canvas');
  const sctx = staticCanvas.getContext('2d');
  const geom = {
    cx: 180, topY: 16, botY: 464,
    topHalfW: 118, botHalfW: 162,
    padU: 0.062, padV: 0.042
  };

  function refreshCanvasRect() {
    const r = canvas.getBoundingClientRect();
    cachedCanvasRect.left = r.left;
    cachedCanvasRect.top = r.top;
  }

  function resizeCanvas() {
    const rect = dom.arenaStage.getBoundingClientRect();
    CW = Math.max(240, rect.width);
    CH = Math.max(280, rect.height);
    DPR = Math.min(window.devicePixelRatio || 1, 1.5);
    const pw = Math.round(CW * DPR);
    const ph = Math.round(CH * DPR);
    canvas.width = pw;
    canvas.height = ph;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    staticCanvas.width = pw;
    staticCanvas.height = ph;
    sctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    staticDirty = true;
    refreshCanvasRect();
  }
  window.addEventListener('resize', resizeCanvas);
  window.addEventListener('scroll', refreshCanvasRect, { passive: true });
  resizeCanvas();

  function updateArenaGeometry() {
    const f3d = state.view3dFactor;
    const availH = CH - 22;
    const availW = CW - 16;
    const boardH = Math.min(availH, availW * 1.66);
    const botW = Math.min(availW * 0.95, boardH * 0.65);
    const topW = botW * (1.0 - 0.21 * f3d);

    geom.cx = CW * 0.5;
    geom.topY = (CH - boardH) * 0.5 - 5 * f3d;
    geom.botY = geom.topY + boardH;
    geom.topHalfW = topW * 0.5;
    geom.botHalfW = botW * 0.5;
  }

  function projectOuter(u, v, zLift = 0) {
    const f3d = state.view3dFactor;
    const p = Math.pow(Math.max(0, Math.min(1, v)), 1.0 + 0.16 * f3d);
    const halfW = geom.topHalfW + (geom.botHalfW - geom.topHalfW) * p;
    const y = geom.topY + (geom.botY - geom.topY) * p;
    const x = geom.cx + (u - 0.5) * 2 * halfW;
    const scale = halfW; // 1 logical X unit = halfW pixels at depth p!
    return { x, y: y - zLift * scale * (0.45 + 0.25 * f3d), scale, p };
  }

  function projectArena(ax, ay, zLift = 0) {
    const u = geom.padU + ((ax + ARENA.halfW) / (2 * ARENA.halfW)) * (1 - geom.padU * 2);
    const v = geom.padV + ((ay + ARENA.halfH) / (2 * ARENA.halfH)) * (1 - geom.padV * 2);
    return projectOuter(u, v, zLift);
  }

  // Exact analytical inverse of projectArena so touch tracks finger 1:1 across 3D perspective!
  function screenToArena(sx, sy) {
    const f3d = state.view3dFactor;
    const h = geom.botY - geom.topY;
    if (h <= 1) return { x: 0, y: 1.0 };
    const p = clamp((sy - geom.topY) / h, 0.001, 0.999);
    const v = Math.pow(p, 1.0 / (1.0 + 0.16 * f3d));
    const halfW = geom.topHalfW + (geom.botHalfW - geom.topHalfW) * p;
    const u = 0.5 + (sx - geom.cx) / (2 * halfW);

    const nx = (u - geom.padU) / (1 - geom.padU * 2);
    const ny = (v - geom.padV) / (1 - geom.padV * 2);
    return {
      x: (nx * 2 - 1) * ARENA.halfW,
      y: (ny * 2 - 1) * ARENA.halfH
    };
  }

  // --------------------------------------------------------------------------
  // 8. MATCH LIFECYCLE & SERVE PLACEMENT
  // --------------------------------------------------------------------------
  function resetFaceoff(serveTo = 'p1') {
    state.puck.x = 0;
    state.puck.y = serveTo === 'p1' ? 0.36 : (serveTo === 'p2' ? -0.36 : 0);
    state.puck.vx = 0;
    state.puck.vy = 0;
    state.puck.trail = [];
    state.puck.stuckTime = 0;
    state.puck.anchorX = state.puck.x;
    state.puck.anchorY = state.puck.y;

    state.p1.x = 0; state.p1.y = 1.18; state.p1.tx = 0; state.p1.ty = 1.18; state.p1.vx = 0; state.p1.vy = 0; state.p1.hitFxCd = 0; state.p1.retreatTimer = 0;
    state.p2.x = 0; state.p2.y = -1.18; state.p2.tx = 0; state.p2.ty = -1.18; state.p2.vx = 0; state.p2.vy = 0; state.p2.hitFxCd = 0; state.p2.retreatTimer = 0;
  }

  function startNewMatch() {
    state.p1Score = 0;
    state.p2Score = 0;
    state.maxKmhMatch = 0;
    state.lastKmh = 0;
    state.p1Saves = 0;
    state.p1Smashes = 0;
    state.eventLog = [];
    state.paused = false;
    state.matchOver = false;
    state.goalPauseTimer = 0;
    state.goalFlashTop = 0;
    state.goalFlashBot = 0;
    state.shake = 0;
    state.sparks = [];
    state.ripples = [];
    state.p1.pointerId = null;
    state.p2.pointerId = null;

    resetFaceoff('p1');
    dom.endModal.classList.add('hidden');
    syncUI();
    sound.playWhistle();
    showToast('הפנים לקרח! 🏒', 1100);
  }

  function scoreGoal(scorer) {
    if (state.goalPauseTimer > 0 || state.matchOver) return;
    const kmh = Math.round(state.lastKmh);

    if (scorer === 'p1') {
      state.p1Score++;
      state.goalFlashTop = 1.0;
      state.shake = 0.32;
      addSparks(state.puck.x, -ARENA.halfH + 0.05, '#f8de9d', 26, 1.3);
      addSparks(state.puck.x, -ARENA.halfH + 0.05, '#f87171', 16, 1.1);
      flashDelta(dom.botDelta, 'GOAL!');
      state.eventLog.push({ num: state.eventLog.length + 1, scorer: 'p1', text: kmh > 0 ? `גול שלך ⚡ ${kmh} קמ"ש` : 'גול שלך!' });
      sound.playGoal(true);
      showToast(kmh >= 95 ? `🔥 גול פגז! ${kmh} קמ"ש!` : 'גול שלך! 🏆', 1350);
    } else {
      state.p2Score++;
      state.goalFlashBot = 1.0;
      state.shake = 0.28;
      addSparks(state.puck.x, ARENA.halfH - 0.05, '#38bdf8', 24, 1.2);
      flashDelta(dom.topDelta, 'GOAL!');
      state.eventLog.push({ num: state.eventLog.length + 1, scorer: 'p2', text: state.mode === 'pvp' ? 'גול שחקן 2' : 'גול יריב' });
      sound.playGoal(false);
      showToast(state.mode === 'pvp' ? 'גול שחקן 2! 🔵' : 'שער ליריב!', 1250);
    }

    // Check match victory!
    if (state.p1Score >= state.targetGoals || state.p2Score >= state.targetGoals) {
      state.matchOver = true;
      state.puck.vx = 0; state.puck.vy = 0;
      syncUI();
      setTimeout(() => finishMatch(), 780);
    } else {
      state.goalPauseTimer = 1.05;
      // Hide puck cleanly in pocket during brief celebration then serve to conceded player
      state.puck.vx = 0; state.puck.vy = 0;
      state.puck.y = scorer === 'p1' ? -ARENA.halfH - 0.5 : ARENA.halfH + 0.5;
      state.nextServeTo = scorer === 'p1' ? 'p2' : 'p1';
      syncUI();
    }
  }

  function finishMatch() {
    const p1Won = state.p1Score > state.p2Score;
    const ai = getActiveAI();

    if (state.mode === 'pvp') {
      dom.endCrown.textContent = '👑';
      dom.endTitle.textContent = p1Won ? 'שחקן 1 (אדום) ניצח!' : 'שחקן 2 (כחול) ניצח!';
      dom.endSub.textContent = `ניצחון ${state.p1Score} : ${state.p2Score} בזירה!`;
      sound.playMatchEnd(true);
    } else if (p1Won) {
      dom.endCrown.textContent = '🏆';
      dom.endTitle.textContent = 'ניצחון מלכותי!';
      dom.endSub.textContent = `גברת על ${ai.name} (${ai.elo}) בתוצאה ${state.p1Score} : ${state.p2Score}!`;
      state.stats.wins++;
      state.stats.streak++;
      if (state.stats.streak > state.stats.bestStreak) state.stats.bestStreak = state.stats.streak;
      if (state.maxKmhMatch > state.stats.topKmh) state.stats.topKmh = Math.round(state.maxKmhMatch);
      saveStats(state.stats);
      const bridgeScore = Math.round((state.p1Score * 120 + (state.p1Score - state.p2Score) * 75 + state.maxKmhMatch * 2) * ai.scoreMult);
      try {
        if (window.OmniBeatGameBridge && typeof window.OmniBeatGameBridge.saveBestScore === 'function') {
          window.OmniBeatGameBridge.saveBestScore(bridgeScore);
        }
      } catch (_) {}
      sound.playMatchEnd(true);
    } else {
      dom.endCrown.textContent = '⚔️';
      dom.endTitle.textContent = `${ai.name} ניצח`;
      dom.endSub.textContent = 'נסה חבטות ריבאונד מהקירות — משחק חוזר!';
      state.stats.streak = 0;
      if (state.maxKmhMatch > state.stats.topKmh) state.stats.topKmh = Math.round(state.maxKmhMatch);
      saveStats(state.stats);
      sound.playMatchEnd(false);
    }

    dom.endP1Num.textContent = state.p1Score;
    dom.endP2Num.textContent = state.p2Score;
    dom.endP1Lbl.textContent = state.mode === 'pvp' ? 'שחקן 1 (אדום)' : 'אתה (אדום)';
    dom.endP2Lbl.textContent = state.mode === 'pvp' ? 'שחקן 2 (כחול)' : ai.name;
    dom.endMaxKmh.textContent = Math.round(state.maxKmhMatch);
    dom.endSaves.textContent = state.p1Saves;
    dom.endSmashes.textContent = state.p1Smashes;
    dom.endModal.classList.remove('hidden');
    syncStatsModal();
  }

  // --------------------------------------------------------------------------
  // 9. 8-SUBSTEP CONTINUOUS 60 FPS AIR HOCKEY PHYSICS ENGINE
  // --------------------------------------------------------------------------
  function stepPhysics(dt) {
    // Decay visual FX
    state.goalFlashTop = Math.max(0, state.goalFlashTop - dt * 1.9);
    state.goalFlashBot = Math.max(0, state.goalFlashBot - dt * 1.9);
    state.shake = Math.max(0, state.shake - dt * 3.4);
    state.p1.recoil = Math.max(0, state.p1.recoil - dt * 7);
    state.p2.recoil = Math.max(0, state.p2.recoil - dt * 7);
    state.p1.hitFxCd = Math.max(0, state.p1.hitFxCd - dt);
    state.p2.hitFxCd = Math.max(0, state.p2.hitFxCd - dt);
    state.p2.retreatTimer = Math.max(0, state.p2.retreatTimer - dt);

    // Particles & ripples always update smoothly
    for (let i = state.sparks.length - 1; i >= 0; i--) {
      const sp = state.sparks[i];
      sp.age += dt;
      if (sp.age >= sp.maxAge) { state.sparks.splice(i, 1); continue; }
      sp.vz -= 3.6 * dt;
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.z = Math.max(0, sp.z + sp.vz * dt);
    }
    for (let i = state.ripples.length - 1; i >= 0; i--) {
      const rp = state.ripples[i];
      rp.age += dt;
      if (rp.age >= rp.maxAge) state.ripples.splice(i, 1);
    }

    if (state.paused || state.matchOver) return;

    if (state.goalPauseTimer > 0) {
      state.goalPauseTimer -= dt;
      if (state.goalPauseTimer <= 0) {
        state.goalPauseTimer = 0;
        resetFaceoff(state.nextServeTo || 'p1');
        sound.playWhistle();
      }
      return;
    }

    const speedMult = state.turbo ? 1.24 : 1.0;
    const maxPuckSpeed = 6.2 * speedMult;
    const substeps = 8;
    const h = dt / substeps;

    const p1 = state.p1;
    const p2 = state.p2;
    const pk = state.puck;

    // 1. Clamp Player 1 target strictly inside bottom half
    const minX = -ARENA.halfW + ARENA.malletR;
    const maxX = ARENA.halfW - ARENA.malletR;
    p1.tx = clamp(p1.tx, minX, maxX);
    p1.ty = clamp(p1.ty, ARENA.malletR + 0.02, ARENA.halfH - ARENA.malletR);

    // 2. Compute Player 2 / AI target inside top half
    let aiMaxSpd = 9.5;
    if (state.mode === 'ai') {
      const res = getActiveAI().computeTarget(dt, p2, pk, p1);
      p2.tx = clamp(res.tx, minX, maxX);
      p2.ty = clamp(res.ty, -ARENA.halfH + ARENA.malletR, -ARENA.malletR - 0.02);
      aiMaxSpd = res.maxSpd * speedMult;
    } else {
      p2.tx = clamp(p2.tx, minX, maxX);
      p2.ty = clamp(p2.ty, -ARENA.halfH + ARENA.malletR, -ARENA.malletR - 0.02);
    }

    const prevP1x = p1.x, prevP1y = p1.y;
    const prevP2x = p2.x, prevP2y = p2.y;

    for (let s = 0; s < substeps; s++) {
      // Smooth snappy mallet movement (zero lag for touch, velocity-limited for AI)
      const p1Smooth = 1 - Math.exp(-h * 34);
      const nx1 = p1.x + (p1.tx - p1.x) * p1Smooth;
      const ny1 = p1.y + (p1.ty - p1.y) * p1Smooth;
      p1.vx = (nx1 - p1.x) / h;
      p1.vy = (ny1 - p1.y) / h;
      p1.x = nx1;
      p1.y = ny1;

      if (state.mode === 'ai') {
        const dx = p2.tx - p2.x, dy = p2.ty - p2.y;
        const dist = Math.hypot(dx, dy);
        const stepLim = aiMaxSpd * h;
        const mv = dist > stepLim ? (stepLim / (dist || 1)) : 1.0;
        const nx2 = p2.x + dx * mv;
        const ny2 = p2.y + dy * mv;
        p2.vx = (nx2 - p2.x) / h;
        p2.vy = (ny2 - p2.y) / h;
        p2.x = nx2;
        p2.y = ny2;
      } else {
        const p2Smooth = 1 - Math.exp(-h * 34);
        const nx2 = p2.x + (p2.tx - p2.x) * p2Smooth;
        const ny2 = p2.y + (p2.ty - p2.y) * p2Smooth;
        p2.vx = (nx2 - p2.x) / h;
        p2.vy = (ny2 - p2.y) / h;
        p2.x = nx2;
        p2.y = ny2;
      }

      // Advance puck with realistic low air-cushion friction
      const drag = Math.pow(0.992, h * 60);
      pk.vx *= drag;
      pk.vy *= drag;
      pk.x += pk.vx * h;
      pk.y += pk.vy * h;

      const limX = ARENA.halfW - ARENA.puckR;
      const limY = ARENA.halfH - ARENA.puckR;

      // Mallet-to-Puck Elastic Collisions (with Anti-Pinch Wall Squeeze Release & FX Cooldown!)
      for (const [m, isP1] of [[p1, true], [p2, false]]) {
        const dx = pk.x - m.x;
        const dy = pk.y - m.y;
        const dist = Math.hypot(dx, dy);
        const minDist = ARENA.puckR + ARENA.malletR;

        if (dist < minDist && dist > 1e-5) {
          const nx = dx / dist;
          const ny = dy / dist;
          const targetPkX = m.x + nx * (minDist + 0.002);
          const targetPkY = m.y + ny * (minDist + 0.002);

          const inGoalMouthTest = Math.abs(targetPkX) < (ARENA.goalHalfW - ARENA.puckR * 0.28);
          const pinchLeft = targetPkX < -limX;
          const pinchRight = targetPkX > limX;
          const pinchTop = !inGoalMouthTest && targetPkY < -limY;
          const pinchBot = !inGoalMouthTest && targetPkY > limY;
          const isWallPinched = pinchLeft || pinchRight || pinchTop || pinchBot;

          if (isWallPinched) {
            // PINCH RELEASE: puck is squeezed between mallet & rail!
            // Keep puck cleanly inside table, push mallet back, and pop puck INWARD along the rail!
            pk.x = clamp(targetPkX, -limX + 0.004, limX - 0.004);
            pk.y = inGoalMouthTest ? targetPkY : clamp(targetPkY, -limY + 0.004, limY - 0.004);
            const sepDx = m.x - pk.x;
            const sepDy = m.y - pk.y;
            const sepD = Math.hypot(sepDx, sepDy) || 1;
            if (sepD < minDist) {
              m.x = clamp(pk.x + (sepDx / sepD) * (minDist + 0.008), minX, maxX);
              m.y = isP1
                ? clamp(pk.y + (sepDy / sepD) * (minDist + 0.008), ARENA.malletR + 0.02, ARENA.halfH - ARENA.malletR)
                : clamp(pk.y + (sepDy / sepD) * (minDist + 0.008), -ARENA.halfH + ARENA.malletR, -ARENA.malletR - 0.02);
            }
            const inX = pinchLeft ? 1 : (pinchRight ? -1 : -Math.sign(pk.x || 1) * 0.45);
            const inY = pinchTop ? 1 : (pinchBot ? -1 : (isP1 ? -0.9 : 0.9));
            const inLen = Math.hypot(inX, inY) || 1;
            pk.vx = (inX / inLen) * 2.35;
            pk.vy = (inY / inLen) * 2.35;
            if (!isP1 && state.mode === 'ai') m.retreatTimer = 0.32;

            if (m.hitFxCd <= 0) {
              m.hitFxCd = 0.075;
              m.recoil = 0.7;
              sound.playWallHit(0.7, clamp(pk.x / ARENA.halfW, -0.85, 0.85));
              addSparks(pk.x, pk.y, '#e5be72', 7, 0.75);
              addRipple(pk.x, pk.y, '#e5be72', 0.24);
            }
          } else {
            // Normal crisp open-rink elastic strike
            pk.x = targetPkX;
            pk.y = targetPkY;

            if (isP1 && pk.vy > 1.8 && pk.y > 0.72 && Math.abs(pk.x) < ARENA.goalHalfW + 0.25) {
              state.p1Saves++;
            }

            const rvx = pk.vx - m.vx;
            const rvy = pk.vy - m.vy;
            const velAlongNormal = rvx * nx + rvy * ny;

            if (velAlongNormal < 0) {
              const rest = 0.90;
              const impulse = -(1 + rest) * velAlongNormal;
              pk.vx += nx * impulse + m.vx * 0.24;
              pk.vy += ny * impulse + m.vy * 0.24;

              const newSpd = Math.hypot(pk.vx, pk.vy);
              if (newSpd < 1.15) {
                pk.vx = nx * 1.25;
                pk.vy = ny * 1.25;
              } else if (newSpd > maxPuckSpeed) {
                const sc = maxPuckSpeed / newSpd;
                pk.vx *= sc;
                pk.vy *= sc;
              }

              const finalSpd = Math.hypot(pk.vx, pk.vy);
              const kmh = finalSpd * 24.5;
              state.lastKmh = kmh;
              if (kmh > state.maxKmhMatch) state.maxKmhMatch = kmh;

              if (m.hitFxCd <= 0) {
                m.hitFxCd = 0.055;
                const isSmash = finalSpd > 3.9 * speedMult;
                if (isP1 && isSmash) state.p1Smashes++;
                m.recoil = 1.0;
                if (isSmash) state.shake = Math.min(0.18, finalSpd * 0.03);

                const hitInt = clamp(finalSpd / (4.6 * speedMult), 0.2, 1.0);
                sound.playMalletHit(hitInt, clamp(pk.x / ARENA.halfW, -0.85, 0.85), isSmash);
                const col = isSmash ? '#fbbf24' : (isP1 ? '#f87171' : '#38bdf8');
                addSparks(m.x + nx * ARENA.malletR, m.y + ny * ARENA.malletR, col, isSmash ? 16 : 8, isSmash ? 1.25 : 0.85);
                addRipple(pk.x, pk.y, col, isSmash ? 0.36 : 0.22);
              }
            }
          }
        }
      }

      // Left & Right Wall Collisions
      if (pk.x < -limX) {
        pk.x = -limX;
        pk.vx = Math.abs(pk.vx) * 0.92;
        const spd = Math.hypot(pk.vx, pk.vy);
        sound.playWallHit(clamp(spd / 4.2, 0.15, 1.0), -0.8);
        if (spd > 0.7) addSparks(-ARENA.halfW + 0.02, pk.y, '#e5be72', 5, 0.65);
      } else if (pk.x > limX) {
        pk.x = limX;
        pk.vx = -Math.abs(pk.vx) * 0.92;
        const spd = Math.hypot(pk.vx, pk.vy);
        sound.playWallHit(clamp(spd / 4.2, 0.15, 1.0), 0.8);
        if (spd > 0.7) addSparks(ARENA.halfW - 0.02, pk.y, '#e5be72', 5, 0.65);
      }

      // Top & Bottom Wall Collisions + Goal Pocket Detection!
      const inGoalMouth = Math.abs(pk.x) < (ARENA.goalHalfW - ARENA.puckR * 0.28);

      if (pk.y < -limY) {
        if (inGoalMouth) {
          if (pk.y < -ARENA.halfH - ARENA.puckR * 0.45) {
            scoreGoal('p1');
            return;
          }
        } else {
          pk.y = -limY;
          pk.vy = Math.abs(pk.vy) * 0.92;
          const spd = Math.hypot(pk.vx, pk.vy);
          sound.playWallHit(clamp(spd / 4.2, 0.15, 1.0), clamp(pk.x, -0.8, 0.8));
          if (spd > 0.7) addSparks(pk.x, -ARENA.halfH + 0.02, '#e5be72', 5, 0.65);
        }
      } else if (pk.y > limY) {
        if (inGoalMouth) {
          if (pk.y > ARENA.halfH + ARENA.puckR * 0.45) {
            scoreGoal('p2');
            return;
          }
        } else {
          pk.y = limY;
          pk.vy = -Math.abs(pk.vy) * 0.92;
          const spd = Math.hypot(pk.vx, pk.vy);
          sound.playWallHit(clamp(spd / 4.2, 0.15, 1.0), clamp(pk.x, -0.8, 0.8));
          if (spd > 0.7) addSparks(pk.x, ARENA.halfH - 0.02, '#e5be72', 5, 0.65);
        }
      }

      // 4 Rounded Tournament Corner Bumpers (physically prevents puck from EVER wedging into a 90° corner!)
      const cR = ARENA.cornerR;
      const cInnerX = ARENA.halfW - cR;
      const cInnerY = ARENA.halfH - cR;
      if (Math.abs(pk.x) > cInnerX && Math.abs(pk.y) > cInnerY) {
        const cx = Math.sign(pk.x) * cInnerX;
        const cy = Math.sign(pk.y) * cInnerY;
        const cdx = pk.x - cx;
        const cdy = pk.y - cy;
        const cDist = Math.hypot(cdx, cdy);
        const maxR = cR - ARENA.puckR;
        if (cDist > maxR && cDist > 1e-5) {
          const nx = -cdx / cDist; // Inward normal pointing into the rink
          const ny = -cdy / cDist;
          pk.x = cx - nx * maxR;
          pk.y = cy - ny * maxR;
          const dot = pk.vx * nx + pk.vy * ny;
          if (dot < 0) {
            pk.vx -= 1.92 * dot * nx;
            pk.vy -= 1.92 * dot * ny;
          }
          // Gentle corner kick if rolling slowly into the arc
          if (Math.hypot(pk.vx, pk.vy) < 0.75) {
            pk.vx += nx * 0.95;
            pk.vy += ny * 0.95;
          }
          sound.playWallHit(0.55, clamp(pk.x, -0.8, 0.8));
        }
      }

      // Smooth goal post corner bumpers (prevents puck snagging on goal edge!)
      for (const gx of [-ARENA.goalHalfW, ARENA.goalHalfW]) {
        for (const gy of [-ARENA.halfH, ARENA.halfH]) {
          const dx = pk.x - gx, dy = pk.y - gy;
          const dist = Math.hypot(dx, dy);
          const postR = ARENA.puckR + 0.025;
          if (dist < postR && dist > 1e-5) {
            const nx = dx / dist, ny = dy / dist;
            pk.x = gx + nx * postR;
            pk.y = gy + ny * postR;
            const dot = pk.vx * nx + pk.vy * ny;
            if (dot < 0) {
              pk.vx -= 1.85 * dot * nx;
              pk.vy -= 1.85 * dot * ny;
              sound.playWallHit(0.75, clamp(gx, -0.8, 0.8));
              addSparks(gx, gy, '#f8de9d', 6, 0.8);
            }
          }
        }
      }
    }

    // True Position-Based Anti-Stuck Air-Jet Recovery (catches jittery pinches & slow wall stalls!)
    const curSpd = Math.hypot(pk.vx, pk.vy);
    const movedFromAnchor = Math.hypot(pk.x - pk.anchorX, pk.y - pk.anchorY);
    const nearAnyWall = Math.abs(pk.x) > 0.66 || Math.abs(pk.y) > 1.24;
    if (movedFromAnchor < 0.13 && (nearAnyWall || (pk.y < -0.05 && curSpd < 0.25))) {
      pk.stuckTime += dt;
      const limitSec = nearAnyWall ? 0.52 : 1.05;
      if (pk.stuckTime > limitSec) {
        const pushX = -Math.sign(pk.x || (Math.random() - 0.5)) * (Math.abs(pk.x) > 0.5 ? 1.85 : 0.75);
        const pushY = pk.y < 0 ? 1.95 : -1.95;
        pk.vx = pushX;
        pk.vy = pushY;
        pk.stuckTime = 0;
        pk.anchorX = pk.x;
        pk.anchorY = pk.y;
        if (state.mode === 'ai' && pk.y < 0) p2.retreatTimer = 0.28;
        addRipple(pk.x, pk.y, '#e5be72', 0.28);
      }
    } else {
      pk.anchorX = pk.x;
      pk.anchorY = pk.y;
      pk.stuckTime = 0;
    }

    // Record puck trail for motion blur / fire comet effect
    if (curSpd > 0.65) {
      pk.trail.push({ x: pk.x, y: pk.y, spd: curSpd });
      if (pk.trail.length > 14) pk.trail.shift();
    } else if (pk.trail.length > 0) {
      pk.trail.shift();
    }
  }

  // --------------------------------------------------------------------------
  // 10. UI SYNC (Chess-Style Cards, Live Momentum Bar & Event Ribbon)
  // --------------------------------------------------------------------------
  function syncStatsModal() {
    dom.statWins.textContent = state.stats.wins;
    dom.statStreak.textContent = state.stats.bestStreak;
    dom.statTopKmh.textContent = state.stats.topKmh;
  }

  const hudCache = {
    kmhText: '',
    aiStatus: '',
    evalPct: -1,
    evalText: '',
    logLen: -1,
    logTarget: -1
  };

  function syncHudLight() {
    const isPvp = state.mode === 'pvp';
    const kmhStr = Math.round(state.lastKmh) + ' קמ"ש';
    if (kmhStr !== hudCache.kmhText) {
      hudCache.kmhText = kmhStr;
      dom.speedBadge.textContent = kmhStr;
    }

    const aiTxt = state.paused
      ? 'מושהה'
      : (isPvp ? 'שחקן 2: גרור בחצי העליון' : getActiveAI().statusText);
    if (aiTxt !== hudCache.aiStatus) {
      hudCache.aiStatus = aiTxt;
      dom.topPlayerStatus.textContent = aiTxt;
    }

    const scoreDiff = state.p1Score - state.p2Score;
    const puckPressure = clamp(-state.puck.y / ARENA.halfH, -1, 1) * 0.45;
    const advVal = scoreDiff * 0.85 + puckPressure;
    const p1Prob = Math.round((1 / (1 + Math.exp(-advVal))) * 100);
    const clampedPct = clamp(p1Prob, 8, 92);
    if (Math.abs(clampedPct - hudCache.evalPct) >= 2) {
      hudCache.evalPct = clampedPct;
      dom.evalP1Fill.style.width = clampedPct + '%';
    }
    const evalTxt = Math.abs(p1Prob - 50) <= 4
      ? 'שוויון 50%'
      : (p1Prob > 50 ? `אתה ${p1Prob}%` : `${isPvp ? 'שחקן 2' : 'AI'} ${100 - p1Prob}%`);
    if (evalTxt !== hudCache.evalText) {
      hudCache.evalText = evalTxt;
      dom.evalLabel.textContent = evalTxt;
    }
  }

  function syncUI() {
    const ai = getActiveAI();
    const isPvp = state.mode === 'pvp';

    dom.topSub.textContent = isPvp
      ? `2 שחקנים (מולטי-טאץ׳) • עד ${state.targetGoals} שערים`
      : `מול ${ai.name} (${ai.elo}) • עד ${state.targetGoals} שערים`;

    dom.topPlayerName.textContent = isPvp ? 'שחקן 2 (כחול)' : ai.name;
    dom.topEloBadge.textContent = isPvp ? 'חצי עליון' : ai.elo;
    dom.botPlayerName.textContent = isPvp ? 'שחקן 1 (אדום)' : 'אתה (אדום)';

    dom.topScore.textContent = state.p2Score;
    dom.botScore.textContent = state.p1Score;

    dom.botPlayerCard.classList.toggle('active-lead', state.p1Score >= state.p2Score);
    dom.topPlayerCard.classList.toggle('active-lead', state.p2Score > state.p1Score);

    dom.botPlayerStatus.textContent = state.paused
      ? 'המשחק מושהה'
      : (isPvp ? 'שחקן 1: גרור בחצי התחתון' : 'גרור את הידית בחצי שלך לחבטה');

    if (hudCache.logLen !== state.eventLog.length || hudCache.logTarget !== state.targetGoals) {
      hudCache.logLen = state.eventLog.length;
      hudCache.logTarget = state.targetGoals;
      if (state.eventLog.length === 0) {
        dom.historyRibbon.innerHTML = `<span class="hist-chip">הפנים לקרח • ראשון ל-${state.targetGoals} מנצח</span>`;
      } else {
        const recent = state.eventLog.slice(-10);
        dom.historyRibbon.innerHTML = recent.map((ev, i) => {
          const cls = i === recent.length - 1 ? 'hist-chip latest' : 'hist-chip';
          const dot = ev.scorer === 'p1' ? 'p1' : 'p2';
          return `<span class="${cls}"><i class="hist-dot ${dot}"></i>${ev.num}. ${ev.text}</span>`;
        }).join('');
        dom.historyRibbon.scrollLeft = -9999;
      }
    }

    dom.pauseIco.textContent = state.paused ? '▶️' : '⏸️';
    dom.pauseLbl.textContent = state.paused ? 'המשך' : 'השהה';
    dom.btnPause.classList.toggle('active', state.paused);
    dom.turboLbl.textContent = state.turbo ? 'טורבו ⚡' : 'רגיל';
    dom.btnTurbo.classList.toggle('active', state.turbo);
    dom.targetLbl.textContent = `עד ${state.targetGoals}`;

    syncHudLight();
  }

  // --------------------------------------------------------------------------
  // 11. ULTRA-SMOOTH 60/120 FPS ARENA RENDERER (OFFSCREEN STATIC LAYER CACHE)
  // --------------------------------------------------------------------------
  function drawPolyOn(c, pts, fill, stroke = null, lw = 1) {
    c.beginPath();
    c.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) c.lineTo(pts[i].x, pts[i].y);
    c.closePath();
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); }
  }

  function rebuildStaticArena() {
    staticDirty = false;
    updateArenaGeometry();
    const c = sctx;
    c.clearRect(0, 0, CW, CH);

    const th = THEMES[state.theme] || THEMES.royal;
    const f3d = state.view3dFactor;

    // 1. Overhead Arena Spotlight Glow (baked once!)
    const radGlow = Math.max(CW, CH) * 0.56;
    const bgGlow = c.createRadialGradient(geom.cx, (geom.topY + geom.botY) * 0.48, 20, geom.cx, (geom.topY + geom.botY) * 0.5, radGlow);
    bgGlow.addColorStop(0, th.glowTint);
    bgGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    c.fillStyle = bgGlow;
    c.fillRect(0, 0, CW, CH);

    const oTL = projectOuter(0, 0), oTR = projectOuter(1, 0), oBR = projectOuter(1, 1), oBL = projectOuter(0, 1);
    const skirtH = 12 + 16 * f3d;

    // 2. Soft Layered Tabletop Drop Shadow (zero blur pass!)
    for (let layer = 0; layer < 3; layer++) {
      const pad = 4 + layer * 6;
      const dy = 10 + layer * 3;
      drawPolyOn(c, [
        { x: oTL.x - pad, y: oTL.y + dy },
        { x: oTR.x + pad, y: oTR.y + dy },
        { x: oBR.x + pad + 4, y: oBR.y + skirtH + dy },
        { x: oBL.x - pad - 4, y: oBL.y + skirtH + dy }
      ], layer === 0 ? 'rgba(0,0,0,0.34)' : (layer === 1 ? 'rgba(0,0,0,0.20)' : 'rgba(0,0,0,0.10)'));
    }

    // 3. 3D Solid Arena Front Skirt Thickness
    if (skirtH > 2) {
      const skGrad = c.createLinearGradient(0, oBL.y, 0, oBL.y + skirtH);
      skGrad.addColorStop(0, th.frameDark);
      skGrad.addColorStop(1, th.frameSkirt);
      drawPolyOn(c, [
        oBL, oBR,
        { x: oBR.x - 5 * f3d, y: oBR.y + skirtH },
        { x: oBL.x + 5 * f3d, y: oBL.y + skirtH }
      ], skGrad, 'rgba(229, 190, 114, 0.28)', 1.2);
    }

    // 4. Outer Beveled Metallic Rail Frame
    const frGrad = c.createLinearGradient(0, oTL.y, 0, oBL.y);
    frGrad.addColorStop(0, th.frameTop);
    frGrad.addColorStop(0.55, th.frameDark);
    frGrad.addColorStop(1, th.frameTop);
    drawPolyOn(c, [oTL, oTR, oBR, oBL], frGrad, th.lineStrong, 2.2);

    // 5. Inner Playing Ice / Acrylic Rink
    const rTL = projectArena(-ARENA.halfW, -ARENA.halfH);
    const rTR = projectArena(ARENA.halfW, -ARENA.halfH);
    const rBR = projectArena(ARENA.halfW, ARENA.halfH);
    const rBL = projectArena(-ARENA.halfW, ARENA.halfH);
    const rinkGrad = c.createLinearGradient(0, rTL.y, 0, rBL.y);
    rinkGrad.addColorStop(0, th.rinkTop);
    rinkGrad.addColorStop(1, th.rinkBot);
    drawPolyOn(c, [rTL, rTR, rBR, rBL], rinkGrad, th.lineCol, 1.8);

    // Subtle clipped acrylic/ice micro-texture (baked once!)
    if (spriteReady('rink')) {
      c.save();
      drawPolyOn(c, [rTL, rTR, rBR, rBL], null);
      c.clip();
      c.globalAlpha = th.texAlpha;
      c.drawImage(SPRITES.rink, rBL.x, rTL.y, rBR.x - rBL.x, rBL.y - rTL.y);
      c.restore();
    }

    // 6. Batched Air-Jet Micro-Perforations Grid
    c.fillStyle = th.airDot;
    c.beginPath();
    for (let gy = -1.35; gy <= 1.36; gy += 0.30) {
      for (let gx = -0.82; gx <= 0.83; gx += 0.27) {
        const dp = projectArena(gx, gy);
        const r = Math.max(0.9, dp.scale * 0.008);
        c.moveTo(dp.x + r, dp.y);
        c.arc(dp.x, dp.y, r, 0, Math.PI * 2);
      }
    }
    c.fill();

    // 6b. 4 Tournament Rounded Corner Bumper Arcs
    c.save();
    c.strokeStyle = th.lineStrong;
    c.globalAlpha = 0.42;
    c.lineWidth = 2.0;
    const cr = ARENA.cornerR;
    const cornersSpec = [
      [-ARENA.halfW + cr, -ARENA.halfH + cr, Math.PI, Math.PI * 1.5],
      [ ARENA.halfW - cr, -ARENA.halfH + cr, Math.PI * 1.5, Math.PI * 2.0],
      [ ARENA.halfW - cr,  ARENA.halfH - cr, 0, Math.PI * 0.5],
      [-ARENA.halfW + cr,  ARENA.halfH - cr, Math.PI * 0.5, Math.PI]
    ];
    for (const [ccx, ccy, a0, a1] of cornersSpec) {
      c.beginPath();
      for (let k = 0; k <= 10; k++) {
        const ang = a0 + (a1 - a0) * (k / 10);
        const pt = projectArena(ccx + Math.cos(ang) * cr, ccy + Math.sin(ang) * cr);
        if (k === 0) c.moveTo(pt.x, pt.y); else c.lineTo(pt.x, pt.y);
      }
      c.stroke();
    }
    c.restore();

    // 7. Tournament Rink Markings
    const cL = projectArena(-ARENA.halfW, 0), cR = projectArena(ARENA.halfW, 0);
    c.strokeStyle = th.lineCol;
    c.lineWidth = 2.2;
    c.beginPath(); c.moveTo(cL.x, cL.y); c.lineTo(cR.x, cR.y); c.stroke();

    const cMid = projectArena(0, 0);
    const ellY = 0.94 - 0.16 * f3d;
    c.beginPath();
    c.ellipse(cMid.x, cMid.y, cMid.scale * 0.32, cMid.scale * 0.32 * ellY, 0, 0, Math.PI * 2);
    c.stroke();
    c.fillStyle = th.lineCol;
    c.beginPath();
    c.ellipse(cMid.x, cMid.y, cMid.scale * 0.045, cMid.scale * 0.045 * ellY, 0, 0, Math.PI * 2);
    c.fill();

    const gTopMid = projectArena(0, -ARENA.halfH);
    c.strokeStyle = th.goalTop;
    c.globalAlpha = 0.45;
    c.lineWidth = 2.0;
    c.beginPath();
    c.ellipse(gTopMid.x, gTopMid.y, gTopMid.scale * ARENA.goalHalfW * 1.15, gTopMid.scale * ARENA.goalHalfW * 0.92 * ellY, 0, 0, Math.PI);
    c.stroke();

    const gBotMid = projectArena(0, ARENA.halfH);
    c.strokeStyle = th.goalBot;
    c.beginPath();
    c.ellipse(gBotMid.x, gBotMid.y, gBotMid.scale * ARENA.goalHalfW * 1.15, gBotMid.scale * ARENA.goalHalfW * 0.92 * ellY, 0, Math.PI, Math.PI * 2);
    c.stroke();
    c.globalAlpha = 1;
  }

  function renderArena(dt) {
    const target3d = state.view3d ? 1.0 : 0.0;
    if (Math.abs(target3d - state.view3dFactor) > 0.002) {
      state.view3dFactor += (target3d - state.view3dFactor) * (1 - Math.exp(-dt * 10.5));
      if (Math.abs(target3d - state.view3dFactor) <= 0.002) state.view3dFactor = target3d;
      staticDirty = true;
    }

    if (staticDirty) {
      rebuildStaticArena();
    }

    ctx.clearRect(0, 0, CW, CH);

    const hasShake = state.shake > 0.01;
    if (hasShake) {
      ctx.save();
      const sx = Math.sin(performance.now() * 0.045) * state.shake * 5.0;
      ctx.translate(sx, 0);
    }

    // 1. Single GPU Blit of Cached Static Table
    ctx.drawImage(staticCanvas, 0, 0, CW, CH);

    const th = THEMES[state.theme] || THEMES.royal;
    const f3d = state.view3dFactor;
    const ellY = 0.94 - 0.16 * f3d;

    // 2. Zero-Blur Layered LED Goal Slots
    const drawGoalSlot = (yPos, col, flash) => {
      const pL = projectArena(-ARENA.goalHalfW, yPos);
      const pR = projectArena(ARENA.goalHalfW, yPos);
      ctx.lineCap = 'round';
      ctx.strokeStyle = col;
      ctx.globalAlpha = 0.22 + flash * 0.34;
      ctx.lineWidth = 14 + flash * 14;
      ctx.beginPath(); ctx.moveTo(pL.x, pL.y); ctx.lineTo(pR.x, pR.y); ctx.stroke();
      ctx.globalAlpha = 0.92;
      ctx.lineWidth = 6 + flash * 3;
      ctx.beginPath(); ctx.moveTo(pL.x, pL.y); ctx.lineTo(pR.x, pR.y); ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = '#05070c';
      ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.moveTo(pL.x + 2, pL.y); ctx.lineTo(pR.x - 2, pR.y); ctx.stroke();
    };
    drawGoalSlot(-ARENA.halfH, th.goalTop, state.goalFlashTop);
    drawGoalSlot(ARENA.halfH, th.goalBot, state.goalFlashBot);

    // 3. Impact Shockwave Ripples
    for (let i = 0; i < state.ripples.length; i++) {
      const rp = state.ripples[i];
      const t = rp.age / rp.maxAge;
      const pp = projectArena(rp.x, rp.y);
      const rad = pp.scale * (0.08 + t * rp.maxRad);
      ctx.strokeStyle = rp.color;
      ctx.globalAlpha = (1 - t) * 0.78;
      ctx.lineWidth = Math.max(1.2, 3.0 * (1 - t));
      ctx.beginPath();
      ctx.ellipse(pp.x, pp.y, rad, rad * ellY, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // 4. Blazing Puck Motion Trail
    const pk = state.puck;
    const isBlazing = Math.hypot(pk.vx, pk.vy) > (state.turbo ? 4.3 : 3.5);
    if (pk.trail.length > 1 && state.goalPauseTimer <= 0) {
      ctx.fillStyle = isBlazing ? '#fb923c' : '#e5be72';
      const tLen = pk.trail.length;
      for (let i = 0; i < tLen; i++) {
        const tp = pk.trail[i];
        const frac = (i + 1) / tLen;
        const sp = projectArena(tp.x, tp.y);
        const r = sp.scale * ARENA.puckR * (0.35 + frac * 0.65);
        ctx.globalAlpha = frac * (isBlazing ? 0.34 : 0.22);
        ctx.beginPath();
        ctx.ellipse(sp.x, sp.y, r, r * ellY, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // 5. Depth-Sorted 3D Sprites
    const drawables = [
      { kind: 'm2', y: state.p2.y },
      { kind: 'm1', y: state.p1.y }
    ];
    if (state.goalPauseTimer <= 0 && Math.abs(pk.y) <= ARENA.halfH + 0.25) {
      drawables.push({ kind: 'puck', y: pk.y });
    }
    drawables.sort((a, b) => a.y - b.y);
    const shEllY = 0.94 - 0.12 * f3d;

    for (let i = 0; i < drawables.length; i++) {
      const item = drawables[i];
      if (item.kind === 'puck') {
        const pp = projectArena(pk.x, pk.y);
        const sz = pp.scale * ARENA.puckR * 2.52;
        ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
        ctx.beginPath();
        ctx.ellipse(pp.x + 2, pp.y + sz * 0.10, sz * 0.42, sz * 0.32 * shEllY, 0, 0, Math.PI * 2);
        ctx.fill();
        if (isBlazing) {
          ctx.fillStyle = 'rgba(251, 191, 36, 0.32)';
          ctx.beginPath();
          ctx.arc(pp.x, pp.y, sz * 0.54, 0, Math.PI * 2);
          ctx.fill();
        }
        const pkKey = isBlazing ? 'puck_fire' : 'puck';
        if (spriteReady(pkKey)) {
          ctx.drawImage(SPRITES[pkKey], pp.x - sz * 0.5, pp.y - sz * 0.52, sz, sz);
        }
      } else {
        const isP1 = item.kind === 'm1';
        const m = isP1 ? state.p1 : state.p2;
        const mp = projectArena(m.x, m.y);
        const recoilScale = 1.0 + m.recoil * 0.065;
        const sz = mp.scale * ARENA.malletR * 2.66 * recoilScale;

        ctx.fillStyle = 'rgba(0, 0, 0, 0.46)';
        ctx.beginPath();
        ctx.ellipse(mp.x + 3, mp.y + sz * 0.11, sz * 0.42, sz * 0.32 * shEllY, 0, 0, Math.PI * 2);
        ctx.fill();

        const mKey = isP1 ? 'mallet_p1' : 'mallet_p2';
        if (spriteReady(mKey)) {
          ctx.drawImage(SPRITES[mKey], mp.x - sz * 0.5, mp.y - sz * 0.56, sz, sz);
        }
      }
    }

    // 6. Impact Sparks
    for (let i = 0; i < state.sparks.length; i++) {
      const sp = state.sparks[i];
      const pp = projectArena(sp.x, sp.y, sp.z);
      const alpha = 1 - sp.age / sp.maxAge;
      ctx.fillStyle = sp.color;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(pp.x, pp.y, Math.max(1.5, pp.scale * 0.022 * alpha), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    if (hasShake) ctx.restore();
  }

  // --------------------------------------------------------------------------
  // 12. MULTI-TOUCH & MOUSE INPUT + UI CONTROLS
  // --------------------------------------------------------------------------
  function getCanvasPos(e) {
    return { x: e.clientX - cachedCanvasRect.left, y: e.clientY - cachedCanvasRect.top };
  }

  canvas.addEventListener('pointerdown', (e) => {
    sound.unlock();
    refreshCanvasRect();
    if (state.paused || state.matchOver) return;
    const pt = getCanvasPos(e);
    const ar = screenToArena(pt.x, pt.y);
    canvas.setPointerCapture(e.pointerId);

    if (state.mode === 'pvp') {
      if (ar.y >= 0 && state.p1.pointerId === null) {
        state.p1.pointerId = e.pointerId;
        state.p1.tx = ar.x; state.p1.ty = ar.y;
      } else if (ar.y < 0 && state.p2.pointerId === null) {
        state.p2.pointerId = e.pointerId;
        state.p2.tx = ar.x; state.p2.ty = ar.y;
      }
    } else {
      state.p1.pointerId = e.pointerId;
      state.p1.tx = ar.x;
      state.p1.ty = ar.y;
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (state.paused || state.matchOver) return;
    const pt = getCanvasPos(e);
    const ar = screenToArena(pt.x, pt.y);

    if (e.pointerId === state.p1.pointerId || (e.pointerType === 'mouse' && state.mode === 'ai')) {
      state.p1.tx = ar.x;
      state.p1.ty = ar.y;
    } else if (state.mode === 'pvp' && e.pointerId === state.p2.pointerId) {
      state.p2.tx = ar.x;
      state.p2.ty = ar.y;
    }
  });

  function releasePointer(e) {
    if (e.pointerId === state.p1.pointerId) state.p1.pointerId = null;
    if (e.pointerId === state.p2.pointerId) state.p2.pointerId = null;
  }
  canvas.addEventListener('pointerup', releasePointer);
  canvas.addEventListener('pointercancel', releasePointer);

  // Top Bar Buttons
  dom.btnView3d.addEventListener('click', () => {
    sound.unlock();
    state.view3d = !state.view3d;
    dom.btnView3d.textContent = state.view3d ? '📐 3D' : '📐 2D';
    dom.btnView3d.classList.toggle('active', state.view3d);
  });

  dom.btnTheme.addEventListener('click', () => {
    sound.unlock();
    const nextIdx = (THEME_KEYS.indexOf(state.theme) + 1) % THEME_KEYS.length;
    state.theme = THEME_KEYS[nextIdx];
    staticDirty = true;
    syncModalChoices();
    syncUI();
    showToast(`זירה: ${THEMES[state.theme].name}`, 1000);
  });

  dom.btnSound.addEventListener('click', () => {
    sound.muted = !sound.muted;
    dom.btnSound.textContent = sound.muted ? '🔇' : '🔊';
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

  // Bottom Dock Buttons
  dom.btnPause.addEventListener('click', () => {
    if (state.matchOver) return;
    state.paused = !state.paused;
    syncUI();
    if (state.paused) showToast('מושהה ⏸️', 900);
  });

  dom.btnTurbo.addEventListener('click', () => {
    sound.unlock();
    state.turbo = !state.turbo;
    syncUI();
    showToast(state.turbo ? 'מצב טורבו! ⚡' : 'מהירות רגילה', 1000);
  });

  dom.btnTarget.addEventListener('click', () => {
    sound.unlock();
    const idx = (TARGET_STEPS.indexOf(state.targetGoals) + 1) % TARGET_STEPS.length;
    state.targetGoals = TARGET_STEPS[idx];
    syncModalChoices();
    startNewMatch();
    showToast(`יעד חדש: ראשון ל-${state.targetGoals}! 🎯`, 1100);
  });

  dom.btnRestart.addEventListener('click', () => {
    sound.unlock();
    startNewMatch();
  });

  // Setup Modal Selections
  let pendingMode = state.mode;
  let pendingDiff = state.diff;
  let pendingTarget = state.targetGoals;
  let pendingTheme = state.theme;

  function syncModalChoices() {
    pendingMode = state.mode;
    pendingDiff = state.diff;
    pendingTarget = state.targetGoals;
    pendingTheme = state.theme;
    dom.modeChoices.querySelectorAll('.choice-card').forEach(b => b.classList.toggle('selected', b.dataset.mode === pendingMode));
    dom.diffChoices.querySelectorAll('.choice-card').forEach(b => b.classList.toggle('selected', b.dataset.diff === pendingDiff));
    dom.targetChoices.querySelectorAll('.choice-card').forEach(b => b.classList.toggle('selected', Number(b.dataset.target) === pendingTarget));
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

  dom.targetChoices.addEventListener('click', (e) => {
    const b = e.target.closest('.choice-card');
    if (!b) return;
    pendingTarget = Number(b.dataset.target);
    dom.targetChoices.querySelectorAll('.choice-card').forEach(el => el.classList.toggle('selected', el === b));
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
    state.targetGoals = pendingTarget;
    state.theme = pendingTheme;
    staticDirty = true;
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
  // 13. BOOT & 60 FPS GAME LOOP
  // --------------------------------------------------------------------------
  syncStatsModal();
  syncModalChoices();
  state.paused = true; // Pause gently behind initial setup modal until user taps Play!
  resetFaceoff('p1');
  syncUI();

  let lastTs = performance.now();
  let hudAccum = 0;
  function loop(ts) {
    const dt = Math.min(0.04, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    stepPhysics(dt);
    renderArena(dt);
    hudAccum += dt;
    if (hudAccum >= 0.22) {
      hudAccum = 0;
      syncHudLight();
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
