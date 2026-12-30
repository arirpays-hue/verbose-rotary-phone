/* ============================================================================
 * OmniBeat Tic-Tac-Toe 3D — Luxury Vector UI + 4 Dedicated AI Engines
 * Classic 3x3 / Endless Bolt 3x3 (No-Draw 3-Piece FIFO) / 4x4 / Gomoku 5x5
 * Exact Alpha-Beta Minimax + FIFO State Search + Live Eval Bar + Streamed Audio
 * ============================================================================ */
(() => {
  'use strict';

  // --------------------------------------------------------------------------
  // 1. BOARD VARIANTS & THEMES
  // --------------------------------------------------------------------------
  const VARIANTS = {
    classic3: { id: 'classic3', name: 'קלאסי 3×3',  short: '3×3 קלאסי',  size: 3, winLen: 3, bolt: false, scoreMult: 1.0 },
    bolt3:    { id: 'bolt3',    name: 'אינסופי 3×3', short: '3×3 אינסופי', size: 3, winLen: 3, bolt: true,  scoreMult: 1.4 },
    grid4:    { id: 'grid4',    name: 'זירה 4×4',   short: '4×4 זירה',   size: 4, winLen: 4, bolt: false, scoreMult: 1.8 },
    grid5:    { id: 'grid5',    name: 'גומוקו 5×5', short: '5×5 גומוקו', size: 5, winLen: 4, bolt: false, scoreMult: 2.4 }
  };
  const VARIANT_KEYS = ['classic3', 'bolt3', 'grid4', 'grid5'];

  const THEMES = {
    cyber:   { id: 'cyber',   name: 'ניאון סייבר' },
    royal:   { id: 'royal',   name: 'שיש וזהב' },
    emerald: { id: 'emerald', name: 'אמרלד לילה' }
  };
  const THEME_KEYS = ['cyber', 'royal', 'emerald'];

  // Player codes: 0 = empty, 1 = X (You / P1), 2 = O (AI / P2)
  const EMPTY = 0, PX = 1, PO = 2;

  // Precompute all winning lines of length K on an N x N board
  const LINES_CACHE = {};
  function getWinLines(n, k) {
    const key = `${n}_${k}`;
    if (LINES_CACHE[key]) return LINES_CACHE[key];
    const lines = [];
    const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        for (const [dr, dc] of dirs) {
          const er = r + (k - 1) * dr;
          const ec = c + (k - 1) * dc;
          if (er >= 0 && er < n && ec >= 0 && ec < n) {
            const line = [];
            for (let s = 0; s < k; s++) line.push((r + s * dr) * n + (c + s * dc));
            lines.push(line);
          }
        }
      }
    }
    LINES_CACHE[key] = lines;
    return lines;
  }

  function findWinLine(board, lines) {
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const first = board[line[0]];
      if (first === EMPTY) continue;
      let ok = true;
      for (let j = 1; j < line.length; j++) {
        if (board[line[j]] !== first) { ok = false; break; }
      }
      if (ok) return { winner: first, line };
    }
    return null;
  }

  function isBoardFull(board) {
    for (let i = 0; i < board.length; i++) if (board[i] === EMPTY) return false;
    return true;
  }

  // --------------------------------------------------------------------------
  // 2. DOM REFERENCES
  // --------------------------------------------------------------------------
  const dom = {
    topSub: document.getElementById('topSub'),
    btnTheme: document.getElementById('btnTheme'),
    btnSound: document.getElementById('btnSound'),
    soundSvg: document.getElementById('soundSvg'),
    btnMenu: document.getElementById('btnMenu'),
    topPlayerCard: document.getElementById('topPlayerCard'),
    topPlayerName: document.getElementById('topPlayerName'),
    topEloBadge: document.getElementById('topEloBadge'),
    topPlayerStatus: document.getElementById('topPlayerStatus'),
    topDelta: document.getElementById('topDelta'),
    topScore: document.getElementById('topScore'),
    modeTag: document.getElementById('modeTag'),
    evalXFill: document.getElementById('evalXFill'),
    evalLbl: document.getElementById('evalLbl'),
    boardGrid: document.getElementById('boardGrid'),
    winOverlay: document.getElementById('winOverlay'),
    stageToast: document.getElementById('stageToast'),
    botPlayerCard: document.getElementById('botPlayerCard'),
    botPlayerName: document.getElementById('botPlayerName'),
    seriesBadge: document.getElementById('seriesBadge'),
    botPlayerStatus: document.getElementById('botPlayerStatus'),
    botDelta: document.getElementById('botDelta'),
    botScore: document.getElementById('botScore'),
    btnHint: document.getElementById('btnHint'),
    btnUndo: document.getElementById('btnUndo'),
    btnVariantQuick: document.getElementById('btnVariantQuick'),
    variantQuickLbl: document.getElementById('variantQuickLbl'),
    btnRestart: document.getElementById('btnRestart'),
    setupModal: document.getElementById('setupModal'),
    btnCloseSetup: document.getElementById('btnCloseSetup'),
    modeChoices: document.getElementById('modeChoices'),
    aiConfigWrap: document.getElementById('aiConfigWrap'),
    diffChoices: document.getElementById('diffChoices'),
    variantChoices: document.getElementById('variantChoices'),
    seriesChoices: document.getElementById('seriesChoices'),
    themeChoices: document.getElementById('themeChoices'),
    statWins: document.getElementById('statWins'),
    statStreak: document.getElementById('statStreak'),
    statScore: document.getElementById('statScore'),
    btnPlayNow: document.getElementById('btnPlayNow'),
    endModal: document.getElementById('endModal'),
    endTitle: document.getElementById('endTitle'),
    endSub: document.getElementById('endSub'),
    endXNum: document.getElementById('endXNum'),
    endONum: document.getElementById('endONum'),
    endXLbl: document.getElementById('endXLbl'),
    endOLbl: document.getElementById('endOLbl'),
    endMoves: document.getElementById('endMoves'),
    endStreak: document.getElementById('endStreak'),
    endPts: document.getElementById('endPts'),
    btnRematch: document.getElementById('btnRematch'),
    btnEndMenu: document.getElementById('btnEndMenu')
  };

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
            this.buffers[key] = { buffer: buf, offset, dur: Math.min(maxDur, Math.max(0.05, buf.duration - offset)), gain: cfg.gain || 0.72 };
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
        for (let i = 0; i < limit; i += 4) if (Math.abs(ch[i]) > 0.024) return Math.max(0, (i - Math.floor(sr * 0.002)) / sr);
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
          src.playbackRate.setValueAtTime(Math.max(0.65, Math.min(1.80, rate)), t);
          const g = this.ctx.createGain();
          const fv = Math.min(1.1, Math.max(0.04, vol * entry.gain));
          const pd = entry.dur / Math.max(0.65, rate);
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
          a.volume = Math.min(1, Math.max(0.05, vol * 0.78));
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
    playPlace(isX) {
      if (this.muted) return;
      this.unlock();
      this.vibrate(isX ? 14 : 10);
      if (!this.playSample(isX ? 'place_x' : 'place_o', 0.75, isX ? 1.12 : 0.94)) this.synth(isX ? 640 : 480, 0.09, 0.05);
    }
    playVanish() { if (!this.muted) { this.unlock(); if (!this.playSample('vanish', 0.50, 1.35)) this.synth(920, 0.05, 0.04); } }
    playWin() { if (!this.muted) { this.unlock(); this.vibrate(38); if (!this.playSample('win', 0.86, 1.0)) this.synth(780, 0.16, 0.22); } }
    playLose() { if (!this.muted) { this.unlock(); this.vibrate(28); if (!this.playSample('lose', 0.78, 0.90)) this.synth(200, 0.14, 0.16); } }
    playDraw() { if (!this.muted) { this.unlock(); if (!this.playSample('draw', 0.65, 1.0)) this.synth(420, 0.08, 0.08); } }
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
  // 4. BOARD SIMULATION HELPERS & STATIC HEURISTIC EVALUATOR
  //    Handles BOTH classic placement AND Endless Bolt 3-piece FIFO vanishing!
  // --------------------------------------------------------------------------
  function simApplyMove(board, qX, qO, idx, player, isBolt) {
    let removed = -1;
    const q = player === PX ? qX : qO;
    if (isBolt && q.length >= 3) {
      removed = q.shift();
      board[removed] = EMPTY;
    }
    board[idx] = player;
    q.push(idx);
    return removed;
  }

  function simUndoMove(board, qX, qO, idx, player, removed) {
    const q = player === PX ? qX : qO;
    q.pop();
    board[idx] = EMPTY;
    if (removed !== -1) {
      q.unshift(removed);
      board[removed] = player;
    }
  }

  function getOrderedEmptyMoves(board, n) {
    const center = (n - 1) * 0.5;
    const moves = [];
    for (let i = 0; i < board.length; i++) {
      if (board[i] !== EMPTY) continue;
      const r = (i / n) | 0, c = i % n;
      // Proximity to center + adjacency to existing marks (crucial move ordering on 4x4 & 5x5!)
      let score = -Math.hypot(r - center, c - center) * 2.0;
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          const nr = r + dr, nc = c + dc;
          if (nr >= 0 && nr < n && nc >= 0 && nc < n && board[nr * n + nc] !== EMPTY) score += 3.5;
        }
      }
      moves.push({ idx: i, score });
    }
    moves.sort((a, b) => b.score - a.score);
    return moves.map(m => m.idx);
  }

  function findImmediateWin(board, qX, qO, player, variant, lines) {
    for (let i = 0; i < board.length; i++) {
      if (board[i] !== EMPTY) continue;
      const rem = simApplyMove(board, qX, qO, i, player, variant.bolt);
      const w = findWinLine(board, lines);
      simUndoMove(board, qX, qO, i, player, rem);
      if (w && w.winner === player) return i;
    }
    return -1;
  }

  // Evaluate board from perspective of `me` (+good for me, -good for opp)
  function evaluateHeuristic(board, me, variant, lines) {
    const opp = me === PX ? PO : PX;
    const k = variant.winLen;
    let score = 0;
    const weights = [0, 3, 22, 190, 2000];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      let myC = 0, opC = 0;
      for (let j = 0; j < k; j++) {
        const v = board[line[j]];
        if (v === me) myC++;
        else if (v === opp) opC++;
      }
      if (myC > 0 && opC === 0) score += weights[myC] || 300;
      else if (opC > 0 && myC === 0) score -= (weights[opC] || 300) * 1.12;
    }

    // Center control bonus
    const n = variant.size;
    const mid = (n - 1) * 0.5;
    for (let i = 0; i < board.length; i++) {
      if (board[i] === EMPTY) continue;
      const r = (i / n) | 0, c = i % n;
      const bonus = Math.max(0, 3.0 - Math.hypot(r - mid, c - mid));
      score += board[i] === me ? bonus : -bonus;
    }
    return score;
  }

  // --------------------------------------------------------------------------
  // 5. FOUR SEPARATE DEDICATED AI ENGINES (Novice / Tactical / Master / Grandmaster)
  // --------------------------------------------------------------------------

  // ENGINE 1: NOVICE AI (ELO 700) — Casual & forgiving, misses forks & sometimes overlooks threats
  class NoviceTicTacToeAI {
    constructor() { this.id = 'novice'; this.name = 'AI מתחיל'; this.elo = 'ELO 700'; this.scoreMult = 1.0; }
    chooseMove(boardIn, qXIn, qOIn, me, variant) {
      const board = boardIn.slice(), qX = qXIn.slice(), qO = qOIn.slice();
      const opp = me === PX ? PO : PX;
      const lines = getWinLines(variant.size, variant.winLen);

      // Notices immediate win 58% of the time
      const winM = findImmediateWin(board, qX, qO, me, variant, lines);
      if (winM !== -1 && Math.random() < 0.58) return winM;
      // Notices immediate block 42% of the time
      const blkM = findImmediateWin(board, qX, qO, opp, variant, lines);
      if (blkM !== -1 && Math.random() < 0.42) return blkM;

      const empties = [];
      for (let i = 0; i < board.length; i++) if (board[i] === EMPTY) empties.push(i);
      return empties[(Math.random() * empties.length) | 0];
    }
  }

  // ENGINE 2: TACTICAL AI (ELO 1350) — Always wins/blocks in 1, plays strong squares & spots simple forks
  class TacticalTicTacToeAI {
    constructor() { this.id = 'tactical'; this.name = 'AI טקטיקן'; this.elo = 'ELO 1350'; this.scoreMult = 1.5; }
    chooseMove(boardIn, qXIn, qOIn, me, variant) {
      const board = boardIn.slice(), qX = qXIn.slice(), qO = qOIn.slice();
      const opp = me === PX ? PO : PX;
      const lines = getWinLines(variant.size, variant.winLen);

      const winM = findImmediateWin(board, qX, qO, me, variant, lines);
      if (winM !== -1) return winM;
      const blkM = findImmediateWin(board, qX, qO, opp, variant, lines);
      if (blkM !== -1) return blkM;

      // Evaluate 1-ply positional + threat creation with slight natural variety among top 2 moves
      const moves = getOrderedEmptyMoves(board, variant.size);
      const scored = [];
      for (const idx of moves) {
        const rem = simApplyMove(board, qX, qO, idx, me, variant.bolt);
        // Penalize walking into an opponent immediate win (especially important in Bolt 3-piece mode!)
        const oppCanWin = findImmediateWin(board, qX, qO, opp, variant, lines) !== -1;
        const sc = oppCanWin ? -9000 : evaluateHeuristic(board, me, variant, lines) + (Math.random() - 0.5) * 14;
        simUndoMove(board, qX, qO, idx, me, rem);
        scored.push({ idx, sc });
      }
      scored.sort((a, b) => b.sc - a.sc);
      if (scored.length >= 2 && Math.random() < 0.25 && scored[0].sc - scored[1].sc < 35) {
        return scored[1].idx;
      }
      return scored[0].idx;
    }
  }

  // ENGINE 3: MASTER AI (ELO 1950) — Multi-ply Alpha-Beta search with forks & Bolt queue foresight!
  class MasterTicTacToeAI {
    constructor() { this.id = 'master'; this.name = 'AI אמן'; this.elo = 'ELO 1950'; this.scoreMult = 2.2; }
    chooseMove(boardIn, qXIn, qOIn, me, variant) {
      const board = boardIn.slice(), qX = qXIn.slice(), qO = qOIn.slice();
      const opp = me === PX ? PO : PX;
      const lines = getWinLines(variant.size, variant.winLen);

      const winM = findImmediateWin(board, qX, qO, me, variant, lines);
      if (winM !== -1) return winM;
      const blkM = findImmediateWin(board, qX, qO, opp, variant, lines);
      if (blkM !== -1) return blkM;

      const maxDepth = variant.size === 3 ? (variant.bolt ? 5 : 5) : (variant.size === 4 ? 3 : 3);
      const moves = getOrderedEmptyMoves(board, variant.size);
      let bestMove = moves[0];
      let bestVal = -Infinity;

      const ab = (depth, alpha, beta, turn) => {
        const w = findWinLine(board, lines);
        if (w) return w.winner === me ? (10000 + depth * 100) : (-10000 - depth * 100);
        if (!variant.bolt && isBoardFull(board)) return 0;
        if (depth <= 0) return evaluateHeuristic(board, me, variant, lines);

        const cands = getOrderedEmptyMoves(board, variant.size);
        const cap = variant.size >= 4 ? Math.min(cands.length, 10) : cands.length;
        if (turn === me) {
          let v = -Infinity;
          for (let i = 0; i < cap; i++) {
            const m = cands[i];
            const rem = simApplyMove(board, qX, qO, m, me, variant.bolt);
            v = Math.max(v, ab(depth - 1, alpha, beta, opp));
            simUndoMove(board, qX, qO, m, me, rem);
            alpha = Math.max(alpha, v);
            if (beta <= alpha) break;
          }
          return v;
        } else {
          let v = Infinity;
          for (let i = 0; i < cap; i++) {
            const m = cands[i];
            const rem = simApplyMove(board, qX, qO, m, opp, variant.bolt);
            v = Math.min(v, ab(depth - 1, alpha, beta, me));
            simUndoMove(board, qX, qO, m, opp, rem);
            beta = Math.min(beta, v);
            if (beta <= alpha) break;
          }
          return v;
        }
      };

      const capRoot = variant.size >= 4 ? Math.min(moves.length, 12) : moves.length;
      for (let i = 0; i < capRoot; i++) {
        const m = moves[i];
        const rem = simApplyMove(board, qX, qO, m, me, variant.bolt);
        const val = ab(maxDepth - 1, -Infinity, Infinity, opp) + (Math.random() - 0.5) * 4;
        simUndoMove(board, qX, qO, m, me, rem);
        if (val > bestVal) { bestVal = val; bestMove = m; }
      }
      return bestMove;
    }
  }

  // ENGINE 4: GRANDMASTER AI (ELO 2550) — Exact Unbeatable 3x3 + Deep 8-Ply Bolt FIFO + 5-Ply 4x4/5x5!
  class GrandmasterTicTacToeAI {
    constructor() { this.id = 'grandmaster'; this.name = 'AI רב-אמן'; this.elo = 'ELO 2550'; this.scoreMult = 3.5; }
    chooseMove(boardIn, qXIn, qOIn, me, variant) {
      const board = boardIn.slice(), qX = qXIn.slice(), qO = qOIn.slice();
      const opp = me === PX ? PO : PX;
      const lines = getWinLines(variant.size, variant.winLen);

      const winM = findImmediateWin(board, qX, qO, me, variant, lines);
      if (winM !== -1) return winM;
      const blkM = findImmediateWin(board, qX, qO, opp, variant, lines);
      if (blkM !== -1) return blkM;

      // Fast opening center book on empty 3x3/4x4/5x5 board
      let filledCnt = 0;
      for (let i = 0; i < board.length; i++) if (board[i] !== EMPTY) filledCnt++;
      if (filledCnt === 0) {
        if (variant.size === 3) return 4;
        if (variant.size === 4) return [5, 6, 9, 10][(Math.random() * 4) | 0];
        return 12;
      }

      const maxDepth = variant.size === 3 ? (variant.bolt ? 8 : 9) : (variant.size === 4 ? 5 : 4);
      const tt = new Map();
      let nodes = 0;
      const MAX_NODES = 65000;

      const makeKey = (turn, depth) => {
        if (variant.bolt) return `${qX.join(',')}|${qO.join(',')}|${turn}|${depth}`;
        return `${board.join('')}|${turn}|${depth}`;
      };

      const ab = (depth, alpha, beta, turn) => {
        nodes++;
        const w = findWinLine(board, lines);
        if (w) return w.winner === me ? (20000 + depth * 120) : (-20000 - depth * 120);
        if (!variant.bolt && isBoardFull(board)) return 0;
        if (depth <= 0 || nodes > MAX_NODES) return evaluateHeuristic(board, me, variant, lines);

        const tk = makeKey(turn, depth);
        if (tt.has(tk)) return tt.get(tk);

        const cands = getOrderedEmptyMoves(board, variant.size);
        const cap = variant.size >= 4 ? Math.min(cands.length, 11) : cands.length;
        let res;
        if (turn === me) {
          let v = -Infinity;
          for (let i = 0; i < cap; i++) {
            const m = cands[i];
            const rem = simApplyMove(board, qX, qO, m, me, variant.bolt);
            v = Math.max(v, ab(depth - 1, alpha, beta, opp));
            simUndoMove(board, qX, qO, m, me, rem);
            alpha = Math.max(alpha, v);
            if (beta <= alpha) break;
          }
          res = v;
        } else {
          let v = Infinity;
          for (let i = 0; i < cap; i++) {
            const m = cands[i];
            const rem = simApplyMove(board, qX, qO, m, opp, variant.bolt);
            v = Math.min(v, ab(depth - 1, alpha, beta, me));
            simUndoMove(board, qX, qO, m, opp, rem);
            beta = Math.min(beta, v);
            if (beta <= alpha) break;
          }
          res = v;
        }
        if (tt.size < 24000) tt.set(tk, res);
        return res;
      };

      const moves = getOrderedEmptyMoves(board, variant.size);
      const capRoot = variant.size >= 4 ? Math.min(moves.length, 14) : moves.length;
      let bestMove = moves[0];
      let bestVal = -Infinity;
      let alpha = -Infinity;

      for (let i = 0; i < capRoot; i++) {
        const m = moves[i];
        const rem = simApplyMove(board, qX, qO, m, me, variant.bolt);
        const val = ab(maxDepth - 1, alpha, Infinity, opp);
        simUndoMove(board, qX, qO, m, me, rem);
        if (val > bestVal) {
          bestVal = val;
          bestMove = m;
        }
        alpha = Math.max(alpha, bestVal);
      }
      return bestMove;
    }
  }

  const AI_ENGINES = {
    novice: new NoviceTicTacToeAI(),
    tactical: new TacticalTicTacToeAI(),
    master: new MasterTicTacToeAI(),
    grandmaster: new GrandmasterTicTacToeAI()
  };

  // --------------------------------------------------------------------------
  // 6. GAME STATE & PERSISTENT STATS
  // --------------------------------------------------------------------------
  const STATS_KEY = 'omnibeat_tictactoe_3d_stats_v1';
  function loadStats() {
    try {
      const s = JSON.parse(localStorage.getItem(STATS_KEY) || '{}');
      return { wins: s.wins || 0, bestStreak: s.bestStreak || 0, bestScore: s.bestScore || 0 };
    } catch (_) { return { wins: 0, bestStreak: 0, bestScore: 0 }; }
  }
  function saveStats(st) { try { localStorage.setItem(STATS_KEY, JSON.stringify(st)); } catch (_) {} }

  const state = {
    mode: 'ai',          // 'ai' | 'pvp'
    diff: 'tactical',    // 'novice' | 'tactical' | 'master' | 'grandmaster'
    variant: 'classic3', // 'classic3' | 'bolt3' | 'grid4' | 'grid5'
    seriesTarget: 2,     // 1 = single, 2 = Best of 3, 3 = Best of 5
    theme: 'cyber',      // 'cyber' | 'royal' | 'emerald'

    board: [],
    qX: [],
    qO: [],
    history: [],         // Stack for full Undo
    turn: PX,
    firstTurnNext: PX,
    scores: { x: 0, o: 0 },
    roundMoves: 0,
    winStreak: 0,
    sessionPts: 0,
    roundOver: false,
    matchOver: false,
    aiThinking: false,
    winInfo: null,       // { winner, line }
    hintIdx: -1,

    aiTimer: null,
    roundNextTimer: null,
    toastTimer: null,
    stats: loadStats()
  };

  function getActiveAI() { return AI_ENGINES[state.diff] || AI_ENGINES.tactical; }
  function getVariant() { return VARIANTS[state.variant] || VARIANTS.classic3; }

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

  function clearPendingTimers() {
    if (state.aiTimer) { clearTimeout(state.aiTimer); state.aiTimer = null; }
    if (state.roundNextTimer) { clearTimeout(state.roundNextTimer); state.roundNextTimer = null; }
  }

  // --------------------------------------------------------------------------
  // 7. VECTOR BOARD RENDERING (SVG X/O MARKS + LASER VICTORY BEAM)
  // --------------------------------------------------------------------------
  let tileEls = [];

  function buildBoardDOM() {
    const v = getVariant();
    const n = v.size;
    dom.boardGrid.innerHTML = '';
    dom.boardGrid.className = 'board-grid' + (n === 4 ? ' sz-4' : (n === 5 ? ' sz-5' : ''));
    dom.boardGrid.style.gridTemplateColumns = `repeat(${n}, 1fr)`;
    dom.boardGrid.style.gridTemplateRows = `repeat(${n}, 1fr)`;
    dom.winOverlay.innerHTML = '';

    tileEls = [];
    for (let i = 0; i < n * n; i++) {
      const tile = document.createElement('button');
      tile.type = 'button';
      tile.className = 'tile';
      tile.dataset.idx = String(i);
      tile.setAttribute('aria-label', `משבצת ${i + 1}`);
      tile.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        sound.unlock();
        handleHumanMove(i);
      });
      dom.boardGrid.appendChild(tile);
      tileEls.push(tile);
    }
  }

  function createMarkSvg(player) {
    if (player === PX) {
      return `<svg class="mark-svg" viewBox="0 0 100 100" aria-hidden="true">
        <line class="mark-x-line" x1="20" y1="20" x2="80" y2="80"/>
        <line class="mark-x-line l2" x1="80" y1="20" x2="20" y2="80"/>
      </svg>`;
    }
    return `<svg class="mark-svg" viewBox="0 0 100 100" aria-hidden="true">
      <circle class="mark-o-ring" cx="50" cy="50" r="32"/>
    </svg>`;
  }

  function renderBoard(animatedIdx = -1) {
    const v = getVariant();
    const winSet = state.winInfo ? new Set(state.winInfo.line) : null;
    // In Endless Bolt mode, warn the active player's oldest piece that will vanish on their next move!
    let warnIdx = -1;
    if (v.bolt && !state.roundOver && !state.matchOver) {
      const activeQ = state.turn === PX ? state.qX : state.qO;
      if (activeQ.length >= 3) warnIdx = activeQ[0];
    }

    for (let i = 0; i < tileEls.length; i++) {
      const el = tileEls[i];
      const val = state.board[i];
      const prevRendered = Number(el.dataset.val || '0');

      el.classList.toggle('filled', val !== EMPTY);
      el.classList.toggle('win-cell', !!(winSet && winSet.has(i)));
      el.classList.toggle('hint-cell', i === state.hintIdx && val === EMPTY);
      el.classList.toggle('oldest-warn', i === warnIdx && val !== EMPTY);

      if (val !== prevRendered || i === animatedIdx) {
        el.dataset.val = String(val);
        el.innerHTML = val === EMPTY ? '' : createMarkSvg(val);
      }
    }

    // Draw animated laser beam across winning line!
    if (state.winInfo) {
      const line = state.winInfo.line;
      const n = v.size;
      const first = line[0], last = line[line.length - 1];
      const r0 = (first / n) | 0, c0 = first % n;
      const r1 = (last / n) | 0, c1 = last % n;
      const x1 = ((c0 + 0.5) / n) * 100;
      const y1 = ((r0 + 0.5) / n) * 100;
      const x2 = ((c1 + 0.5) / n) * 100;
      const y2 = ((r1 + 0.5) / n) * 100;
      dom.winOverlay.innerHTML = `
        <line class="win-beam-glow" x1="${x1.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y2.toFixed(2)}"/>
        <line class="win-beam-core" x1="${x1.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y2.toFixed(2)}"/>`;
    } else if (dom.winOverlay.innerHTML !== '') {
      dom.winOverlay.innerHTML = '';
    }
  }

  // --------------------------------------------------------------------------
  // 8. GAME FLOW, MOVES, UNDO, HINT & MATCH COMPLETION
  // --------------------------------------------------------------------------
  function startNewRound(starter = PX) {
    clearPendingTimers();
    const v = getVariant();
    state.board = new Array(v.size * v.size).fill(EMPTY);
    state.qX = [];
    state.qO = [];
    state.history = [];
    state.turn = starter;
    state.roundMoves = 0;
    state.roundOver = false;
    state.aiThinking = false;
    state.winInfo = null;
    state.hintIdx = -1;

    buildBoardDOM();
    renderBoard();
    syncUI();

    if (state.mode === 'ai' && state.turn === PO) {
      scheduleAiMove();
    }
  }

  function startNewMatch() {
    state.scores = { x: 0, o: 0 };
    state.matchOver = false;
    state.firstTurnNext = PX;
    dom.endModal.classList.add('hidden');
    startNewRound(PX);
    const v = getVariant();
    showToast(v.bolt ? 'מצב אינסופי — הכלי ה-4 מעלים את ה-1!' : 'התור שלך (X)!', 'gold', 1450);
  }

  function applyMove(idx) {
    const v = getVariant();
    const lines = getWinLines(v.size, v.winLen);
    const player = state.turn;

    // Save snapshot for Undo
    state.history.push({
      board: state.board.slice(),
      qX: state.qX.slice(),
      qO: state.qO.slice(),
      turn: state.turn,
      roundMoves: state.roundMoves
    });

    const removed = simApplyMove(state.board, state.qX, state.qO, idx, player, v.bolt);
    if (removed !== -1) sound.playVanish();
    sound.playPlace(player === PX);

    state.roundMoves++;
    state.hintIdx = -1;

    const win = findWinLine(state.board, lines);
    if (win) {
      state.winInfo = win;
      state.roundOver = true;
      renderBoard(idx);
      onRoundFinished(win.winner);
      return;
    }

    if (!v.bolt && isBoardFull(state.board)) {
      state.roundOver = true;
      renderBoard(idx);
      onRoundFinished(EMPTY);
      return;
    }

    state.turn = player === PX ? PO : PX;
    renderBoard(idx);
    syncUI();

    if (state.mode === 'ai' && state.turn === PO) {
      scheduleAiMove();
    }
  }

  function handleHumanMove(idx) {
    if (state.roundOver || state.matchOver || state.aiThinking) return;
    if (state.mode === 'ai' && state.turn === PO) return;
    if (state.board[idx] !== EMPTY) return;
    applyMove(idx);
  }

  function scheduleAiMove() {
    state.aiThinking = true;
    syncUI();
    const delayMs = state.diff === 'novice' ? 420 : (state.diff === 'tactical' ? 460 : 520);
    state.aiTimer = setTimeout(() => {
      state.aiTimer = null;
      if (state.roundOver || state.matchOver || state.turn !== PO) {
        state.aiThinking = false;
        syncUI();
        return;
      }
      const v = getVariant();
      const move = getActiveAI().chooseMove(state.board, state.qX, state.qO, PO, v);
      state.aiThinking = false;
      if (move !== undefined && move >= 0 && state.board[move] === EMPTY) {
        applyMove(move);
      } else {
        syncUI();
      }
    }, delayMs);
  }

  function onRoundFinished(winner) {
    const ai = getActiveAI();
    const v = getVariant();

    if (winner === PX) {
      state.scores.x++;
      flashDelta(dom.botDelta, '+1');
      sound.playWin();
      showToast(state.mode === 'pvp' ? 'שחקן 1 (X) ניצח בסבב!' : 'ניצחת בסבב!', 'win', 1500);
    } else if (winner === PO) {
      state.scores.o++;
      flashDelta(dom.topDelta, '+1');
      if (state.mode === 'pvp') sound.playWin(); else sound.playLose();
      showToast(state.mode === 'pvp' ? 'שחקן 2 (O) ניצח בסבב!' : `${ai.name} ניצח בסבב`, '', 1500);
    } else {
      sound.playDraw();
      showToast('תיקו! סבב חוזר...', 'gold', 1350);
    }

    syncUI();

    const target = state.seriesTarget;
    if (state.scores.x >= target || state.scores.o >= target) {
      state.matchOver = true;
      state.roundNextTimer = setTimeout(() => finishMatch(), 1150);
    } else {
      // Alternate who opens the next round for fair competitive play!
      state.firstTurnNext = state.firstTurnNext === PX ? PO : PX;
      state.roundNextTimer = setTimeout(() => {
        if (!state.matchOver) startNewRound(state.firstTurnNext);
      }, 1450);
    }
  }

  function finishMatch() {
    const ai = getActiveAI();
    const v = getVariant();
    const xWon = state.scores.x > state.scores.o;
    let earnedPts = 0;

    if (state.mode === 'pvp') {
      dom.endTitle.textContent = xWon ? 'שחקן 1 (X) ניצח בסדרה!' : 'שחקן 2 (O) ניצח בסדרה!';
      dom.endSub.textContent = `${v.name} • תוצאה ${state.scores.x} : ${state.scores.o}`;
    } else if (xWon) {
      state.winStreak++;
      earnedPts = Math.round((180 + state.scores.x * 75 + state.winStreak * 45) * ai.scoreMult * v.scoreMult);
      state.sessionPts += earnedPts;
      state.stats.wins++;
      if (state.winStreak > state.stats.bestStreak) state.stats.bestStreak = state.winStreak;
      if (state.sessionPts > state.stats.bestScore) state.stats.bestScore = state.sessionPts;
      saveStats(state.stats);
      try {
        if (window.OmniBeatGameBridge && typeof window.OmniBeatGameBridge.saveBestScore === 'function') {
          window.OmniBeatGameBridge.saveBestScore(state.stats.bestScore);
        }
      } catch (_) {}
      dom.endTitle.textContent = 'ניצחון בסדרה!';
      dom.endSub.textContent = `ניצחת את ${ai.name} (${ai.elo}) בלוח ${v.name}!`;
    } else {
      state.winStreak = 0;
      dom.endTitle.textContent = `${ai.name} ניצח בסדרה`;
      dom.endSub.textContent = 'נסה לייצר מלכודת כפולה (Fork) בשתי שורות במקביל!';
    }

    dom.endXNum.textContent = state.scores.x;
    dom.endONum.textContent = state.scores.o;
    dom.endXLbl.textContent = state.mode === 'pvp' ? 'שחקן 1 (X)' : 'אתה (X)';
    dom.endOLbl.textContent = state.mode === 'pvp' ? 'שחקן 2 (O)' : `${ai.name} (O)`;
    dom.endMoves.textContent = state.roundMoves;
    dom.endStreak.textContent = state.winStreak;
    dom.endPts.textContent = earnedPts > 0 ? `+${earnedPts}` : String(state.sessionPts);
    dom.endModal.classList.remove('hidden');
    syncStatsModal();
  }

  function doUndo() {
    if (state.roundOver || state.matchOver || state.aiThinking || state.history.length === 0) return;
    // In AI mode, pop back to the player's previous turn (2 plies if AI already responded)
    const stepsBack = (state.mode === 'ai' && state.history.length >= 2 && state.turn === PX) ? 2 : 1;
    let snap = null;
    for (let k = 0; k < stepsBack && state.history.length > 0; k++) snap = state.history.pop();
    if (!snap) return;

    state.board = snap.board;
    state.qX = snap.qX;
    state.qO = snap.qO;
    state.turn = snap.turn;
    state.roundMoves = snap.roundMoves;
    state.hintIdx = -1;
    sound.playVanish();
    renderBoard();
    syncUI();
  }

  function doSmartHint() {
    if (state.roundOver || state.matchOver || state.aiThinking) return;
    if (state.mode === 'ai' && state.turn === PO) return;
    const v = getVariant();
    const best = AI_ENGINES.grandmaster.chooseMove(state.board, state.qX, state.qO, state.turn, v);
    if (best !== undefined && best >= 0) {
      state.hintIdx = best;
      sound.playVanish();
      renderBoard();
      showToast('רמז רב-אמן מסומן בזהב!', 'gold', 1200);
    }
  }

  // --------------------------------------------------------------------------
  // 9. UI SYNC & LIVE EVAL BAR
  // --------------------------------------------------------------------------
  function syncStatsModal() {
    dom.statWins.textContent = state.stats.wins;
    dom.statStreak.textContent = state.stats.bestStreak;
    dom.statScore.textContent = state.stats.bestScore;
  }

  function syncUI() {
    const ai = getActiveAI();
    const v = getVariant();
    const th = THEMES[state.theme] || THEMES.cyber;
    const isPvp = state.mode === 'pvp';
    document.body.dataset.theme = th.id;

    dom.topSub.textContent = isPvp
      ? `2 שחקנים • ${v.name} • ${th.name}`
      : `מול ${ai.name} (${ai.elo}) • ${v.name}`;
    dom.modeTag.textContent = v.name;
    dom.variantQuickLbl.textContent = v.short;

    dom.topPlayerName.textContent = isPvp ? 'שחקן 2 (O)' : ai.name;
    dom.topEloBadge.textContent = isPvp ? 'מקומי' : ai.elo;
    dom.botPlayerName.textContent = isPvp ? 'שחקן 1 (X)' : 'אתה';
    dom.seriesBadge.textContent = state.seriesTarget === 1 ? 'משחק בודד' : `הטוב מ-${state.seriesTarget * 2 - 1}`;

    dom.botScore.textContent = state.scores.x;
    dom.topScore.textContent = state.scores.o;

    const xTurn = !state.roundOver && !state.matchOver && state.turn === PX;
    const oTurn = !state.roundOver && !state.matchOver && state.turn === PO;
    dom.botPlayerCard.classList.toggle('active-turn', xTurn);
    dom.topPlayerCard.classList.toggle('active-turn', oTurn);

    dom.botPlayerStatus.textContent = state.matchOver
      ? 'הסדרה הסתיימה'
      : (xTurn
          ? (v.bolt && state.qX.length >= 3 ? 'הכלי הישן שלך ייעלם — בחר משבצת' : 'בחר משבצת לשיבוץ X')
          : 'ממתין לתור היריב');

    dom.topPlayerStatus.textContent = state.matchOver
      ? 'הסדרה הסתיימה'
      : (oTurn
          ? (isPvp ? (v.bolt && state.qO.length >= 3 ? 'הכלי הישן של O ייעלם — בחר משבצת' : 'תור שחקן 2 (O)!') : 'מחשב מהלך...')
          : 'ממתין לתורו');

    // Live Positional Advantage Evaluation Bar
    const lines = getWinLines(v.size, v.winLen);
    let pct = 50;
    if (state.winInfo) {
      pct = state.winInfo.winner === PX ? 96 : 4;
    } else {
      const hVal = evaluateHeuristic(state.board, PX, v, lines);
      pct = Math.round((1 / (1 + Math.exp(-hVal / 85))) * 100);
      pct = Math.max(8, Math.min(92, pct));
    }
    dom.evalXFill.style.width = pct + '%';
    if (Math.abs(pct - 50) <= 4) dom.evalLbl.textContent = 'שוויון 50%';
    else if (pct > 50) dom.evalLbl.textContent = `X ${pct}%`;
    else dom.evalLbl.textContent = `O ${100 - pct}%`;
  }

  // --------------------------------------------------------------------------
  // 10. BUTTON & MODAL HANDLERS
  // --------------------------------------------------------------------------
  dom.btnTheme.addEventListener('click', () => {
    sound.playVanish();
    state.theme = THEME_KEYS[(THEME_KEYS.indexOf(state.theme) + 1) % THEME_KEYS.length];
    syncModalChoices();
    syncUI();
    showToast(`עיצוב: ${THEMES[state.theme].name}`, '', 950);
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

  dom.btnHint.addEventListener('click', doSmartHint);
  dom.btnUndo.addEventListener('click', doUndo);

  dom.btnVariantQuick.addEventListener('click', () => {
    sound.playVanish();
    state.variant = VARIANT_KEYS[(VARIANT_KEYS.indexOf(state.variant) + 1) % VARIANT_KEYS.length];
    syncModalChoices();
    startNewMatch();
  });

  dom.btnRestart.addEventListener('click', () => {
    sound.unlock();
    startNewMatch();
  });

  let pendingMode = state.mode, pendingDiff = state.diff, pendingVariant = state.variant, pendingSeries = state.seriesTarget, pendingTheme = state.theme;
  function syncModalChoices() {
    pendingMode = state.mode; pendingDiff = state.diff; pendingVariant = state.variant; pendingSeries = state.seriesTarget; pendingTheme = state.theme;
    dom.modeChoices.querySelectorAll('.choice-card').forEach(b => b.classList.toggle('selected', b.dataset.mode === pendingMode));
    dom.diffChoices.querySelectorAll('.choice-card').forEach(b => b.classList.toggle('selected', b.dataset.diff === pendingDiff));
    dom.variantChoices.querySelectorAll('.choice-card').forEach(b => b.classList.toggle('selected', b.dataset.variant === pendingVariant));
    dom.seriesChoices.querySelectorAll('.choice-card').forEach(b => b.classList.toggle('selected', Number(b.dataset.series) === pendingSeries));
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
  dom.variantChoices.addEventListener('click', (e) => {
    const b = e.target.closest('.choice-card');
    if (!b) return;
    pendingVariant = b.dataset.variant;
    dom.variantChoices.querySelectorAll('.choice-card').forEach(el => el.classList.toggle('selected', el === b));
  });
  dom.seriesChoices.addEventListener('click', (e) => {
    const b = e.target.closest('.choice-card');
    if (!b) return;
    pendingSeries = Number(b.dataset.series);
    dom.seriesChoices.querySelectorAll('.choice-card').forEach(el => el.classList.toggle('selected', el === b));
  });
  dom.themeChoices.addEventListener('click', (e) => {
    const b = e.target.closest('.choice-card');
    if (!b) return;
    pendingTheme = b.dataset.theme;
    dom.themeChoices.querySelectorAll('.choice-card').forEach(el => el.classList.toggle('selected', el === b));
  });

  dom.btnPlayNow.addEventListener('click', () => {
    sound.unlock();
    state.mode = pendingMode; state.diff = pendingDiff; state.variant = pendingVariant;
    state.seriesTarget = pendingSeries; state.theme = pendingTheme;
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
  // 11. BOOT
  // --------------------------------------------------------------------------
  syncStatsModal();
  syncModalChoices();
  startNewRound(PX);
})();
