/* ============================================================================
 * OmniBeat Sudoku Infinite 3D — Procedural Unique-Solution Bitmask Engine
 * 5 Escalating Difficulty Tiers (43 -> 23 Clues) + Infinite Seeded Stages
 * Classic Endless / X-Sudoku (Diagonals) / Time Attack / Zen + Pencil Notes
 * ============================================================================ */
(() => {
  'use strict';

  // --------------------------------------------------------------------------
  // 1. DIFFICULTY TIERS & VISUAL THEMES
  // --------------------------------------------------------------------------
  const DIFFS = {
    easy:   { id: 'easy',   name: 'קל',     targetClues: 43, timeLimit: 420, hints: 5, scoreMult: 1.0 },
    medium: { id: 'medium', name: 'בינוני', targetClues: 35, timeLimit: 480, hints: 4, scoreMult: 1.5 },
    hard:   { id: 'hard',   name: 'קשה',    targetClues: 30, timeLimit: 540, hints: 3, scoreMult: 2.2 },
    expert: { id: 'expert', name: 'מומחה',  targetClues: 26, timeLimit: 600, hints: 3, scoreMult: 3.2 },
    master: { id: 'master', name: 'אגדי',   targetClues: 23, timeLimit: 660, hints: 2, scoreMult: 4.5 }
  };

  const THEMES = {
    cyber:   { id: 'cyber',   name: 'ניאון סייבר' },
    royal:   { id: 'royal',   name: 'שיש וזהב' },
    emerald: { id: 'emerald', name: 'אמרלד לילה' }
  };
  const THEME_KEYS = ['cyber', 'royal', 'emerald'];

  const MODE_LABELS = {
    endless:  'אינסופי',
    diagonal: 'סודוקו X',
    time:     'נגד השעון',
    zen:      'מצב זן'
  };

  // --------------------------------------------------------------------------
  // 2. DOM REFERENCES
  // --------------------------------------------------------------------------
  const dom = {
    topSub: document.getElementById('topSub'),
    btnAutoNotes: document.getElementById('btnAutoNotes'),
    btnTheme: document.getElementById('btnTheme'),
    btnSound: document.getElementById('btnSound'),
    soundSvg: document.getElementById('soundSvg'),
    btnMenu: document.getElementById('btnMenu'),
    stageVal: document.getElementById('stageVal'),
    diffSub: document.getElementById('diffSub'),
    timerLbl: document.getElementById('timerLbl'),
    timerVal: document.getElementById('timerVal'),
    scoreSub: document.getElementById('scoreSub'),
    remainVal: document.getElementById('remainVal'),
    streakSub: document.getElementById('streakSub'),
    heartsWrap: document.getElementById('heartsWrap'),
    progFill: document.getElementById('progFill'),
    seedTag: document.getElementById('seedTag'),
    boardFrame: document.getElementById('boardFrame'),
    stageToast: document.getElementById('stageToast'),
    btnUndo: document.getElementById('btnUndo'),
    btnErase: document.getElementById('btnErase'),
    btnNotes: document.getElementById('btnNotes'),
    btnFastLock: document.getElementById('btnFastLock'),
    btnHint: document.getElementById('btnHint'),
    hintCountBadge: document.getElementById('hintCountBadge'),
    numpad: document.getElementById('numpad'),
    setupModal: document.getElementById('setupModal'),
    btnCloseSetup: document.getElementById('btnCloseSetup'),
    modeChoices: document.getElementById('modeChoices'),
    diffChoices: document.getElementById('diffChoices'),
    themeChoices: document.getElementById('themeChoices'),
    statSolved: document.getElementById('statSolved'),
    statBestStage: document.getElementById('statBestStage'),
    statBestScore: document.getElementById('statBestScore'),
    btnPlayNow: document.getElementById('btnPlayNow'),
    endModal: document.getElementById('endModal'),
    starsRow: document.getElementById('starsRow'),
    endTitle: document.getElementById('endTitle'),
    endSub: document.getElementById('endSub'),
    endTime: document.getElementById('endTime'),
    endMistakes: document.getElementById('endMistakes'),
    endScore: document.getElementById('endScore'),
    btnNextStage: document.getElementById('btnNextStage'),
    btnNextLbl: document.getElementById('btnNextLbl'),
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
    playTap() { if (!this.muted) { this.unlock(); if (!this.playSample('tap', 0.45, 1.15)) this.synth(440, 0.05, 0.03); } }
    playPlace() { if (!this.muted) { this.unlock(); this.vibrate(12); if (!this.playSample('place', 0.72, 1.05 + Math.random() * 0.10)) this.synth(620, 0.09, 0.05); } }
    playNote() { if (!this.muted) { this.unlock(); if (!this.playSample('note', 0.48, 1.28)) this.synth(820, 0.05, 0.03); } }
    playError() { if (!this.muted) { this.unlock(); this.vibrate(28); if (!this.playSample('error', 0.80, 0.88)) this.synth(180, 0.14, 0.09); } }
    playGroup() { if (!this.muted) { this.unlock(); this.vibrate(22); if (!this.playSample('complete_group', 0.82, 1.05)) this.synth(880, 0.14, 0.14); } }
    playWin() { if (!this.muted) { this.unlock(); this.vibrate(40); if (!this.playSample('win', 0.88, 1.0)) this.synth(740, 0.18, 0.25); } }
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
  // 4. ULTRA-FAST BITMASK MRV PROCEDURAL SUDOKU GENERATOR (GUARANTEED UNIQUE!)
  //    Supports Classic 9x9 AND X-Sudoku (Main Diagonals) with Seeded PRNG!
  // --------------------------------------------------------------------------
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function() {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffleInPlace(arr, rng) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = (rng() * (i + 1)) | 0;
      const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
    }
    return arr;
  }

  const BOX_OF = new Uint8Array(81);
  const ROW_OF = new Uint8Array(81);
  const COL_OF = new Uint8Array(81);
  for (let i = 0; i < 81; i++) {
    const r = (i / 9) | 0, c = i % 9;
    ROW_OF[i] = r;
    COL_OF[i] = c;
    BOX_OF[i] = ((r / 3) | 0) * 3 + ((c / 3) | 0);
  }

  // Popcount for 9-bit masks (0..511)
  const POPCNT = new Uint8Array(512);
  for (let m = 0; m < 512; m++) {
    let k = m, cnt = 0;
    while (k) { k &= k - 1; cnt++; }
    POPCNT[m] = cnt;
  }

  function generateSolvedBoard(rng, isDiag) {
    const board = new Uint8Array(81);
    const rowM = new Uint16Array(9);
    const colM = new Uint16Array(9);
    const boxM = new Uint16Array(9);
    const diagM = new Uint16Array(2);

    function solveFill() {
      // MRV: pick empty cell with fewest candidates!
      let bestIdx = -1, bestCount = 10, bestAvail = 0;
      for (let i = 0; i < 81; i++) {
        if (board[i] !== 0) continue;
        const r = ROW_OF[i], c = COL_OF[i], b = BOX_OF[i];
        let used = rowM[r] | colM[c] | boxM[b];
        if (isDiag) {
          if (r === c) used |= diagM[0];
          if (r + c === 8) used |= diagM[1];
        }
        const avail = (~used) & 0x1FF;
        const cnt = POPCNT[avail];
        if (cnt === 0) return false;
        if (cnt < bestCount) {
          bestCount = cnt; bestIdx = i; bestAvail = avail;
          if (cnt === 1) break;
        }
      }
      if (bestIdx === -1) return true;

      const cands = [];
      for (let d = 0; d < 9; d++) if (bestAvail & (1 << d)) cands.push(d);
      shuffleInPlace(cands, rng);

      const r = ROW_OF[bestIdx], c = COL_OF[bestIdx], b = BOX_OF[bestIdx];
      for (let k = 0; k < cands.length; k++) {
        const d = cands[k];
        const bit = 1 << d;
        board[bestIdx] = d + 1;
        rowM[r] |= bit; colM[c] |= bit; boxM[b] |= bit;
        if (isDiag) {
          if (r === c) diagM[0] |= bit;
          if (r + c === 8) diagM[1] |= bit;
        }
        if (solveFill()) return true;
        board[bestIdx] = 0;
        rowM[r] &= ~bit; colM[c] &= ~bit; boxM[b] &= ~bit;
        if (isDiag) {
          if (r === c) diagM[0] &= ~bit;
          if (r + c === 8) diagM[1] &= ~bit;
        }
      }
      return false;
    }

    solveFill();
    return board;
  }

  // Ultra-fast MRV uniqueness checker (stops immediately as soon as 2 solutions are found!)
  function countSolutions(boardIn, isDiag, limit = 2) {
    const board = new Uint8Array(boardIn);
    const rowM = new Uint16Array(9);
    const colM = new Uint16Array(9);
    const boxM = new Uint16Array(9);
    const diagM = new Uint16Array(2);

    for (let i = 0; i < 81; i++) {
      const v = board[i];
      if (v === 0) continue;
      const bit = 1 << (v - 1);
      const r = ROW_OF[i], c = COL_OF[i], b = BOX_OF[i];
      if ((rowM[r] & bit) || (colM[c] & bit) || (boxM[b] & bit)) return 0;
      if (isDiag && ((r === c && (diagM[0] & bit)) || (r + c === 8 && (diagM[1] & bit)))) return 0;
      rowM[r] |= bit; colM[c] |= bit; boxM[b] |= bit;
      if (isDiag) {
        if (r === c) diagM[0] |= bit;
        if (r + c === 8) diagM[1] |= bit;
      }
    }

    let solutions = 0;
    let nodes = 0;
    const MAX_NODES = 12000;

    function dfs() {
      if (solutions >= limit || ++nodes > MAX_NODES) return;
      let bestIdx = -1, bestCount = 10, bestAvail = 0;
      for (let i = 0; i < 81; i++) {
        if (board[i] !== 0) continue;
        const r = ROW_OF[i], c = COL_OF[i], b = BOX_OF[i];
        let used = rowM[r] | colM[c] | boxM[b];
        if (isDiag) {
          if (r === c) used |= diagM[0];
          if (r + c === 8) used |= diagM[1];
        }
        const avail = (~used) & 0x1FF;
        const cnt = POPCNT[avail];
        if (cnt === 0) return;
        if (cnt < bestCount) {
          bestCount = cnt; bestIdx = i; bestAvail = avail;
          if (cnt === 1) break;
        }
      }
      if (bestIdx === -1) {
        solutions++;
        return;
      }
      const r = ROW_OF[bestIdx], c = COL_OF[bestIdx], b = BOX_OF[bestIdx];
      let m = bestAvail;
      while (m) {
        const bit = m & -m;
        m ^= bit;
        let d = 0, tmp = bit;
        while (tmp > 1) { tmp >>= 1; d++; }
        board[bestIdx] = d + 1;
        rowM[r] |= bit; colM[c] |= bit; boxM[b] |= bit;
        if (isDiag) {
          if (r === c) diagM[0] |= bit;
          if (r + c === 8) diagM[1] |= bit;
        }
        dfs();
        board[bestIdx] = 0;
        rowM[r] &= ~bit; colM[c] &= ~bit; boxM[b] &= ~bit;
        if (isDiag) {
          if (r === c) diagM[0] &= ~bit;
          if (r + c === 8) diagM[1] &= ~bit;
        }
        if (solutions >= limit || nodes > MAX_NODES) return;
      }
    }

    dfs();
    return nodes > MAX_NODES ? limit : solutions;
  }

  function generateProceduralSudoku(diffCfg, isDiag, seedNum) {
    const rng = mulberry32(seedNum);
    const solution = generateSolvedBoard(rng, isDiag);
    let bestPuzzle = null;
    let bestClues = 81;

    // Try up to 2 carving orders on harder tiers to hit tight targetClues cleanly while guaranteeing 100% unique solution!
    const attempts = diffCfg.targetClues <= 28 ? 2 : 1;
    for (let att = 0; att < attempts; att++) {
      const puzzle = new Uint8Array(solution);
      let clues = 81;
      const useSym = diffCfg.targetClues >= 33;

      if (useSym) {
        // Aesthetic 180° rotational symmetry for Easy/Medium!
        const half = [];
        for (let i = 0; i <= 40; i++) half.push(i);
        shuffleInPlace(half, rng);
        for (let k = 0; k < half.length && clues > diffCfg.targetClues; k++) {
          const a = half[k], b = 80 - a;
          const va = puzzle[a], vb = puzzle[b];
          puzzle[a] = 0; puzzle[b] = 0;
          const rem = a === b ? 1 : 2;
          if (clues - rem >= diffCfg.targetClues - 1 && countSolutions(puzzle, isDiag, 2) === 1) {
            clues -= rem;
          } else {
            puzzle[a] = va; puzzle[b] = vb;
          }
        }
      } else {
        const order = [];
        for (let i = 0; i < 81; i++) order.push(i);
        shuffleInPlace(order, rng);
        for (let k = 0; k < 81 && clues > diffCfg.targetClues; k++) {
          const idx = order[k];
          const prev = puzzle[idx];
          puzzle[idx] = 0;
          if (countSolutions(puzzle, isDiag, 2) === 1) {
            clues--;
          } else {
            puzzle[idx] = prev;
          }
        }
      }

      if (clues < bestClues) {
        bestClues = clues;
        bestPuzzle = puzzle;
        if (clues <= diffCfg.targetClues + 1) break;
      }
    }

    return {
      puzzle: bestPuzzle,
      solution,
      clues: bestClues,
      isDiag,
      seedHex: '#' + (seedNum & 0xFFFF).toString(16).toUpperCase().padStart(4, '0')
    };
  }

  // --------------------------------------------------------------------------
  // 5. GAME STATE & PERSISTENT STATS
  // --------------------------------------------------------------------------
  const STATS_KEY = 'omnibeat_sudoku_infinite_3d_stats_v1';
  function loadStats() {
    try {
      const s = JSON.parse(localStorage.getItem(STATS_KEY) || '{}');
      return { solved: s.solved || 0, bestStage: s.bestStage || 0, bestScore: s.bestScore || 0 };
    } catch (_) { return { solved: 0, bestStage: 0, bestScore: 0 }; }
  }
  function saveStats(st) { try { localStorage.setItem(STATS_KEY, JSON.stringify(st)); } catch (_) {} }

  const state = {
    mode: 'endless',     // 'endless' | 'diagonal' | 'time' | 'zen'
    diff: 'medium',      // 'easy' | 'medium' | 'hard' | 'expert' | 'master'
    theme: 'cyber',      // 'cyber' | 'royal' | 'emerald'
    stage: 1,
    totalScore: 0,
    seed: (Date.now() & 0xFFFFFF) ^ 0x9E37,

    puzzle: new Uint8Array(81),
    solution: new Uint8Array(81),
    board: new Uint8Array(81),
    fixed: new Uint8Array(81),
    hinted: new Uint8Array(81),
    notes: new Uint16Array(81), // 9-bit candidate mask per cell!
    history: [],                // Full undo stack
    cluesCount: 35,
    seedHex: '#0000',

    selectedIdx: -1,
    notesMode: false,
    fastLockMode: false,
    lockedDigit: 0,

    mistakes: 0,
    maxMistakes: 3,
    hintsLeft: 4,
    streak: 0,
    elapsed: 0,
    timeLeft: 480,
    paused: true,
    stageOver: false,
    wonStage: true,

    toastTimer: null,
    stats: loadStats()
  };

  function getDiffCfg() { return DIFFS[state.diff] || DIFFS.medium; }
  function isDiagonalMode() { return state.mode === 'diagonal'; }

  function fmtTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = (s / 60) | 0;
    return `${m}:${String(s % 60).padStart(2, '0')}`;
  }

  function showToast(msg, kind = '', ms = 1450) {
    dom.stageToast.textContent = msg;
    dom.stageToast.className = 'stage-toast show' + (kind ? ' ' + kind : '');
    if (state.toastTimer) clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => dom.stageToast.classList.remove('show'), ms);
  }

  // --------------------------------------------------------------------------
  // 6. BUILD STATIC 81-CELL VECTOR BOARD & 1-9 NUMBER PAD DOM ONCE
  // --------------------------------------------------------------------------
  const cellEls = [];
  const cellValEls = [];
  const cellNoteEls = []; // [81][9]
  const numKeyEls = [];
  const numRemEls = [];

  function initStaticDOM() {
    dom.boardFrame.innerHTML = '';
    for (let i = 0; i < 81; i++) {
      const r = ROW_OF[i], c = COL_OF[i], b = BOX_OF[i];
      const cell = document.createElement('div');
      cell.className = 'cell';
      if (((r / 3 | 0) + (c / 3 | 0)) % 2 === 1) cell.classList.add('alt-box');
      if (c === 2 || c === 5) cell.classList.add('box-r');
      if (r === 2 || r === 5) cell.classList.add('box-b');
      if (c === 8) cell.classList.add('edge-r');
      if (r === 8) cell.classList.add('edge-b');
      cell.dataset.idx = String(i);

      const valSpan = document.createElement('span');
      valSpan.className = 'cell-val';
      cell.appendChild(valSpan);

      const ng = document.createElement('div');
      ng.className = 'notes-grid';
      const noteSpans = [];
      for (let d = 1; d <= 9; d++) {
        const ns = document.createElement('span');
        ns.className = 'note-n';
        ns.textContent = String(d);
        ng.appendChild(ns);
        noteSpans.push(ns);
      }
      cell.appendChild(ng);

      cell.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        sound.unlock();
        handleCellTap(i);
      });

      dom.boardFrame.appendChild(cell);
      cellEls.push(cell);
      cellValEls.push(valSpan);
      cellNoteEls.push(noteSpans);
    }

    dom.numpad.innerHTML = '';
    for (let d = 1; d <= 9; d++) {
      const btn = document.createElement('button');
      btn.className = 'num-key';
      btn.dataset.digit = String(d);
      btn.innerHTML = `<span class="nk-d">${d}</span><span class="nk-rem">9</span>`;
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        sound.unlock();
        handleDigitTap(d);
      });
      dom.numpad.appendChild(btn);
      numKeyEls.push(btn);
      numRemEls.push(btn.querySelector('.nk-rem'));
    }
  }
  initStaticDOM();

  // --------------------------------------------------------------------------
  // 7. PEERS, CONFLICTS, GROUP COMPLETION & STAGE MANAGEMENT
  // --------------------------------------------------------------------------
  function getPeers(idx) {
    const r = ROW_OF[idx], c = COL_OF[idx], b = BOX_OF[idx];
    const diag = isDiagonalMode();
    const out = [];
    for (let j = 0; j < 81; j++) {
      if (j === idx) continue;
      const rj = ROW_OF[j], cj = COL_OF[j];
      if (rj === r || cj === c || BOX_OF[j] === b ||
          (diag && ((r === c && rj === cj) || (r + c === 8 && rj + cj === 8)))) {
        out.push(j);
      }
    }
    return out;
  }

  function hasConflict(idx, val) {
    if (val === 0) return false;
    const peers = getPeers(idx);
    for (let k = 0; k < peers.length; k++) {
      if (state.board[peers[k]] === val) return true;
    }
    return false;
  }

  function checkAndFlashCompletedGroups(idx) {
    const r = ROW_OF[idx], c = COL_OF[idx], b = BOX_OF[idx];
    const diag = isDiagonalMode();
    const flashSet = new Set();
    let groupsCompleted = 0;

    // Row
    let okR = true;
    for (let cc = 0; cc < 9; cc++) if (state.board[r * 9 + cc] !== state.solution[r * 9 + cc]) { okR = false; break; }
    if (okR) { groupsCompleted++; for (let cc = 0; cc < 9; cc++) flashSet.add(r * 9 + cc); }

    // Col
    let okC = true;
    for (let rr = 0; rr < 9; rr++) if (state.board[rr * 9 + c] !== state.solution[rr * 9 + c]) { okC = false; break; }
    if (okC) { groupsCompleted++; for (let rr = 0; rr < 9; rr++) flashSet.add(rr * 9 + c); }

    // Box
    const br0 = ((b / 3) | 0) * 3, bc0 = (b % 3) * 3;
    let okB = true;
    for (let dr = 0; dr < 3; dr++) for (let dc = 0; dc < 3; dc++) {
      const k = (br0 + dr) * 9 + (bc0 + dc);
      if (state.board[k] !== state.solution[k]) okB = false;
    }
    if (okB) {
      groupsCompleted++;
      for (let dr = 0; dr < 3; dr++) for (let dc = 0; dc < 3; dc++) flashSet.add((br0 + dr) * 9 + (bc0 + dc));
    }

    // Diagonals in X-Sudoku
    if (diag && r === c) {
      let okD = true;
      for (let k = 0; k < 9; k++) if (state.board[k * 9 + k] !== state.solution[k * 9 + k]) { okD = false; break; }
      if (okD) { groupsCompleted++; for (let k = 0; k < 9; k++) flashSet.add(k * 9 + k); }
    }
    if (diag && r + c === 8) {
      let okD2 = true;
      for (let k = 0; k < 9; k++) if (state.board[k * 9 + (8 - k)] !== state.solution[k * 9 + (8 - k)]) { okD2 = false; break; }
      if (okD2) { groupsCompleted++; for (let k = 0; k < 9; k++) flashSet.add(k * 9 + (8 - k)); }
    }

    if (groupsCompleted > 0) {
      sound.playGroup();
      const bonusPts = Math.round(groupsCompleted * 65 * getDiffCfg().scoreMult);
      state.totalScore += bonusPts;
      if (state.mode === 'time') {
        state.timeLeft += groupsCompleted * 8;
        showToast(`+${groupsCompleted * 8} שניות • יחידה הושלמה!`, 'gold', 1100);
      } else {
        showToast(`+${bonusPts} נק׳ • שורה/ריבוע הושלם!`, 'gold', 1000);
      }
      flashSet.forEach((ci) => {
        const el = cellEls[ci];
        el.classList.remove('flash');
        void el.offsetWidth;
        el.classList.add('flash');
      });
    }
  }

  function loadStage(stageNum, freshSeed = true) {
    const cfg = getDiffCfg();
    state.stage = stageNum;
    if (freshSeed) {
      state.seed = ((state.seed * 1664525 + 1013904223) >>> 0) ^ (Date.now() & 0xFFFF);
    }
    const gen = generateProceduralSudoku(cfg, isDiagonalMode(), state.seed);
    state.puzzle = new Uint8Array(gen.puzzle);
    state.solution = new Uint8Array(gen.solution);
    state.board = new Uint8Array(gen.puzzle);
    state.fixed = new Uint8Array(81);
    for (let i = 0; i < 81; i++) state.fixed[i] = gen.puzzle[i] !== 0 ? 1 : 0;
    state.hinted = new Uint8Array(81);
    state.notes = new Uint16Array(81);
    state.history = [];
    state.cluesCount = gen.clues;
    state.seedHex = gen.seedHex;

    // Select first empty cell automatically
    state.selectedIdx = state.board.indexOf(0);
    state.notesMode = false;
    state.fastLockMode = false;
    state.lockedDigit = 0;
    state.mistakes = 0;
    state.maxMistakes = state.mode === 'zen' ? 999 : 3;
    state.hintsLeft = cfg.hints;
    state.streak = 0;
    state.elapsed = 0;
    if (state.mode === 'time') {
      state.timeLeft = cfg.timeLimit;
    }
    state.stageOver = false;
    state.wonStage = true;

    dom.endModal.classList.add('hidden');
    renderBoard();
    syncUI();
  }

  function startNewSession() {
    state.totalScore = 0;
    state.paused = false;
    loadStage(1, true);
    showToast(isDiagonalMode() ? 'סודוקו X — גם שני האלכסונים 1–9!' : `שלב #1 (${state.cluesCount} רמזים) — בהצלחה!`, 'gold', 1500);
  }

  function placeDigitAt(idx, d) {
    if (state.paused || state.stageOver || idx < 0 || state.fixed[idx]) return;

    if (state.notesMode) {
      if (state.board[idx] !== 0) return;
      const prevNotes = state.notes[idx];
      const bit = 1 << (d - 1);
      state.history.push({ idx, prevVal: 0, prevNotes, pruned: [] });
      state.notes[idx] ^= bit;
      sound.playNote();
      renderBoard();
      return;
    }

    const prevVal = state.board[idx];
    if (prevVal === d) return;
    const prevNotes = state.notes[idx];

    const isCorrect = (state.solution[idx] === d);
    const pruned = [];

    if (isCorrect) {
      // Auto-prune candidate d from all peers' pencil notes!
      const peers = getPeers(idx);
      const bit = 1 << (d - 1);
      for (let k = 0; k < peers.length; k++) {
        const pi = peers[k];
        if (state.notes[pi] & bit) {
          pruned.push({ idx: pi, prevNotes: state.notes[pi] });
          state.notes[pi] &= ~bit;
        }
      }
      state.history.push({ idx, prevVal, prevNotes, pruned });
      state.board[idx] = d;
      state.notes[idx] = 0;
      state.streak++;
      state.totalScore += Math.round((12 + Math.min(20, state.streak * 2)) * getDiffCfg().scoreMult);
      sound.playPlace();

      const el = cellEls[idx];
      el.classList.remove('pop');
      void el.offsetWidth;
      el.classList.add('pop');

      checkAndFlashCompletedGroups(idx);
      renderBoard();
      syncUI();

      // Check full victory!
      let solvedAll = true;
      for (let i = 0; i < 81; i++) {
        if (state.board[i] !== state.solution[i]) { solvedAll = false; break; }
      }
      if (solvedAll) {
        finishStage(true);
      }
    } else {
      // Wrong digit placement!
      state.history.push({ idx, prevVal, prevNotes, pruned: [] });
      state.board[idx] = d;
      state.notes[idx] = 0;
      state.streak = 0;
      sound.playError();

      if (state.mode !== 'zen') {
        state.mistakes++;
        const rem = Math.max(0, state.maxMistakes - state.mistakes);
        showToast(rem > 0 ? `ספרה שגויה! נותרו ${rem} פסילות` : '3 פסילות — הלוח ננעל!', 'warn', 1350);
        if (state.mistakes >= state.maxMistakes) {
          renderBoard();
          syncUI();
          finishStage(false, 'הגעת ל-3 פסילות!');
          return;
        }
      } else {
        showToast('הספרה מתנגשת עם השורה/עמודה/ריבוע', 'warn', 1100);
      }
      renderBoard();
      syncUI();
    }
  }

  function handleCellTap(idx) {
    if (state.paused || state.stageOver) return;
    state.selectedIdx = idx;

    // In Digit-Lock fast-input mode, tapping an empty cell immediately stamps the locked digit!
    if (state.fastLockMode && state.lockedDigit > 0 && !state.fixed[idx]) {
      if (state.board[idx] === 0 || state.board[idx] !== state.solution[idx]) {
        placeDigitAt(idx, state.lockedDigit);
        return;
      }
    }

    // If tapping a filled cell while fastLockMode is active, switch locked digit to that cell's digit!
    if (state.fastLockMode && state.board[idx] > 0) {
      state.lockedDigit = state.board[idx];
    }
    sound.playTap();
    renderBoard();
    syncUI();
  }

  function handleDigitTap(d) {
    if (state.paused || state.stageOver) return;
    if (state.fastLockMode) {
      state.lockedDigit = (state.lockedDigit === d) ? 0 : d;
      sound.playTap();
      renderBoard();
      syncUI();
      return;
    }
    if (state.selectedIdx >= 0) {
      placeDigitAt(state.selectedIdx, d);
    }
  }

  function doUndo() {
    if (state.paused || state.stageOver || state.history.length === 0) return;
    const last = state.history.pop();
    state.board[last.idx] = last.prevVal;
    state.notes[last.idx] = last.prevNotes;
    for (const p of last.pruned) state.notes[p.idx] = p.prevNotes;
    state.selectedIdx = last.idx;
    sound.playTap();
    renderBoard();
    syncUI();
  }

  function doErase() {
    if (state.paused || state.stageOver || state.selectedIdx < 0) return;
    const idx = state.selectedIdx;
    if (state.fixed[idx] || state.hinted[idx]) return;
    if (state.board[idx] === 0 && state.notes[idx] === 0) return;
    state.history.push({ idx, prevVal: state.board[idx], prevNotes: state.notes[idx], pruned: [] });
    state.board[idx] = 0;
    state.notes[idx] = 0;
    sound.playTap();
    renderBoard();
    syncUI();
  }

  function doSmartHint() {
    if (state.paused || state.stageOver) return;
    if (state.hintsLeft <= 0 && state.mode !== 'zen') {
      showToast('נגמרו הרמזים לשלב זה', 'warn', 1100);
      sound.playError();
      return;
    }
    // Prefer currently selected empty/wrong cell, otherwise pick the logically easiest unsolved cell (MRV)!
    let target = -1;
    if (state.selectedIdx >= 0 && state.board[state.selectedIdx] !== state.solution[state.selectedIdx]) {
      target = state.selectedIdx;
    } else {
      let bestCands = 10;
      for (let i = 0; i < 81; i++) {
        if (state.board[i] === state.solution[i]) continue;
        let used = 0;
        const peers = getPeers(i);
        for (let k = 0; k < peers.length; k++) {
          const v = state.board[peers[k]];
          if (v > 0 && v === state.solution[peers[k]]) used |= (1 << (v - 1));
        }
        const cnt = POPCNT[(~used) & 0x1FF];
        if (cnt < bestCands) { bestCands = cnt; target = i; }
      }
    }
    if (target === -1) return;

    if (state.mode !== 'zen') state.hintsLeft--;
    const d = state.solution[target];
    state.selectedIdx = target;
    state.board[target] = d;
    state.hinted[target] = 1;
    state.notes[target] = 0;
    const bit = 1 << (d - 1);
    for (const pi of getPeers(target)) state.notes[pi] &= ~bit;

    sound.playGroup();
    const el = cellEls[target];
    el.classList.remove('pop');
    void el.offsetWidth;
    el.classList.add('pop');
    showToast(`רמז חכם: הספרה ${d} שובצה בלוח!`, 'gold', 1200);

    checkAndFlashCompletedGroups(target);
    renderBoard();
    syncUI();

    let solvedAll = true;
    for (let i = 0; i < 81; i++) if (state.board[i] !== state.solution[i]) { solvedAll = false; break; }
    if (solvedAll) finishStage(true);
  }

  function doAutoFillNotes() {
    if (state.paused || state.stageOver) return;
    sound.playNote();
    for (let i = 0; i < 81; i++) {
      if (state.board[i] !== 0) { state.notes[i] = 0; continue; }
      let used = 0;
      for (const pi of getPeers(i)) {
        const v = state.board[pi];
        if (v > 0) used |= (1 << (v - 1));
      }
      state.notes[i] = (~used) & 0x1FF;
    }
    renderBoard();
    showToast('פתקי מועמדים חכמים מולאו בכל הלוח!', 'gold', 1150);
  }

  function finishStage(won, reason = '') {
    state.stageOver = true;
    state.wonStage = won;
    const cfg = getDiffCfg();
    let stageBonus = 0;
    let stars = 0;

    if (won) {
      stars = state.mistakes === 0 ? 3 : (state.mistakes === 1 ? 2 : 1);
      stageBonus = Math.round((250 + stars * 100 + (isDiagonalMode() ? 140 : 0)) * cfg.scoreMult);
      state.totalScore += stageBonus;
      state.stats.solved++;
      if (state.stage > state.stats.bestStage) state.stats.bestStage = state.stage;
      if (state.totalScore > state.stats.bestScore) state.stats.bestScore = state.totalScore;
      saveStats(state.stats);
      try {
        if (window.OmniBeatGameBridge && typeof window.OmniBeatGameBridge.saveBestScore === 'function') {
          window.OmniBeatGameBridge.saveBestScore(state.totalScore);
        }
      } catch (_) {}
      sound.playWin();
    } else {
      sound.playError();
    }

    const svgs = dom.starsRow.querySelectorAll('.star-svg');
    svgs.forEach((el, idx) => el.classList.toggle('lit', idx < stars));
    dom.endTitle.textContent = won ? `שלב #${state.stage} הושלם!` : (reason || 'השלב הסתיים');
    dom.endSub.textContent = won
      ? (stars === 3 ? 'פתרון נקי ללא טעויות! 3 כוכבים!' : `פתרת לוח ${cfg.name} (${state.seedHex})`)
      : 'נסה שוב בלוח פרוצדורלי חדש!';
    dom.endTime.textContent = fmtTime(state.elapsed);
    dom.endMistakes.textContent = state.mistakes;
    dom.endScore.textContent = won ? `+${stageBonus}` : String(state.totalScore);
    dom.btnNextLbl.textContent = won ? `לשלב הבא (#${state.stage + 1})` : 'לוח חדש';
    dom.endModal.classList.remove('hidden');
    syncStatsModal();
    syncUI();
  }

  // --------------------------------------------------------------------------
  // 8. FAST INCREMENTAL BOARD & HUD RENDERING
  // --------------------------------------------------------------------------
  function renderBoard() {
    const sel = state.selectedIdx;
    const selR = sel >= 0 ? ROW_OF[sel] : -1;
    const selC = sel >= 0 ? COL_OF[sel] : -1;
    const selB = sel >= 0 ? BOX_OF[sel] : -1;
    const activeNum = state.fastLockMode && state.lockedDigit > 0
      ? state.lockedDigit
      : (sel >= 0 ? state.board[sel] : 0);
    const diag = isDiagonalMode();

    const digitCounts = new Uint8Array(10);
    let filledCorrect = 0;

    for (let i = 0; i < 81; i++) {
      const v = state.board[i];
      if (v > 0 && v === state.solution[i]) {
        digitCounts[v]++;
        filledCorrect++;
      }

      const r = ROW_OF[i], c = COL_OF[i], b = BOX_OF[i];
      const el = cellEls[i];
      const isGiven = state.fixed[i] === 1;
      const isHinted = state.hinted[i] === 1;
      const isWrong = v > 0 && v !== state.solution[i];
      const isConflict = isWrong || (v > 0 && hasConflict(i, v));
      const inDiag = diag && (r === c || r + c === 8);
      const isPeer = sel >= 0 && i !== sel && (
        r === selR || c === selC || b === selB ||
        (diag && ((selR === selC && r === c) || (selR + selC === 8 && r + c === 8)))
      );

      el.classList.toggle('diag-cell', inDiag);
      el.classList.toggle('given', isGiven);
      el.classList.toggle('user', !isGiven && !isHinted && v > 0);
      el.classList.toggle('hinted', isHinted);
      el.classList.toggle('peer', isPeer);
      el.classList.toggle('same-num', activeNum > 0 && v === activeNum && i !== sel);
      el.classList.toggle('selected', i === sel);
      el.classList.toggle('conflict', isConflict);

      const valEl = cellValEls[i];
      const noteSpans = cellNoteEls[i];
      if (v > 0) {
        valEl.textContent = String(v);
        valEl.style.display = 'block';
        const ng = noteSpans[0].parentElement;
        if (ng.style.display !== 'none') ng.style.display = 'none';
      } else {
        valEl.textContent = '';
        valEl.style.display = 'none';
        const ng = noteSpans[0].parentElement;
        if (ng.style.display !== 'grid') ng.style.display = 'grid';
        const mask = state.notes[i];
        for (let d = 0; d < 9; d++) {
          const on = (mask & (1 << d)) !== 0;
          noteSpans[d].classList.toggle('on', on);
          noteSpans[d].classList.toggle('hi-note', on && activeNum === d + 1);
        }
      }
    }

    // Update 1-9 number pad remaining badges & completed dimming!
    for (let d = 1; d <= 9; d++) {
      const rem = Math.max(0, 9 - digitCounts[d]);
      const kEl = numKeyEls[d - 1];
      numRemEls[d - 1].textContent = rem > 0 ? String(rem) : '✓';
      kEl.classList.toggle('done', rem === 0);
      kEl.classList.toggle('locked', state.fastLockMode && state.lockedDigit === d && rem > 0);
    }

    const totalToFill = Math.max(1, 81 - state.cluesCount);
    const placedSoFar = Math.max(0, filledCorrect - state.cluesCount);
    const pct = Math.round((placedSoFar / totalToFill) * 100);
    dom.progFill.style.width = Math.min(100, pct) + '%';
    dom.remainVal.textContent = String(Math.max(0, 81 - filledCorrect));
  }

  function syncStatsModal() {
    dom.statSolved.textContent = state.stats.solved;
    dom.statBestStage.textContent = state.stats.bestStage;
    dom.statBestScore.textContent = state.stats.bestScore;
  }

  let lastTimerSec = -1;
  function syncTimerLight() {
    const val = state.mode === 'time' ? Math.ceil(state.timeLeft) : Math.floor(state.elapsed);
    if (val === lastTimerSec) return;
    lastTimerSec = val;
    dom.timerVal.textContent = fmtTime(val);
    dom.timerVal.classList.toggle('warn', state.mode === 'time' && val <= 30);
  }

  function syncUI() {
    const cfg = getDiffCfg();
    const th = THEMES[state.theme] || THEMES.cyber;
    document.body.dataset.theme = th.id;

    dom.topSub.textContent = `${MODE_LABELS[state.mode]} • ${cfg.name} • ${th.name}`;
    dom.stageVal.textContent = `#${state.stage}`;
    dom.diffSub.textContent = `${cfg.name} • ${state.cluesCount} רמזים`;
    dom.timerLbl.textContent = state.mode === 'time' ? 'זמן נותר' : 'זמן';
    dom.scoreSub.textContent = `ניקוד: ${state.totalScore}`;
    dom.streakSub.textContent = `רצף: ${state.streak}`;
    dom.seedTag.textContent = state.seedHex;

    // Hearts visibility
    if (state.mode === 'zen') {
      dom.heartsWrap.style.opacity = '0.35';
    } else {
      dom.heartsWrap.style.opacity = '1';
    }
    const hearts = dom.heartsWrap.querySelectorAll('.heart-ico');
    hearts.forEach((h, idx) => h.classList.toggle('lost', state.mode !== 'zen' && idx < state.mistakes));

    dom.btnNotes.classList.toggle('active', state.notesMode);
    dom.btnFastLock.classList.toggle('active', state.fastLockMode);
    dom.hintCountBadge.textContent = state.mode === 'zen' ? '∞' : String(state.hintsLeft);

    lastTimerSec = -1;
    syncTimerLight();
  }

  // --------------------------------------------------------------------------
  // 9. CONTROLS, KEYBOARD & MODAL WIRING
  // --------------------------------------------------------------------------
  dom.btnUndo.addEventListener('click', doUndo);
  dom.btnErase.addEventListener('click', doErase);
  dom.btnNotes.addEventListener('click', () => {
    sound.playTap();
    state.notesMode = !state.notesMode;
    syncUI();
    showToast(state.notesMode ? 'מצב פתקים (עיפרון) פעיל' : 'מצב מילוי ספרות', '', 950);
  });
  dom.btnFastLock.addEventListener('click', () => {
    sound.playTap();
    state.fastLockMode = !state.fastLockMode;
    if (state.fastLockMode && state.selectedIdx >= 0 && state.board[state.selectedIdx] > 0) {
      state.lockedDigit = state.board[state.selectedIdx];
    } else if (!state.fastLockMode) {
      state.lockedDigit = 0;
    }
    renderBoard();
    syncUI();
    showToast(state.fastLockMode ? 'נעילת ספרה: בחר ספרה למטה והקש על משבצות!' : 'מצב בחירה רגיל', '', 1200);
  });
  dom.btnHint.addEventListener('click', doSmartHint);
  dom.btnAutoNotes.addEventListener('click', doAutoFillNotes);

  dom.btnTheme.addEventListener('click', () => {
    sound.playTap();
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
    state.paused = true;
    syncStatsModal();
    syncModalChoices();
    dom.setupModal.classList.remove('hidden');
  });
  dom.btnCloseSetup.addEventListener('click', () => {
    dom.setupModal.classList.add('hidden');
    state.paused = false;
  });

  window.addEventListener('keydown', (e) => {
    if (state.paused || state.stageOver) return;
    if (e.key >= '1' && e.key <= '9') { handleDigitTap(Number(e.key)); return; }
    if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') { doErase(); return; }
    if (e.key === 'z' || e.key === 'Z') { doUndo(); return; }
    if (e.key === 'n' || e.key === 'N') { state.notesMode = !state.notesMode; syncUI(); return; }
    if (state.selectedIdx >= 0) {
      let r = ROW_OF[state.selectedIdx], c = COL_OF[state.selectedIdx];
      if (e.key === 'ArrowUp')    { r = (r + 8) % 9; state.selectedIdx = r * 9 + c; renderBoard(); }
      if (e.key === 'ArrowDown')  { r = (r + 1) % 9; state.selectedIdx = r * 9 + c; renderBoard(); }
      if (e.key === 'ArrowLeft')  { c = (c + 8) % 9; state.selectedIdx = r * 9 + c; renderBoard(); }
      if (e.key === 'ArrowRight') { c = (c + 1) % 9; state.selectedIdx = r * 9 + c; renderBoard(); }
    }
  });

  // Setup Modal Selections
  let pendingMode = state.mode, pendingDiff = state.diff, pendingTheme = state.theme;
  function syncModalChoices() {
    pendingMode = state.mode; pendingDiff = state.diff; pendingTheme = state.theme;
    dom.modeChoices.querySelectorAll('.choice-card').forEach(b => b.classList.toggle('selected', b.dataset.mode === pendingMode));
    dom.diffChoices.querySelectorAll('.choice-card').forEach(b => b.classList.toggle('selected', b.dataset.diff === pendingDiff));
    dom.themeChoices.querySelectorAll('.choice-card').forEach(b => b.classList.toggle('selected', b.dataset.theme === pendingTheme));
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
    startNewSession();
  });
  dom.btnNextStage.addEventListener('click', () => {
    sound.unlock();
    if (state.wonStage) loadStage(state.stage + 1, true);
    else startNewSession();
  });
  dom.btnEndMenu.addEventListener('click', () => {
    dom.endModal.classList.add('hidden');
    syncStatsModal(); syncModalChoices();
    dom.setupModal.classList.remove('hidden');
  });

  // --------------------------------------------------------------------------
  // 10. BOOT & LIGHTWEIGHT TIMER LOOP
  // --------------------------------------------------------------------------
  syncStatsModal();
  syncModalChoices();
  loadStage(1, true);
  state.paused = true;

  let lastTs = performance.now();
  function tick(ts) {
    const dt = Math.min(0.1, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    if (!state.paused && !state.stageOver) {
      state.elapsed += dt;
      if (state.mode === 'time') {
        state.timeLeft -= dt;
        if (state.timeLeft <= 0) {
          state.timeLeft = 0;
          syncTimerLight();
          finishStage(false, 'הזמן אזל!');
        }
      }
      syncTimerLight();
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
})();
