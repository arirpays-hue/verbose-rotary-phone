/* ============================================================================
 * Royal Reversi 3D — 3D Sprite Tabletop Engine + 4 Dedicated AI Engines
 * Streamed Real Audio (sounds.json) + Automatic Offline Support + Chess UI
 * ============================================================================ */
(() => {
  'use strict';

  // --------------------------------------------------------------------------
  // 1. CONSTANTS, BOARD THEMES & DIRECTIONS
  // --------------------------------------------------------------------------
  const EMPTY = 0, BLACK = 1, WHITE = 2;
  const DIRS = [
    [-1, -1], [-1, 0], [-1, 1],
    [ 0, -1],          [ 0, 1],
    [ 1, -1], [ 1, 0], [ 1, 1]
  ];
  const COLS_LBL = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

  const THEMES = {
    emerald: {
      name: 'אמרלד',
      frameTop: '#5b351b',
      frameDark: '#381e0d',
      frameSkirt: '#281408',
      cellA: '#136b47',
      cellB: '#0f5c3c',
      gridLine: 'rgba(229, 190, 114, 0.34)',
      goldRim: '#e5be72',
      glowTint: 'rgba(52, 211, 153, 0.14)'
    },
    royal: {
      name: 'כחול מלכותי',
      frameTop: '#2a2235',
      frameDark: '#171221',
      frameSkirt: '#0f0b17',
      cellA: '#173e6e',
      cellB: '#12335c',
      gridLine: 'rgba(229, 190, 114, 0.32)',
      goldRim: '#e5be72',
      glowTint: 'rgba(96, 165, 250, 0.14)'
    },
    walnut: {
      name: 'אגוז ושיש',
      frameTop: '#4a2c17',
      frameDark: '#2c170b',
      frameSkirt: '#1e0f07',
      cellA: '#7a5233',
      cellB: '#5c3b23',
      gridLine: 'rgba(248, 222, 157, 0.28)',
      goldRim: '#f0ca7d',
      glowTint: 'rgba(229, 190, 114, 0.14)'
    }
  };
  const THEME_KEYS = ['emerald', 'royal', 'walnut'];

  // --------------------------------------------------------------------------
  // 2. DOM REFERENCES
  // --------------------------------------------------------------------------
  const canvas = document.getElementById('boardCanvas');
  const ctx = canvas.getContext('2d');
  const dom = {
    boardStage: document.getElementById('boardStage'),
    stageToast: document.getElementById('stageToast'),
    topSub: document.getElementById('topSub'),
    btnView3d: document.getElementById('btnView3d'),
    btnTheme: document.getElementById('btnTheme'),
    btnSound: document.getElementById('btnSound'),
    btnMenu: document.getElementById('btnMenu'),
    topPlayerCard: document.getElementById('topPlayerCard'),
    topAvatarImg: document.getElementById('topAvatarImg'),
    topPlayerName: document.getElementById('topPlayerName'),
    topEloBadge: document.getElementById('topEloBadge'),
    topPlayerStatus: document.getElementById('topPlayerStatus'),
    topDelta: document.getElementById('topDelta'),
    topScore: document.getElementById('topScore'),
    botPlayerCard: document.getElementById('botPlayerCard'),
    botAvatarImg: document.getElementById('botAvatarImg'),
    botPlayerName: document.getElementById('botPlayerName'),
    botMovesBadge: document.getElementById('botMovesBadge'),
    botPlayerStatus: document.getElementById('botPlayerStatus'),
    botDelta: document.getElementById('botDelta'),
    botScore: document.getElementById('botScore'),
    evalBlackFill: document.getElementById('evalBlackFill'),
    evalLabel: document.getElementById('evalLabel'),
    historyRibbon: document.getElementById('historyRibbon'),
    btnUndo: document.getElementById('btnUndo'),
    btnHint: document.getElementById('btnHint'),
    btnHintsToggle: document.getElementById('btnHintsToggle'),
    btnRestart: document.getElementById('btnRestart'),
    setupModal: document.getElementById('setupModal'),
    btnCloseSetup: document.getElementById('btnCloseSetup'),
    modeChoices: document.getElementById('modeChoices'),
    aiConfigWrap: document.getElementById('aiConfigWrap'),
    diffChoices: document.getElementById('diffChoices'),
    sideChoices: document.getElementById('sideChoices'),
    themeChoices: document.getElementById('themeChoices'),
    statWins: document.getElementById('statWins'),
    statStreak: document.getElementById('statStreak'),
    statBestDiff: document.getElementById('statBestDiff'),
    btnPlayNow: document.getElementById('btnPlayNow'),
    endModal: document.getElementById('endModal'),
    endCrown: document.getElementById('endCrown'),
    endTitle: document.getElementById('endTitle'),
    endSub: document.getElementById('endSub'),
    endBlackNum: document.getElementById('endBlackNum'),
    endWhiteNum: document.getElementById('endWhiteNum'),
    endBlackLbl: document.getElementById('endBlackLbl'),
    endWhiteLbl: document.getElementById('endWhiteLbl'),
    endCorners: document.getElementById('endCorners'),
    endMaxFlip: document.getElementById('endMaxFlip'),
    endMoves: document.getElementById('endMoves'),
    btnRematch: document.getElementById('btnRematch'),
    btnEndMenu: document.getElementById('btnEndMenu')
  };

  // --------------------------------------------------------------------------
  // 3. 3D SPRITE LOADER (11 Raymarched 3D Disc Sprites + Wood/Felt Textures)
  // --------------------------------------------------------------------------
  const SPRITES = {};
  const SPRITE_LIST = [
    ['black_3d', 'sprites/disc_black_3d.png'],
    ['white_3d', 'sprites/disc_white_3d.png'],
    ['wood', 'sprites/wood_walnut.png'],
    ['felt', 'sprites/felt_grain.png']
  ];
  for (let i = 0; i <= 8; i++) {
    SPRITE_LIST.push(['flip_' + i, 'sprites/disc_flip_' + i + '.png']);
  }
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
          src.playbackRate.setValueAtTime(Math.max(0.6, Math.min(1.75, rate)), t);
          const g = this.ctx.createGain();
          const finalVol = Math.min(1.2, Math.max(0.05, vol * entry.gain));
          const playDur = entry.dur / Math.max(0.6, rate);
          g.gain.setValueAtTime(finalVol, t);
          if (playDur > 0.04) {
            g.gain.setValueAtTime(finalVol, t + Math.max(0.01, playDur - 0.025));
            g.gain.exponentialRampToValueAtTime(0.001, t + playDur);
          }
          if (typeof this.ctx.createStereoPanner === 'function') {
            const p = this.ctx.createStereoPanner();
            p.pan.setValueAtTime(Math.max(-0.8, Math.min(0.8, panX)), t);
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
    playPlace(col = 3.5, isCorner = false) {
      if (this.muted) return;
      this.unlock();
      const pan = ((col - 3.5) / 3.5) * 0.72;
      this.vibrate(isCorner ? 28 : 14);
      if (isCorner && this.playSample('corner', 0.95, 1.04, pan)) return;
      if (this.playSample('place', 0.88, 0.96 + Math.random() * 0.10, pan)) return;
      // Fallback crisp stone/wood tap
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(isCorner ? 520 : 780, t);
      o.frequency.exponentialRampToValueAtTime(190, t + 0.055);
      g.gain.setValueAtTime(0.32, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
      o.connect(g); g.connect(this.ctx.destination);
      o.start(t); o.stop(t + 0.07);
    }
    playFlip(col = 3.5, stepIdx = 0) {
      if (this.muted) return;
      this.unlock();
      const pan = ((col - 3.5) / 3.5) * 0.72;
      const rate = 0.94 + Math.min(0.42, stepIdx * 0.055);
      if (this.playSample('flip', 0.65, rate, pan)) return;
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(520 + stepIdx * 45, t);
      o.frequency.exponentialRampToValueAtTime(840 + stepIdx * 55, t + 0.045);
      g.gain.setValueAtTime(0.16, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
      o.connect(g); g.connect(this.ctx.destination);
      o.start(t); o.stop(t + 0.06);
    }
    playHint() {
      if (this.muted) return;
      this.unlock();
      if (this.playSample('hint', 0.75, 1.05, 0)) return;
      this.playSynthNotes([659.25, 880], 0.14);
    }
    playUndo() {
      if (this.muted) return;
      this.unlock();
      if (this.playSample('undo', 0.72, 0.95, 0)) return;
      this.playSynthNotes([420, 310], 0.12);
    }
    playGameEnd(won) {
      if (this.muted) return;
      this.unlock();
      this.vibrate(won ? 40 : 20);
      if (won) {
        this.playSample('win', 0.85, 1.0, 0);
        setTimeout(() => this.playSample('cheer', 0.62, 1.0, 0), 260);
      } else {
        this.playSynthNotes([392, 349.23, 293.66], 0.18);
      }
    }
    playSynthNotes(freqs, vol = 0.15) {
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      freqs.forEach((f, i) => {
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = 'triangle';
        const st = t + i * 0.08;
        o.frequency.setValueAtTime(f, st);
        g.gain.setValueAtTime(vol, st);
        g.gain.exponentialRampToValueAtTime(0.001, st + 0.22);
        o.connect(g); g.connect(this.ctx.destination);
        o.start(st); o.stop(st + 0.24);
      });
    }
  }
  const sound = new SoundEngine();

  // --------------------------------------------------------------------------
  // 5. FAST REVERSI BOARD ENGINE (Flat Int8Array[64] for Ultra-Fast AI Search)
  // --------------------------------------------------------------------------
  function opp(p) { return p === BLACK ? WHITE : BLACK; }

  function createInitialBoard() {
    const b = new Int8Array(64);
    b[3 * 8 + 3] = WHITE;
    b[3 * 8 + 4] = BLACK;
    b[4 * 8 + 3] = BLACK;
    b[4 * 8 + 4] = WHITE;
    return b;
  }

  function getFlips(board, idx, player) {
    if (board[idx] !== EMPTY) return null;
    const r0 = idx >> 3, c0 = idx & 7;
    const enemy = opp(player);
    let flips = null;
    for (let d = 0; d < 8; d++) {
      const dr = DIRS[d][0], dc = DIRS[d][1];
      let r = r0 + dr, c = c0 + dc;
      if (r < 0 || r > 7 || c < 0 || c > 7 || board[(r << 3) | c] !== enemy) continue;
      let line = [(r << 3) | c];
      r += dr; c += dc;
      while (r >= 0 && r <= 7 && c >= 0 && c <= 7) {
        const cell = board[(r << 3) | c];
        if (cell === enemy) {
          line.push((r << 3) | c);
          r += dr; c += dc;
        } else if (cell === player) {
          if (!flips) flips = line;
          else for (let k = 0; k < line.length; k++) flips.push(line[k]);
          break;
        } else {
          break;
        }
      }
    }
    return flips;
  }

  function getLegalMoves(board, player) {
    const moves = [];
    for (let i = 0; i < 64; i++) {
      if (board[i] !== EMPTY) continue;
      const flips = getFlips(board, i, player);
      if (flips && flips.length > 0) moves.push({ idx: i, flips });
    }
    return moves;
  }

  function applyMoveClone(board, idx, flips, player) {
    const nb = new Int8Array(board);
    nb[idx] = player;
    for (let i = 0; i < flips.length; i++) nb[flips[i]] = player;
    return nb;
  }

  function countDiscs(board) {
    let b = 0, w = 0, e = 0;
    for (let i = 0; i < 64; i++) {
      if (board[i] === BLACK) b++;
      else if (board[i] === WHITE) w++;
      else e++;
    }
    return { black: b, white: w, empty: e };
  }

  function coordName(idx) {
    return COLS_LBL[idx & 7] + ((idx >> 3) + 1);
  }

  function isCornerIdx(idx) {
    return idx === 0 || idx === 7 || idx === 56 || idx === 63;
  }

  // --------------------------------------------------------------------------
  // 6. FOUR SEPARATE DEDICATED AI ENGINES (Novice / Tactical / Master / Grandmaster)
  // --------------------------------------------------------------------------
  const POS_WEIGHTS = new Int16Array([
    120, -25,  20,   8,   8,  20, -25, 120,
    -25, -45,  -4,  -2,  -2,  -4, -45, -25,
     20,  -4,  14,   4,   4,  14,  -4,  20,
      8,  -2,   4,   2,   2,   4,  -2,   8,
      8,  -2,   4,   2,   2,   4,  -2,   8,
     20,  -4,  14,   4,   4,  14,  -4,  20,
    -25, -45,  -4,  -2,  -2,  -4, -45, -25,
    120, -25,  20,   8,   8,  20, -25, 120
  ]);

  const CORNER_ADJ = [
    { corner: 0,  xSq: 9,  cSqs: [1, 8] },
    { corner: 7,  xSq: 14, cSqs: [6, 15] },
    { corner: 56, xSq: 49, cSqs: [48, 57] },
    { corner: 63, xSq: 54, cSqs: [55, 62] }
  ];

  // ENGINE 1: NOVICE (ELO 850) — Stochastic Greedy Beginner
  class NoviceReversiAI {
    constructor() {
      this.id = 'novice';
      this.name = 'AI מתחיל';
      this.elo = 'ELO 850';
      this.scoreMult = 1.0;
    }
    chooseMove(board, player) {
      const moves = getLegalMoves(board, player);
      if (moves.length === 0) return null;
      if (moves.length === 1) return moves[0];
      // 42% pure random move, 58% naive greedy (max flips right now — classic beginner style!)
      if (Math.random() < 0.42) {
        return moves[Math.floor(Math.random() * moves.length)];
      }
      moves.sort((a, b) => (b.flips.length + Math.random() * 1.4) - (a.flips.length + Math.random() * 1.4));
      return moves[0];
    }
  }

  // ENGINE 2: TACTICAL (ELO 1450) — 2-Ply Positional & Corner-Safety Engine
  class TacticalReversiAI {
    constructor() {
      this.id = 'tactical';
      this.name = 'AI טקטיקן';
      this.elo = 'ELO 1450';
      this.scoreMult = 1.4;
    }
    scoreSquareDynamic(board, idx, player) {
      let w = POS_WEIGHTS[idx];
      for (const ca of CORNER_ADJ) {
        if (board[ca.corner] === player) {
          if (idx === ca.xSq || ca.cSqs.includes(idx)) w = 22;
        }
      }
      return w;
    }
    chooseMove(board, player) {
      const moves = getLegalMoves(board, player);
      if (moves.length === 0) return null;
      if (moves.length === 1) return moves[0];
      const enemy = opp(player);
      let best = moves[0], bestScore = -1e9;

      for (const mv of moves) {
        const nb = applyMoveClone(board, mv.idx, mv.flips, player);
        let sc = this.scoreSquareDynamic(board, mv.idx, player) + mv.flips.length * 1.5;

        // 1-ply opponent reply check: heavily penalize handing over a corner!
        const enemyMoves = getLegalMoves(nb, enemy);
        if (enemyMoves.length === 0) {
          sc += 65; // Forced opponent pass!
        } else {
          let worstReply = -1e9;
          for (const em of enemyMoves) {
            const rw = this.scoreSquareDynamic(nb, em.idx, enemy) + em.flips.length * 1.2;
            if (rw > worstReply) worstReply = rw;
          }
          sc -= worstReply * 0.72;
        }
        sc += (Math.random() - 0.5) * 4.5;
        if (sc > bestScore) { bestScore = sc; best = mv; }
      }
      return best;
    }
  }

  // ENGINE 3: MASTER (ELO 2050) — 4-Ply Alpha-Beta Minimax + Mobility + Frontier Discs
  class MasterReversiAI {
    constructor() {
      this.id = 'master';
      this.name = 'AI אמן';
      this.elo = 'ELO 2050';
      this.scoreMult = 2.0;
    }
    evaluate(board, player) {
      const enemy = opp(player);
      let myDiscs = 0, enDiscs = 0, empty = 0;
      let posSum = 0, myFront = 0, enFront = 0;

      for (let i = 0; i < 64; i++) {
        const c = board[i];
        if (c === EMPTY) { empty++; continue; }
        const isMine = (c === player);
        if (isMine) { myDiscs++; posSum += POS_WEIGHTS[i]; }
        else { enDiscs++; posSum -= POS_WEIGHTS[i]; }

        // Frontier disc count (discs adjacent to an empty cell are vulnerable!)
        const r = i >> 3, col = i & 7;
        let isFrontier = false;
        for (let d = 0; d < 8; d++) {
          const nr = r + DIRS[d][0], nc = col + DIRS[d][1];
          if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && board[(nr << 3) | nc] === EMPTY) {
            isFrontier = true; break;
          }
        }
        if (isFrontier) { if (isMine) myFront++; else enFront++; }
      }

      // Dynamic corner-owned X/C adjustment
      let cornerBonus = 0;
      for (const ca of CORNER_ADJ) {
        const owner = board[ca.corner];
        if (owner !== EMPTY) {
          const sgn = owner === player ? 1 : -1;
          cornerBonus += sgn * 85;
          for (const adj of [ca.xSq, ca.cSqs[0], ca.cSqs[1]]) {
            if (board[adj] === owner) cornerBonus += sgn * 32;
          }
        }
      }

      if (empty === 0) return (myDiscs - enDiscs) * 1000;

      const myMob = getLegalMoves(board, player).length;
      const enMob = getLegalMoves(board, enemy).length;
      const mobScore = (myMob + enMob) > 0 ? ((myMob - enMob) / (myMob + enMob)) * 125 : 0;
      const frontScore = (myFront + enFront) > 0 ? ((enFront - myFront) / (myFront + enFront)) * 65 : 0;
      const discWeight = empty < 16 ? 12 : (empty < 34 ? 1.5 : -1.2);

      return posSum + cornerBonus + mobScore + frontScore + (myDiscs - enDiscs) * discWeight;
    }
    orderMoves(moves) {
      return moves.sort((a, b) => POS_WEIGHTS[b.idx] - POS_WEIGHTS[a.idx]);
    }
    alphabeta(board, depth, alpha, beta, curPlayer, rootPlayer, passedLast) {
      if (depth === 0) return this.evaluate(board, rootPlayer);
      const moves = getLegalMoves(board, curPlayer);
      if (moves.length === 0) {
        if (passedLast) {
          const cnt = countDiscs(board);
          const diff = rootPlayer === BLACK ? (cnt.black - cnt.white) : (cnt.white - cnt.black);
          return diff * 1000;
        }
        return this.alphabeta(board, depth - 1, alpha, beta, opp(curPlayer), rootPlayer, true);
      }
      this.orderMoves(moves);
      const isMax = (curPlayer === rootPlayer);
      if (isMax) {
        let best = -1e9;
        for (const mv of moves) {
          const nb = applyMoveClone(board, mv.idx, mv.flips, curPlayer);
          const val = this.alphabeta(nb, depth - 1, alpha, beta, opp(curPlayer), rootPlayer, false);
          if (val > best) best = val;
          if (best > alpha) alpha = best;
          if (alpha >= beta) break;
        }
        return best;
      } else {
        let best = 1e9;
        for (const mv of moves) {
          const nb = applyMoveClone(board, mv.idx, mv.flips, curPlayer);
          const val = this.alphabeta(nb, depth - 1, alpha, beta, opp(curPlayer), rootPlayer, false);
          if (val < best) best = val;
          if (best < beta) beta = best;
          if (alpha >= beta) break;
        }
        return best;
      }
    }
    chooseMove(board, player) {
      const moves = getLegalMoves(board, player);
      if (moves.length === 0) return null;
      if (moves.length === 1) return moves[0];
      this.orderMoves(moves);
      const empty = countDiscs(board).empty;
      const depth = empty <= 10 ? 6 : 4;
      let best = moves[0], bestVal = -1e9;
      let alpha = -1e9, beta = 1e9;
      for (const mv of moves) {
        const nb = applyMoveClone(board, mv.idx, mv.flips, player);
        const val = this.alphabeta(nb, depth - 1, alpha, beta, opp(player), player, false);
        if (val > bestVal) { bestVal = val; best = mv; }
        if (val > alpha) alpha = val;
      }
      return best;
    }
  }

  // ENGINE 4: GRANDMASTER (ELO 2550) — Iterative Deepening Negamax + Transposition Table
  //           + Corner/Edge Stability Analyzer + Parity + Exact Endgame Solver!
  class GrandmasterReversiAI {
    constructor() {
      this.id = 'grandmaster';
      this.name = 'AI רב-אמן';
      this.elo = 'ELO 2550';
      this.scoreMult = 3.0;
      this.tt = new Map();
      this.deadline = 0;
      this.timedOut = false;

      // Deterministic 32-bit Zobrist tables for ultra-fast TT lookup
      this.z1 = new Uint32Array(64 * 3);
      this.z2 = new Uint32Array(64 * 3);
      let s1 = 0x9e3779b9, s2 = 0x85ebca6b;
      const nextRng = () => {
        s1 ^= s1 << 13; s1 ^= s1 >>> 17; s1 ^= s1 << 5;
        s2 = Math.imul(s2 ^ (s2 >>> 15), 0x2c1b3c6d);
        return (s1 ^ s2) >>> 0;
      };
      for (let i = 0; i < 64 * 3; i++) {
        this.z1[i] = nextRng();
        this.z2[i] = nextRng();
      }
    }

    hashBoard(board, player) {
      let h1 = player === BLACK ? 0x13579bdf : 0x2468ace0;
      let h2 = player === BLACK ? 0xfdb97531 : 0x0eca8642;
      for (let i = 0; i < 64; i++) {
        const c = board[i];
        if (c !== 0) {
          const k = i * 3 + c;
          h1 ^= this.z1[k];
          h2 ^= this.z2[k];
        }
      }
      return (h1 >>> 0) + '_' + (h2 >>> 0);
    }

    // Counts discs anchored permanently to owned corners along edges (truly un-flippable!)
    countStableEdgeDiscs(board, player) {
      let stable = 0;
      const edges = [
        [0, 1, 2, 3, 4, 5, 6, 7],
        [7, 15, 23, 31, 39, 47, 55, 63],
        [63, 62, 61, 60, 59, 58, 57, 56],
        [56, 48, 40, 32, 24, 16, 8, 0]
      ];
      const seen = new Uint8Array(64);
      for (const edge of edges) {
        if (board[edge[0]] === player) {
          for (let i = 0; i < 8 && board[edge[i]] === player; i++) {
            if (!seen[edge[i]]) { seen[edge[i]] = 1; stable++; }
          }
        }
        if (board[edge[7]] === player) {
          for (let i = 7; i >= 0 && board[edge[i]] === player; i--) {
            if (!seen[edge[i]]) { seen[edge[i]] = 1; stable++; }
          }
        }
      }
      return stable;
    }

    evaluate(board, player) {
      const enemy = opp(player);
      let myD = 0, enD = 0, empty = 0;
      let pos = 0, myFront = 0, enFront = 0;

      for (let i = 0; i < 64; i++) {
        const c = board[i];
        if (c === EMPTY) { empty++; continue; }
        const mine = (c === player);
        if (mine) { myD++; pos += POS_WEIGHTS[i]; }
        else { enD++; pos -= POS_WEIGHTS[i]; }

        const r = i >> 3, col = i & 7;
        for (let d = 0; d < 8; d++) {
          const nr = r + DIRS[d][0], nc = col + DIRS[d][1];
          if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && board[(nr << 3) | nc] === EMPTY) {
            if (mine) myFront++; else enFront++;
            break;
          }
        }
      }

      if (empty === 0) return (myD - enD) * 2000;

      // Corner & dynamic adjacent square control
      let cornerVal = 0;
      for (const ca of CORNER_ADJ) {
        const owner = board[ca.corner];
        if (owner !== EMPTY) {
          const sgn = owner === player ? 1 : -1;
          cornerVal += sgn * 145;
          for (const adj of [ca.xSq, ca.cSqs[0], ca.cSqs[1]]) {
            if (board[adj] === owner) cornerVal += sgn * 48;
          }
        } else {
          // Unowned corner: strongly punish occupying X-square!
          if (board[ca.xSq] === player) cornerVal -= 42;
          else if (board[ca.xSq] === enemy) cornerVal += 42;
        }
      }

      // True Stability difference
      const myStab = this.countStableEdgeDiscs(board, player);
      const enStab = this.countStableEdgeDiscs(board, enemy);
      const stabScore = (myStab - enStab) * 44;

      // Mobility difference (critical in Reversi!)
      const myMob = getLegalMoves(board, player).length;
      const enMob = getLegalMoves(board, enemy).length;
      let mobScore = 0;
      if (myMob === 0 && enMob === 0) return (myD - enD) * 2000;
      if (myMob + enMob > 0) mobScore = ((myMob - enMob) / (myMob + enMob)) * 185;
      if (enMob === 0) mobScore += 95;

      // Frontier minimization
      const frontScore = (myFront + enFront) > 0 ? ((enFront - myFront) / (myFront + enFront)) * 88 : 0;

      // Endgame Parity (who gets the very last move!)
      const parity = (empty & 1) === 1 ? 18 : -18;
      const discW = empty <= 14 ? 18 : (empty <= 28 ? 2.2 : -1.8);

      return pos + cornerVal + stabScore + mobScore + frontScore + parity + (myD - enD) * discW;
    }

    negamax(board, depth, alpha, beta, player, passedLast, exactEndgame) {
      if (performance.now() > this.deadline) {
        this.timedOut = true;
        return 0;
      }
      const key = this.hashBoard(board, player);
      const ttHit = this.tt.get(key);
      if (ttHit && ttHit.depth >= depth) {
        if (ttHit.flag === 0) return ttHit.val;
        if (ttHit.flag === 1 && ttHit.val > alpha) alpha = ttHit.val;
        else if (ttHit.flag === 2 && ttHit.val < beta) beta = ttHit.val;
        if (alpha >= beta) return ttHit.val;
      }

      const moves = getLegalMoves(board, player);
      if (moves.length === 0) {
        if (passedLast) {
          const cnt = countDiscs(board);
          const diff = player === BLACK ? (cnt.black - cnt.white) : (cnt.white - cnt.black);
          return diff * 2000;
        }
        return -this.negamax(board, depth, -beta, -alpha, opp(player), true, exactEndgame);
      }

      if (depth <= 0 && !exactEndgame) {
        return this.evaluate(board, player);
      }

      // Move ordering: TT best move first, then positional weights
      const bestHintIdx = ttHit ? ttHit.bestIdx : -1;
      moves.sort((a, b) => {
        if (a.idx === bestHintIdx) return -1;
        if (b.idx === bestHintIdx) return 1;
        return POS_WEIGHTS[b.idx] - POS_WEIGHTS[a.idx];
      });

      const origAlpha = alpha;
      let bestVal = -1e9;
      let bestIdx = moves[0].idx;

      for (const mv of moves) {
        const nb = applyMoveClone(board, mv.idx, mv.flips, player);
        const val = -this.negamax(nb, depth - 1, -beta, -alpha, opp(player), false, exactEndgame);
        if (this.timedOut) return 0;
        if (val > bestVal) {
          bestVal = val;
          bestIdx = mv.idx;
        }
        if (bestVal > alpha) alpha = bestVal;
        if (alpha >= beta) break;
      }

      if (this.tt.size < 28000) {
        let flag = 0;
        if (bestVal <= origAlpha) flag = 2;
        else if (bestVal >= beta) flag = 1;
        this.tt.set(key, { depth, val: bestVal, flag, bestIdx });
      }
      return bestVal;
    }

    chooseMove(board, player, timeBudgetMs = 360) {
      const moves = getLegalMoves(board, player);
      if (moves.length === 0) return null;
      if (moves.length === 1) return moves[0];

      this.tt.clear();
      this.deadline = performance.now() + timeBudgetMs;
      this.timedOut = false;

      const empty = countDiscs(board).empty;
      const exactEnd = empty <= 10;
      const maxDepth = exactEnd ? empty : 6;

      let bestMove = moves[0];
      moves.sort((a, b) => POS_WEIGHTS[b.idx] - POS_WEIGHTS[a.idx]);

      for (let d = 2; d <= maxDepth; d++) {
        let iterBest = bestMove;
        let iterVal = -1e9;
        let alpha = -1e9, beta = 1e9;
        let completed = true;

        // Put previous iteration's PV move first!
        moves.sort((a, b) => {
          if (a.idx === bestMove.idx) return -1;
          if (b.idx === bestMove.idx) return 1;
          return POS_WEIGHTS[b.idx] - POS_WEIGHTS[a.idx];
        });

        for (const mv of moves) {
          const nb = applyMoveClone(board, mv.idx, mv.flips, player);
          const val = -this.negamax(nb, d - 1, -beta, -alpha, opp(player), false, exactEnd && d === maxDepth);
          if (this.timedOut) { completed = false; break; }
          if (val > iterVal) { iterVal = val; iterBest = mv; }
          if (val > alpha) alpha = val;
        }
        if (completed) {
          bestMove = iterBest;
        } else {
          break;
        }
      }
      return bestMove;
    }
  }

  const AI_ENGINES = {
    novice: new NoviceReversiAI(),
    tactical: new TacticalReversiAI(),
    master: new MasterReversiAI(),
    grandmaster: new GrandmasterReversiAI()
  };

  // --------------------------------------------------------------------------
  // 7. GAME STATE & PERSISTENT STATS
  // --------------------------------------------------------------------------
  const STATS_KEY = 'omnibeat_royal_reversi3d_stats_v1';
  function loadStats() {
    try {
      const s = JSON.parse(localStorage.getItem(STATS_KEY) || '{}');
      return { wins: s.wins || 0, streak: s.streak || 0, bestStreak: s.bestStreak || 0, bestDiscs: s.bestDiscs || 0 };
    } catch (_) {
      return { wins: 0, streak: 0, bestStreak: 0, bestDiscs: 0 };
    }
  }
  function saveStats(st) {
    try { localStorage.setItem(STATS_KEY, JSON.stringify(st)); } catch (_) {}
  }

  const state = {
    mode: 'ai',          // 'ai' | 'pvp'
    diff: 'tactical',    // 'novice' | 'tactical' | 'master' | 'grandmaster'
    humanSide: BLACK,    // BLACK (1) or WHITE (2)
    theme: 'emerald',
    view3d: true,
    view3dFactor: 1.0,   // Smoothly animated 0..1
    showLegalMoves: false,

    board: createInitialBoard(),
    turn: BLACK,
    legalMoves: [],
    lastMoveIdx: -1,
    hintIdx: -1,
    hoverIdx: -1,
    aiThinking: false,
    aiTimer: null,
    gameOver: false,

    // Undo history & Algebraic move log
    undoStack: [],
    moveLog: [],
    maxFlipSingleTurn: 0,

    // 3D Sprite Animations (per-square drop-in & domino flip wave!)
    anims: {},           // idx -> { type: 'place'|'flip', from, to, startMs, durMs, stepIdx, soundPlayed }
    particles: [],       // golden dust sparks on placement/flip/corner
    ripples: [],         // golden ring ripple on board
    toastTimer: null,
    stats: loadStats()
  };

  function getActiveAI() {
    return AI_ENGINES[state.diff] || AI_ENGINES.tactical;
  }

  function showToast(msg, ms = 1800) {
    dom.stageToast.textContent = msg;
    dom.stageToast.classList.add('show');
    if (state.toastTimer) clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => dom.stageToast.classList.remove('show'), ms);
  }

  function flashDelta(el, count) {
    if (!count || count <= 0) return;
    el.textContent = '+' + count;
    el.classList.add('show');
    setTimeout(() => el.classList.remove('show'), 1400);
  }

  // --------------------------------------------------------------------------
  // 8. 3D PERSPECTIVE BOARD PROJECTION & EXACT INVERSE PICKING
  // --------------------------------------------------------------------------
  let CW = 360, CH = 360, DPR = 1;
  const geom = {
    cx: 180, topY: 30, botY: 330,
    topHalfW: 130, botHalfW: 165,
    padRatio: 0.068
  };

  function resizeCanvas() {
    const rect = dom.boardStage.getBoundingClientRect();
    CW = Math.max(240, rect.width);
    CH = Math.max(240, rect.height);
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(CW * DPR);
    canvas.height = Math.round(CH * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();

  function updateBoardGeometry() {
    const f3d = state.view3dFactor;
    const availW = CW - 18;
    const availH = CH - 22;
    const baseSize = Math.min(availW, availH);
    const boardH = baseSize * (1.0 - 0.10 * f3d);
    const botW = Math.min(availW * 0.96, baseSize * (0.94 + 0.05 * f3d));
    const topW = botW * (1.0 - 0.24 * f3d);

    geom.cx = CW * 0.5;
    geom.topY = (CH - boardH) * 0.5 - 6 * f3d;
    geom.botY = geom.topY + boardH;
    geom.topHalfW = topW * 0.5;
    geom.botHalfW = botW * 0.5;
  }

  // Maps board coordinates u ∈ [0,1] (left->right), v ∈ [0,1] (top->bottom), zLift (3D height)
  function projectOuter(u, v, zLift = 0) {
    const f3d = state.view3dFactor;
    const p = Math.pow(Math.max(0, Math.min(1, v)), 1.0 + 0.20 * f3d);
    const halfW = geom.topHalfW + (geom.botHalfW - geom.topHalfW) * p;
    const y = geom.topY + (geom.botY - geom.topY) * p;
    const x = geom.cx + (u - 0.5) * 2 * halfW;
    const scale = (halfW * 2) / 8.0;
    return { x, y: y - zLift * scale * (0.65 + 0.35 * f3d), scale, p };
  }

  // Maps playable 8x8 inner grid (col ∈ [0,8], row ∈ [0,8])
  function projectGrid(col, row, zLift = 0) {
    const pad = geom.padRatio;
    const u = pad + (col / 8.0) * (1 - pad * 2);
    const v = pad + (row / 8.0) * (1 - pad * 2);
    return projectOuter(u, v, zLift);
  }

  // Exact analytical inverse of projectGrid for pixel-accurate 3D touch/click picking!
  function screenToCell(sx, sy) {
    const f3d = state.view3dFactor;
    const h = geom.botY - geom.topY;
    if (h <= 1) return -1;
    const p = (sy - geom.topY) / h;
    if (p < 0 || p > 1) return -1;
    const v = Math.pow(p, 1.0 / (1.0 + 0.20 * f3d));
    const halfW = geom.topHalfW + (geom.botHalfW - geom.topHalfW) * p;
    const u = 0.5 + (sx - geom.cx) / (2 * halfW);

    const pad = geom.padRatio;
    const gc = ((u - pad) / (1 - pad * 2)) * 8.0;
    const gr = ((v - pad) / (1 - pad * 2)) * 8.0;
    if (gc < 0 || gc >= 8 || gr < 0 || gr >= 8) return -1;
    return ((Math.floor(gr) << 3) | Math.floor(gc));
  }

  // --------------------------------------------------------------------------
  // 9. GAME FLOW, MOVES, PASSES, UNDO, HINTS & ENDGAME
  // --------------------------------------------------------------------------
  function startNewGame() {
    if (state.aiTimer) { clearTimeout(state.aiTimer); state.aiTimer = null; }
    state.board = createInitialBoard();
    state.turn = BLACK;
    state.lastMoveIdx = -1;
    state.hintIdx = -1;
    state.hoverIdx = -1;
    state.aiThinking = false;
    state.gameOver = false;
    state.undoStack = [];
    state.moveLog = [];
    state.maxFlipSingleTurn = 0;
    state.anims = {};
    state.particles = [];
    state.ripples = [];

    // Animate initial 4 pieces dropping softly onto the board
    const now = performance.now();
    [27, 28, 35, 36].forEach((idx, k) => {
      state.anims[idx] = {
        type: 'place', from: state.board[idx], to: state.board[idx],
        startMs: now + k * 55, durMs: 260, stepIdx: 0, soundPlayed: true
      };
    });

    state.legalMoves = getLegalMoves(state.board, state.turn);
    dom.endModal.classList.add('hidden');
    syncUI();
    scheduleAiIfNeeded();
  }

  function isHumanTurn() {
    if (state.gameOver || state.aiThinking) return false;
    if (state.mode === 'pvp') return true;
    return state.turn === state.humanSide;
  }

  function pushUndoSnapshot() {
    state.undoStack.push({
      board: new Int8Array(state.board),
      turn: state.turn,
      lastMoveIdx: state.lastMoveIdx,
      moveLogLen: state.moveLog.length
    });
    if (state.undoStack.length > 64) state.undoStack.shift();
  }

  function executeMove(idx, isAiMove = false) {
    if (state.gameOver) return false;
    const moveObj = state.legalMoves.find(m => m.idx === idx);
    if (!moveObj) return false;

    if (!isAiMove) pushUndoSnapshot();

    const player = state.turn;
    const flips = moveObj.flips;
    const now = performance.now();
    const isCorner = isCornerIdx(idx);

    state.board[idx] = player;
    for (const fIdx of flips) state.board[fIdx] = player;
    state.lastMoveIdx = idx;
    state.hintIdx = -1;
    state.hoverIdx = -1;

    if (flips.length > state.maxFlipSingleTurn) state.maxFlipSingleTurn = flips.length;

    // 1. Place drop-in animation
    state.anims[idx] = {
      type: 'place', from: player, to: player,
      startMs: now, durMs: 250, stepIdx: 0, soundPlayed: true
    };
    sound.playPlace(idx & 7, isCorner);
    spawnBoardFX(idx, isCorner ? 16 : 8, isCorner);

    // 2. Staggered 3D domino wave flip sorted by Euclidean distance from placed disc!
    const r0 = idx >> 3, c0 = idx & 7;
    const sortedFlips = [...flips].sort((a, b) => {
      const da = Math.hypot((a >> 3) - r0, (a & 7) - c0);
      const db = Math.hypot((b >> 3) - r0, (b & 7) - c0);
      return da - db;
    });
    const enemy = opp(player);
    sortedFlips.forEach((fIdx, k) => {
      state.anims[fIdx] = {
        type: 'flip',
        from: enemy,
        to: player,
        startMs: now + 85 + k * 56,
        durMs: 390,
        stepIdx: k,
        soundPlayed: false
      };
    });

    // Delta pill pop
    const totalGain = flips.length + 1;
    const isBotSide = (state.mode === 'pvp') ? (player === BLACK) : (player === state.humanSide);
    flashDelta(isBotSide ? dom.botDelta : dom.topDelta, totalGain);

    // Move history log
    state.moveLog.push({ num: state.moveLog.length + 1, player, coord: coordName(idx), flipped: flips.length });

    // Advance turn & check official Reversi pass / game over rules
    const nextP = opp(player);
    const nextMoves = getLegalMoves(state.board, nextP);
    if (nextMoves.length > 0) {
      state.turn = nextP;
      state.legalMoves = nextMoves;
    } else {
      const sameMoves = getLegalMoves(state.board, player);
      if (sameMoves.length > 0) {
        state.turn = player;
        state.legalMoves = sameMoves;
        const skippedName = nextP === BLACK ? 'לשחור' : 'ללבן';
        showToast(`אין מהלך ${skippedName} — התור עובר שוב!`, 2100);
      } else {
        // Neither side can move -> Game Over!
        state.legalMoves = [];
        state.gameOver = true;
        const waitMs = 380 + sortedFlips.length * 56;
        setTimeout(() => finishGame(), Math.min(1250, waitMs));
      }
    }

    syncUI();
    if (!state.gameOver) scheduleAiIfNeeded();
    return true;
  }

  function scheduleAiIfNeeded() {
    if (state.gameOver || state.mode !== 'ai') return;
    if (state.turn === state.humanSide) return;

    state.aiThinking = true;
    syncUI();

    const ai = getActiveAI();
    const delayMs = ai.id === 'novice' ? 420 : (ai.id === 'tactical' ? 480 : 540);
    state.aiTimer = setTimeout(() => {
      state.aiTimer = null;
      if (state.gameOver || state.mode !== 'ai' || state.turn === state.humanSide) {
        state.aiThinking = false;
        syncUI();
        return;
      }
      const chosen = ai.chooseMove(state.board, state.turn);
      state.aiThinking = false;
      if (chosen) {
        executeMove(chosen.idx, true);
      } else {
        syncUI();
      }
    }, delayMs);
  }

  function undoMove() {
    if (state.undoStack.length === 0) return;
    if (state.aiTimer) { clearTimeout(state.aiTimer); state.aiTimer = null; }
    state.aiThinking = false;
    state.gameOver = false;
    dom.endModal.classList.add('hidden');

    const snap = state.undoStack.pop();
    state.board = snap.board;
    state.turn = snap.turn;
    state.lastMoveIdx = snap.lastMoveIdx;
    state.moveLog.length = snap.moveLogLen;
    state.hintIdx = -1;
    state.anims = {};
    state.legalMoves = getLegalMoves(state.board, state.turn);
    sound.playUndo();
    showToast('המהלך בוטל ↩️', 1100);
    syncUI();
  }

  function requestAiHint() {
    if (!isHumanTurn() || state.legalMoves.length === 0) return;
    const gm = AI_ENGINES.grandmaster;
    const best = gm.chooseMove(state.board, state.turn, 200);
    if (best) {
      state.hintIdx = best.idx;
      sound.playHint();
      showToast(`💡 רמז רב-אמן: ${coordName(best.idx)} (+${best.flips.length} הפיכות)`, 2300);
    }
  }

  function finishGame() {
    const cnt = countDiscs(state.board);
    const ai = getActiveAI();
    let crown = '👑', title = '', sub = '';
    let playerWon = false;

    const mySide = state.mode === 'ai' ? state.humanSide : BLACK;
    const myDiscs = mySide === BLACK ? cnt.black : cnt.white;
    const enDiscs = mySide === BLACK ? cnt.white : cnt.black;

    if (cnt.black === cnt.white) {
      crown = '🤝';
      title = 'תיקו מלכותי!';
      sub = 'קרב צמוד ושקול עד האבן האחרונה';
      sound.playGameEnd(true);
    } else if (state.mode === 'pvp') {
      const blackWon = cnt.black > cnt.white;
      crown = '👑';
      title = blackWon ? 'שחור (אוניקס) ניצח!' : 'לבן (שנהב) ניצח!';
      sub = `ניצחון בהפרש של ${Math.abs(cnt.black - cnt.white)} אבנים`;
      sound.playGameEnd(true);
    } else {
      playerWon = myDiscs > enDiscs;
      if (playerWon) {
        crown = '🏆';
        title = 'ניצחון מלכותי!';
        sub = `גברת על ${ai.name} (${ai.elo}) בהפרש ${myDiscs - enDiscs} אבנים!`;
        state.stats.wins++;
        state.stats.streak++;
        if (state.stats.streak > state.stats.bestStreak) state.stats.bestStreak = state.stats.streak;
        if (myDiscs > state.stats.bestDiscs) state.stats.bestDiscs = myDiscs;
        saveStats(state.stats);
        const bridgeScore = Math.round((myDiscs * 20 + (myDiscs - enDiscs) * 15) * ai.scoreMult);
        try {
          if (window.OmniBeatGameBridge && typeof window.OmniBeatGameBridge.saveBestScore === 'function') {
            window.OmniBeatGameBridge.saveBestScore(bridgeScore);
          }
        } catch (_) {}
        sound.playGameEnd(true);
      } else {
        crown = '⚔️';
        title = `${ai.name} ניצח`;
        sub = 'שלוט בפינות והימנע ממשבצות-X — נסה משחק חוזר!';
        state.stats.streak = 0;
        saveStats(state.stats);
        sound.playGameEnd(false);
      }
    }

    let myCorners = 0;
    for (const cIdx of [0, 7, 56, 63]) {
      if (state.board[cIdx] === mySide) myCorners++;
    }

    dom.endCrown.textContent = crown;
    dom.endTitle.textContent = title;
    dom.endSub.textContent = sub;
    dom.endBlackNum.textContent = cnt.black;
    dom.endWhiteNum.textContent = cnt.white;
    dom.endBlackLbl.textContent = state.mode === 'ai' ? (state.humanSide === BLACK ? 'אתה (שחור)' : ai.name) : 'שחקן 1 (שחור)';
    dom.endWhiteLbl.textContent = state.mode === 'ai' ? (state.humanSide === WHITE ? 'אתה (לבן)' : ai.name) : 'שחקן 2 (לבן)';
    dom.endCorners.textContent = `${myCorners}/4`;
    dom.endMaxFlip.textContent = state.maxFlipSingleTurn;
    dom.endMoves.textContent = state.moveLog.length;
    dom.endModal.classList.remove('hidden');
    syncStatsModal();
  }

  // --------------------------------------------------------------------------
  // 10. UI SYNC (Chess-Style Cards, Evaluation Bar & Move Ribbon)
  // --------------------------------------------------------------------------
  function syncStatsModal() {
    dom.statWins.textContent = state.stats.wins;
    dom.statStreak.textContent = state.stats.bestStreak;
    dom.statBestDiff.textContent = state.stats.bestDiscs;
  }

  function syncUI() {
    const cnt = countDiscs(state.board);
    const ai = getActiveAI();
    const isPvp = state.mode === 'pvp';
    const botColor = isPvp ? BLACK : state.humanSide;
    const topColor = opp(botColor);

    dom.topSub.textContent = isPvp
      ? 'דו-קרב מקומי ל-2 שחקנים • 3D'
      : `מול ${ai.name} (${ai.elo}) • ${THEMES[state.theme].name}`;

    // Avatars & Names
    dom.botAvatarImg.src = botColor === BLACK ? 'sprites/disc_black_3d.png' : 'sprites/disc_white_3d.png';
    dom.topAvatarImg.src = topColor === BLACK ? 'sprites/disc_black_3d.png' : 'sprites/disc_white_3d.png';

    dom.botPlayerName.textContent = isPvp ? 'שחקן 1 (שחור)' : (botColor === BLACK ? 'אתה (שחור)' : 'אתה (לבן)');
    dom.topPlayerName.textContent = isPvp ? 'שחקן 2 (לבן)' : ai.name;
    dom.topEloBadge.textContent = isPvp ? 'מקומי' : ai.elo;

    dom.botScore.textContent = botColor === BLACK ? cnt.black : cnt.white;
    dom.topScore.textContent = topColor === BLACK ? cnt.black : cnt.white;

    const botTurn = !state.gameOver && state.turn === botColor;
    const topTurn = !state.gameOver && state.turn === topColor;
    dom.botPlayerCard.classList.toggle('active-turn', botTurn);
    dom.topPlayerCard.classList.toggle('active-turn', topTurn);

    dom.botMovesBadge.textContent = botTurn
      ? (state.showLegalMoves ? `${state.legalMoves.length} מהלכים` : 'תורך')
      : (state.gameOver ? 'סיום' : 'ממתין');
    dom.botPlayerStatus.textContent = state.gameOver
      ? 'המשחק הסתיים'
      : (botTurn ? 'תורך לשחק • בחר משבצת על הלוח' : 'ממתין למהלך היריב...');

    if (state.aiThinking && topTurn) {
      dom.topPlayerStatus.innerHTML = '<span>מחשב מהלך</span><span class="think-dots"><i></i><i></i><i></i></span>';
    } else if (topTurn) {
      dom.topPlayerStatus.textContent = 'תור שחקן 2 לשחק';
    } else {
      dom.topPlayerStatus.textContent = state.gameOver ? 'המשחק הסתיים' : 'ממתין לתורו';
    }

    // Live Grandmaster Chess-Style Evaluation Bar
    const evalRaw = AI_ENGINES.grandmaster.evaluate(state.board, BLACK);
    const blackProb = Math.round((1 / (1 + Math.exp(-evalRaw / 240))) * 100);
    const clampedPct = Math.max(6, Math.min(94, blackProb));
    dom.evalBlackFill.style.width = clampedPct + '%';
    if (Math.abs(blackProb - 50) <= 4) {
      dom.evalLabel.textContent = 'שוויון 50%';
    } else if (blackProb > 50) {
      dom.evalLabel.textContent = `שחור ${blackProb}%`;
    } else {
      dom.evalLabel.textContent = `לבן ${100 - blackProb}%`;
    }

    // Move History Ribbon
    if (state.moveLog.length === 0) {
      dom.historyRibbon.innerHTML = '<span class="hist-chip">תחילת משחק • 4 אבנים</span>';
    } else {
      const recent = state.moveLog.slice(-12);
      dom.historyRibbon.innerHTML = recent.map((m, i) => {
        const cls = i === recent.length - 1 ? 'hist-chip latest' : 'hist-chip';
        const dot = m.player === BLACK ? 'b' : 'w';
        return `<span class="${cls}"><i class="hist-dot ${dot}"></i>${m.num}. ${m.coord} (+${m.flipped})</span>`;
      }).join('');
      dom.historyRibbon.scrollLeft = -9999;
    }

    dom.btnUndo.disabled = state.undoStack.length === 0 || state.aiThinking;
    dom.btnHint.disabled = !isHumanTurn() || state.legalMoves.length === 0;
  }

  // --------------------------------------------------------------------------
  // 11. FX & 3D TABLETOP RENDER LOOP (60 FPS)
  // --------------------------------------------------------------------------
  function spawnBoardFX(idx, count = 10, goldHeavy = false) {
    const r = (idx >> 3) + 0.5, c = (idx & 7) + 0.5;
    state.ripples.push({ r, c, age: 0, maxAge: 0.48, color: goldHeavy ? '#f8de9d' : '#e5be72' });
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 0.45 + Math.random() * 1.45;
      state.particles.push({
        c, r, z: 0.08,
        vc: Math.cos(a) * spd,
        vr: Math.sin(a) * spd,
        vz: 0.8 + Math.random() * 1.6,
        color: goldHeavy ? '#f8de9d' : '#e5be72',
        age: 0, maxAge: 0.42
      });
    }
  }

  function drawQuad(p0, p1, p2, p3, fill, stroke = null, lw = 1) {
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.lineTo(p3.x, p3.y);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
  }

  function renderBoardAndSprites(nowMs, dt) {
    // Smoothly ease 3D / 2D camera perspective angle
    const target3d = state.view3d ? 1.0 : 0.0;
    state.view3dFactor += (target3d - state.view3dFactor) * (1 - Math.exp(-dt * 9.5));
    updateBoardGeometry();

    ctx.clearRect(0, 0, CW, CH);

    const th = THEMES[state.theme] || THEMES.emerald;
    const f3d = state.view3dFactor;

    // 1. Subtle Ambient Studio Spotlight Behind Board
    const radGlow = Math.max(CW, CH) * 0.55;
    const bgGlow = ctx.createRadialGradient(geom.cx, (geom.topY + geom.botY) * 0.48, 20, geom.cx, (geom.topY + geom.botY) * 0.5, radGlow);
    bgGlow.addColorStop(0, th.glowTint);
    bgGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = bgGlow;
    ctx.fillRect(0, 0, CW, CH);

    // 2. Soft Tabletop Floor Shadow under the 3D Walnut Frame
    const oTL = projectOuter(0, 0), oTR = projectOuter(1, 0), oBR = projectOuter(1, 1), oBL = projectOuter(0, 1);
    const skirtH = 12 + 16 * f3d;
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.54)';
    ctx.filter = 'blur(10px)';
    ctx.beginPath();
    ctx.moveTo(oTL.x - 4, oTL.y + 10);
    ctx.lineTo(oTR.x + 4, oTR.y + 10);
    ctx.lineTo(oBR.x + 8, oBR.y + skirtH + 10);
    ctx.lineTo(oBL.x - 8, oBL.y + skirtH + 10);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // 3. 3D Front Mahogany/Walnut Skirt Thickness (gives massive physical tabletop presence!)
    if (skirtH > 2) {
      const skGrad = ctx.createLinearGradient(0, oBL.y, 0, oBL.y + skirtH);
      skGrad.addColorStop(0, th.frameDark);
      skGrad.addColorStop(1, th.frameSkirt);
      drawQuad(
        oBL, oBR,
        { x: oBR.x - 4 * f3d, y: oBR.y + skirtH },
        { x: oBL.x + 4 * f3d, y: oBL.y + skirtH },
        skGrad, 'rgba(229, 190, 114, 0.28)', 1.2
      );
    }

    // 4. Outer Walnut Wood Bevel Frame
    const frGrad = ctx.createLinearGradient(0, oTL.y, 0, oBL.y);
    frGrad.addColorStop(0, th.frameTop);
    frGrad.addColorStop(0.55, th.frameDark);
    frGrad.addColorStop(1, th.frameTop);
    drawQuad(oTL, oTR, oBR, oBL, frGrad, th.goldRim, 2.2);

    // Subtle wood texture overlay clipped to frame
    if (spriteReady('wood')) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(oTL.x, oTL.y); ctx.lineTo(oTR.x, oTR.y); ctx.lineTo(oBR.x, oBR.y); ctx.lineTo(oBL.x, oBL.y);
      ctx.closePath();
      ctx.clip();
      ctx.globalAlpha = 0.22;
      ctx.drawImage(SPRITES.wood, oBL.x, oTL.y, oBR.x - oBL.x, oBL.y - oTL.y);
      ctx.restore();
    }

    // Gold inner recessed lip around 8x8 playing field
    const gTL = projectGrid(0, 0), gTR = projectGrid(8, 0), gBR = projectGrid(8, 8), gBL = projectGrid(0, 8);
    drawQuad(gTL, gTR, gBR, gBL, th.cellB, th.goldRim, 1.8);

    // 5. 8x8 Perspective Squares
    const legalMap = new Map();
    const canInteract = isHumanTurn();
    if (canInteract) {
      for (const mv of state.legalMoves) legalMap.set(mv.idx, mv);
    }

    // Which opponent pieces will flip if user hovers a legal cell?
    const previewFlipSet = new Set();
    if (canInteract && state.showLegalMoves && state.hoverIdx >= 0 && legalMap.has(state.hoverIdx)) {
      for (const fi of legalMap.get(state.hoverIdx).flips) previewFlipSet.add(fi);
    }

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const idx = (r << 3) | c;
        const p0 = projectGrid(c, r);
        const p1 = projectGrid(c + 1, r);
        const p2 = projectGrid(c + 1, r + 1);
        const p3 = projectGrid(c, r + 1);
        let fill = ((r + c) & 1) === 0 ? th.cellA : th.cellB;
        drawQuad(p0, p1, p2, p3, fill, th.gridLine, 1.0);

        // Last played square golden accent glow
        if (idx === state.lastMoveIdx) {
          drawQuad(p0, p1, p2, p3, 'rgba(229, 190, 114, 0.22)', 'rgba(248, 222, 157, 0.72)', 1.8);
        }

        // AI Hint pulsing golden beacon!
        if (idx === state.hintIdx) {
          const pulse = 0.22 + 0.16 * Math.sin(nowMs * 0.008);
          drawQuad(p0, p1, p2, p3, `rgba(248, 222, 157, ${pulse.toFixed(3)})`, '#f8de9d', 2.4);
        }

        // Hover highlight only when player explicitly turned on Show Moves
        if (state.showLegalMoves && idx === state.hoverIdx && legalMap.has(idx)) {
          drawQuad(p0, p1, p2, p3, 'rgba(229, 190, 114, 0.26)', '#f8de9d', 2.0);
        }
      }
    }

    // Subtle felt texture overlay across playing grid
    if (spriteReady('felt') && state.theme === 'emerald') {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(gTL.x, gTL.y); ctx.lineTo(gTR.x, gTR.y); ctx.lineTo(gBR.x, gBR.y); ctx.lineTo(gBL.x, gBL.y);
      ctx.closePath();
      ctx.clip();
      ctx.globalAlpha = 0.16;
      ctx.drawImage(SPRITES.felt, gBL.x, gTL.y, gBR.x - gBL.x, gBL.y - gTL.y);
      ctx.restore();
    }

    // Classic 4 Othello Star Dot Inlays at (2,2), (6,2), (2,6), (6,6)
    ctx.fillStyle = 'rgba(229, 190, 114, 0.65)';
    for (const [sc, sr] of [[2, 2], [6, 2], [2, 6], [6, 6]]) {
      const sp = projectGrid(sc, sr);
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, Math.max(2.2, sp.scale * 0.065), 0, Math.PI * 2);
      ctx.fill();
    }

    // Engraved Chess-Style Gold Coordinates (A-H bottom, 1-8 left/right)
    ctx.save();
    ctx.fillStyle = 'rgba(229, 190, 114, 0.78)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const coordFont = Math.max(8.5, Math.min(11.5, (geom.botHalfW * 2) * 0.028));
    ctx.font = `800 ${coordFont}px sans-serif`;
    for (let c = 0; c < 8; c++) {
      const mp = projectOuter(geom.padRatio + ((c + 0.5) / 8) * (1 - geom.padRatio * 2), 1 - geom.padRatio * 0.45);
      ctx.fillText(COLS_LBL[c], mp.x, mp.y);
    }
    for (let r = 0; r < 8; r++) {
      const mp = projectOuter(geom.padRatio * 0.48, geom.padRatio + ((r + 0.5) / 8) * (1 - geom.padRatio * 2));
      ctx.fillText(String(r + 1), mp.x, mp.y);
    }
    ctx.restore();

    // 6. Legal Move Markers — Hidden by default! Shown only if user toggles "הצג מהלכים" or requests AI Hint
    if (canInteract && (state.showLegalMoves || state.hintIdx >= 0)) {
      for (const mv of state.legalMoves) {
        const isHint = mv.idx === state.hintIdx;
        if (!state.showLegalMoves && !isHint) continue;
        const r = mv.idx >> 3, c = mv.idx & 7;
        const cp = projectGrid(c + 0.5, r + 0.5);
        const isHover = mv.idx === state.hoverIdx;
        const rad = cp.scale * (isHint ? 0.27 : 0.23);

        ctx.save();
        ctx.fillStyle = isHint
          ? 'rgba(248, 222, 157, 0.90)'
          : (isHover ? 'rgba(229, 190, 114, 0.48)' : 'rgba(229, 190, 114, 0.24)');
        ctx.strokeStyle = isHint ? '#ffffff' : 'rgba(248, 222, 157, 0.72)';
        ctx.lineWidth = isHint ? 2 : 1.3;
        ctx.beginPath();
        ctx.ellipse(cp.x, cp.y, rad, rad * (1 - 0.16 * f3d), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = isHint ? '#141008' : '#fef3c7';
        ctx.font = `900 ${Math.max(9.5, cp.scale * 0.25)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('+' + mv.flips.length, cp.x, cp.y + 0.5);
        ctx.restore();
      }
    }

    // 7. Golden Board Impact Ripples
    for (let i = state.ripples.length - 1; i >= 0; i--) {
      const rp = state.ripples[i];
      rp.age += dt;
      if (rp.age >= rp.maxAge) { state.ripples.splice(i, 1); continue; }
      const t = rp.age / rp.maxAge;
      const p = projectGrid(rp.c, rp.r);
      const rad = p.scale * (0.25 + t * 0.52);
      ctx.save();
      ctx.strokeStyle = rp.color;
      ctx.globalAlpha = (1 - t) * 0.85;
      ctx.lineWidth = Math.max(1.2, 3 * (1 - t));
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, rad, rad * (1 - 0.18 * f3d), 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 8. 3D RAYMARCHED DISC SPRITES (Rendered Back Row -> Front Row for Perfect 3D Overlap!)
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const idx = (r << 3) | c;
        const piece = state.board[idx];
        if (piece === EMPTY) continue;

        let zLift = 0;
        let sprKey = piece === BLACK
          ? (f3d > 0.35 ? 'black_3d' : 'flip_0')
          : (f3d > 0.35 ? 'white_3d' : 'flip_8');
        let scaleMul = 1.0;

        const anim = state.anims[idx];
        if (anim) {
          const elapsed = nowMs - anim.startMs;
          if (elapsed < 0) {
            // Waiting for domino wave turn: show original pre-flip side!
            sprKey = anim.from === BLACK
              ? (f3d > 0.35 ? 'black_3d' : 'flip_0')
              : (f3d > 0.35 ? 'white_3d' : 'flip_8');
          } else {
            const t = Math.min(1, elapsed / anim.durMs);
            if (anim.type === 'place') {
              // Crisp 3D drop from above + gentle settle squash
              const drop = Math.pow(1 - t, 2.2);
              zLift = drop * 0.85;
              scaleMul = 1.0 + drop * 0.14;
            } else if (anim.type === 'flip') {
              if (!anim.soundPlayed) {
                anim.soundPlayed = true;
                sound.playFlip(c, anim.stepIdx);
                spawnBoardFX(idx, 5, false);
              }
              // Parabolic leap into 3D air + smooth cycle through all 9 raymarched flip frames!
              zLift = Math.sin(t * Math.PI) * 0.72;
              scaleMul = 1.0 + Math.sin(t * Math.PI) * 0.14;
              const startF = anim.from === BLACK ? 0 : 8;
              const endF = anim.to === BLACK ? 0 : 8;
              const frame = Math.round(startF + (endF - startF) * t);
              sprKey = 'flip_' + Math.max(0, Math.min(8, frame));
            }
            if (t >= 1) delete state.anims[idx];
          }
        }

        const groundP = projectGrid(c + 0.5, r + 0.5, 0);
        const liftP = projectGrid(c + 0.5, r + 0.5, zLift);
        const sz = groundP.scale * 0.98 * scaleMul;

        // Dynamic 3D Ground Shadow (shifts & softens when disc leaps mid-flip!)
        ctx.save();
        const shRad = groundP.scale * (0.41 + zLift * 0.14);
        ctx.fillStyle = `rgba(0, 0, 0, ${Math.max(0.16, 0.48 - zLift * 0.28).toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(groundP.x + zLift * 4, groundP.y + groundP.scale * (0.07 + 0.05 * f3d), shRad, shRad * (0.76 - 0.18 * f3d), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Hover Flip Preview Shimmer Ring on opponent pieces that will flip!
        if (previewFlipSet.has(idx)) {
          ctx.save();
          ctx.strokeStyle = 'rgba(248, 222, 157, 0.90)';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.ellipse(liftP.x, liftP.y, sz * 0.48, sz * 0.42, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // Draw Raymarched 3D Sprite!
        if (spriteReady(sprKey)) {
          ctx.drawImage(SPRITES[sprKey], liftP.x - sz * 0.5, liftP.y - sz * 0.52, sz, sz);
        } else {
          ctx.fillStyle = piece === BLACK ? '#161b26' : '#f3ece0';
          ctx.beginPath();
          ctx.arc(liftP.x, liftP.y, sz * 0.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // 9. Translucent 3D Ghost Disc when hovering a legal square (only if Show Moves is ON)
    if (canInteract && state.showLegalMoves && state.hoverIdx >= 0 && legalMap.has(state.hoverIdx)) {
      const hr = state.hoverIdx >> 3, hc = state.hoverIdx & 7;
      const gp = projectGrid(hc + 0.5, hr + 0.5, 0.14);
      const sz = gp.scale * 0.94;
      const gk = state.turn === BLACK ? (f3d > 0.35 ? 'black_3d' : 'flip_0') : (f3d > 0.35 ? 'white_3d' : 'flip_8');
      if (spriteReady(gk)) {
        ctx.save();
        ctx.globalAlpha = 0.52;
        ctx.drawImage(SPRITES[gk], gp.x - sz * 0.5, gp.y - sz * 0.52, sz, sz);
        ctx.restore();
      }
    }

    // 10. Golden 3D Spark Particles
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      pt.age += dt;
      if (pt.age >= pt.maxAge) { state.particles.splice(i, 1); continue; }
      pt.vz -= 4.2 * dt;
      pt.c += pt.vc * dt;
      pt.r += pt.vr * dt;
      pt.z = Math.max(0, pt.z + pt.vz * dt);
      const pp = projectGrid(pt.c, pt.r, pt.z);
      const alpha = 1 - pt.age / pt.maxAge;
      ctx.save();
      ctx.fillStyle = pt.color;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(pp.x, pp.y, Math.max(1.4, pp.scale * 0.055 * alpha), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // --------------------------------------------------------------------------
  // 12. POINTER / TOUCH INPUT & UI CONTROLS
  // --------------------------------------------------------------------------
  function getCanvasPos(e) {
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  canvas.addEventListener('pointermove', (e) => {
    if (!isHumanTurn() || !state.showLegalMoves) { state.hoverIdx = -1; return; }
    const pt = getCanvasPos(e);
    const idx = screenToCell(pt.x, pt.y);
    state.hoverIdx = state.legalMoves.some(m => m.idx === idx) ? idx : -1;
  });

  canvas.addEventListener('pointerleave', () => {
    state.hoverIdx = -1;
  });

  canvas.addEventListener('pointerdown', (e) => {
    sound.unlock();
    if (!isHumanTurn()) return;
    const pt = getCanvasPos(e);
    const idx = screenToCell(pt.x, pt.y);
    if (idx < 0) return;
    if (state.legalMoves.some(m => m.idx === idx)) {
      executeMove(idx, false);
    } else if (state.board[idx] === EMPTY) {
      sound.vibrate(10);
      state.ripples.push({ r: (idx >> 3) + 0.5, c: (idx & 7) + 0.5, age: 0, maxAge: 0.34, color: '#f87171' });
    }
  });

  // Top Bar Controls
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
    syncModalChoices();
    syncUI();
    showToast(`עיצוב לוח: ${THEMES[state.theme].name}`, 1100);
  });

  dom.btnSound.addEventListener('click', () => {
    sound.muted = !sound.muted;
    dom.btnSound.textContent = sound.muted ? '🔇' : '🔊';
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
  dom.btnUndo.addEventListener('click', () => undoMove());
  dom.btnHint.addEventListener('click', () => requestAiHint());
  dom.btnHintsToggle.addEventListener('click', () => {
    state.showLegalMoves = !state.showLegalMoves;
    if (!state.showLegalMoves) state.hoverIdx = -1;
    dom.btnHintsToggle.classList.toggle('active', state.showLegalMoves);
    syncUI();
  });
  dom.btnRestart.addEventListener('click', () => {
    sound.unlock();
    startNewGame();
    showToast('משחק חדש התחיל! 👑', 1200);
  });

  // Setup Modal Selections
  let pendingMode = state.mode;
  let pendingDiff = state.diff;
  let pendingSide = state.humanSide;
  let pendingTheme = state.theme;

  function syncModalChoices() {
    pendingMode = state.mode;
    pendingDiff = state.diff;
    pendingSide = state.humanSide;
    pendingTheme = state.theme;
    dom.modeChoices.querySelectorAll('.choice-card').forEach(b => b.classList.toggle('selected', b.dataset.mode === pendingMode));
    dom.diffChoices.querySelectorAll('.choice-card').forEach(b => b.classList.toggle('selected', b.dataset.diff === pendingDiff));
    dom.sideChoices.querySelectorAll('.choice-card').forEach(b => b.classList.toggle('selected', Number(b.dataset.side) === pendingSide));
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

  dom.sideChoices.addEventListener('click', (e) => {
    const b = e.target.closest('.choice-card');
    if (!b) return;
    pendingSide = Number(b.dataset.side);
    dom.sideChoices.querySelectorAll('.choice-card').forEach(el => el.classList.toggle('selected', el === b));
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
    state.humanSide = pendingSide;
    state.theme = pendingTheme;
    dom.setupModal.classList.add('hidden');
    startNewGame();
  });

  dom.btnRematch.addEventListener('click', () => {
    sound.unlock();
    startNewGame();
  });

  dom.btnEndMenu.addEventListener('click', () => {
    dom.endModal.classList.add('hidden');
    syncStatsModal();
    syncModalChoices();
    dom.setupModal.classList.remove('hidden');
  });

  // --------------------------------------------------------------------------
  // 13. BOOT & 60 FPS ANIMATION LOOP
  // --------------------------------------------------------------------------
  syncStatsModal();
  syncModalChoices();
  startNewGame();

  let lastTs = performance.now();
  function loop(ts) {
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    renderBoardAndSprites(ts, dt);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
