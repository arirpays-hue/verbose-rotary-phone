/* ============================================================================
 * OmniBeat Labyrinth 3D — Infinite Procedural 2.5D Extruded Maze Engine
 * 5 Escalating Procedural Algorithms (11x11 -> 39x39) + Seeded Endless Stages
 * 4 Dedicated AI Runner Engines + Torch Fog-of-War + Smart Auto-Glide + Audio
 * ============================================================================ */
(() => {
  'use strict';

  // --------------------------------------------------------------------------
  // 1. DIFFICULTY TIERS (5 Distinct Procedural Algorithms) & 3 VISUAL THEMES
  // --------------------------------------------------------------------------
  const DIFFS = {
    easy: {
      id: 'easy', name: 'קל', cols: 11, rows: 11,
      algo: 'backtracker', braidRate: 0.0, hasKey: false, crystals: 3,
      timeLimit: 45, scoreMult: 1.0, aiTier: 'novice', defaultZoom: false
    },
    medium: {
      id: 'medium', name: 'בינוני', cols: 17, rows: 17,
      algo: 'huntkill', braidRate: 0.03, hasKey: true, crystals: 5,
      timeLimit: 65, scoreMult: 1.5, aiTier: 'tactical', defaultZoom: false
    },
    hard: {
      id: 'hard', name: 'קשה', cols: 23, rows: 23,
      algo: 'growing50', braidRate: 0.06, hasKey: true, crystals: 7,
      timeLimit: 90, scoreMult: 2.2, aiTier: 'master', defaultZoom: true
    },
    master: {
      id: 'master', name: 'מאסטר', cols: 31, rows: 31,
      algo: 'growing70', braidRate: 0.10, hasKey: true, crystals: 9,
      timeLimit: 120, scoreMult: 3.2, aiTier: 'grandmaster', defaultZoom: true
    },
    extreme: {
      id: 'extreme', name: 'אגדי', cols: 39, rows: 39,
      algo: 'growing70', braidRate: 0.13, hasKey: true, crystals: 12,
      timeLimit: 155, scoreMult: 4.5, aiTier: 'grandmaster', defaultZoom: true
    }
  };

  const THEMES = {
    cyber: {
      name: 'ניאון סייבר',
      bg: '#060a14',
      floorA: '#0d1629',
      floorB: '#0a1222',
      wallShadow: 'rgba(2, 5, 12, 0.52)',
      wallSide: '#182947',
      wallTop: '#2c4a78',
      wallEdge: '#38e8ff',
      crumbCol: 'rgba(56, 232, 255, 0.34)',
      hintCol: '#f0ca72',
      orbKey: 'orb_player'
    },
    temple: {
      name: 'מקדש הזהב',
      bg: '#100c08',
      floorA: '#221a12',
      floorB: '#1c150e',
      wallShadow: 'rgba(8, 5, 2, 0.56)',
      wallSide: '#4a3520',
      wallTop: '#7c5b34',
      wallEdge: '#f0ca72',
      crumbCol: 'rgba(240, 202, 114, 0.36)',
      hintCol: '#34d399',
      orbKey: 'orb_gold'
    },
    frost: {
      name: 'מצודת הקרח',
      bg: '#06101c',
      floorA: '#0e2238',
      floorB: '#0b1b2e',
      wallShadow: 'rgba(2, 9, 18, 0.50)',
      wallSide: '#1b3e62',
      wallTop: '#3a6f9e',
      wallEdge: '#bae6fd',
      crumbCol: 'rgba(186, 230, 253, 0.36)',
      hintCol: '#fde047',
      orbKey: 'orb_player'
    }
  };
  const THEME_KEYS = ['cyber', 'temple', 'frost'];

  // Wall bitmasks: N=1, E=2, S=4, W=8
  const DIR = [
    { bit: 1, opp: 4, dr: -1, dc:  0, key: 'N' },
    { bit: 2, opp: 8, dr:  0, dc:  1, key: 'E' },
    { bit: 4, opp: 1, dr:  1, dc:  0, key: 'S' },
    { bit: 8, opp: 2, dr:  0, dc: -1, key: 'W' }
  ];

  // --------------------------------------------------------------------------
  // 2. DOM REFERENCES
  // --------------------------------------------------------------------------
  const canvas = document.getElementById('mazeCanvas');
  const ctx = canvas.getContext('2d');
  const dom = {
    mazeStage: document.getElementById('mazeStage'),
    stageToast: document.getElementById('stageToast'),
    topSub: document.getElementById('topSub'),
    btnZoom: document.getElementById('btnZoom'),
    btnTheme: document.getElementById('btnTheme'),
    btnSound: document.getElementById('btnSound'),
    soundSvg: document.getElementById('soundSvg'),
    btnMenu: document.getElementById('btnMenu'),
    stageVal: document.getElementById('stageVal'),
    gridSizeSub: document.getElementById('gridSizeSub'),
    timerLbl: document.getElementById('timerLbl'),
    timerVal: document.getElementById('timerVal'),
    scoreSub: document.getElementById('scoreSub'),
    stepsVal: document.getElementById('stepsVal'),
    parSub: document.getElementById('parSub'),
    keyChip: document.getElementById('keyChip'),
    keyTxt: document.getElementById('keyTxt'),
    gemChip: document.getElementById('gemChip'),
    gemTxt: document.getElementById('gemTxt'),
    seedChip: document.getElementById('seedChip'),
    btnLeft: document.getElementById('btnLeft'),
    btnUp: document.getElementById('btnUp'),
    btnDown: document.getElementById('btnDown'),
    btnRight: document.getElementById('btnRight'),
    btnHint: document.getElementById('btnHint'),
    btnTorch: document.getElementById('btnTorch'),
    torchLbl: document.getElementById('torchLbl'),
    btnAutoSlide: document.getElementById('btnAutoSlide'),
    btnNewMaze: document.getElementById('btnNewMaze'),
    setupModal: document.getElementById('setupModal'),
    btnCloseSetup: document.getElementById('btnCloseSetup'),
    modeChoices: document.getElementById('modeChoices'),
    diffChoices: document.getElementById('diffChoices'),
    themeChoices: document.getElementById('themeChoices'),
    btnModalTorch: document.getElementById('btnModalTorch'),
    statSolved: document.getElementById('statSolved'),
    statBestStage: document.getElementById('statBestStage'),
    statBestScore: document.getElementById('statBestScore'),
    btnPlayNow: document.getElementById('btnPlayNow'),
    endModal: document.getElementById('endModal'),
    starsRow: document.getElementById('starsRow'),
    endTitle: document.getElementById('endTitle'),
    endSub: document.getElementById('endSub'),
    endTime: document.getElementById('endTime'),
    endSteps: document.getElementById('endSteps'),
    endScore: document.getElementById('endScore'),
    btnNextStage: document.getElementById('btnNextStage'),
    btnNextLbl: document.getElementById('btnNextLbl'),
    btnEndMenu: document.getElementById('btnEndMenu')
  };

  // --------------------------------------------------------------------------
  // 3. 3D SPRITE LOADER
  // --------------------------------------------------------------------------
  const SPRITES = {};
  const SPRITE_LIST = [
    ['orb_player',    'sprites/orb_player.webp'],
    ['orb_gold',      'sprites/orb_gold.webp'],
    ['orb_ai',        'sprites/orb_ai.webp'],
    ['crystal_gem',   'sprites/crystal_gem.webp'],
    ['key_gold',      'sprites/key_gold.webp'],
    ['portal_open',   'sprites/portal_open.webp'],
    ['portal_locked', 'sprites/portal_locked.webp']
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
  // 4. REAL STREAMED EXTERNAL + OFFLINE AUDIO ENGINE (sounds.json)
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
      this.lastStepMs = 0;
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
            this.buffers[key] = { buffer: buf, offset, dur: Math.min(maxDur, Math.max(0.05, buf.duration - offset)), gain: cfg.gain || 0.75 };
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
    playStep() {
      const now = performance.now();
      if (now - this.lastStepMs < 65 || this.muted) return;
      this.lastStepMs = now;
      this.unlock();
      if (!this.playSample('step', 0.45, 1.18 + Math.random() * 0.14)) this.synthBeep(520, 0.06, 0.04);
    }
    playBump() {
      if (this.muted) return;
      this.unlock();
      this.vibrate(14);
      if (!this.playSample('bump', 0.55, 0.95)) this.synthBeep(160, 0.10, 0.06);
    }
    playCrystal() {
      if (this.muted) return;
      this.unlock();
      this.vibrate(16);
      if (!this.playSample('crystal', 0.78, 1.18)) this.synthBeep(980, 0.14, 0.11);
    }
    playKey() {
      if (this.muted) return;
      this.unlock();
      this.vibrate(28);
      if (!this.playSample('key_unlock', 0.88, 1.05)) this.synthBeep(880, 0.18, 0.18);
    }
    playWin() {
      if (this.muted) return;
      this.unlock();
      this.vibrate(38);
      if (!this.playSample('portal_win', 0.88, 1.0)) this.synthBeep(740, 0.20, 0.25);
    }
    playFail() {
      if (this.muted) return;
      this.unlock();
      this.vibrate(32);
      if (!this.playSample('fail', 0.75, 0.92)) this.synthBeep(210, 0.18, 0.24);
    }
    synthBeep(freq, vol, dur) {
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(freq, t);
      o.frequency.exponentialRampToValueAtTime(freq * 1.15, t + dur);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g); g.connect(this.ctx.destination);
      o.start(t); o.stop(t + dur + 0.01);
    }
  }
  const sound = new SoundEngine();

  // --------------------------------------------------------------------------
  // 5. INFINITE PROCEDURAL MAZE GENERATOR (Mulberry32 PRNG + 5 Escalating Algorithms)
  // --------------------------------------------------------------------------
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function() {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function bfsDistances(grid, cols, rows, startR, startC) {
    const dist = new Int32Array(rows * cols).fill(-1);
    const parent = new Int32Array(rows * cols).fill(-1);
    const q = new Int32Array(rows * cols);
    let head = 0, tail = 0;
    const sIdx = startR * cols + startC;
    dist[sIdx] = 0;
    q[tail++] = sIdx;

    while (head < tail) {
      const idx = q[head++];
      const r = (idx / cols) | 0;
      const c = idx % cols;
      const w = grid[idx];
      const dNext = dist[idx] + 1;
      for (let di = 0; di < 4; di++) {
        const d = DIR[di];
        if (w & d.bit) continue;
        const nr = r + d.dr, nc = c + d.dc;
        if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
        const nIdx = nr * cols + nc;
        if (dist[nIdx] === -1) {
          dist[nIdx] = dNext;
          parent[nIdx] = idx;
          q[tail++] = nIdx;
        }
      }
    }
    return { dist, parent };
  }

  function reconstructPath(parent, cols, targetIdx) {
    const path = [];
    let cur = targetIdx;
    while (cur !== -1) {
      path.push({ r: (cur / cols) | 0, c: cur % cols });
      cur = parent[cur];
    }
    path.reverse();
    return path;
  }

  function generateProceduralMaze(diffCfg, seedNum) {
    const rng = mulberry32(seedNum);
    const cols = diffCfg.cols, rows = diffCfg.rows;
    const total = cols * rows;
    // Start with all 4 walls closed (15 = 1|2|4|8)
    const grid = new Uint8Array(total).fill(15);
    const visited = new Uint8Array(total);

    const carve = (r, c, nr, nc, d) => {
      grid[r * cols + c] &= ~d.bit;
      grid[nr * cols + nc] &= ~d.opp;
    };

    const unvisitedDirs = (r, c) => {
      const out = [];
      for (let i = 0; i < 4; i++) {
        const d = DIR[i];
        const nr = r + d.dr, nc = c + d.dc;
        if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && !visited[nr * cols + nc]) {
          out.push({ d, nr, nc });
        }
      }
      return out;
    };

    if (diffCfg.algo === 'backtracker') {
      // Algorithm 1 (Easy): Pure Recursive Backtracker — organic, winding corridors
      const stack = [0];
      visited[0] = 1;
      while (stack.length > 0) {
        const idx = stack[stack.length - 1];
        const r = (idx / cols) | 0, c = idx % cols;
        const nbs = unvisitedDirs(r, c);
        if (nbs.length > 0) {
          const pick = nbs[(rng() * nbs.length) | 0];
          carve(r, c, pick.nr, pick.nc, pick.d);
          const nIdx = pick.nr * cols + pick.nc;
          visited[nIdx] = 1;
          stack.push(nIdx);
        } else {
          stack.pop();
        }
      }
    } else if (diffCfg.algo === 'huntkill') {
      // Algorithm 2 (Medium): Hunt-and-Kill — deceptive long dead-ends & unexpected twists
      let curR = 0, curC = 0;
      visited[0] = 1;
      let rem = total - 1;
      while (rem > 0) {
        const nbs = unvisitedDirs(curR, curC);
        if (nbs.length > 0) {
          const pick = nbs[(rng() * nbs.length) | 0];
          carve(curR, curC, pick.nr, pick.nc, pick.d);
          curR = pick.nr; curC = pick.nc;
          visited[curR * cols + curC] = 1;
          rem--;
        } else {
          // Hunt for an unvisited cell adjacent to a visited cell
          let found = false;
          for (let r = 0; r < rows && !found; r++) {
            for (let c = 0; c < cols && !found; c++) {
              if (visited[r * cols + c]) continue;
              const vNbs = [];
              for (let i = 0; i < 4; i++) {
                const d = DIR[i];
                const nr = r + d.dr, nc = c + d.dc;
                if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && visited[nr * cols + nc]) {
                  vNbs.push({ d, nr, nc });
                }
              }
              if (vNbs.length > 0) {
                const pick = vNbs[(rng() * vNbs.length) | 0];
                carve(r, c, pick.nr, pick.nc, pick.d);
                visited[r * cols + c] = 1;
                curR = r; curC = c;
                rem--;
                found = true;
              }
            }
          }
        }
      }
    } else {
      // Algorithm 3/4/5 (Hard / Master / Extreme): Growing-Tree Hybrid (high branching factor!)
      const randomProb = diffCfg.algo === 'growing70' ? 0.52 : 0.36;
      const active = [0];
      visited[0] = 1;
      while (active.length > 0) {
        const pickIdx = rng() < randomProb ? ((rng() * active.length) | 0) : (active.length - 1);
        const idx = active[pickIdx];
        const r = (idx / cols) | 0, c = idx % cols;
        const nbs = unvisitedDirs(r, c);
        if (nbs.length > 0) {
          const pick = nbs[(rng() * nbs.length) | 0];
          carve(r, c, pick.nr, pick.nc, pick.d);
          const nIdx = pick.nr * cols + pick.nc;
          visited[nIdx] = 1;
          active.push(nIdx);
        } else {
          active.splice(pickIdx, 1);
        }
      }
    }

    // Braiding: remove a controlled % of dead-end walls on higher tiers to create deceptive loops!
    if (diffCfg.braidRate > 0) {
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const idx = r * cols + c;
          const w = grid[idx];
          let wallCnt = 0;
          for (let i = 0; i < 4; i++) if (w & DIR[i].bit) wallCnt++;
          if (wallCnt === 3 && rng() < diffCfg.braidRate) {
            const closed = [];
            for (let i = 0; i < 4; i++) {
              const d = DIR[i];
              const nr = r + d.dr, nc = c + d.dc;
              if ((w & d.bit) && nr >= 0 && nr < rows && nc >= 0 && nc < cols) closed.push({ d, nr, nc });
            }
            if (closed.length > 0) {
              const pick = closed[(rng() * closed.length) | 0];
              carve(r, c, pick.nr, pick.nc, pick.d);
            }
          }
        }
      }
    }

    // BFS from Start (0, 0) -> place Exit Portal at the EXACT mathematically farthest dead-end!
    const bfsStart = bfsDistances(grid, cols, rows, 0, 0);
    let exitIdx = total - 1, bestDist = -1;
    for (let i = 1; i < total; i++) {
      if (bfsStart.dist[i] > bestDist) {
        bestDist = bfsStart.dist[i];
        exitIdx = i;
      }
    }
    const exitR = (exitIdx / cols) | 0, exitC = exitIdx % cols;

    // Place Golden Key (on Medium+) in a distant off-path cell so players must explore!
    let keyPos = null;
    let optimalSteps = bestDist;
    if (diffCfg.hasKey) {
      const bfsExit = bfsDistances(grid, cols, rows, exitR, exitC);
      let bestKeyIdx = -1, bestScore = -1;
      for (let i = 1; i < total; i++) {
        if (i === exitIdx) continue;
        const ds = bfsStart.dist[i];
        const de = bfsExit.dist[i];
        if (ds >= bestDist * 0.35 && de >= bestDist * 0.35) {
          const score = ds + de + rng() * 4;
          if (score > bestScore) { bestScore = score; bestKeyIdx = i; }
        }
      }
      if (bestKeyIdx !== -1) {
        keyPos = { r: (bestKeyIdx / cols) | 0, c: bestKeyIdx % cols, collected: false };
        optimalSteps = bfsStart.dist[bestKeyIdx] + bfsExit.dist[bestKeyIdx];
      }
    }

    // Scatter Energy Crystals in scenic dead-ends & alcoves
    const crystals = [];
    const used = new Set([0, exitIdx, keyPos ? keyPos.r * cols + keyPos.c : -1]);
    const pool = [];
    for (let i = 1; i < total; i++) {
      if (used.has(i)) continue;
      let wCnt = 0;
      for (let k = 0; k < 4; k++) if (grid[i] & DIR[k].bit) wCnt++;
      if (wCnt >= 2 && bfsStart.dist[i] > 3) pool.push(i);
    }
    for (let k = 0; k < diffCfg.crystals && pool.length > 0; k++) {
      const pIdx = (rng() * pool.length) | 0;
      const cellIdx = pool.splice(pIdx, 1)[0];
      crystals.push({ r: (cellIdx / cols) | 0, c: cellIdx % cols, collected: false });
    }

    return {
      cols, rows, grid,
      seedHex: '#' + (seedNum & 0xFFFF).toString(16).toUpperCase().padStart(4, '0'),
      start: { r: 0, c: 0 },
      exit: { r: exitR, c: exitC },
      key: keyPos,
      crystals,
      optimalSteps: Math.max(8, optimalSteps)
    };
  }

  // --------------------------------------------------------------------------
  // 6. FOUR DEDICATED AI PATHFINDING RUNNER ENGINES (Vs AI Race Mode!)
  // --------------------------------------------------------------------------
  class MazeRunnerAI {
    constructor(tier) {
      this.tier = tier;
      if (tier === 'novice') {
        this.name = 'AI מתחיל'; this.stepInterval = 0.34; this.mistakeRate = 0.42;
      } else if (tier === 'tactical') {
        this.name = 'AI טקטי'; this.stepInterval = 0.25; this.mistakeRate = 0.22;
      } else if (tier === 'master') {
        this.name = 'AI אמן'; this.stepInterval = 0.19; this.mistakeRate = 0.08;
      } else {
        this.name = 'AI רב-אמן'; this.stepInterval = 0.145; this.mistakeRate = 0.0;
      }
      this.r = 0; this.c = 0;
      this.visX = 0; this.visY = 0;
      this.timer = 0.65;
      this.hasKey = false;
      this.prevR = -1; this.prevC = -1;
    }
    reset(hasKeyStart) {
      this.r = 0; this.c = 0;
      this.visX = 0; this.visY = 0;
      this.timer = 0.70;
      this.hasKey = !hasKeyStart;
      this.prevR = -1; this.prevC = -1;
    }
    step(dt, maze) {
      const smooth = 1 - Math.exp(-dt * 18);
      this.visX += (this.c - this.visX) * smooth;
      this.visY += (this.r - this.visY) * smooth;

      this.timer -= dt;
      if (this.timer > 0) return false;
      this.timer = this.stepInterval;

      const target = (!this.hasKey && maze.key) ? maze.key : maze.exit;
      const w = maze.grid[this.r * maze.cols + this.c];
      const openMoves = [];
      for (let i = 0; i < 4; i++) {
        const d = DIR[i];
        if (!(w & d.bit)) openMoves.push({ r: this.r + d.dr, c: this.c + d.dc });
      }
      if (openMoves.length === 0) return false;

      let nextCell = openMoves[0];
      const makeMistake = openMoves.length > 1 && Math.random() < this.mistakeRate;
      if (makeMistake) {
        const nonBack = openMoves.filter(m => !(m.r === this.prevR && m.c === this.prevC));
        const pool = nonBack.length > 0 ? nonBack : openMoves;
        nextCell = pool[(Math.random() * pool.length) | 0];
      } else {
        // Compute true BFS shortest next step toward current goal (Key or Exit!)
        const bfs = bfsDistances(maze.grid, maze.cols, maze.rows, this.r, this.c);
        const path = reconstructPath(bfs.parent, maze.cols, target.r * maze.cols + target.c);
        if (path.length >= 2) nextCell = path[1];
      }

      this.prevR = this.r; this.prevC = this.c;
      this.r = nextCell.r; this.c = nextCell.c;

      if (!this.hasKey && maze.key && this.r === maze.key.r && this.c === maze.key.c) {
        this.hasKey = true;
      }
      return this.hasKey && this.r === maze.exit.r && this.c === maze.exit.c;
    }
  }

  // --------------------------------------------------------------------------
  // 7. GAME STATE & PERSISTENT STATS
  // --------------------------------------------------------------------------
  const STATS_KEY = 'omnibeat_labyrinth_3d_stats_v1';
  function loadStats() {
    try {
      const s = JSON.parse(localStorage.getItem(STATS_KEY) || '{}');
      return { solved: s.solved || 0, bestStage: s.bestStage || 0, bestScore: s.bestScore || 0 };
    } catch (_) { return { solved: 0, bestStage: 0, bestScore: 0 }; }
  }
  function saveStats(st) { try { localStorage.setItem(STATS_KEY, JSON.stringify(st)); } catch (_) {} }

  const state = {
    mode: 'endless',     // 'endless' | 'time' | 'ai_race'
    diff: 'medium',      // 'easy' | 'medium' | 'hard' | 'master' | 'extreme'
    theme: 'cyber',      // 'cyber' | 'temple' | 'frost'
    torchMode: false,
    autoSlide: true,
    zoomMode: false,     // false = full map fit, true = close-up smooth follow camera!

    stage: 1,
    totalScore: 0,
    seed: (Date.now() & 0xFFFFFF) ^ 0x5A17,
    maze: null,
    visitedCells: null,  // Uint8Array marking visited cells (for breadcrumbs & Torch memory!)
    hintPath: [],
    hintTimer: 0,

    // Player discrete cell + smooth gliding visual coordinates + slide queue
    pr: 0, pc: 0,
    visX: 0, visY: 0,
    moveQueue: [],
    moveCooldown: 0,
    steps: 0,
    hasKey: true,
    crystalsGot: 0,

    // Timing & round state
    elapsed: 0,
    timeLeft: 65,
    paused: true,
    stageOver: false,
    wonStage: true,

    aiRunner: new MazeRunnerAI('tactical'),
    camX: 0, camY: 0,
    sparks: [],
    toastTimer: null,
    stats: loadStats()
  };

  function getDiffCfg() { return DIFFS[state.diff] || DIFFS.medium; }
  function getTheme() { return THEMES[state.theme] || THEMES.cyber; }

  function fmtTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = (s / 60) | 0;
    const rem = String(s % 60).padStart(2, '0');
    return `${m}:${rem}`;
  }

  function showToast(msg, kind = '', ms = 1450) {
    dom.stageToast.textContent = msg;
    dom.stageToast.className = 'stage-toast show' + (kind ? ' ' + kind : '');
    if (state.toastTimer) clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => dom.stageToast.classList.remove('show'), ms);
  }

  function spawnSparks(gridC, gridR, color, count = 12) {
    for (let i = 0; i < count; i++) {
      if (state.sparks.length >= 32) state.sparks.shift();
      const a = Math.random() * Math.PI * 2;
      const spd = 0.8 + Math.random() * 2.4;
      state.sparks.push({ x: gridC + 0.5, y: gridR + 0.5, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, col: color, age: 0, maxAge: 0.36 });
    }
  }

  // --------------------------------------------------------------------------
  // 8. CANVAS & OFFSCREEN 2.5D EXTRUDED MAZE STATIC CACHE (60/120 FPS LOCKED!)
  // --------------------------------------------------------------------------
  let CW = 360, CH = 440, DPR = 1;
  let staticDirty = true;
  const staticCanvas = document.createElement('canvas');
  const sctx = staticCanvas.getContext('2d');
  // Cell pixel size in staticCanvas world units
  const WORLD = { cellPx: 28, wallTh: 5, extrude: 6, pad: 14, width: 400, height: 400 };

  function resizeCanvas() {
    const rect = dom.mazeStage.getBoundingClientRect();
    CW = Math.max(240, rect.width);
    CH = Math.max(240, rect.height);
    DPR = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(CW * DPR);
    canvas.height = Math.round(CH * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    staticDirty = true;
  }
  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();

  function rebuildStaticMaze() {
    staticDirty = false;
    const m = state.maze;
    if (!m) return;
    const th = getTheme();

    // Choose crisp offscreen cell resolution based on maze size (keeps crisp walls & light memory!)
    const baseCell = m.cols <= 17 ? 32 : (m.cols <= 25 ? 26 : 22);
    const pad = Math.round(baseCell * 0.55);
    WORLD.cellPx = baseCell;
    WORLD.wallTh = Math.max(4, Math.round(baseCell * 0.21));
    WORLD.extrude = Math.max(4, Math.round(baseCell * 0.24));
    WORLD.pad = pad;
    WORLD.width = m.cols * baseCell + pad * 2;
    WORLD.height = m.rows * baseCell + pad * 2 + WORLD.extrude;

    staticCanvas.width = WORLD.width;
    staticCanvas.height = WORLD.height;
    const c = sctx;
    c.clearRect(0, 0, WORLD.width, WORLD.height);

    // 1. Stone/Neon Checkered Floor Tiles
    for (let r = 0; r < m.rows; r++) {
      for (let col = 0; col < m.cols; col++) {
        const x = pad + col * baseCell;
        const y = pad + r * baseCell;
        c.fillStyle = ((r + col) & 1) === 0 ? th.floorA : th.floorB;
        c.fillRect(x, y, baseCell, baseCell);
      }
    }

    // 2. Collect horizontal & vertical wall segments to batch into 3 ultra-fast 2.5D passes:
    //    Pass A: Cast Drop Shadows on Floor
    //    Pass B: Vertical 3D Extruded Front Faces
    //    Pass C: Top Bevel Caps + Glowing Neon/Gold Rim!
    const segs = [];
    const halfT = WORLD.wallTh * 0.5;
    for (let r = 0; r < m.rows; r++) {
      for (let col = 0; col < m.cols; col++) {
        const w = m.grid[r * m.cols + col];
        const x = pad + col * baseCell;
        const y = pad + r * baseCell;
        if (w & 1) segs.push([x - halfT, y - halfT, baseCell + WORLD.wallTh, WORLD.wallTh]);
        if (w & 8) segs.push([x - halfT, y - halfT, WORLD.wallTh, baseCell + WORLD.wallTh]);
        if (r === m.rows - 1 && (w & 4)) segs.push([x - halfT, y + baseCell - halfT, baseCell + WORLD.wallTh, WORLD.wallTh]);
        if (col === m.cols - 1 && (w & 2)) segs.push([x + baseCell - halfT, y - halfT, WORLD.wallTh, baseCell + WORLD.wallTh]);
      }
    }

    const ext = WORLD.extrude;
    // Pass A: Soft Offset Ground Shadows
    c.fillStyle = th.wallShadow;
    for (let i = 0; i < segs.length; i++) {
      const s = segs[i];
      c.fillRect(s[0] + 3, s[1] + ext + 3, s[2], s[3]);
    }
    // Pass B: 3D Vertical Extruded Wall Fronts
    c.fillStyle = th.wallSide;
    for (let i = 0; i < segs.length; i++) {
      const s = segs[i];
      c.fillRect(s[0], s[1] + ext, s[2], s[3]);
    }
    // Pass C: Top Wall Caps
    c.fillStyle = th.wallTop;
    for (let i = 0; i < segs.length; i++) {
      const s = segs[i];
      c.fillRect(s[0], s[1], s[2], s[3]);
    }
    // Crisp top neon/gold trim highlight along upper edges
    c.fillStyle = th.wallEdge;
    c.globalAlpha = 0.52;
    for (let i = 0; i < segs.length; i++) {
      const s = segs[i];
      c.fillRect(s[0], s[1], s[2], Math.max(1, Math.min(2, s[3])));
    }
    c.globalAlpha = 1;
  }

  // --------------------------------------------------------------------------
  // 9. LEVEL LIFECYCLE, MOVEMENT, SMART CORRIDOR GLIDE & VICTORY
  // --------------------------------------------------------------------------
  function loadStage(stageNum, freshSeed = true) {
    const cfg = getDiffCfg();
    state.stage = stageNum;
    if (freshSeed) {
      state.seed = ((state.seed * 1664525 + 1013904223) >>> 0) ^ (Date.now() & 0xFFFF);
    }
    state.maze = generateProceduralMaze(cfg, state.seed);
    state.visitedCells = new Uint8Array(state.maze.cols * state.maze.rows);
    state.visitedCells[0] = 1;

    state.pr = 0; state.pc = 0;
    state.visX = 0; state.visY = 0;
    state.moveQueue = [];
    state.moveCooldown = 0;
    state.steps = 0;
    state.hasKey = !state.maze.key;
    state.crystalsGot = 0;
    state.hintPath = [];
    state.hintTimer = 0;
    state.sparks = [];

    state.elapsed = 0;
    if (state.mode === 'time') {
      if (stageNum === 1) state.timeLeft = cfg.timeLimit;
      else state.timeLeft = Math.min(180, state.timeLeft + Math.round(cfg.timeLimit * 0.55));
    }
    state.stageOver = false;
    state.wonStage = true;
    state.zoomMode = cfg.defaultZoom;

    state.aiRunner = new MazeRunnerAI(cfg.aiTier);
    state.aiRunner.reset(!!state.maze.key);

    staticDirty = true;
    rebuildStaticMaze();
    state.camX = WORLD.pad + 0.5 * WORLD.cellPx;
    state.camY = WORLD.pad + 0.5 * WORLD.cellPx;

    dom.endModal.classList.add('hidden');
    syncUI();
  }

  function startNewSession() {
    state.totalScore = 0;
    state.paused = false;
    loadStage(1, true);
    showToast(state.maze.key ? 'אסוף את מפתח הזהב ופתח את הפורטל!' : 'נווט אל הפורטל הזוהר!', 'gold', 1550);
  }

  function countOpenExits(r, c) {
    const w = state.maze.grid[r * state.maze.cols + c];
    let n = 0;
    for (let i = 0; i < 4; i++) if (!(w & DIR[i].bit)) n++;
    return n;
  }

  // Enqueue a move (with Smart Auto-Corridor Gliding so swiping glides cleanly to the next junction!)
  function queueDirection(dirIdx) {
    if (state.paused || state.stageOver || !state.maze) return;
    sound.unlock();
    const d = DIR[dirIdx];
    const m = state.maze;

    // Start from the end of any short current queue or current player cell
    state.moveQueue.length = 0;
    let r = state.pr, c = state.pc;
    const firstW = m.grid[r * m.cols + c];
    if (firstW & d.bit) {
      sound.playBump();
      return;
    }

    // Step 1
    r += d.dr; c += d.dc;
    state.moveQueue.push({ r, c });

    // If Auto-Slide is enabled, continue smoothly along straight or forced 1-way corridors until a fork, wall, key, crystal or exit!
    if (state.autoSlide) {
      let curDir = d;
      for (let guard = 0; guard < 18; guard++) {
        // Stop on Exit, Key, or uncollected Crystal so player feels each pickup!
        if (r === m.exit.r && c === m.exit.c) break;
        if (m.key && !m.key.collected && r === m.key.r && c === m.key.c) break;
        if (m.crystals.some(cr => !cr.collected && cr.r === r && cr.c === c)) break;

        const w = m.grid[r * m.cols + c];
        // Find all forward/side openings excluding turning 180° back
        const forwardOpts = [];
        for (let i = 0; i < 4; i++) {
          const cand = DIR[i];
          if (cand.bit === curDir.opp) continue;
          if (!(w & cand.bit)) forwardOpts.push(cand);
        }
        // Stop at dead-end (0) or junction/fork (2+)!
        if (forwardOpts.length !== 1) break;
        // Keep gliding along straight corridor (or single-turn elbow up to 1 step!)
        const nextD = forwardOpts[0];
        if (nextD.bit !== curDir.bit) {
          // Stop cleanly at corners if it's a sharp turn so player retains total crisp control!
          break;
        }
        r += nextD.dr; c += nextD.dc;
        state.moveQueue.push({ r, c });
        curDir = nextD;
      }
    }
  }

  function applyStepToCell(nr, nc) {
    const m = state.maze;
    state.pr = nr; state.pc = nc;
    state.steps++;
    state.visitedCells[nr * m.cols + nc] = 1;
    sound.playStep();

    // Check Crystal Pickup
    for (const cr of m.crystals) {
      if (!cr.collected && cr.r === nr && cr.c === nc) {
        cr.collected = true;
        state.crystalsGot++;
        state.totalScore += Math.round(50 * getDiffCfg().scoreMult);
        if (state.mode === 'time') state.timeLeft += 4;
        spawnSparks(nc, nr, '#34d399', 14);
        sound.playCrystal();
        showToast(state.mode === 'time' ? '+4 שניות • גביש אנרגיה!' : '+50 גביש אנרגיה!', 'gold', 950);
      }
    }

    // Check Golden Key Pickup
    if (m.key && !m.key.collected && nr === m.key.r && nc === m.key.c) {
      m.key.collected = true;
      state.hasKey = true;
      state.totalScore += Math.round(120 * getDiffCfg().scoreMult);
      spawnSparks(nc, nr, '#f0ca72', 18);
      sound.playKey();
      showToast('המפתח בידיך! הפורטל נפתח!', 'gold', 1400);
    }

    // Check Portal Arrival!
    if (nr === m.exit.r && nc === m.exit.c) {
      if (state.hasKey) {
        finishStage(true);
        return;
      } else {
        showToast('הפורטל נעול — אסוף קודם את מפתח הזהב!', 'warn', 1450);
        sound.playBump();
      }
    }
    syncUI();
  }

  function triggerHint() {
    if (state.paused || state.stageOver || !state.maze) return;
    sound.unlock();
    const m = state.maze;
    const goal = (!state.hasKey && m.key) ? m.key : m.exit;
    const bfs = bfsDistances(m.grid, m.cols, m.rows, state.pr, state.pc);
    const full = reconstructPath(bfs.parent, m.cols, goal.r * m.cols + goal.c);
    // Show next 10 steps along the optimal route!
    state.hintPath = full.slice(0, Math.min(full.length, 12));
    state.hintTimer = 4.2;
    sound.playStep();
    showToast(!state.hasKey && m.key ? 'מצפן מכוון למפתח הזהב!' : 'מצפן מכוון אל הפורטל!', 'gold', 1100);
  }

  function finishStage(won, reason = '') {
    state.stageOver = true;
    state.wonStage = won;
    state.moveQueue = [];
    const cfg = getDiffCfg();
    const m = state.maze;

    let stagePts = 0;
    let stars = 0;
    if (won) {
      const effRatio = m.optimalSteps / Math.max(1, state.steps);
      stars = effRatio >= 0.78 ? 3 : (effRatio >= 0.52 ? 2 : 1);
      stagePts = Math.round((200 + stars * 85 + state.crystalsGot * 40 + (state.torchMode ? 120 : 0)) * cfg.scoreMult);
      state.totalScore += stagePts;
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
      spawnSparks(m.exit.c, m.exit.r, '#38e8ff', 24);
    } else {
      sound.playFail();
    }

    // Update End Modal UI
    const svgs = dom.starsRow.querySelectorAll('.star-svg');
    svgs.forEach((el, idx) => el.classList.toggle('lit', idx < stars));
    dom.endTitle.textContent = won ? `שלב #${state.stage} הושלם!` : (reason || 'הזמן נגמר!');
    dom.endSub.textContent = won
      ? (stars === 3 ? 'ניווט מושלם! 3 כוכבים!' : `פתרת מבוך ${m.cols}×${m.rows} (${m.seedHex})`)
      : 'נסה שוב במבוך פרוצדורלי חדש!';
    dom.endTime.textContent = fmtTime(state.elapsed);
    dom.endSteps.textContent = state.steps;
    dom.endScore.textContent = won ? `+${stagePts}` : String(state.totalScore);
    dom.btnNextLbl.textContent = won ? `למבוך הבא (שלב ${state.stage + 1})` : 'נסה מבוך חדש';
    dom.endModal.classList.remove('hidden');
    syncStatsModal();
    syncUI();
  }

  function stepGame(dt) {
    // Sparks
    for (let i = state.sparks.length - 1; i >= 0; i--) {
      const sp = state.sparks[i];
      sp.age += dt;
      if (sp.age >= sp.maxAge) { state.sparks.splice(i, 1); continue; }
      sp.x += sp.vx * dt; sp.y += sp.vy * dt;
    }

    if (state.hintTimer > 0) {
      state.hintTimer -= dt;
      if (state.hintTimer <= 0) state.hintPath = [];
    }

    if (state.paused || state.stageOver || !state.maze) return;

    state.elapsed += dt;
    if (state.mode === 'time') {
      state.timeLeft -= dt;
      if (state.timeLeft <= 0) {
        state.timeLeft = 0;
        finishStage(false, 'הזמן אזל!');
        return;
      }
    }

    // Smooth queued corridor glide!
    if (state.moveCooldown > 0) state.moveCooldown -= dt;
    if (state.moveQueue.length > 0 && state.moveCooldown <= 0) {
      const next = state.moveQueue.shift();
      state.moveCooldown = state.moveQueue.length > 0 ? 0.058 : 0.075;
      applyStepToCell(next.r, next.c);
    }

    // Smooth visual orb interpolation
    const orbSmooth = 1 - Math.exp(-dt * 24);
    state.visX += (state.pc - state.visX) * orbSmooth;
    state.visY += (state.pr - state.visY) * orbSmooth;

    // Step AI Runner in Vs AI Race mode!
    if (state.mode === 'ai_race') {
      const aiWon = state.aiRunner.step(dt, state.maze);
      if (aiWon) {
        finishStage(false, `${state.aiRunner.name} הגיע לפורטל לפניך!`);
      }
    }
  }

  // --------------------------------------------------------------------------
  // 10. UI TELEMETRY SYNC
  // --------------------------------------------------------------------------
  function syncStatsModal() {
    dom.statSolved.textContent = state.stats.solved;
    dom.statBestStage.textContent = state.stats.bestStage;
    dom.statBestScore.textContent = state.stats.bestScore;
  }

  let lastHudSec = -1;
  function syncTimerLight() {
    const val = state.mode === 'time' ? Math.ceil(state.timeLeft) : Math.floor(state.elapsed);
    if (val === lastHudSec) return;
    lastHudSec = val;
    dom.timerVal.textContent = fmtTime(val);
    dom.timerVal.classList.toggle('warn', state.mode === 'time' && val <= 10);
  }

  function syncUI() {
    const cfg = getDiffCfg();
    const th = getTheme();
    const m = state.maze;
    const modeTxt = state.mode === 'endless' ? 'אינסופי' : (state.mode === 'time' ? 'נגד השעון' : `מרוץ מול ${state.aiRunner.name}`);

    dom.topSub.textContent = `${modeTxt} • ${cfg.name} (${cfg.cols}×${cfg.rows}) • ${th.name}`;
    dom.btnZoom.textContent = state.zoomMode ? 'מפה' : 'תקריב';
    dom.btnZoom.classList.toggle('active', state.zoomMode);

    dom.stageVal.textContent = `#${state.stage}`;
    dom.gridSizeSub.textContent = `מבוך ${cfg.cols}×${cfg.rows}`;
    dom.timerLbl.textContent = state.mode === 'time' ? 'זמן נותר' : 'זמן';
    dom.scoreSub.textContent = `ניקוד: ${state.totalScore}`;
    dom.stepsVal.textContent = state.steps;
    dom.parSub.textContent = m ? `יעד: ${m.optimalSteps}` : 'יעד: --';

    if (m) {
      dom.seedChip.textContent = m.seedHex;
      dom.gemTxt.textContent = `${state.crystalsGot} / ${m.crystals.length}`;
      if (state.hasKey) {
        dom.keyChip.className = 'badge-chip key-open';
        dom.keyTxt.textContent = 'הפורטל פתוח';
      } else {
        dom.keyChip.className = 'badge-chip key-locked';
        dom.keyTxt.textContent = 'מצא את המפתח';
      }
    }

    dom.btnTorch.classList.toggle('active', state.torchMode);
    dom.btnAutoSlide.classList.toggle('active', state.autoSlide);
    dom.btnModalTorch.textContent = state.torchMode ? 'פעיל' : 'כבוי';
    dom.btnModalTorch.classList.toggle('active', state.torchMode);

    lastHudSec = -1;
    syncTimerLight();
  }

  // --------------------------------------------------------------------------
  // 11. 2.5D EXTRUDED LABYRINTH + TORCHLIGHT RENDER LOOP (60/120 FPS)
  // --------------------------------------------------------------------------
  function renderMaze(dt, elapsedSec) {
    if (!state.maze) return;
    if (staticDirty) rebuildStaticMaze();

    const m = state.maze;
    const th = getTheme();
    const cs = WORLD.cellPx;
    const pad = WORLD.pad;

    ctx.fillStyle = th.bg;
    ctx.fillRect(0, 0, CW, CH);

    // Compute camera scale & offset (Overview fit vs Smooth Follow-Cam Zoom!)
    const fitScale = Math.min((CW - 14) / WORLD.width, (CH - 14) / WORLD.height);
    const zoomTargetCellPx = Math.min(CW, CH) / 11.5; // Show ~11x11 crisp extruded corridors around player!
    const activeScale = state.zoomMode ? Math.max(fitScale, zoomTargetCellPx / cs) : fitScale;

    const pWorldX = pad + (state.visX + 0.5) * cs;
    const pWorldY = pad + (state.visY + 0.5) * cs;

    if (state.zoomMode) {
      const camSmooth = 1 - Math.exp(-dt * 9.5);
      state.camX += (pWorldX - state.camX) * camSmooth;
      state.camY += (pWorldY - state.camY) * camSmooth;
    } else {
      state.camX = WORLD.width * 0.5;
      state.camY = WORLD.height * 0.5;
    }

    // Clamp camera inside world bounds when zoomed in!
    const halfViewW = (CW * 0.5) / activeScale;
    const halfViewH = (CH * 0.5) / activeScale;
    let cxCam = state.camX, cyCam = state.camY;
    if (WORLD.width * activeScale > CW) {
      cxCam = clamp(cxCam, halfViewW, WORLD.width - halfViewW);
    } else {
      cxCam = WORLD.width * 0.5;
    }
    if (WORLD.height * activeScale > CH) {
      cyCam = clamp(cyCam, halfViewH, WORLD.height - halfViewH);
    } else {
      cyCam = WORLD.height * 0.5;
    }

    ctx.save();
    ctx.translate(CW * 0.5, CH * 0.5);
    ctx.scale(activeScale, activeScale);
    ctx.translate(-cxCam, -cyCam);

    // 1. Single GPU Blit of Cached 2.5D Extruded Walls & Checkered Floor!
    ctx.drawImage(staticCanvas, 0, 0);

    // 2. Subtle Glowing Visited Breadcrumbs (helps orient effortlessly in huge 39x39 mazes!)
    ctx.fillStyle = th.crumbCol;
    const dotR = Math.max(2.0, cs * 0.13);
    for (let r = 0; r < m.rows; r++) {
      for (let c = 0; c < m.cols; c++) {
        if (state.visitedCells[r * m.cols + c]) {
          ctx.beginPath();
          ctx.arc(pad + (c + 0.5) * cs, pad + (r + 0.5) * cs, dotR, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // 3. Animated Golden Compass Hint Path
    if (state.hintPath.length > 1) {
      ctx.save();
      ctx.strokeStyle = th.hintCol;
      ctx.lineWidth = Math.max(2.4, cs * 0.14);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.setLineDash([cs * 0.28, cs * 0.24]);
      ctx.lineDashOffset = -elapsedSec * cs * 1.4;
      ctx.beginPath();
      for (let i = 0; i < state.hintPath.length; i++) {
        const pt = state.hintPath[i];
        const hx = pad + (pt.c + 0.5) * cs, hy = pad + (pt.r + 0.5) * cs;
        if (i === 0) ctx.moveTo(hx, hy); else ctx.lineTo(hx, hy);
      }
      ctx.stroke();
      ctx.restore();
    }

    // 4. Bobbing Energy Crystals & Golden Key
    const bob = Math.sin(elapsedSec * 4.2) * cs * 0.08;
    if (spriteReady('crystal_gem')) {
      const gSz = cs * 0.76;
      for (const cr of m.crystals) {
        if (cr.collected) continue;
        ctx.drawImage(SPRITES.crystal_gem, pad + (cr.c + 0.5) * cs - gSz * 0.5, pad + (cr.r + 0.5) * cs - gSz * 0.5 + bob, gSz, gSz);
      }
    }
    if (m.key && !m.key.collected && spriteReady('key_gold')) {
      const kSz = cs * 0.88;
      ctx.drawImage(SPRITES.key_gold, pad + (m.key.c + 0.5) * cs - kSz * 0.5, pad + (m.key.r + 0.5) * cs - kSz * 0.5 - bob, kSz, kSz);
    }

    // 5. Rotating Dimensional Exit Portal Vortex (Crimson Locked -> Emerald/Cyan Open!)
    const portKey = state.hasKey ? 'portal_open' : 'portal_locked';
    if (spriteReady(portKey)) {
      const pSz = cs * 1.12;
      const ex = pad + (m.exit.c + 0.5) * cs;
      const ey = pad + (m.exit.r + 0.5) * cs;
      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate(elapsedSec * (state.hasKey ? 1.8 : 0.6));
      ctx.drawImage(SPRITES[portKey], -pSz * 0.5, -pSz * 0.5, pSz, pSz);
      ctx.restore();
    }

    // 6. AI Rival Runner Orb (in Vs AI Race mode!)
    if (state.mode === 'ai_race' && spriteReady('orb_ai')) {
      const aSz = cs * 0.92;
      ctx.drawImage(
        SPRITES.orb_ai,
        pad + (state.aiRunner.visX + 0.5) * cs - aSz * 0.5,
        pad + (state.aiRunner.visY + 0.5) * cs - aSz * 0.5,
        aSz, aSz
      );
    }

    // 7. Player 3D Raytraced Energy Orb
    if (spriteReady(th.orbKey)) {
      const oSz = cs * 0.96;
      ctx.drawImage(SPRITES[th.orbKey], pWorldX - oSz * 0.5, pWorldY - oSz * 0.5, oSz, oSz);
    }

    // 8. Impact / Pickup Sparks
    for (const sp of state.sparks) {
      const a = 1 - sp.age / sp.maxAge;
      ctx.fillStyle = sp.col;
      ctx.globalAlpha = a;
      ctx.beginPath();
      ctx.arc(pad + sp.x * cs, pad + sp.y * cs, Math.max(1.5, cs * 0.10 * a), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.restore();

    // 9. Atmospheric Torchlight / Fog-of-War Overlay (Screen-Space Radial Mask — Ultra-Fast!)
    if (state.torchMode) {
      const pScrX = CW * 0.5 + (pWorldX - cxCam) * activeScale;
      const pScrY = CH * 0.5 + (pWorldY - cyCam) * activeScale;
      const torchR = Math.max(68, cs * activeScale * 4.4);
      const fg = ctx.createRadialGradient(pScrX, pScrY, torchR * 0.24, pScrX, pScrY, torchR);
      fg.addColorStop(0, 'rgba(4, 7, 15, 0)');
      fg.addColorStop(0.62, 'rgba(4, 7, 15, 0.58)');
      fg.addColorStop(1, 'rgba(4, 7, 15, 0.96)');
      ctx.fillStyle = fg;
      ctx.fillRect(0, 0, CW, CH);
    }
  }

  // --------------------------------------------------------------------------
  // 12. SWIPE, D-PAD, KEYBOARD & MODAL CONTROLS
  // --------------------------------------------------------------------------
  let swipePtrId = null, swipeStartX = 0, swipeStartY = 0, swipeHandled = false;

  canvas.addEventListener('pointerdown', (e) => {
    sound.unlock();
    if (state.paused || state.stageOver) return;
    canvas.setPointerCapture(e.pointerId);
    swipePtrId = e.pointerId;
    swipeStartX = e.clientX;
    swipeStartY = e.clientY;
    swipeHandled = false;
  });

  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId !== swipePtrId || swipeHandled) return;
    const dx = e.clientX - swipeStartX;
    const dy = e.clientY - swipeStartY;
    if (Math.hypot(dx, dy) < 22) return;
    swipeHandled = true;
    if (Math.abs(dx) > Math.abs(dy)) {
      queueDirection(dx > 0 ? 1 : 3); // E or W
    } else {
      queueDirection(dy > 0 ? 2 : 0); // S or N
    }
    // Allow chained continuous swiping without lifting finger!
    swipeStartX = e.clientX;
    swipeStartY = e.clientY;
    swipeHandled = false;
  });

  function clearSwipe(e) {
    if (e.pointerId === swipePtrId) swipePtrId = null;
  }
  canvas.addEventListener('pointerup', clearSwipe);
  canvas.addEventListener('pointercancel', clearSwipe);

  function bindDirBtn(el, dirIdx) {
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      el.classList.add('pressed');
      queueDirection(dirIdx);
    });
    const rel = () => el.classList.remove('pressed');
    el.addEventListener('pointerup', rel);
    el.addEventListener('pointercancel', rel);
    el.addEventListener('pointerleave', rel);
  }
  bindDirBtn(dom.btnUp,    0);
  bindDirBtn(dom.btnRight, 1);
  bindDirBtn(dom.btnDown,  2);
  bindDirBtn(dom.btnLeft,  3);

  window.addEventListener('keydown', (e) => {
    if (state.paused || state.stageOver) return;
    if (e.key === 'ArrowUp'    || e.key === 'w' || e.key === 'W') { e.preventDefault(); queueDirection(0); }
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { e.preventDefault(); queueDirection(1); }
    if (e.key === 'ArrowDown'  || e.key === 's' || e.key === 'S') { e.preventDefault(); queueDirection(2); }
    if (e.key === 'ArrowLeft'  || e.key === 'a' || e.key === 'A') { e.preventDefault(); queueDirection(3); }
    if (e.key === 'h' || e.key === 'H') triggerHint();
  });

  // Top Bar & Dock Buttons
  dom.btnZoom.addEventListener('click', () => {
    sound.playStep();
    state.zoomMode = !state.zoomMode;
    syncUI();
  });

  dom.btnTheme.addEventListener('click', () => {
    sound.playStep();
    state.theme = THEME_KEYS[(THEME_KEYS.indexOf(state.theme) + 1) % THEME_KEYS.length];
    staticDirty = true;
    syncModalChoices();
    syncUI();
    showToast(`עיצוב: ${getTheme().name}`, '', 950);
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

  dom.btnHint.addEventListener('click', triggerHint);
  dom.btnTorch.addEventListener('click', () => {
    sound.playStep();
    state.torchMode = !state.torchMode;
    syncUI();
    showToast(state.torchMode ? 'פנס חושך מופעל!' : 'תאורה מלאה', '', 950);
  });
  dom.btnAutoSlide.addEventListener('click', () => {
    sound.playStep();
    state.autoSlide = !state.autoSlide;
    syncUI();
    showToast(state.autoSlide ? 'גלישה אוטומטית לצומת' : 'צעד אחר צעד', '', 950);
  });
  dom.btnNewMaze.addEventListener('click', () => {
    sound.unlock();
    loadStage(state.stage, true);
    showToast(`מבוך פרוצדורלי חדש ${state.maze.seedHex}`, '', 1050);
  });

  // Setup Modal Choices
  let pendingMode = state.mode, pendingDiff = state.diff, pendingTheme = state.theme;
  function syncModalChoices() {
    pendingMode = state.mode; pendingDiff = state.diff; pendingTheme = state.theme;
    dom.modeChoices.querySelectorAll('.choice-card').forEach(b => b.classList.toggle('selected', b.dataset.mode === pendingMode));
    dom.diffChoices.querySelectorAll('.choice-card').forEach(b => b.classList.toggle('selected', b.dataset.diff === pendingDiff));
    dom.themeChoices.querySelectorAll('.choice-card').forEach(b => b.classList.toggle('selected', b.dataset.theme === pendingTheme));
    dom.btnModalTorch.textContent = state.torchMode ? 'פעיל' : 'כבוי';
    dom.btnModalTorch.classList.toggle('active', state.torchMode);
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
  dom.btnModalTorch.addEventListener('click', () => {
    state.torchMode = !state.torchMode;
    syncModalChoices();
    syncUI();
  });

  dom.btnPlayNow.addEventListener('click', () => {
    sound.unlock();
    state.mode = pendingMode; state.diff = pendingDiff; state.theme = pendingTheme;
    staticDirty = true;
    dom.setupModal.classList.add('hidden');
    startNewSession();
  });

  dom.btnNextStage.addEventListener('click', () => {
    sound.unlock();
    if (state.wonStage) {
      loadStage(state.stage + 1, true);
    } else {
      startNewSession();
    }
  });
  dom.btnEndMenu.addEventListener('click', () => {
    dom.endModal.classList.add('hidden');
    syncStatsModal(); syncModalChoices();
    dom.setupModal.classList.remove('hidden');
  });

  // --------------------------------------------------------------------------
  // 13. BOOT & 60/120 FPS LOOP
  // --------------------------------------------------------------------------
  syncStatsModal();
  syncModalChoices();
  loadStage(1, true);
  state.paused = true;

  let lastTs = performance.now();
  const bootTs = lastTs;
  function loop(ts) {
    const dt = Math.min(0.04, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    stepGame(dt);
    syncTimerLight();
    renderMaze(dt, (ts - bootTs) / 1000);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
