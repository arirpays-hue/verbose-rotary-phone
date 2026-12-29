/* ============================================================================
 * Royal Mancala 3D — Photorealistic 3D Sprite Tabletop + 4 Dedicated AI Engines
 * Streamed External Real Audio (sounds.json) + Offline Support + Chess-Style UI
 * ============================================================================ */
(() => {
  'use strict';

  // --------------------------------------------------------------------------
  // 1. CONSTANTS, BOARD TOPOLOGY & WOOD THEMES
  //    P1 (Player / Bottom Store): pits 0..5 (Right column top->bottom), Store 6 (Bottom)
  //    P2 (AI / Top Store):        pits 7..12 (Left column bottom->top), Store 13 (Top)
  //    Opposite pit of i (0..5) is (12 - i) — directly across in the exact same row!
  // --------------------------------------------------------------------------
  const P1 = 0, P2 = 1;
  const P1_STORE = 6, P2_STORE = 13;

  const THEMES = {
    walnut: {
      name: 'אגוז מלכותי',
      woodKey: 'wood_walnut',
      baseTop: '#764522',
      baseMid: '#583015',
      baseSkirt: '#361b0a',
      goldRim: '#e5be72',
      glowTint: 'rgba(229, 190, 114, 0.14)',
      seamCol: 'rgba(28, 13, 5, 0.65)'
    },
    ebony: {
      name: 'אבוני וזהב',
      woodKey: 'wood_ebony',
      baseTop: '#262b38',
      baseMid: '#181c26',
      baseSkirt: '#0e1118',
      goldRim: '#f0ca7d',
      glowTint: 'rgba(56, 189, 248, 0.13)',
      seamCol: 'rgba(5, 7, 12, 0.78)'
    },
    oak: {
      name: 'אלון טבעי',
      woodKey: 'wood_oak',
      baseTop: '#a67440',
      baseMid: '#85572b',
      baseSkirt: '#5a3819',
      goldRim: '#f5d68c',
      glowTint: 'rgba(251, 191, 36, 0.13)',
      seamCol: 'rgba(52, 28, 10, 0.55)'
    }
  };
  const THEME_KEYS = ['walnut', 'ebony', 'oak'];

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
    topPlayerName: document.getElementById('topPlayerName'),
    topEloBadge: document.getElementById('topEloBadge'),
    topPlayerStatus: document.getElementById('topPlayerStatus'),
    topDelta: document.getElementById('topDelta'),
    topScore: document.getElementById('topScore'),
    botPlayerCard: document.getElementById('botPlayerCard'),
    botPlayerName: document.getElementById('botPlayerName'),
    botTurnBadge: document.getElementById('botTurnBadge'),
    botPlayerStatus: document.getElementById('botPlayerStatus'),
    botDelta: document.getElementById('botDelta'),
    botScore: document.getElementById('botScore'),
    evalP1Fill: document.getElementById('evalP1Fill'),
    evalLabel: document.getElementById('evalLabel'),
    historyRibbon: document.getElementById('historyRibbon'),
    btnUndo: document.getElementById('btnUndo'),
    btnHint: document.getElementById('btnHint'),
    btnCountsToggle: document.getElementById('btnCountsToggle'),
    btnRestart: document.getElementById('btnRestart'),
    setupModal: document.getElementById('setupModal'),
    btnCloseSetup: document.getElementById('btnCloseSetup'),
    modeChoices: document.getElementById('modeChoices'),
    aiConfigWrap: document.getElementById('aiConfigWrap'),
    diffChoices: document.getElementById('diffChoices'),
    seedsChoices: document.getElementById('seedsChoices'),
    btnToggleAvalanche: document.getElementById('btnToggleAvalanche'),
    themeChoices: document.getElementById('themeChoices'),
    statWins: document.getElementById('statWins'),
    statStreak: document.getElementById('statStreak'),
    statBestStore: document.getElementById('statBestStore'),
    btnPlayNow: document.getElementById('btnPlayNow'),
    endModal: document.getElementById('endModal'),
    endCrown: document.getElementById('endCrown'),
    endTitle: document.getElementById('endTitle'),
    endSub: document.getElementById('endSub'),
    endP1Num: document.getElementById('endP1Num'),
    endP2Num: document.getElementById('endP2Num'),
    endP1Lbl: document.getElementById('endP1Lbl'),
    endP2Lbl: document.getElementById('endP2Lbl'),
    endExtraTurns: document.getElementById('endExtraTurns'),
    endCaptured: document.getElementById('endCaptured'),
    endMoves: document.getElementById('endMoves'),
    btnRematch: document.getElementById('btnRematch'),
    btnEndMenu: document.getElementById('btnEndMenu')
  };

  // --------------------------------------------------------------------------
  // 3. 3D SPRITE LOADER (6 Glass Gemstones + Carved Bowls + Hinges + 3 Woods)
  // --------------------------------------------------------------------------
  const SPRITES = {};
  const SPRITE_LIST = [
    ['pit_bowl', 'sprites/pit_bowl_3d.png'],
    ['store_bowl', 'sprites/store_bowl_3d.png'],
    ['hinge', 'sprites/hinge_brass.png'],
    ['wood_walnut', 'sprites/wood_walnut.png'],
    ['wood_ebony', 'sprites/wood_ebony.png'],
    ['wood_oak', 'sprites/wood_oak.png']
  ];
  for (let i = 0; i < 6; i++) {
    SPRITE_LIST.push(['gem_' + i, 'sprites/gem_' + i + '.png']);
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
          a.volume = Math.min(1, Math.max(0.05, vol * 0.80));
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
    playPickup(pan = 0) {
      if (this.muted) return;
      this.unlock();
      this.vibrate(12);
      if (this.playSample('pickup', 0.72, 1.08, pan)) return;
      this.playTone(340, 210, 0.06, 0.22);
    }
    playSowDrop(pan = 0, stepIdx = 0, isStore = false) {
      if (this.muted) return;
      this.unlock();
      const rate = 0.94 + Math.min(0.45, stepIdx * 0.045) + (Math.random() - 0.5) * 0.04;
      if (isStore) {
        this.vibrate(16);
        if (this.playSample('store', 0.95, 1.02 + Math.min(0.2, stepIdx * 0.02), pan)) return;
        this.playTone(540, 320, 0.09, 0.28);
        return;
      }
      if (this.playSample('sow', 0.76, rate, pan)) return;
      this.playTone(620 + stepIdx * 28, 360, 0.05, 0.16);
    }
    playCapture() {
      if (this.muted) return;
      this.unlock();
      this.vibrate(32);
      if (this.playSample('capture', 0.88, 1.05, 0)) return;
      this.playNotes([523.25, 659.25, 783.99, 1046.5], 0.16);
    }
    playExtraTurn() {
      if (this.muted) return;
      this.unlock();
      this.vibrate(24);
      if (this.playSample('extra_turn', 0.88, 1.06, 0)) return;
      this.playNotes([659.25, 987.77], 0.16);
    }
    playUndo() {
      if (this.muted) return;
      this.unlock();
      if (this.playSample('undo', 0.72, 0.95, 0)) return;
      this.playNotes([420, 310], 0.12);
    }
    playGameEnd(won) {
      if (this.muted) return;
      this.unlock();
      this.vibrate(won ? 42 : 20);
      if (won) {
        this.playSample('capture', 0.90, 1.0, 0);
        setTimeout(() => this.playSample('cheer', 0.62, 1.0, 0), 260);
      } else {
        this.playNotes([392, 349.23, 293.66], 0.16);
      }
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
    playNotes(freqs, vol = 0.15) {
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      freqs.forEach((f, i) => {
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = 'triangle';
        const st = t + i * 0.075;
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
  // 5. PURE FAST MANCALA / KALAH ENGINE (Uint8Array[14] for Ultra-Fast Search)
  // --------------------------------------------------------------------------
  function ownRange(player) {
    return player === P1 ? [0, 5] : [7, 12];
  }
  function ownStore(player) {
    return player === P1 ? P1_STORE : P2_STORE;
  }
  function oppStore(player) {
    return player === P1 ? P2_STORE : P1_STORE;
  }
  function isOwnPit(idx, player) {
    return player === P1 ? (idx >= 0 && idx <= 5) : (idx >= 7 && idx <= 12);
  }
  function oppositePit(idx) {
    return 12 - idx;
  }
  function pitDisplayNum(idx) {
    return idx <= 5 ? (idx + 1) : (idx - 6);
  }

  function createInitialCounts(seedsPerPit) {
    const b = new Uint8Array(14);
    for (let i = 0; i <= 5; i++) b[i] = seedsPerPit;
    for (let i = 7; i <= 12; i++) b[i] = seedsPerPit;
    b[P1_STORE] = 0;
    b[P2_STORE] = 0;
    return b;
  }

  function getLegalPits(counts, player) {
    const [lo, hi] = ownRange(player);
    const out = [];
    for (let i = lo; i <= hi; i++) {
      if (counts[i] > 0) out.push(i);
    }
    return out;
  }

  function sideSum(counts, player) {
    const [lo, hi] = ownRange(player);
    let s = 0;
    for (let i = lo; i <= hi; i++) s += counts[i];
    return s;
  }

  /**
   * Simulates a full Mancala move (Classic Kalah or Avalanche mode).
   * Returns { nextCounts, nextTurn, extraTurn, captured, capturedFrom, capturedInto, gameOver, steps }
   */
  function simulateMove(counts, pitIdx, player, avalancheMode, recordSteps = false) {
    const b = new Uint8Array(counts);
    const myStore = ownStore(player);
    const enStore = oppStore(player);
    const steps = recordSteps ? [] : null;

    let curPit = pitIdx;
    let extraTurn = false;
    let captured = 0;
    let capturedFrom = -1;
    let safetyLoops = 0;

    while (safetyLoops < 40) {
      safetyLoops++;
      let hand = b[curPit];
      if (hand <= 0) break;
      b[curPit] = 0;
      const fromPit = curPit;

      let pos = curPit;
      while (hand > 0) {
        pos = (pos + 1) % 14;
        if (pos === enStore) continue;
        b[pos]++;
        hand--;
        if (recordSteps) steps.push({ type: 'sow', from: fromPit, to: pos });
      }

      // Landed in own Mancala store -> Extra Turn!
      if (pos === myStore) {
        extraTurn = true;
        break;
      }

      if (avalancheMode) {
        // Avalanche rule: if landing pit now has > 1 stone, pick all of them up & keep sowing!
        if (b[pos] > 1) {
          curPit = pos;
          continue;
        }
        break;
      } else {
        // Classic Kalah Capture: last stone landed in own previously-empty pit & opposite pit > 0!
        if (isOwnPit(pos, player) && b[pos] === 1) {
          const oppIdx = oppositePit(pos);
          if (b[oppIdx] > 0) {
            const takeOpp = b[oppIdx];
            captured = takeOpp + 1;
            capturedFrom = oppIdx;
            b[oppIdx] = 0;
            b[pos] = 0;
            b[myStore] += captured;
            if (recordSteps) {
              steps.push({ type: 'capture', fromA: pos, fromB: oppIdx, to: myStore, countA: 1, countB: takeOpp });
            }
          }
        }
        break;
      }
    }

    // Check if either player's 6 pits are completely empty -> sweep remaining stones to owner's store!
    const p1Rem = sideSum(b, P1);
    const p2Rem = sideSum(b, P2);
    let gameOver = false;
    if (p1Rem === 0 || p2Rem === 0) {
      gameOver = true;
      if (p1Rem > 0) {
        for (let i = 0; i <= 5; i++) {
          if (b[i] > 0) {
            if (recordSteps) steps.push({ type: 'sweep', from: i, to: P1_STORE, count: b[i] });
            b[P1_STORE] += b[i];
            b[i] = 0;
          }
        }
      }
      if (p2Rem > 0) {
        for (let i = 7; i <= 12; i++) {
          if (b[i] > 0) {
            if (recordSteps) steps.push({ type: 'sweep', from: i, to: P2_STORE, count: b[i] });
            b[P2_STORE] += b[i];
            b[i] = 0;
          }
        }
      }
    }

    const nextTurn = gameOver ? player : (extraTurn ? player : (1 - player));
    return { nextCounts: b, nextTurn, extraTurn, captured, capturedFrom, gameOver, steps };
  }

  // --------------------------------------------------------------------------
  // 6. FOUR SEPARATE DEDICATED AI ENGINES (Novice / Tactical / Master / Grandmaster)
  // --------------------------------------------------------------------------

  // ENGINE 1: NOVICE (ELO 850) — Casual Learner (occasionally spots free turn, mostly playful)
  class NoviceMancalaAI {
    constructor() {
      this.id = 'novice';
      this.name = 'AI מתחיל';
      this.elo = 'ELO 850';
      this.scoreMult = 1.0;
    }
    chooseMove(counts, player, avalanche) {
      const legal = getLegalPits(counts, player);
      if (legal.length === 0) return -1;
      if (legal.length === 1) return legal[0];
      // 38% chance to notice an immediate extra turn; otherwise picks randomly among non-empty pits
      if (Math.random() < 0.38) {
        for (const p of legal) {
          const sim = simulateMove(counts, p, player, avalanche, false);
          if (sim.extraTurn) return p;
        }
      }
      return legal[Math.floor(Math.random() * legal.length)];
    }
  }

  // ENGINE 2: TACTICAL (ELO 1450) — 2-Ply Extra-Turn & Capture Hunter
  class TacticalMancalaAI {
    constructor() {
      this.id = 'tactical';
      this.name = 'AI טקטיקן';
      this.elo = 'ELO 1450';
      this.scoreMult = 1.4;
    }
    chooseMove(counts, player, avalanche) {
      const legal = getLegalPits(counts, player);
      if (legal.length === 0) return -1;
      if (legal.length === 1) return legal[0];
      const mySt = ownStore(player), enSt = oppStore(player);
      const enemy = 1 - player;

      let bestPit = legal[0], bestScore = -1e9;
      for (const p of legal) {
        const sim = simulateMove(counts, p, player, avalanche, false);
        let sc = (sim.nextCounts[mySt] - sim.nextCounts[enSt]) * 12;
        if (sim.extraTurn) sc += 32;
        if (sim.captured > 0) sc += sim.captured * 9;

        // 1-ply opponent threat check: penalize moves that hand opponent a big capture or free turn!
        if (!sim.gameOver && !sim.extraTurn) {
          const enMoves = getLegalPits(sim.nextCounts, enemy);
          let worstThreat = 0;
          for (const ep of enMoves) {
            const es = simulateMove(sim.nextCounts, ep, enemy, avalanche, false);
            let th = (es.nextCounts[enSt] - sim.nextCounts[enSt]) * 9;
            if (es.extraTurn) th += 16;
            if (es.captured > 0) th += es.captured * 6;
            if (th > worstThreat) worstThreat = th;
          }
          sc -= worstThreat * 0.78;
        }
        sc += (Math.random() - 0.5) * 3.2;
        if (sc > bestScore) { bestScore = sc; bestPit = p; }
      }
      return bestPit;
    }
  }

  // ENGINE 3: MASTER (ELO 2050) — 6-Ply Alpha-Beta Minimax + Extra-Turn Chains + Hoarding
  class MasterMancalaAI {
    constructor() {
      this.id = 'master';
      this.name = 'AI אמן';
      this.elo = 'ELO 2050';
      this.scoreMult = 2.0;
    }
    evaluate(counts, rootPlayer) {
      const mySt = ownStore(rootPlayer);
      const enSt = oppStore(rootPlayer);
      const mySide = sideSum(counts, rootPlayer);
      const enSide = sideSum(counts, 1 - rootPlayer);
      const storeDiff = counts[mySt] - counts[enSt];

      if (mySide === 0 || enSide === 0) {
        return ((counts[mySt] + mySide) - (counts[enSt] + enSide)) * 1000;
      }

      // Bonus for right-most pits (closest to store -> easy extra turns) & pit mobility
      const [lo, hi] = ownRange(rootPlayer);
      let myMob = 0, myRightBonus = 0, myEmptyTrap = 0;
      for (let i = lo; i <= hi; i++) {
        if (counts[i] > 0) {
          myMob++;
          const distToStore = hi - i + 1;
          if (counts[i] === distToStore) myRightBonus += 5.5;
        } else if (counts[oppositePit(i)] >= 3) {
          myEmptyTrap += 2.2;
        }
      }

      return storeDiff * 24 + (mySide - enSide) * 3.2 + myMob * 2.5 + myRightBonus + myEmptyTrap;
    }
    alphabeta(counts, depth, alpha, beta, curPlayer, rootPlayer, avalanche) {
      const legal = getLegalPits(counts, curPlayer);
      if (depth <= 0 || legal.length === 0) {
        return this.evaluate(counts, rootPlayer);
      }
      const isMax = (curPlayer === rootPlayer);
      // Order from pit closest to store backward (typically finds extra turns first!)
      legal.reverse();

      if (isMax) {
        let best = -1e9;
        for (const p of legal) {
          const sim = simulateMove(counts, p, curPlayer, avalanche, false);
          let val;
          if (sim.gameOver) {
            val = (sim.nextCounts[ownStore(rootPlayer)] - sim.nextCounts[oppStore(rootPlayer)]) * 1000;
          } else {
            // Keep maximizing if extraTurn earned!
            const nextD = sim.extraTurn ? depth : depth - 1;
            val = this.alphabeta(sim.nextCounts, nextD - (sim.extraTurn ? 1 : 0), alpha, beta, sim.nextTurn, rootPlayer, avalanche);
          }
          if (val > best) best = val;
          if (best > alpha) alpha = best;
          if (alpha >= beta) break;
        }
        return best;
      } else {
        let best = 1e9;
        for (const p of legal) {
          const sim = simulateMove(counts, p, curPlayer, avalanche, false);
          let val;
          if (sim.gameOver) {
            val = (sim.nextCounts[ownStore(rootPlayer)] - sim.nextCounts[oppStore(rootPlayer)]) * 1000;
          } else {
            val = this.alphabeta(sim.nextCounts, depth - 1, alpha, beta, sim.nextTurn, rootPlayer, avalanche);
          }
          if (val < best) best = val;
          if (best < beta) beta = best;
          if (alpha >= beta) break;
        }
        return best;
      }
    }
    chooseMove(counts, player, avalanche) {
      const legal = getLegalPits(counts, player);
      if (legal.length === 0) return -1;
      if (legal.length === 1) return legal[0];
      legal.reverse();
      const totalOnBoard = sideSum(counts, P1) + sideSum(counts, P2);
      const depth = totalOnBoard <= 14 ? 8 : 6;
      let bestPit = legal[0], bestVal = -1e9;
      let alpha = -1e9, beta = 1e9;
      for (const p of legal) {
        const sim = simulateMove(counts, p, player, avalanche, false);
        let val;
        if (sim.gameOver) {
          val = (sim.nextCounts[ownStore(player)] - sim.nextCounts[oppStore(player)]) * 1000;
        } else {
          val = this.alphabeta(sim.nextCounts, depth - 1, alpha, beta, sim.nextTurn, player, avalanche);
        }
        if (val > bestVal) { bestVal = val; bestPit = p; }
        if (val > alpha) alpha = val;
      }
      return bestPit;
    }
  }

  // ENGINE 4: GRANDMASTER (ELO 2550) — Iterative Deepening Alpha-Beta + Zobrist TT
  //           + Full Extra-Turn Combo Search + Capture-Threat Matrix + Starvation Endgame!
  class GrandmasterMancalaAI {
    constructor() {
      this.id = 'grandmaster';
      this.name = 'AI רב-אמן';
      this.elo = 'ELO 2550';
      this.scoreMult = 3.0;
      this.tt = new Map();
      this.deadline = 0;
      this.timedOut = false;
      this.nodes = 0;
    }

    hashState(counts, player) {
      // Compact deterministic FNV-1a dual hash over 14 pits + turn
      let h1 = player === P1 ? 0x811c9dc5 : 0x9e3779b9;
      let h2 = player === P1 ? 0x2468ace0 : 0xfdb97531;
      for (let i = 0; i < 14; i++) {
        const v = counts[i];
        h1 = Math.imul(h1 ^ (v + i * 31), 0x01000193) >>> 0;
        h2 = Math.imul(h2 ^ ((v << 4) + i * 17), 0x2c1b3c6d) >>> 0;
      }
      return h1 + '_' + h2;
    }

    evaluate(counts, rootPlayer, avalanche = false) {
      const enemy = 1 - rootPlayer;
      const mySt = ownStore(rootPlayer), enSt = oppStore(rootPlayer);
      const mySide = sideSum(counts, rootPlayer);
      const enSide = sideSum(counts, enemy);
      const totalSeeds = counts[mySt] + counts[enSt] + mySide + enSide;
      const winTarget = (totalSeeds >> 1) + 1;

      if (counts[mySt] >= winTarget) return 50000 + (counts[mySt] - counts[enSt]) * 100;
      if (counts[enSt] >= winTarget) return -50000 + (counts[mySt] - counts[enSt]) * 100;
      if (mySide === 0 || enSide === 0) {
        return ((counts[mySt] + mySide) - (counts[enSt] + enSide)) * 1200;
      }

      const storeDiff = counts[mySt] - counts[enSt];
      const [myLo, myHi] = ownRange(rootPlayer);
      const [enLo, enHi] = ownRange(enemy);

      let myExtraReady = 0, enExtraReady = 0;
      let myCapturePotential = 0, enCapturePotential = 0;
      let myHoardLeft = 0, enHoardLeft = 0;
      let myNonEmpty = 0, enNonEmpty = 0;

      for (let i = myLo; i <= myHi; i++) {
        const v = counts[i];
        const dist = myHi - i + 1;
        if (v > 0) {
          myNonEmpty++;
          if (v === dist) myExtraReady++;
          if (i === myLo && v >= 5) myHoardLeft += Math.min(v, 10) * 1.4; // Classic Kalah left-pit fortress!
          if (!avalanche && v < dist) {
            const land = i + v;
            if (counts[land] === 0 && counts[oppositePit(land)] > 0) {
              myCapturePotential = Math.max(myCapturePotential, counts[oppositePit(land)] + 1);
            }
          }
        }
      }

      for (let i = enLo; i <= enHi; i++) {
        const v = counts[i];
        const dist = enHi - i + 1;
        if (v > 0) {
          enNonEmpty++;
          if (v === dist) enExtraReady++;
          if (i === enLo && v >= 5) enHoardLeft += Math.min(v, 10) * 1.4;
          if (!avalanche && v < dist) {
            const land = i + v;
            if (counts[land] === 0 && counts[oppositePit(land)] > 0) {
              enCapturePotential = Math.max(enCapturePotential, counts[oppositePit(land)] + 1);
            }
          }
        }
      }

      return (
        storeDiff * 34 +
        (mySide - enSide) * 5.2 +
        (myExtraReady - enExtraReady) * 14 +
        (myCapturePotential - enCapturePotential) * 6.5 +
        (myHoardLeft - enHoardLeft) * 1.8 +
        (myNonEmpty - enNonEmpty) * 3.5
      );
    }

    search(counts, depth, alpha, beta, curPlayer, rootPlayer, avalanche) {
      this.nodes++;
      if ((this.nodes & 511) === 0 && performance.now() > this.deadline) {
        this.timedOut = true;
        return 0;
      }

      const key = this.hashState(counts, curPlayer);
      const ttHit = this.tt.get(key);
      if (ttHit && ttHit.depth >= depth) {
        if (ttHit.flag === 0) return ttHit.val;
        if (ttHit.flag === 1 && ttHit.val > alpha) alpha = ttHit.val;
        else if (ttHit.flag === 2 && ttHit.val < beta) beta = ttHit.val;
        if (alpha >= beta) return ttHit.val;
      }

      const legal = getLegalPits(counts, curPlayer);
      if (legal.length === 0 || depth <= 0) {
        return this.evaluate(counts, rootPlayer, avalanche);
      }

      // Smart Move Ordering: TT best move first, then pits landing in store (extra turn), then right-to-left!
      const ttBest = ttHit ? ttHit.bestPit : -1;
      const hi = curPlayer === P1 ? 5 : 12;
      legal.sort((a, b) => {
        if (a === ttBest) return -1;
        if (b === ttBest) return 1;
        const aEx = counts[a] === (hi - a + 1) ? 1 : 0;
        const bEx = counts[b] === (hi - b + 1) ? 1 : 0;
        if (aEx !== bEx) return bEx - aEx;
        return b - a;
      });

      const isMax = (curPlayer === rootPlayer);
      const origAlpha = alpha;
      const origBeta = beta;
      let bestVal = isMax ? -1e9 : 1e9;
      let bestPit = legal[0];

      for (const p of legal) {
        const sim = simulateMove(counts, p, curPlayer, avalanche, false);
        let val;
        if (sim.gameOver) {
          val = (sim.nextCounts[ownStore(rootPlayer)] - sim.nextCounts[oppStore(rootPlayer)]) * 1200;
        } else {
          // Extend search slightly on extra-turn chains (without exploding depth)
          const nextDepth = sim.extraTurn ? Math.max(depth - 1, 1) : (depth - 1);
          val = this.search(sim.nextCounts, nextDepth, alpha, beta, sim.nextTurn, rootPlayer, avalanche);
        }
        if (this.timedOut) return 0;

        if (isMax) {
          if (val > bestVal) { bestVal = val; bestPit = p; }
          if (bestVal > alpha) alpha = bestVal;
          if (alpha >= beta) break;
        } else {
          if (val < bestVal) { bestVal = val; bestPit = p; }
          if (bestVal < beta) beta = bestVal;
          if (alpha >= beta) break;
        }
      }

      if (this.tt.size < 36000) {
        let flag = 0;
        if (isMax) {
          if (bestVal <= origAlpha) flag = 2;
          else if (bestVal >= origBeta) flag = 1;
        } else {
          if (bestVal <= origAlpha) flag = 2;
          else if (bestVal >= origBeta) flag = 1;
        }
        this.tt.set(key, { depth, val: bestVal, flag, bestPit });
      }
      return bestVal;
    }

    chooseMove(counts, player, avalanche, timeBudgetMs = 360) {
      const legal = getLegalPits(counts, player);
      if (legal.length === 0) return -1;
      if (legal.length === 1) return legal[0];

      this.tt.clear();
      this.deadline = performance.now() + timeBudgetMs;
      this.timedOut = false;
      this.nodes = 0;

      let bestPit = legal[legal.length - 1];
      const maxDepth = 12;

      for (let d = 2; d <= maxDepth; d++) {
        let iterBest = bestPit;
        let iterVal = -1e9;
        let alpha = -1e9, beta = 1e9;
        let completed = true;

        legal.sort((a, b) => (a === bestPit ? -1 : (b === bestPit ? 1 : b - a)));

        for (const p of legal) {
          const sim = simulateMove(counts, p, player, avalanche, false);
          let val;
          if (sim.gameOver) {
            val = (sim.nextCounts[ownStore(player)] - sim.nextCounts[oppStore(player)]) * 1200;
          } else {
            val = this.search(sim.nextCounts, d - 1, alpha, beta, sim.nextTurn, player, avalanche);
          }
          if (this.timedOut) { completed = false; break; }
          if (val > iterVal) { iterVal = val; iterBest = p; }
          if (val > alpha) alpha = val;
        }

        if (completed) {
          bestPit = iterBest;
          if (Math.abs(iterVal) > 40000) break; // Guaranteed forced win found!
        } else {
          break;
        }
      }
      return bestPit;
    }
  }

  const AI_ENGINES = {
    novice: new NoviceMancalaAI(),
    tactical: new TacticalMancalaAI(),
    master: new MasterMancalaAI(),
    grandmaster: new GrandmasterMancalaAI()
  };

  // --------------------------------------------------------------------------
  // 7. GAME STATE, VISUAL STONE STACKS & PERSISTENT STATS
  // --------------------------------------------------------------------------
  const STATS_KEY = 'omnibeat_royal_mancala3d_stats_v1';
  function loadStats() {
    try {
      const s = JSON.parse(localStorage.getItem(STATS_KEY) || '{}');
      return { wins: s.wins || 0, streak: s.streak || 0, bestStreak: s.bestStreak || 0, bestStore: s.bestStore || 0 };
    } catch (_) {
      return { wins: 0, streak: 0, bestStreak: 0, bestStore: 0 };
    }
  }
  function saveStats(st) {
    try { localStorage.setItem(STATS_KEY, JSON.stringify(st)); } catch (_) {}
  }

  // Deterministic organic 3D stone cluster offsets inside a circular pit or wide store
  function makeStoneSlot(pitIdx, orderIdx) {
    const isStore = (pitIdx === P1_STORE || pitIdx === P2_STORE);
    const goldenAng = 2.399963229728653; // Phyllotaxis spiral packing — natural pile without overlap!
    const layer = Math.floor(orderIdx / (isStore ? 16 : 7));
    const inLayer = orderIdx % (isStore ? 16 : 7);
    if (isStore) {
      const t = inLayer / 15.0;
      const ang = inLayer * goldenAng + layer * 1.1;
      const rx = 0.68 * Math.sqrt((inLayer + 0.6) / 16.0);
      const ry = 0.56 * Math.sqrt((inLayer + 0.6) / 16.0);
      return {
        ox: Math.cos(ang) * rx,
        oy: Math.sin(ang) * ry,
        oz: layer * 0.14
      };
    } else {
      if (inLayer === 0 && layer === 0) return { ox: 0.0, oy: 0.02, oz: 0 };
      const ang = inLayer * goldenAng + layer * 1.3 + pitIdx * 0.4;
      const rad = 0.42 * Math.sqrt(inLayer / 6.0);
      return {
        ox: Math.cos(ang) * rad,
        oy: Math.sin(ang) * rad * 0.85,
        oz: layer * 0.15
      };
    }
  }

  const state = {
    mode: 'ai',          // 'ai' | 'pvp'
    diff: 'tactical',    // 'novice' | 'tactical' | 'master' | 'grandmaster'
    seedsPerPit: 4,      // 4 | 5 | 6
    avalanche: false,
    theme: 'walnut',
    view3d: true,
    view3dFactor: 1.0,
    showCounts: true,

    counts: createInitialCounts(4),
    visualPits: Array.from({ length: 14 }, () => []), // Each element: { color: 0..5, ox, oy, oz }
    turn: P1,
    animating: false,
    aiThinking: false,
    aiTimer: null,
    gameOver: false,

    hintPit: -1,
    lastPit: -1,
    hoverPit: -1,
    undoStack: [],
    moveLog: [],
    p1ExtraTurns: 0,
    p1Captured: 0,

    // Active 3D Flying Gemstones & Board FX
    flyingGems: [],      // { color, fromPit, toPit, startMs, durMs, peakZ, isStore, isCapture, stepIdx, landed, onLand }
    ripples: [],
    particles: [],
    toastTimer: null,
    stats: loadStats()
  };

  function getActiveAI() {
    return AI_ENGINES[state.diff] || AI_ENGINES.tactical;
  }

  function rebuildVisualPitsFromCounts() {
    state.visualPits = Array.from({ length: 14 }, () => []);
    let colorSeq = 0;
    for (let p = 0; p < 14; p++) {
      const n = state.counts[p];
      for (let k = 0; k < n; k++) {
        const slot = makeStoneSlot(p, k);
        state.visualPits[p].push({ color: (colorSeq++ + p) % 6, ox: slot.ox, oy: slot.oy, oz: slot.oz });
      }
    }
  }

  function cloneVisualPits(vp) {
    return vp.map(arr => arr.map(g => ({ color: g.color, ox: g.ox, oy: g.oy, oz: g.oz })));
  }

  function showToast(msg, ms = 1850) {
    dom.stageToast.textContent = msg;
    dom.stageToast.classList.add('show');
    if (state.toastTimer) clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => dom.stageToast.classList.remove('show'), ms);
  }

  function flashDelta(el, count) {
    if (!count || count <= 0) return;
    el.textContent = '+' + count;
    el.classList.add('show');
    setTimeout(() => el.classList.remove('show'), 1450);
  }

  // --------------------------------------------------------------------------
  // 8. 3D PERSPECTIVE BOARD PROJECTION (VERTICAL LUXURY MANCALA TIMBER BOARD)
  // --------------------------------------------------------------------------
  let CW = 360, CH = 480, DPR = 1;
  const geom = {
    cx: 180, topY: 14, botY: 460,
    topHalfW: 118, botHalfW: 158
  };

  // Normalized (u, v) centers with dedicated wood gap across the center brass hinge seam (v = 0.50)
  // Top Store (13): u=0.50, v=0.088 | Bottom Store (6): u=0.50, v=0.912
  // 6 rows split cleanly above & below seam -> ZERO overlap between bowls, seam, stores, or numbers!
  const ROW_V = [0.212, 0.320, 0.426, 0.574, 0.680, 0.788];
  const PIT_UV = new Array(14);
  PIT_UV[P2_STORE] = { u: 0.50, v: 0.088, isStore: true };
  PIT_UV[P1_STORE] = { u: 0.50, v: 0.912, isStore: true };
  for (let r = 0; r < 6; r++) {
    const v = ROW_V[r];
    PIT_UV[r] = { u: 0.745, v, isStore: false };       // P1 right column: 0 (top) -> 5 (bottom)
    PIT_UV[12 - r] = { u: 0.255, v, isStore: false };  // P2 left column: 12 (top) -> 7 (bottom)
  }

  function resizeCanvas() {
    const rect = dom.boardStage.getBoundingClientRect();
    CW = Math.max(240, rect.width);
    CH = Math.max(280, rect.height);
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(CW * DPR);
    canvas.height = Math.round(CH * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();

  function updateBoardGeometry() {
    const f3d = state.view3dFactor;
    const availH = CH - 18;
    const availW = CW - 14;
    // Always preserve true vertical timber proportions so pits NEVER squash together on short screens!
    const boardH = Math.min(availH, availW * 1.72);
    const botW = Math.min(availW * 0.94, boardH * 0.61);
    const topW = botW * (1.0 - 0.15 * f3d);

    geom.cx = CW * 0.5;
    geom.topY = (CH - boardH) * 0.5 - 5 * f3d;
    geom.botY = geom.topY + boardH;
    geom.topHalfW = topW * 0.5;
    geom.botHalfW = botW * 0.5;

    // Precompute ONE uniform perspective-safe pit radius ratio (pitRadU) & top corridor width
    // so every single pit scales smoothly with perspective and NEVER touches another pit, seam, or store!
    const aspectY = 0.95 - 0.09 * f3d;
    const seamY = projectBoard(0.5, 0.50, 0).y;
    const rowProj = ROW_V.map(v => projectBoard(0.5, v, 0));

    let pitRadU = 0.128;
    for (let r = 0; r < 5; r++) {
      if (r === 2) continue; // center seam is between row 2 and row 3
      const dy = rowProj[r + 1].y - rowProj[r].y;
      const sumUnits = rowProj[r].unit + rowProj[r + 1].unit;
      const maxRadU = (dy * 0.88) / (sumUnits * aspectY * 1.08);
      if (maxRadU < pitRadU) pitRadU = maxRadU;
    }
    for (const r of [2, 3]) {
      const distSeam = Math.abs(rowProj[r].y - seamY);
      const maxRadU = (distSeam * 0.86) / (rowProj[r].unit * aspectY * 1.08);
      if (maxRadU < pitRadU) pitRadU = maxRadU;
    }
    geom.pitRadU = Math.max(0.055, pitRadU);
    geom.aspectY = aspectY;
    geom.row0TopEdge = rowProj[0].y - rowProj[0].unit * geom.pitRadU * aspectY * 1.08;
    geom.row5BotEdge = rowProj[5].y + rowProj[5].unit * geom.pitRadU * aspectY * 1.08;
    const pLeft0 = projectBoard(PIT_UV[12].u, PIT_UV[12].v, 0);
    const pRight0 = projectBoard(PIT_UV[0].u, PIT_UV[0].v, 0);
    const r0 = pLeft0.unit * geom.pitRadU * 1.08;
    geom.topCorridorW = Math.max(24, (pRight0.x - r0) - (pLeft0.x + r0));
  }

  function projectBoard(u, v, zLift = 0) {
    const f3d = state.view3dFactor;
    const p = Math.pow(Math.max(0, Math.min(1, v)), 1.0 + 0.12 * f3d);
    const halfW = geom.topHalfW + (geom.botHalfW - geom.topHalfW) * p;
    const y = geom.topY + (geom.botY - geom.topY) * p;
    const x = geom.cx + (u - 0.5) * 2 * halfW;
    const unit = halfW * 2;
    return { x, y: y - zLift * unit * (0.28 + 0.14 * f3d), unit, halfW, p };
  }

  function getPitScreenPos(pitIdx) {
    const uv = PIT_UV[pitIdx];
    const pr = projectBoard(uv.u, uv.v, 0);
    const f3d = state.view3dFactor;
    const aspectY = geom.aspectY || (0.95 - 0.09 * f3d);
    if (uv.isStore) {
      const maxHalfH = (pitIdx === P2_STORE)
        ? Math.min(pr.y - geom.topY - 4, (geom.row0TopEdge || pr.y + 30) - pr.y - 5)
        : Math.min(geom.botY - pr.y - 4, pr.y - (geom.row5BotEdge || pr.y - 30) - 5);
      const ry = Math.min(pr.unit * (0.122 - 0.010 * f3d), Math.max(11, maxHalfH / 1.08));
      const rx = Math.min(pr.unit * 0.345, ry * 3.05);
      return { x: pr.x, y: pr.y, rx, ry, unit: pr.unit, isStore: true };
    }
    const rx = pr.unit * (geom.pitRadU || 0.09);
    const ry = rx * aspectY;
    return { x: pr.x, y: pr.y, rx, ry, unit: pr.unit, isStore: false };
  }

  function screenToPit(sx, sy) {
    let best = -1, bestDist = 1e9;
    for (let i = 0; i < 14; i++) {
      if (i === P1_STORE || i === P2_STORE) continue;
      const gp = getPitScreenPos(i);
      const dx = (sx - gp.x) / (gp.rx * 1.18);
      const dy = (sy - gp.y) / (gp.ry * 1.18);
      const d = dx * dx + dy * dy;
      if (d <= 1.0 && d < bestDist) {
        bestDist = d;
        best = i;
      }
    }
    return best;
  }

  // --------------------------------------------------------------------------
  // 9. GAME FLOW, ANIMATED 3D SOWING, CAPTURES, UNDO & HINTS
  // --------------------------------------------------------------------------
  function startNewGame() {
    if (state.aiTimer) { clearTimeout(state.aiTimer); state.aiTimer = null; }
    state.counts = createInitialCounts(state.seedsPerPit);
    rebuildVisualPitsFromCounts();
    state.turn = P1;
    state.animating = false;
    state.aiThinking = false;
    state.gameOver = false;
    state.hintPit = -1;
    state.lastPit = -1;
    state.hoverPit = -1;
    state.undoStack = [];
    state.moveLog = [];
    state.p1ExtraTurns = 0;
    state.p1Captured = 0;
    state.flyingGems = [];
    state.ripples = [];
    state.particles = [];
    dom.endModal.classList.add('hidden');
    syncUI();
  }

  function isHumanTurn() {
    if (state.gameOver || state.animating || state.aiThinking) return false;
    if (state.mode === 'pvp') return true;
    return state.turn === P1;
  }

  function pushUndoSnapshot() {
    state.undoStack.push({
      counts: new Uint8Array(state.counts),
      visualPits: cloneVisualPits(state.visualPits),
      turn: state.turn,
      lastPit: state.lastPit,
      moveLogLen: state.moveLog.length,
      p1ExtraTurns: state.p1ExtraTurns,
      p1Captured: state.p1Captured
    });
    if (state.undoStack.length > 60) state.undoStack.shift();
  }

  function spawnPitFX(pitIdx, count = 8, goldHeavy = false) {
    const uv = PIT_UV[pitIdx];
    state.ripples.push({ pitIdx, age: 0, maxAge: 0.44, color: goldHeavy ? '#f8de9d' : '#e5be72' });
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 0.08 + Math.random() * 0.24;
      state.particles.push({
        u: uv.u, v: uv.v, z: 0.05,
        vu: Math.cos(a) * spd,
        vv: Math.sin(a) * spd * 0.7,
        vz: 0.35 + Math.random() * 0.55,
        color: goldHeavy ? '#f8de9d' : '#e5be72',
        age: 0, maxAge: 0.42
      });
    }
  }

  function executeMove(pitIdx, isAiMove = false) {
    if (state.gameOver || state.animating) return false;
    const player = state.turn;
    if (!isOwnPit(pitIdx, player) || state.counts[pitIdx] <= 0) return false;

    if (!isAiMove) pushUndoSnapshot();

    const prevStoreP1 = state.counts[P1_STORE];
    const prevStoreP2 = state.counts[P2_STORE];

    const sim = simulateMove(state.counts, pitIdx, player, state.avalanche, true);
    state.animating = true;
    state.hintPit = -1;
    state.hoverPit = -1;
    state.lastPit = pitIdx;

    // Immediately pop visual stones from source pit & animate every step smoothly!
    const now = performance.now();
    const panSrc = (PIT_UV[pitIdx].u - 0.5) * 1.4;
    sound.playPickup(panSrc);

    // Build real-time animation timeline from sim.steps
    const tempVisual = cloneVisualPits(state.visualPits);
    let cursorMs = now + 45;
    let sowStepCount = 0;
    const stepInterval = sim.steps.length > 14 ? 85 : 118;

    // Track current picked-up hand per avalanche wave
    let activeFrom = -1;
    let handGems = [];

    for (let sIdx = 0; sIdx < sim.steps.length; sIdx++) {
      const st = sim.steps[sIdx];
      if (st.type === 'sow') {
        if (st.from !== activeFrom || handGems.length === 0) {
          activeFrom = st.from;
          // Pop all gems from source pit at this moment in timeline
          handGems = tempVisual[st.from].splice(0);
          if (sIdx > 0) cursorMs += 130; // Brief rhythmic pause before Avalanche pickup!
          // Schedule visual removal from real state.visualPits when this wave starts
          const waveFrom = st.from;
          const waveDelay = Math.max(0, cursorMs - now - 30);
          if (waveDelay === 0) {
            state.visualPits[waveFrom] = [];
          } else {
            setTimeout(() => {
              state.visualPits[waveFrom] = [];
              sound.playPickup((PIT_UV[waveFrom].u - 0.5) * 1.4);
            }, waveDelay);
          }
        }
        const gem = handGems.shift() || { color: sowStepCount % 6 };
        const landSlot = makeStoneSlot(st.to, tempVisual[st.to].length);
        tempVisual[st.to].push({ color: gem.color, ox: landSlot.ox, oy: landSlot.oy, oz: landSlot.oz });

        const targetPit = st.to;
        const isSt = (targetPit === P1_STORE || targetPit === P2_STORE);
        const curStepNum = sowStepCount++;

        state.flyingGems.push({
          color: gem.color,
          fromPit: st.from,
          toPit: targetPit,
          startMs: cursorMs,
          durMs: 225,
          peakZ: isSt ? 0.42 : 0.30,
          isStore: isSt,
          isCapture: false,
          stepIdx: curStepNum,
          landed: false,
          onLand: () => {
            const slot = makeStoneSlot(targetPit, state.visualPits[targetPit].length);
            state.visualPits[targetPit].push({ color: gem.color, ox: slot.ox, oy: slot.oy, oz: slot.oz });
            sound.playSowDrop((PIT_UV[targetPit].u - 0.5) * 1.3, curStepNum, isSt);
            spawnPitFX(targetPit, isSt ? 10 : 4, isSt);
          }
        });
        cursorMs += stepInterval;
      } else if (st.type === 'capture') {
        cursorMs += 140;
        const capDelay = Math.max(0, cursorMs - now);
        const capGemsA = tempVisual[st.fromA].splice(0);
        const capGemsB = tempVisual[st.fromB].splice(0);
        const allCap = [...capGemsA.map(g => ({ g, from: st.fromA })), ...capGemsB.map(g => ({ g, from: st.fromB }))];

        setTimeout(() => {
          state.visualPits[st.fromA] = [];
          state.visualPits[st.fromB] = [];
          sound.playCapture();
          showToast(`💥 לכידה מלכותית! +${st.countA + st.countB} אבנים!`, 2100);
        }, capDelay);

        allCap.forEach(({ g, from }, k) => {
          const slot = makeStoneSlot(st.to, tempVisual[st.to].length);
          tempVisual[st.to].push({ color: g.color, ox: slot.ox, oy: slot.oy, oz: slot.oz });
          state.flyingGems.push({
            color: g.color,
            fromPit: from,
            toPit: st.to,
            startMs: cursorMs + k * 28,
            durMs: 340,
            peakZ: 0.55,
            isStore: true,
            isCapture: true,
            stepIdx: k,
            landed: false,
            onLand: () => {
              const s = makeStoneSlot(st.to, state.visualPits[st.to].length);
              state.visualPits[st.to].push({ color: g.color, ox: s.ox, oy: s.oy, oz: s.oz });
              if (k === allCap.length - 1) spawnPitFX(st.to, 18, true);
            }
          });
        });
        cursorMs += 360 + allCap.length * 28;
      } else if (st.type === 'sweep') {
        const swDelay = Math.max(0, cursorMs - now);
        const swGems = tempVisual[st.from].splice(0);
        const swFrom = st.from;
        setTimeout(() => { state.visualPits[swFrom] = []; }, swDelay);
        swGems.forEach((g, k) => {
          const slot = makeStoneSlot(st.to, tempVisual[st.to].length);
          tempVisual[st.to].push({ color: g.color, ox: slot.ox, oy: slot.oy, oz: slot.oz });
          state.flyingGems.push({
            color: g.color,
            fromPit: swFrom,
            toPit: st.to,
            startMs: cursorMs + k * 22,
            durMs: 280,
            peakZ: 0.40,
            isStore: true,
            isCapture: false,
            stepIdx: k,
            landed: false,
            onLand: () => {
              const s = makeStoneSlot(st.to, state.visualPits[st.to].length);
              state.visualPits[st.to].push({ color: g.color, ox: s.ox, oy: s.oy, oz: s.oz });
              if (k === 0) sound.playSowDrop(0, 2, true);
            }
          });
        });
        cursorMs += 75;
      }
    }

    const totalAnimMs = Math.max(260, (cursorMs - now) + 250);

    // Finalize logical board right after animations finish
    setTimeout(() => {
      state.counts = sim.nextCounts;
      state.turn = sim.nextTurn;
      state.gameOver = sim.gameOver;
      state.animating = false;
      state.flyingGems = [];

      // Keep visual gem counts 100% synced with logical counts
      for (let i = 0; i < 14; i++) {
        while (state.visualPits[i].length > state.counts[i]) state.visualPits[i].pop();
        while (state.visualPits[i].length < state.counts[i]) {
          const s = makeStoneSlot(i, state.visualPits[i].length);
          state.visualPits[i].push({ color: (i + state.visualPits[i].length) % 6, ox: s.ox, oy: s.oy, oz: s.oz });
        }
      }

      if (player === P1) {
        if (sim.extraTurn) state.p1ExtraTurns++;
        if (sim.captured > 0) state.p1Captured += sim.captured;
      }

      const gainP1 = state.counts[P1_STORE] - prevStoreP1;
      const gainP2 = state.counts[P2_STORE] - prevStoreP2;
      if (gainP1 > 0) flashDelta(dom.botDelta, gainP1);
      if (gainP2 > 0) flashDelta(dom.topDelta, gainP2);

      let tag = '';
      if (sim.captured > 0) tag = ` 💥+${sim.captured}`;
      else if (sim.extraTurn) tag = ' ✨';
      state.moveLog.push({ num: state.moveLog.length + 1, player, pitNum: pitDisplayNum(pitIdx), tag });

      if (sim.extraTurn && !sim.gameOver) {
        sound.playExtraTurn();
        showToast(player === P1 ? '✨ תור נוסף שלך!' : '✨ תור נוסף ליריב!', 1650);
      }

      syncUI();

      if (state.gameOver) {
        setTimeout(() => finishGame(), 420);
      } else {
        scheduleAiIfNeeded();
      }
    }, totalAnimMs);

    syncUI();
    return true;
  }

  function scheduleAiIfNeeded() {
    if (state.gameOver || state.animating || state.mode !== 'ai') return;
    if (state.turn !== P2) return;

    state.aiThinking = true;
    syncUI();

    const ai = getActiveAI();
    const delayMs = ai.id === 'novice' ? 420 : (ai.id === 'tactical' ? 460 : 520);
    state.aiTimer = setTimeout(() => {
      state.aiTimer = null;
      if (state.gameOver || state.animating || state.mode !== 'ai' || state.turn !== P2) {
        state.aiThinking = false;
        syncUI();
        return;
      }
      const chosenPit = ai.chooseMove(state.counts, P2, state.avalanche);
      state.aiThinking = false;
      if (chosenPit >= 0) {
        executeMove(chosenPit, true);
      } else {
        syncUI();
      }
    }, delayMs);
  }

  function undoMove() {
    if (state.undoStack.length === 0 || state.animating) return;
    if (state.aiTimer) { clearTimeout(state.aiTimer); state.aiTimer = null; }
    state.aiThinking = false;
    state.gameOver = false;
    dom.endModal.classList.add('hidden');

    const snap = state.undoStack.pop();
    state.counts = snap.counts;
    state.visualPits = snap.visualPits;
    state.turn = snap.turn;
    state.lastPit = snap.lastPit;
    state.moveLog.length = snap.moveLogLen;
    state.p1ExtraTurns = snap.p1ExtraTurns;
    state.p1Captured = snap.p1Captured;
    state.hintPit = -1;
    state.flyingGems = [];
    sound.playUndo();
    showToast('המהלך בוטל ↩️', 1100);
    syncUI();
  }

  function requestAiHint() {
    if (!isHumanTurn()) return;
    const gm = AI_ENGINES.grandmaster;
    const best = gm.chooseMove(state.counts, state.turn, state.avalanche, 220);
    if (best >= 0) {
      state.hintPit = best;
      const sim = simulateMove(state.counts, best, state.turn, state.avalanche, false);
      let why = '';
      if (sim.captured > 0) why = ` — לכידה +${sim.captured}!`;
      else if (sim.extraTurn) why = ' — תור נוסף!';
      sound.playExtraTurn();
      showToast(`💡 רמז רב-אמן: גומה ${pitDisplayNum(best)}${why}`, 2300);
    }
  }

  function finishGame() {
    const s1 = state.counts[P1_STORE];
    const s2 = state.counts[P2_STORE];
    const ai = getActiveAI();
    let crown = '👑', title = '', sub = '';

    if (s1 === s2) {
      crown = '🤝';
      title = 'תיקו מלכותי!';
      sub = 'קרב אסטרטגי צמוד עד האבן האחרונה';
      sound.playGameEnd(true);
    } else if (state.mode === 'pvp') {
      crown = '👑';
      title = s1 > s2 ? 'שחקן 1 (ימין) ניצח!' : 'שחקן 2 (שמאל) ניצח!';
      sub = `ניצחון בהפרש של ${Math.abs(s1 - s2)} אבנים בקופה`;
      sound.playGameEnd(true);
    } else if (s1 > s2) {
      crown = '🏆';
      title = 'ניצחון מלכותי!';
      sub = `גברת על ${ai.name} (${ai.elo}) בהפרש ${s1 - s2} אבנים!`;
      state.stats.wins++;
      state.stats.streak++;
      if (state.stats.streak > state.stats.bestStreak) state.stats.bestStreak = state.stats.streak;
      if (s1 > state.stats.bestStore) state.stats.bestStore = s1;
      saveStats(state.stats);
      const bridgeScore = Math.round((s1 * 25 + (s1 - s2) * 18) * ai.scoreMult);
      try {
        if (window.OmniBeatGameBridge && typeof window.OmniBeatGameBridge.saveBestScore === 'function') {
          window.OmniBeatGameBridge.saveBestScore(bridgeScore);
        }
      } catch (_) {}
      sound.playGameEnd(true);
    } else {
      crown = '⚔️';
      title = `${ai.name} ניצח`;
      sub = 'תכנן תורות נוספים ולכידות חכמות — נסה משחק חוזר!';
      state.stats.streak = 0;
      saveStats(state.stats);
      sound.playGameEnd(false);
    }

    dom.endCrown.textContent = crown;
    dom.endTitle.textContent = title;
    dom.endSub.textContent = sub;
    dom.endP1Num.textContent = s1;
    dom.endP2Num.textContent = s2;
    dom.endP1Lbl.textContent = state.mode === 'pvp' ? 'שחקן 1 (ימין)' : 'אתה';
    dom.endP2Lbl.textContent = state.mode === 'pvp' ? 'שחקן 2 (שמאל)' : ai.name;
    dom.endExtraTurns.textContent = state.p1ExtraTurns;
    dom.endCaptured.textContent = state.p1Captured;
    dom.endMoves.textContent = state.moveLog.length;
    dom.endModal.classList.remove('hidden');
    syncStatsModal();
  }

  // --------------------------------------------------------------------------
  // 10. UI SYNC (Chess-Style Cards, Evaluation Bar & History Ribbon)
  // --------------------------------------------------------------------------
  function syncStatsModal() {
    dom.statWins.textContent = state.stats.wins;
    dom.statStreak.textContent = state.stats.bestStreak;
    dom.statBestStore.textContent = state.stats.bestStore;
  }

  function syncUI() {
    const ai = getActiveAI();
    const isPvp = state.mode === 'pvp';
    const modeTag = state.avalanche ? 'מפולת ⚡' : `${state.seedsPerPit} אבנים`;

    dom.topSub.textContent = isPvp
      ? `2 שחקנים • ${modeTag} • ${THEMES[state.theme].name}`
      : `מול ${ai.name} (${ai.elo}) • ${modeTag}`;

    dom.topPlayerName.textContent = isPvp ? 'שחקן 2 (שמאל)' : ai.name;
    dom.topEloBadge.textContent = isPvp ? 'מקומי' : ai.elo;
    dom.botPlayerName.textContent = isPvp ? 'שחקן 1 (ימין)' : 'אתה (ימין)';

    // Live visual store count while stones land!
    dom.botScore.textContent = state.animating ? state.visualPits[P1_STORE].length : state.counts[P1_STORE];
    dom.topScore.textContent = state.animating ? state.visualPits[P2_STORE].length : state.counts[P2_STORE];

    const p1Turn = !state.gameOver && state.turn === P1;
    const p2Turn = !state.gameOver && state.turn === P2;
    dom.botPlayerCard.classList.toggle('active-turn', p1Turn);
    dom.topPlayerCard.classList.toggle('active-turn', p2Turn);

    dom.botTurnBadge.textContent = state.gameOver ? 'סיום' : (p1Turn ? 'תורך' : 'ממתין');
    dom.botPlayerStatus.textContent = state.gameOver
      ? 'המשחק הסתיים'
      : (state.animating ? 'זורע אבנים בלוח...' : (p1Turn ? 'בחר גומה מהטור הימני לחלוקה' : 'ממתין למהלך היריב...'));

    if (state.aiThinking && p2Turn) {
      dom.topPlayerStatus.innerHTML = '<span>מחשב אסטרטגיה</span><span class="think-dots"><i></i><i></i><i></i></span>';
    } else if (p2Turn) {
      dom.topPlayerStatus.textContent = 'טור שמאלי • תור שחקן 2';
    } else {
      dom.topPlayerStatus.textContent = state.gameOver ? 'המשחק הסתיים' : 'טור שמאלי • ממתין לתורו';
    }

    // Live Grandmaster Chess-Style Evaluation Bar
    const evalRaw = AI_ENGINES.grandmaster.evaluate(state.counts, P1, state.avalanche);
    const p1Prob = Math.round((1 / (1 + Math.exp(-evalRaw / 210))) * 100);
    const clampedPct = Math.max(6, Math.min(94, p1Prob));
    dom.evalP1Fill.style.width = clampedPct + '%';
    if (Math.abs(p1Prob - 50) <= 4) {
      dom.evalLabel.textContent = 'שוויון 50%';
    } else if (p1Prob > 50) {
      dom.evalLabel.textContent = `אתה ${p1Prob}%`;
    } else {
      dom.evalLabel.textContent = `${isPvp ? 'שחקן 2' : 'AI'} ${100 - p1Prob}%`;
    }

    // Move History Ribbon
    if (state.moveLog.length === 0) {
      dom.historyRibbon.innerHTML = `<span class="hist-chip">תחילת משחק • ${state.seedsPerPit} אבנים לגומה</span>`;
    } else {
      const recent = state.moveLog.slice(-12);
      dom.historyRibbon.innerHTML = recent.map((m, i) => {
        const cls = i === recent.length - 1 ? 'hist-chip latest' : 'hist-chip';
        const dot = m.player === P1 ? 'p1' : 'p2';
        return `<span class="${cls}"><i class="hist-dot ${dot}"></i>${m.num}. גומה ${m.pitNum}${m.tag}</span>`;
      }).join('');
      dom.historyRibbon.scrollLeft = -9999;
    }

    dom.btnUndo.disabled = state.undoStack.length === 0 || state.animating || state.aiThinking;
    dom.btnHint.disabled = !isHumanTurn();
  }

  // --------------------------------------------------------------------------
  // 11. 3D TABLETOP RENDER LOOP (60 FPS — CARVED WOOD + RAYTRACED GEMS + ARCS)
  // --------------------------------------------------------------------------
  function drawRoundedQuad(oTL, oTR, oBR, oBL, r, fill, stroke, lw = 2) {
    ctx.beginPath();
    ctx.moveTo(oTL.x + r, oTL.y);
    ctx.lineTo(oTR.x - r, oTR.y);
    ctx.quadraticCurveTo(oTR.x, oTR.y, oTR.x + (oBR.x - oTR.x) * 0.04, oTR.y + r);
    ctx.lineTo(oBR.x - (oBR.x - oTR.x) * 0.04, oBR.y - r);
    ctx.quadraticCurveTo(oBR.x, oBR.y, oBR.x - r, oBR.y);
    ctx.lineTo(oBL.x + r, oBL.y);
    ctx.quadraticCurveTo(oBL.x, oBL.y, oBL.x - (oBL.x - oTL.x) * 0.04, oBL.y - r);
    ctx.lineTo(oTL.x + (oBL.x - oTL.x) * 0.04, oTL.y + r);
    ctx.quadraticCurveTo(oTL.x, oTL.y, oTL.x + r, oTL.y);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
  }

  function renderScene(nowMs, dt) {
    const target3d = state.view3d ? 1.0 : 0.0;
    state.view3dFactor += (target3d - state.view3dFactor) * (1 - Math.exp(-dt * 9.5));
    updateBoardGeometry();

    ctx.clearRect(0, 0, CW, CH);

    const th = THEMES[state.theme] || THEMES.walnut;
    const f3d = state.view3dFactor;

    // 1. Overhead Warm Studio Spotlight Glow
    const radGlow = Math.max(CW, CH) * 0.56;
    const bgGlow = ctx.createRadialGradient(geom.cx, (geom.topY + geom.botY) * 0.48, 22, geom.cx, (geom.topY + geom.botY) * 0.5, radGlow);
    bgGlow.addColorStop(0, th.glowTint);
    bgGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = bgGlow;
    ctx.fillRect(0, 0, CW, CH);

    const oTL = projectBoard(0, 0), oTR = projectBoard(1, 0), oBR = projectBoard(1, 1), oBL = projectBoard(0, 1);
    const skirtH = 12 + 16 * f3d;
    const cornerR = 18;

    // 2. Soft Tabletop Drop Shadow
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.58)';
    ctx.filter = 'blur(12px)';
    ctx.beginPath();
    ctx.moveTo(oTL.x - 4, oTL.y + 12);
    ctx.lineTo(oTR.x + 4, oTR.y + 12);
    ctx.lineTo(oBR.x + 8, oBR.y + skirtH + 12);
    ctx.lineTo(oBL.x - 8, oBL.y + skirtH + 12);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // 3. 3D Front Timber Thickness Skirt (gives physical solid-wood tabletop depth!)
    if (skirtH > 2) {
      const skGrad = ctx.createLinearGradient(0, oBL.y, 0, oBL.y + skirtH);
      skGrad.addColorStop(0, th.baseMid);
      skGrad.addColorStop(1, th.baseSkirt);
      ctx.beginPath();
      ctx.moveTo(oBL.x + 8, oBL.y - 4);
      ctx.lineTo(oBR.x - 8, oBR.y - 4);
      ctx.lineTo(oBR.x - 10, oBR.y + skirtH);
      ctx.quadraticCurveTo(oBR.x - 16, oBR.y + skirtH + 3, oBR.x - 24, oBR.y + skirtH + 3);
      ctx.lineTo(oBL.x + 24, oBL.y + skirtH + 3);
      ctx.quadraticCurveTo(oBL.x + 16, oBL.y + skirtH + 3, oBL.x + 10, oBL.y + skirtH);
      ctx.closePath();
      ctx.fillStyle = skGrad;
      ctx.fill();
      ctx.strokeStyle = 'rgba(229, 190, 114, 0.25)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    // 4. Main Carved Solid-Wood Mancala Board Slab
    const slabGrad = ctx.createLinearGradient(oTL.x, oTL.y, oBR.x, oBR.y);
    slabGrad.addColorStop(0, th.baseTop);
    slabGrad.addColorStop(0.55, th.baseMid);
    slabGrad.addColorStop(1, th.baseTop);
    drawRoundedQuad(oTL, oTR, oBR, oBL, cornerR, slabGrad, th.goldRim, 2.2);

    // Clipped Seamless Wood Grain Texture
    if (spriteReady(th.woodKey)) {
      ctx.save();
      drawRoundedQuad(oTL, oTR, oBR, oBL, cornerR, null, null, 0);
      ctx.clip();
      ctx.globalAlpha = state.theme === 'ebony' ? 0.34 : 0.28;
      ctx.drawImage(SPRITES[th.woodKey], oBL.x, oTL.y, oBR.x - oBL.x, oBL.y - oTL.y);
      // Warm overhead studio sheen across top timber surface
      const sheen = ctx.createLinearGradient(oTL.x, oTL.y, oBR.x, oBR.y);
      sheen.addColorStop(0, 'rgba(255, 240, 210, 0.14)');
      sheen.addColorStop(0.45, 'rgba(255, 240, 210, 0.0)');
      sheen.addColorStop(1, 'rgba(0, 0, 0, 0.18)');
      ctx.globalAlpha = 1;
      ctx.fillStyle = sheen;
      ctx.fillRect(oBL.x, oTL.y, oBR.x - oBL.x, oBL.y - oTL.y);
      ctx.restore();
    }

    // Center Horizontal Folding Board Seam & Brushed Brass Hinges!
    const midL = projectBoard(0.015, 0.50), midR = projectBoard(0.985, 0.50);
    ctx.save();
    ctx.strokeStyle = th.seamCol;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(midL.x, midL.y);
    ctx.lineTo(midR.x, midR.y);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(248, 222, 157, 0.18)';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(midL.x, midL.y + 1.5);
    ctx.lineTo(midR.x, midR.y + 1.5);
    ctx.stroke();
    if (spriteReady('hinge')) {
      const hW = midL.unit * 0.068, hH = hW * 1.45;
      // Rotate brass hinges 90deg along horizontal seam at left & right edges!
      for (const hp of [projectBoard(0.04, 0.50), projectBoard(0.96, 0.50)]) {
        ctx.save();
        ctx.translate(hp.x, hp.y);
        ctx.rotate(Math.PI * 0.5);
        ctx.drawImage(SPRITES.hinge, -hW * 0.5, -hH * 0.5, hW, hH);
        ctx.restore();
      }
    }
    ctx.restore();

    // Engraved Subtle Golden Sowing Flow Arrows on the center wood strip (Down on Right, Up on Left!)
    ctx.save();
    ctx.fillStyle = 'rgba(229, 190, 114, 0.36)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const arrFont = Math.max(10, geom.botHalfW * 0.095);
    ctx.font = `900 ${arrFont}px sans-serif`;
    const arrR = projectBoard(0.925, 0.36);
    const arrR2 = projectBoard(0.925, 0.64);
    const arrL = projectBoard(0.075, 0.64);
    const arrL2 = projectBoard(0.075, 0.36);
    ctx.fillText('▼', arrR.x, arrR.y);
    ctx.fillText('▼', arrR2.x, arrR2.y);
    ctx.fillText('▲', arrL.x, arrL.y);
    ctx.fillText('▲', arrL2.x, arrL2.y);
    ctx.restore();

    // 5. Render All 14 Carved 3D Bowls & Layered 3D Glass Gemstones (Top -> Bottom for Natural Overlap!)
    const renderOrder = [P2_STORE, 12, 0, 11, 1, 10, 2, 9, 3, 8, 4, 7, 5, P1_STORE];
    const canInteract = isHumanTurn();

    for (const pitIdx of renderOrder) {
      const gp = getPitScreenPos(pitIdx);
      const isStore = gp.isStore;
      const isMyTurnPit = canInteract && isOwnPit(pitIdx, state.turn) && state.counts[pitIdx] > 0;
      const isHint = pitIdx === state.hintPit;
      const isHover = pitIdx === state.hoverPit && isMyTurnPit;
      const isLast = pitIdx === state.lastPit;

      // Active-turn subtle rim highlight on playable side pits
      if (isHint) {
        const pulse = 0.45 + 0.35 * Math.sin(nowMs * 0.008);
        ctx.save();
        ctx.strokeStyle = `rgba(248, 222, 157, ${pulse.toFixed(3)})`;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.ellipse(gp.x, gp.y, gp.rx * 1.07, gp.ry * 1.07, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (isHover) {
        ctx.save();
        ctx.strokeStyle = 'rgba(248, 222, 157, 0.85)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(gp.x, gp.y, gp.rx * 1.04, gp.ry * 1.04, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (isLast && !isStore) {
        ctx.save();
        ctx.strokeStyle = 'rgba(229, 190, 114, 0.50)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(gp.x, gp.y, gp.rx * 1.02, gp.ry * 1.02, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Draw Raytraced Carved 3D Wooden Bowl / Store Overlay!
      const bowlKey = isStore ? 'store_bowl' : 'pit_bowl';
      if (spriteReady(bowlKey)) {
        ctx.drawImage(SPRITES[bowlKey], gp.x - gp.rx * 1.08, gp.y - gp.ry * 1.08, gp.rx * 2.16, gp.ry * 2.16);
      } else {
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.beginPath();
        ctx.ellipse(gp.x, gp.y, gp.rx, gp.ry, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Active-store golden crown aura when it's that player's turn
      if ((pitIdx === P1_STORE && state.turn === P1 && !state.gameOver) ||
          (pitIdx === P2_STORE && state.turn === P2 && !state.gameOver)) {
        ctx.save();
        ctx.strokeStyle = 'rgba(229, 190, 114, 0.52)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.roundRect(gp.x - gp.rx * 0.96, gp.y - gp.ry * 0.92, gp.rx * 1.92, gp.ry * 1.84, gp.ry * 0.92);
        ctx.stroke();
        ctx.restore();
      }

      // Render 3D Stacked Glass Gemstones inside this pit/store!
      const gems = state.visualPits[pitIdx];
      const gemSize = isStore ? Math.min(gp.unit * 0.088, gp.ry * 0.72) : Math.min(gp.rx, gp.ry) * 0.66;
      for (let k = 0; k < gems.length; k++) {
        const g = gems[k];
        const gx = gp.x + g.ox * gp.rx * (isStore ? 0.84 : 0.86);
        const gy = gp.y + g.oy * gp.ry * (isStore ? 0.72 : 0.82) - g.oz * gemSize * 0.65;

        // Soft cast shadow onto carved wooden bowl floor
        ctx.save();
        ctx.fillStyle = 'rgba(0, 0, 0, 0.44)';
        ctx.beginPath();
        ctx.ellipse(gx + 1.5, gy + gemSize * 0.22, gemSize * 0.43, gemSize * 0.28, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        const gKey = 'gem_' + (g.color % 6);
        if (spriteReady(gKey)) {
          ctx.drawImage(SPRITES[gKey], gx - gemSize * 0.5, gy - gemSize * 0.5, gemSize, gemSize);
        }
      }

      // Crisp Engraved Numeric Count Badge — mathematically guaranteed zero overlap with pits or opposite badge!
      if (state.showCounts) {
        const countNow = gems.length;
        ctx.save();
        const topCorrW = geom.topCorridorW || 60;
        const badgeR = Math.max(7.2, Math.min(11.0, topCorrW * 0.195));
        let bx = gp.x, by = gp.y;
        if (isStore) {
          const edgeR = projectBoard(0.955, PIT_UV[pitIdx].v, 0).x;
          bx = Math.min(gp.x + gp.rx * 1.08 + badgeR + 2, edgeR - badgeR);
          by = gp.y;
        } else {
          const oppGp = getPitScreenPos(oppositePit(pitIdx));
          const leftEdge = (pitIdx <= 5 ? oppGp.x + oppGp.rx * 1.08 : gp.x + gp.rx * 1.08);
          const rightEdge = (pitIdx <= 5 ? gp.x - gp.rx * 1.08 : oppGp.x - oppGp.rx * 1.08);
          const corrW = Math.max(badgeR * 4.4, rightEdge - leftEdge);
          bx = (pitIdx <= 5) ? (rightEdge - corrW * 0.26) : (leftEdge + corrW * 0.26);
          by = gp.y;
        }
        ctx.fillStyle = isHint
          ? '#f8de9d'
          : (countNow > 0 ? 'rgba(11, 15, 26, 0.88)' : 'rgba(11, 15, 26, 0.48)');
        ctx.strokeStyle = isHint
          ? '#ffffff'
          : (pitIdx === P1_STORE || (pitIdx <= 5 && countNow > 0) ? 'rgba(229, 190, 114, 0.78)' : 'rgba(148, 163, 184, 0.46)');
        ctx.lineWidth = isHint ? 1.8 : 1.15;
        ctx.beginPath();
        ctx.arc(bx, by, badgeR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = isHint ? '#141008' : (countNow > 0 ? '#f8fafc' : '#64748b');
        ctx.font = `900 ${Math.max(8.5, badgeR * 1.02)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(countNow), bx, by + 0.5);
        ctx.restore();
      }
    }

    // 6. Golden / Red Impact Ripples on Bowls
    for (let i = state.ripples.length - 1; i >= 0; i--) {
      const rp = state.ripples[i];
      rp.age += dt;
      if (rp.age >= rp.maxAge) { state.ripples.splice(i, 1); continue; }
      const t = rp.age / rp.maxAge;
      const gp = getPitScreenPos(rp.pitIdx);
      ctx.save();
      ctx.strokeStyle = rp.color;
      ctx.globalAlpha = (1 - t) * 0.88;
      ctx.lineWidth = Math.max(1.2, 3.2 * (1 - t));
      ctx.beginPath();
      ctx.ellipse(gp.x, gp.y, gp.rx * (0.45 + t * 0.72), gp.ry * (0.45 + t * 0.72), 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 7. 3D Parabolic Flying Gemstones (Sowing & Captures!)
    let anyLanded = false;
    for (let i = state.flyingGems.length - 1; i >= 0; i--) {
      const fg = state.flyingGems[i];
      const elapsed = nowMs - fg.startMs;
      if (elapsed < 0) continue;
      const t = Math.min(1, elapsed / fg.durMs);

      const u0 = PIT_UV[fg.fromPit].u, v0 = PIT_UV[fg.fromPit].v;
      const u1 = PIT_UV[fg.toPit].u, v1 = PIT_UV[fg.toPit].v;
      const u = u0 + (u1 - u0) * t;
      const v = v0 + (v1 - v0) * t;
      const zLift = Math.sin(t * Math.PI) * fg.peakZ;

      const groundP = projectBoard(u, v, 0);
      const airP = projectBoard(u, v, zLift);
      const gSz = groundP.unit * (0.072 + zLift * 0.055);

      // Moving shadow across timber board
      ctx.save();
      ctx.fillStyle = `rgba(0, 0, 0, ${Math.max(0.14, 0.42 - zLift * 0.45).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(groundP.x + zLift * 14, groundP.y + 5, gSz * 0.42, gSz * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Golden capture aura around soaring captured stones
      if (fg.isCapture) {
        ctx.save();
        ctx.fillStyle = 'rgba(248, 222, 157, 0.32)';
        ctx.beginPath();
        ctx.arc(airP.x, airP.y, gSz * 0.68, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      const gKey = 'gem_' + (fg.color % 6);
      if (spriteReady(gKey)) {
        ctx.drawImage(SPRITES[gKey], airP.x - gSz * 0.5, airP.y - gSz * 0.5, gSz, gSz);
      }

      if (t >= 1 && !fg.landed) {
        fg.landed = true;
        if (typeof fg.onLand === 'function') fg.onLand();
        state.flyingGems.splice(i, 1);
        anyLanded = true;
      }
    }
    if (anyLanded) {
      dom.botScore.textContent = state.visualPits[P1_STORE].length;
      dom.topScore.textContent = state.visualPits[P2_STORE].length;
    }

    // 8. Golden 3D Spark Particles
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      pt.age += dt;
      if (pt.age >= pt.maxAge) { state.particles.splice(i, 1); continue; }
      pt.vz -= 1.8 * dt;
      pt.u += pt.vu * dt;
      pt.v += pt.vv * dt;
      pt.z = Math.max(0, pt.z + pt.vz * dt);
      const pp = projectBoard(pt.u, pt.v, pt.z);
      const alpha = 1 - pt.age / pt.maxAge;
      ctx.save();
      ctx.fillStyle = pt.color;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(pp.x, pp.y, Math.max(1.4, pp.unit * 0.013 * alpha), 0, Math.PI * 2);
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
    if (!isHumanTurn()) { state.hoverPit = -1; return; }
    const pt = getCanvasPos(e);
    const pIdx = screenToPit(pt.x, pt.y);
    state.hoverPit = (pIdx >= 0 && isOwnPit(pIdx, state.turn) && state.counts[pIdx] > 0) ? pIdx : -1;
  });

  canvas.addEventListener('pointerleave', () => {
    state.hoverPit = -1;
  });

  canvas.addEventListener('pointerdown', (e) => {
    sound.unlock();
    if (!isHumanTurn()) return;
    const pt = getCanvasPos(e);
    const pIdx = screenToPit(pt.x, pt.y);
    if (pIdx < 0) return;
    if (isOwnPit(pIdx, state.turn) && state.counts[pIdx] > 0) {
      executeMove(pIdx, false);
    } else {
      sound.vibrate(10);
      state.ripples.push({ pitIdx: pIdx, age: 0, maxAge: 0.34, color: '#f87171' });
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
    showToast(`עץ לוח: ${THEMES[state.theme].name}`, 1100);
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
  dom.btnCountsToggle.addEventListener('click', () => {
    state.showCounts = !state.showCounts;
    dom.btnCountsToggle.classList.toggle('active', state.showCounts);
  });
  dom.btnRestart.addEventListener('click', () => {
    sound.unlock();
    startNewGame();
    showToast('משחק חדש התחיל! 👑', 1200);
  });

  // Setup Modal Selections
  let pendingMode = state.mode;
  let pendingDiff = state.diff;
  let pendingSeeds = state.seedsPerPit;
  let pendingAvalanche = state.avalanche;
  let pendingTheme = state.theme;

  function syncModalChoices() {
    pendingMode = state.mode;
    pendingDiff = state.diff;
    pendingSeeds = state.seedsPerPit;
    pendingAvalanche = state.avalanche;
    pendingTheme = state.theme;
    dom.modeChoices.querySelectorAll('.choice-card').forEach(b => b.classList.toggle('selected', b.dataset.mode === pendingMode));
    dom.diffChoices.querySelectorAll('.choice-card').forEach(b => b.classList.toggle('selected', b.dataset.diff === pendingDiff));
    dom.seedsChoices.querySelectorAll('.choice-card').forEach(b => b.classList.toggle('selected', Number(b.dataset.seeds) === pendingSeeds));
    dom.themeChoices.querySelectorAll('.choice-card').forEach(b => b.classList.toggle('selected', b.dataset.theme === pendingTheme));
    dom.aiConfigWrap.style.display = pendingMode === 'ai' ? 'block' : 'none';
    dom.btnToggleAvalanche.textContent = pendingAvalanche ? 'פעיל ⚡' : 'כבוי';
    dom.btnToggleAvalanche.classList.toggle('active', pendingAvalanche);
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

  dom.seedsChoices.addEventListener('click', (e) => {
    const b = e.target.closest('.choice-card');
    if (!b) return;
    pendingSeeds = Number(b.dataset.seeds);
    dom.seedsChoices.querySelectorAll('.choice-card').forEach(el => el.classList.toggle('selected', el === b));
  });

  dom.btnToggleAvalanche.addEventListener('click', () => {
    pendingAvalanche = !pendingAvalanche;
    dom.btnToggleAvalanche.textContent = pendingAvalanche ? 'פעיל ⚡' : 'כבוי';
    dom.btnToggleAvalanche.classList.toggle('active', pendingAvalanche);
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
    state.seedsPerPit = pendingSeeds;
    state.avalanche = pendingAvalanche;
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
  // 13. BOOT & 60 FPS RENDER LOOP
  // --------------------------------------------------------------------------
  syncStatsModal();
  syncModalChoices();
  startNewGame();

  let lastTs = performance.now();
  function loop(ts) {
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    renderScene(ts, dt);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
