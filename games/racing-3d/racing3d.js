/* ============================================================================
 * OmniBeat Apex GP 3D v2.0 — 148 True-3D Raymarched GT3 Supercar Frames
 * Real Tire-Grip Slip-Angle Drifting + 6-Speed Torque + Hill Gravity + Suspension
 * 4 Dedicated Racing AI Engines + Inter-Rival Avoidance + Panoramic Skylines
 * ============================================================================ */
(() => {
  'use strict';

  // --------------------------------------------------------------------------
  // 1. TRACK CONSTANTS & 3 GRAND PRIX CIRCUITS
  // --------------------------------------------------------------------------
  const SEG_LEN = 200;
  const ROAD_W = 2050;
  const CAMERA_H = 1020;
  const DRAW_DIST = 128;
  const TOTAL_LAPS = 3;

  const PLAYER_ATLAS = { cols: 15, cw: 160, ch: 104 }; // 15 yaw angles x 4 states (normal/brake/nitro/uphill)
  const RIVAL_ATLAS  = { cols: 11, cw: 136, ch: 88 };  // 11 yaw angles x 8 rows (4 liveries x 2 brake states)

  const TRACKS = {
    neon: {
      name: 'טוקיו ניאון',
      skyKey: 'sky_neon',
      grassA: '#0b1020', grassB: '#10182e',
      roadA: '#1c2335', roadB: '#222b40',
      rumbleA: '#38e8ff', rumbleB: '#f43f5e',
      laneCol: 'rgba(240, 202, 114, 0.76)',
      propKey: 'neon_pylon',
      fogCol: 'rgba(18, 24, 54, 0.55)'
    },
    coastal: {
      name: 'ריביירה שקיעה',
      skyKey: 'sky_coastal',
      grassA: '#14532d', grassB: '#166534',
      roadA: '#282e3b', roadB: '#303747',
      rumbleA: '#ef4444', rumbleB: '#f8fafc',
      laneCol: 'rgba(255, 255, 255, 0.80)',
      propKey: 'palm_tree',
      fogCol: 'rgba(124, 45, 80, 0.35)'
    },
    alpine: {
      name: 'פסגת האלפים',
      skyKey: 'sky_alpine',
      grassA: '#15803d', grassB: '#16a34a',
      roadA: '#2b3240', roadB: '#343c4d',
      rumbleA: '#dc2626', rumbleB: '#ffffff',
      laneCol: 'rgba(255, 255, 255, 0.86)',
      propKey: 'pine_tree',
      fogCol: 'rgba(147, 197, 253, 0.32)'
    }
  };

  function buildTrackSegments(trackKey) {
    const segs = [];
    const addRoad = (enter, hold, leave, curve, hill) => {
      const startY = segs.length > 0 ? segs[segs.length - 1].p2.world.y : 0;
      const endY = startY + hill * SEG_LEN;
      const total = enter + hold + leave;
      for (let i = 0; i < total; i++) {
        let c = 0;
        if (i < enter) c = curve * (i / Math.max(1, enter));
        else if (i < enter + hold) c = curve;
        else c = curve * (1 - (i - enter - hold) / Math.max(1, leave));

        const t1 = i / Math.max(1, total);
        const t2 = (i + 1) / Math.max(1, total);
        const y1 = startY + (endY - startY) * (0.5 - 0.5 * Math.cos(t1 * Math.PI));
        const y2 = startY + (endY - startY) * (0.5 - 0.5 * Math.cos(t2 * Math.PI));
        const idx = segs.length;
        segs.push({
          index: idx,
          p1: { world: { y: y1, z: idx * SEG_LEN }, screen: {} },
          p2: { world: { y: y2, z: (idx + 1) * SEG_LEN }, screen: {} },
          curve: c,
          slope: (y2 - y1) / SEG_LEN,
          sprites: [],
          cars: []
        });
      }
    };

    if (trackKey === 'neon') {
      addRoad(18, 26, 18,  0.0,  0);
      addRoad(22, 42, 22,  3.2,  14);
      addRoad(18, 30, 18, -3.8, -16);
      addRoad(16, 24, 16,  0.0,  16);
      addRoad(24, 46, 24,  4.6, -12);
      addRoad(20, 34, 20, -3.0,  10);
      addRoad(20, 28, 20,  0.0, -12);
    } else if (trackKey === 'coastal') {
      addRoad(16, 22, 16,  0.0,  0);
      addRoad(22, 38, 22, -3.4,  22);
      addRoad(18, 32, 18,  4.4, -26);
      addRoad(22, 40, 22, -4.8,  18);
      addRoad(18, 26, 18,  2.8, -14);
      addRoad(18, 28, 18,  0.0,  0);
    } else {
      addRoad(18, 28, 18,  0.0,  0);
      addRoad(22, 34, 22,  2.5,  30);
      addRoad(20, 36, 20, -4.0, -28);
      addRoad(22, 42, 22,  4.2,  24);
      addRoad(18, 28, 18, -2.8, -26);
      addRoad(18, 26, 18,  0.0,  0);
    }

    // Smoothly return track elevation to y = 0 at start/finish straight
    const smoothN = 48;
    for (let i = 0; i < smoothN; i++) {
      const idx = segs.length - smoothN + i;
      if (idx >= 0) {
        segs[idx].p1.world.y *= (1 - i / smoothN);
        segs[idx].p2.world.y *= (1 - (i + 1) / smoothN);
        segs[idx].slope = (segs[idx].p2.world.y - segs[idx].p1.world.y) / SEG_LEN;
      }
    }

    // Rich Roadside Scenery: Grandstands near start/finish, OmniBeat GP Billboards, Trees/Lamps!
    const propKey = TRACKS[trackKey].propKey;
    for (let i = 4; i < segs.length - 4; i += 4) {
      if (i <= 24 && i % 8 === 4) {
        segs[i].sprites.push({ key: 'grandstand', offset: -1.78, scale: 1.55 });
        segs[i].sprites.push({ key: 'grandstand', offset:  1.78, scale: 1.55 });
      } else if (i % 28 === 0) {
        segs[i].sprites.push({ key: 'billboard', offset: -1.52, scale: 1.38 });
      } else if (i % 28 === 16) {
        segs[i].sprites.push({ key: 'billboard', offset:  1.52, scale: 1.38 });
      } else {
        segs[i].sprites.push({ key: propKey, offset: -1.36 - (i % 3) * 0.24, scale: 1.12 });
        segs[i].sprites.push({ key: propKey, offset:  1.36 + ((i + 1) % 3) * 0.24, scale: 1.12 });
      }
    }
    return segs;
  }

  // --------------------------------------------------------------------------
  // 2. DOM REFERENCES
  // --------------------------------------------------------------------------
  const canvas = document.getElementById('roadCanvas');
  const ctx = canvas.getContext('2d');
  const dom = {
    roadStage: document.getElementById('roadStage'),
    stageToast: document.getElementById('stageToast'),
    topSub: document.getElementById('topSub'),
    btnPause: document.getElementById('btnPause'),
    pauseSvg: document.getElementById('pauseSvg'),
    btnSound: document.getElementById('btnSound'),
    soundSvg: document.getElementById('soundSvg'),
    btnMenu: document.getElementById('btnMenu'),
    posVal: document.getElementById('posVal'),
    lapVal: document.getElementById('lapVal'),
    kmhVal: document.getElementById('kmhVal'),
    gearVal: document.getElementById('gearVal'),
    timeVal: document.getElementById('timeVal'),
    slipVal: document.getElementById('slipVal'),
    lapFill: document.getElementById('lapFill'),
    nitroFill: document.getElementById('nitroFill'),
    btnSteerLeft: document.getElementById('btnSteerLeft'),
    btnSteerRight: document.getElementById('btnSteerRight'),
    btnBrake: document.getElementById('btnBrake'),
    btnNitro: document.getElementById('btnNitro'),
    setupModal: document.getElementById('setupModal'),
    btnCloseSetup: document.getElementById('btnCloseSetup'),
    diffChoices: document.getElementById('diffChoices'),
    trackChoices: document.getElementById('trackChoices'),
    statWins: document.getElementById('statWins'),
    statPodiums: document.getElementById('statPodiums'),
    statTopKmh: document.getElementById('statTopKmh'),
    btnPlayNow: document.getElementById('btnPlayNow'),
    endModal: document.getElementById('endModal'),
    endTitle: document.getElementById('endTitle'),
    endSub: document.getElementById('endSub'),
    endPosBig: document.getElementById('endPosBig'),
    endTimeBig: document.getElementById('endTimeBig'),
    endMaxKmh: document.getElementById('endMaxKmh'),
    endOvertakes: document.getElementById('endOvertakes'),
    endBestLap: document.getElementById('endBestLap'),
    btnRematch: document.getElementById('btnRematch'),
    btnEndMenu: document.getElementById('btnEndMenu')
  };

  // --------------------------------------------------------------------------
  // 3. 148-FRAME 3D SUPERCAR ATLASES & HD SCENERY LOADER
  // --------------------------------------------------------------------------
  const SPRITES = {};
  const SPRITE_LIST = [
    ['player_atlas', 'sprites/car_player_atlas.webp'],
    ['rivals_atlas', 'sprites/car_rivals_atlas.webp'],
    ['billboard',    'sprites/billboard_omnibeat.webp'],
    ['grandstand',   'sprites/grandstand.webp'],
    ['palm_tree',    'sprites/palm_tree.webp'],
    ['pine_tree',    'sprites/pine_tree.webp'],
    ['neon_pylon',   'sprites/neon_pylon.webp'],
    ['sky_neon',     'sprites/sky_neon.webp'],
    ['sky_coastal',  'sprites/sky_coastal.webp'],
    ['sky_alpine',   'sprites/sky_alpine.webp']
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
  // 4. STREAMED EXTERNAL + OFFLINE MOTORSPORT AUDIO ENGINE (sounds.json + 6-Gear Synth)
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
      this.engineOsc = null;
      this.engineOsc2 = null;
      this.engineGain = null;
      this.lastScreechMs = 0;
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
      this.startEngineHum();
    }
    startEngineHum() {
      if (this.engineOsc || !this.ctx) return;
      try {
        // Dual-harmonic V10 GT supercar exhaust synthesis (fundamental + 1.5x fifth harmonic!)
        const o1 = this.ctx.createOscillator();
        const o2 = this.ctx.createOscillator();
        const flt = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();
        o1.type = 'sawtooth'; o1.frequency.value = 62;
        o2.type = 'triangle'; o2.frequency.value = 93;
        flt.type = 'lowpass'; flt.frequency.value = 280;
        g.gain.value = 0.0001;
        o1.connect(flt); o2.connect(flt); flt.connect(g); g.connect(this.ctx.destination);
        o1.start(); o2.start();
        this.engineOsc = o1; this.engineOsc2 = o2;
        this.engineFilter = flt; this.engineGain = g;
      } catch (_) {}
    }
    updateEngineRpm(rpmNorm, nitroOn, active) {
      if (!this.engineOsc || !this.engineGain || !this.ctx) return;
      const t = this.ctx.currentTime;
      if (this.muted || !active) {
        this.engineGain.gain.setTargetAtTime(0.0001, t, 0.08);
        return;
      }
      const baseHz = 54 + rpmNorm * 165 + (nitroOn ? 44 : 0);
      this.engineOsc.frequency.setTargetAtTime(baseHz, t, 0.04);
      this.engineOsc2.frequency.setTargetAtTime(baseHz * 1.5, t, 0.04);
      this.engineFilter.frequency.setTargetAtTime(240 + rpmNorm * 820 + (nitroOn ? 450 : 0), t, 0.05);
      this.engineGain.gain.setTargetAtTime(0.022 + rpmNorm * 0.044 + (nitroOn ? 0.022 : 0), t, 0.05);
    }
    preloadManifest() {
      if (this.loadingStarted) return;
      this.loadingStarted = true;
      fetch('sounds.json?v=2.0')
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
            const maxDur = cfg.maxDur || Math.min(2.0, buf.duration);
            this.buffers[key] = { buffer: buf, offset, dur: Math.min(maxDur, Math.max(0.06, buf.duration - offset)), gain: cfg.gain || 0.85 };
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
        const limit = Math.min(ch.length, Math.floor(sr * 0.45));
        for (let i = 0; i < limit; i += 4) if (Math.abs(ch[i]) > 0.025) return Math.max(0, (i - Math.floor(sr * 0.002)) / sr);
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
          src.playbackRate.setValueAtTime(Math.max(0.65, Math.min(1.80, rate)), t);
          const g = this.ctx.createGain();
          const finalVol = Math.min(1.2, Math.max(0.05, vol * entry.gain));
          const playDur = entry.dur / Math.max(0.65, rate);
          g.gain.setValueAtTime(finalVol, t);
          if (playDur > 0.05) {
            g.gain.setValueAtTime(finalVol, t + Math.max(0.01, playDur - 0.03));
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
        if (window.OmniBeatGameBridge && typeof window.OmniBeatGameBridge.vibrate === 'function') window.OmniBeatGameBridge.vibrate(ms);
        else if (navigator.vibrate) navigator.vibrate(ms);
      } catch (_) {}
    }
    playNitro() { if (!this.muted) { this.unlock(); this.vibrate(24); this.playSample('nitro', 0.90, 1.08, 0); } }
    playCrash(panX = 0) { if (!this.muted) { this.unlock(); this.vibrate(34); this.playSample('crash', 0.94, 0.96, panX); } }
    playScreech(panX = 0) {
      const now = performance.now();
      if (now - this.lastScreechMs < 440 || this.muted) return;
      this.lastScreechMs = now;
      this.playSample('screech', 0.54, 1.02 + Math.random() * 0.12, panX);
    }
    playCountdown(isGo) {
      if (this.muted) return;
      this.unlock();
      if (isGo) { this.vibrate(26); this.playSample('engine', 0.88, 1.15, 0); this.playSample('beep', 0.90, 1.48, 0); }
      else { this.playSample('beep', 0.72, 0.96, 0); }
    }
    playLap(isFinish) {
      if (this.muted) return;
      this.unlock();
      this.vibrate(isFinish ? 45 : 22);
      this.playSample('lap', 0.92, 1.0, 0);
      if (isFinish) setTimeout(() => this.playSample('cheer', 0.68, 1.0, 0), 220);
    }
  }
  const sound = new SoundEngine();

  // --------------------------------------------------------------------------
  // 5. FOUR SEPARATE DEDICATED RACING AI ENGINES + INTER-RIVAL AVOIDANCE
  // --------------------------------------------------------------------------
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

  function avoidNearbyRivals(car, allRivals, desiredLane) {
    let lane = desiredLane;
    for (const other of allRivals) {
      if (other.id === car.id) continue;
      const dz = other.totalZ - car.totalZ;
      if (dz > 0 && dz < 1400 && Math.abs(other.offset - lane) < 0.44) {
        lane = other.offset >= 0 ? clamp(other.offset - 0.54, -0.78, 0.78) : clamp(other.offset + 0.54, -0.78, 0.78);
      }
    }
    return lane;
  }

  class NoviceRacerAI {
    constructor() { this.id = 'novice'; this.name = 'נהגי AI מתחיל'; this.elo = 'ELO 850'; this.scoreMult = 1.0; }
    updateRival(dt, car, seg, aheadSeg, playerZ, playerX, allRivals) {
      const baseSpeed = 8000 + car.tier * 280;
      const braking = Math.abs(aheadSeg.curve) > 3.2;
      const targetSpd = baseSpeed * (braking ? 0.80 : (1 - Math.min(0.16, Math.abs(seg.curve) * 0.035)));
      car.braking = braking && car.speed > targetSpd + 250;
      car.speed += (targetSpd - car.speed) * Math.min(1, dt * 3.0);
      const lane = avoidNearbyRivals(car, allRivals, car.homeLane);
      const prevOff = car.offset;
      car.offset += (lane - car.offset) * Math.min(1, dt * 1.5);
      car.latVel = (car.offset - prevOff) / Math.max(0.001, dt);
    }
  }

  class TacticalRacerAI {
    constructor() { this.id = 'tactical'; this.name = 'נהגי AI טקטיקן'; this.elo = 'ELO 1450'; this.scoreMult = 1.4; }
    updateRival(dt, car, seg, aheadSeg, playerZ, playerX, allRivals) {
      const baseSpeed = 9350 + car.tier * 330;
      const braking = Math.abs(aheadSeg.curve) > 3.4 && Math.abs(seg.curve) < 2.2;
      const apexLane = clamp(-Math.sign(seg.curve) * Math.min(0.58, Math.abs(seg.curve) * 0.14), -0.66, 0.66);
      const lane = avoidNearbyRivals(car, allRivals, Math.abs(seg.curve) > 1.1 ? apexLane : car.homeLane);
      const targetSpd = baseSpeed * (braking ? 0.84 : (1 - Math.min(0.12, Math.abs(seg.curve) * 0.022)));
      car.braking = braking;
      car.speed += (targetSpd - car.speed) * Math.min(1, dt * 3.6);
      const prevOff = car.offset;
      car.offset += (lane - car.offset) * Math.min(1, dt * 2.4);
      car.latVel = (car.offset - prevOff) / Math.max(0.001, dt);
    }
  }

  class MasterRacerAI {
    constructor() { this.id = 'master'; this.name = 'נהגי AI אמן GT'; this.elo = 'ELO 2050'; this.scoreMult = 2.0; }
    updateRival(dt, car, seg, aheadSeg, playerZ, playerX, allRivals) {
      const baseSpeed = 10450 + car.tier * 360;
      const dz = car.totalZ - playerZ;
      const braking = Math.abs(aheadSeg.curve) > 3.8 && Math.abs(seg.curve) < 2.0;
      let desired = Math.abs(seg.curve) > 0.7 ? clamp(-Math.sign(seg.curve) * 0.70, -0.74, 0.74) : car.homeLane;
      if (dz > 650 && dz < 3500 && Math.abs(seg.curve) < 1.4) desired = clamp(playerX, -0.68, 0.68);
      const lane = avoidNearbyRivals(car, allRivals, desired);
      const catchBoost = dz < -2400 ? 680 : 0;
      const targetSpd = (baseSpeed + catchBoost) * (braking ? 0.88 : (1 - Math.min(0.07, Math.abs(seg.curve) * 0.014)));
      car.braking = braking;
      car.speed += (targetSpd - car.speed) * Math.min(1, dt * 4.4);
      const prevOff = car.offset;
      car.offset += (lane - car.offset) * Math.min(1, dt * 3.2);
      car.latVel = (car.offset - prevOff) / Math.max(0.001, dt);
    }
  }

  class GrandmasterRacerAI {
    constructor() { this.id = 'grandmaster'; this.name = 'אגדות F1 AI'; this.elo = 'ELO 2550'; this.scoreMult = 3.0; }
    updateRival(dt, car, seg, aheadSeg, playerZ, playerX, allRivals) {
      const baseSpeed = 11350 + car.tier * 390;
      const dz = car.totalZ - playerZ;
      const onStraight = Math.abs(seg.curve) < 0.7;
      const braking = Math.abs(aheadSeg.curve) > 4.0 && onStraight;
      car.aiNitroTimer = (car.aiNitroTimer || 0) - dt;
      if (onStraight && !braking && car.aiNitroTimer <= 0 && dz < 4500 && dz > -8000) {
        car.aiNitroBurst = 1.4;
        car.aiNitroTimer = 6.2 + Math.random() * 3.8;
      }
      const burstBonus = (car.aiNitroBurst || 0) > 0 ? 1180 : 0;
      if (car.aiNitroBurst > 0) car.aiNitroBurst -= dt;
      let desired = !onStraight ? clamp(-Math.sign(seg.curve) * 0.74, -0.78, 0.78) : car.homeLane;
      if (onStraight && dz > 500 && dz < 4000) desired = clamp(playerX * 0.94, -0.74, 0.74);
      const lane = avoidNearbyRivals(car, allRivals, desired);
      const catchBoost = dz < -1800 ? 980 : 0;
      const targetSpd = (baseSpeed + burstBonus + catchBoost) * (braking ? 0.90 : (1 - Math.min(0.04, Math.abs(seg.curve) * 0.008)));
      car.braking = braking;
      car.speed += (targetSpd - car.speed) * Math.min(1, dt * 5.2);
      const prevOff = car.offset;
      car.offset += (lane - car.offset) * Math.min(1, dt * 4.0);
      car.latVel = (car.offset - prevOff) / Math.max(0.001, dt);
    }
  }

  const AI_ENGINES = {
    novice: new NoviceRacerAI(),
    tactical: new TacticalRacerAI(),
    master: new MasterRacerAI(),
    grandmaster: new GrandmasterRacerAI()
  };

  // --------------------------------------------------------------------------
  // 6. GAME STATE & REALISTIC GT CHASSIS PHYSICS STATE
  // --------------------------------------------------------------------------
  const STATS_KEY = 'omnibeat_apex_gp_3d_stats_v1';
  function loadStats() {
    try {
      const s = JSON.parse(localStorage.getItem(STATS_KEY) || '{}');
      return { wins: s.wins || 0, podiums: s.podiums || 0, topKmh: s.topKmh || 0 };
    } catch (_) { return { wins: 0, podiums: 0, topKmh: 0 }; }
  }
  function saveStats(st) { try { localStorage.setItem(STATS_KEY, JSON.stringify(st)); } catch (_) {} }

  const state = {
    diff: 'tactical',
    trackKey: 'neon',
    segments: buildTrackSegments('neon'),
    trackLen: 0,

    paused: true,
    raceFinished: false,
    countdown: 3.2,
    lastCountdownInt: 4,

    // Real GT Chassis Dynamics!
    playerX: 0,
    latVel: 0,           // Real lateral tire velocity (gives genuine weight & drift!)
    steerAngle: 0,       // Smooth analog steering wheel angle [-1..+1]
    driftAngle: 0,       // Chassis slip-angle in degrees [-28..+28] -> drives 15-frame 3D Car Atlas!
    drifting: false,
    totalZ: 0,
    speed: 0,
    maxSpeed: 12400,
    nitro: 100,
    nitroActive: false,
    slipstreaming: false,
    gear: 1,
    rpmNorm: 0.15,

    lap: 1,
    raceTime: 0,
    lapStartTime: 0,
    bestLapTime: Infinity,
    maxKmhMatch: 0,
    overtakes: 0,
    prevPosition: 6,
    position: 6,

    input: { left: false, right: false, analogSteer: null, brake: false, nitro: false },
    rivals: [],
    skyOffset: 0,
    shake: 0,
    sparks: [],
    smoke: [],
    toastTimer: null,
    stats: loadStats()
  };

  function getActiveAI() { return AI_ENGINES[state.diff] || AI_ENGINES.tactical; }

  function fmtTime(sec) {
    if (!isFinite(sec) || sec <= 0) return '0:00.0';
    const m = Math.floor(sec / 60);
    const s = (sec % 60).toFixed(1).padStart(4, '0');
    return `${m}:${s}`;
  }

  function showToast(msg, kind = '', ms = 1200) {
    dom.stageToast.textContent = msg;
    dom.stageToast.className = 'stage-toast show' + (kind ? ' ' + kind : '');
    if (state.toastTimer) clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => dom.stageToast.classList.remove('show'), ms);
  }

  function spawnRivals() {
    const lanes = [-0.52, 0.52, -0.34, 0.34, 0.0];
    state.rivals = [];
    for (let i = 0; i < 5; i++) {
      state.rivals.push({
        id: i,
        liveryIdx: i % 4, // 0=Ferrari Red, 1=Lambo Gold, 2=McLaren Orange, 3=Porsche Violet!
        tier: i,
        homeLane: lanes[i],
        offset: lanes[i],
        latVel: 0,
        braking: false,
        totalZ: 1450 + i * 1650,
        speed: 0,
        aiNitroTimer: 4 + i * 1.5,
        aiNitroBurst: 0
      });
    }
  }

  function startNewRace() {
    state.segments = buildTrackSegments(state.trackKey);
    state.trackLen = state.segments.length * SEG_LEN;
    state.paused = false;
    state.raceFinished = false;
    state.countdown = 3.2;
    state.lastCountdownInt = 4;

    state.playerX = 0; state.latVel = 0; state.steerAngle = 0; state.driftAngle = 0; state.drifting = false;
    state.totalZ = 0; state.speed = 0; state.nitro = 100; state.nitroActive = false; state.slipstreaming = false;
    state.gear = 1; state.rpmNorm = 0.15;

    state.lap = 1; state.raceTime = 0; state.lapStartTime = 0; state.bestLapTime = Infinity;
    state.maxKmhMatch = 0; state.overtakes = 0; state.prevPosition = 6; state.position = 6;
    state.skyOffset = 0; state.shake = 0; state.sparks = []; state.smoke = [];

    spawnRivals();
    dom.endModal.classList.add('hidden');
    syncUI();
  }

  // --------------------------------------------------------------------------
  // 7. CANVAS SIZING & PSEUDO-3D PROJECTION
  // --------------------------------------------------------------------------
  let CW = 360, CH = 480, DPR = 1;
  function resizeCanvas() {
    const rect = dom.roadStage.getBoundingClientRect();
    CW = Math.max(240, rect.width);
    CH = Math.max(240, rect.height);
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(CW * DPR);
    canvas.height = Math.round(CH * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();

  function findSegment(z) {
    const len = state.segments.length;
    return state.segments[((Math.floor(z / SEG_LEN) % len) + len) % len];
  }

  function projectPoint(p, camX, camY, camZ, camDepth, width, height) {
    const dz = Math.max(10, p.world.z - camZ);
    const scale = camDepth / dz;
    p.screen.scale = scale;
    p.screen.x = Math.round(width * 0.5 + scale * (p.world.x - camX) * width * 0.5);
    p.screen.y = Math.round(height * 0.43 - scale * (p.world.y - camY) * height * 0.5);
    p.screen.w = Math.round(scale * ROAD_W * width * 0.5);
  }

  // --------------------------------------------------------------------------
  // 8. REALISTIC GT TIRE-GRIP, DRIFT, TORQUE CURVE & MULTI-AGENT AI SIMULATION
  // --------------------------------------------------------------------------
  function stepRace(dt) {
    state.shake = Math.max(0, state.shake - dt * 3.8);
    for (let i = state.sparks.length - 1; i >= 0; i--) {
      const sp = state.sparks[i];
      sp.age += dt;
      if (sp.age >= sp.maxAge) { state.sparks.splice(i, 1); continue; }
      sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.vy += 420 * dt;
    }
    for (let i = state.smoke.length - 1; i >= 0; i--) {
      const sm = state.smoke[i];
      sm.age += dt;
      if (sm.age >= sm.maxAge) { state.smoke.splice(i, 1); continue; }
      sm.x += sm.vx * dt; sm.y += sm.vy * dt; sm.r += 34 * dt;
    }

    if (state.paused || state.raceFinished) {
      sound.updateEngineRpm(0, false, false);
      return;
    }

    if (state.countdown > 0) {
      state.countdown -= dt;
      const curInt = Math.ceil(state.countdown);
      if (curInt < state.lastCountdownInt && curInt >= 1) {
        state.lastCountdownInt = curInt;
        sound.playCountdown(false);
        showToast(`${curInt}...`, 'gold', 700);
      }
      if (state.countdown <= 0) {
        state.countdown = 0;
        sound.playCountdown(true);
        showToast('זינוק! GO!', '', 900);
      }
      sound.updateEngineRpm(0.24, false, true);
      return;
    }

    state.raceTime += dt;
    const playerSeg = findSegment(state.totalZ);

    // 1. Nitro & 6-Speed Torque + Aero Drag + Hill Gravity Physics!
    const wantNitro = state.input.nitro && state.nitro > 3 && !state.input.brake;
    if (wantNitro && !state.nitroActive) sound.playNitro();
    state.nitroActive = wantNitro;
    if (state.nitroActive) {
      state.nitro = Math.max(0, state.nitro - dt * 32);
    } else {
      const recharge = state.slipstreaming ? 24 : (state.drifting ? 18 : 5.5);
      state.nitro = Math.min(100, state.nitro + dt * recharge);
    }

    const offRoad = Math.abs(state.playerX) > 1.04;
    const speedRatio = clamp(state.speed / state.maxSpeed, 0, 1.35);

    // 6-Speed Gearbox Calculation
    const gearThresholds = [0, 0.16, 0.34, 0.52, 0.70, 0.88, 1.40];
    let gIdx = 1;
    for (let g = 1; g <= 6; g++) { if (speedRatio >= gearThresholds[g - 1]) gIdx = g; }
    state.gear = gIdx;
    const gLo = gearThresholds[gIdx - 1], gHi = gearThresholds[gIdx];
    state.rpmNorm = clamp(0.22 + ((speedRatio - gLo) / Math.max(0.1, gHi - gLo)) * 0.78, 0.15, 1.0);

    // Hill Gravity Force (uphill slows car realistically, downhill boosts top speed!)
    const hillForce = -playerSeg.slope * 2200;
    // Quadratic Aerodynamic Drag (lowered during slipstream drafting!)
    const dragCoeff = (state.slipstreaming ? 0.78 : 1.0) * (offRoad ? 2.45 : 1.0);
    const aeroDrag = speedRatio * speedRatio * 3600 * dragCoeff;
    const topCap = (state.nitroActive ? state.maxSpeed * 1.24 : state.maxSpeed) * (offRoad ? 0.58 : 1.0);

    if (state.input.brake) {
      // Strong progressive carbon-ceramic trail braking!
      state.speed = Math.max(1800, state.speed - 11400 * dt);
      if (state.speed > 5800) sound.playScreech(clamp(state.playerX, -0.8, 0.8));
    } else {
      // Realistic Torque Curve (strong punch in gears 1-3, smooth aero build in gears 4-6!)
      const engineTorque = (state.nitroActive ? 10400 : 6200) * (1.18 - speedRatio * 0.35);
      const netAccel = engineTorque + hillForce - aeroDrag;
      if (state.speed < topCap || netAccel < 0) {
        state.speed = clamp(state.speed + netAccel * dt, 0, topCap);
      } else {
        state.speed = Math.max(topCap, state.speed - 4500 * dt);
      }
    }

    // 2. Smooth Analog Steering + Tire Lateral Grip + Controlled GT Drifting!
    let targetSteer = 0;
    if (state.input.analogSteer !== null) {
      targetSteer = clamp(state.input.analogSteer, -1, 1);
    } else {
      if (state.input.left) targetSteer -= 1;
      if (state.input.right) targetSteer += 1;
    }
    state.steerAngle += (targetSteer - state.steerAngle) * (1 - Math.exp(-dt * 12.5));

    // Lateral forces: tire turn-in force + outward centrifugal corner force!
    const trailBrakeBonus = state.input.brake ? 1.24 : 1.0;
    const tireGrip = offRoad ? 4.2 : 9.2;
    const desiredLat = state.steerAngle * 2.25 * Math.max(0.32, Math.min(1.12, speedRatio)) * trailBrakeBonus;
    const centrifugal = -playerSeg.curve * 0.42 * speedRatio * speedRatio;
    state.latVel += ((desiredLat + centrifugal) - state.latVel) * (1 - Math.exp(-dt * tireGrip));
    state.playerX = clamp(state.playerX + state.latVel * dt, -1.68, 1.68);

    // Slip Angle / Drift Detection (drives the 15-angle 3D raymarched supercar yaw & tire smoke!)
    const slipDelta = (state.steerAngle * 18.0) - (centrifugal * 11.5);
    const targetDriftDeg = clamp(slipDelta, -28, 28);
    state.driftAngle += (targetDriftDeg - state.driftAngle) * (1 - Math.exp(-dt * 10.5));
    state.drifting = Math.abs(playerSeg.curve) > 2.2 && speedRatio > 0.72 && Math.abs(state.steerAngle) > 0.35 && !offRoad;

    if (state.drifting) {
      sound.playScreech(clamp(state.playerX, -0.8, 0.8));
      // Spawn volumetric tire smoke puffs behind both rear slicks!
      if (Math.random() < 0.65) {
        const smokeCol = state.nitroActive ? 'rgba(56, 232, 255, 0.36)' : 'rgba(226, 232, 240, 0.34)';
        for (const side of [-1, 1]) {
          state.smoke.push({
            x: CW * 0.5 + side * CW * 0.12,
            y: CH - 24,
            vx: -state.driftAngle * 3.2 + (Math.random() - 0.5) * 40,
            vy: -18 - Math.random() * 25,
            r: 7 + Math.random() * 6,
            color: smokeCol,
            age: 0, maxAge: 0.42
          });
        }
      }
    }

    // Parallax horizon rotation
    state.skyOffset = (state.skyOffset + playerSeg.curve * speedRatio * dt * 34) % CW;

    // Advance player Z & Lap Detection
    const prevLap = Math.floor(state.totalZ / state.trackLen) + 1;
    state.totalZ += state.speed * dt;
    const newLap = Math.floor(state.totalZ / state.trackLen) + 1;

    const kmh = Math.round((state.speed / state.maxSpeed) * 296);
    if (kmh > state.maxKmhMatch) state.maxKmhMatch = kmh;

    if (newLap > prevLap) {
      const lapDur = state.raceTime - state.lapStartTime;
      if (lapDur < state.bestLapTime) state.bestLapTime = lapDur;
      state.lapStartTime = state.raceTime;

      if (newLap > TOTAL_LAPS) {
        state.lap = TOTAL_LAPS;
        state.raceFinished = true;
        sound.playLap(true);
        sound.updateEngineRpm(0, false, false);
        syncUI();
        setTimeout(() => finishRace(), 680);
        return;
      } else {
        state.lap = newLap;
        sound.playLap(false);
        showToast(newLap === TOTAL_LAPS ? 'הקפה אחרונה! FINAL LAP!' : `הקפה ${newLap} מתוך ${TOTAL_LAPS}`, 'gold', 1350);
      }
    }

    // 3. Multi-Agent Rival AI Pack Update + Slipstream Drafting + Elastic Bump Collisions!
    const ai = getActiveAI();
    state.slipstreaming = false;
    let aheadCount = 0;

    for (const car of state.rivals) {
      const cSeg = findSegment(car.totalZ);
      const aheadSeg = findSegment(car.totalZ + 12 * SEG_LEN);
      ai.updateRival(dt, car, cSeg, aheadSeg, state.totalZ, state.playerX, state.rivals);
      car.totalZ += car.speed * dt;

      if (car.totalZ > state.totalZ) aheadCount++;

      const dz = car.totalZ - state.totalZ;
      const dx = Math.abs(car.offset - state.playerX);

      if (dz > 280 && dz < 2400 && dx < 0.28 && state.speed > 6500) {
        state.slipstreaming = true;
        state.speed = Math.min(state.maxSpeed * 1.16, state.speed + 1750 * dt);
      }

      if (Math.abs(dz) < 260 && dx < 0.34) {
        const pushSign = state.playerX >= car.offset ? 1 : -1;
        state.latVel += pushSign * 2.4;
        state.playerX = clamp(state.playerX + pushSign * 0.16, -1.55, 1.55);
        car.offset = clamp(car.offset - pushSign * 0.15, -0.82, 0.82);
        state.speed = Math.max(3600, state.speed * 0.80);
        state.shake = 0.65;
        sound.playCrash(clamp(state.playerX, -0.8, 0.8));
        for (let k = 0; k < 16; k++) {
          state.sparks.push({
            x: CW * 0.5 + (car.offset - state.playerX) * 85,
            y: CH * 0.78,
            vx: (Math.random() - 0.5) * 340,
            vy: -130 - Math.random() * 230,
            color: k % 2 === 0 ? '#f0ca72' : '#38e8ff',
            age: 0, maxAge: 0.38
          });
        }
      }
    }

    state.position = aheadCount + 1;
    if (state.position < state.prevPosition) {
      state.overtakes += (state.prevPosition - state.position);
      showToast(`עקיפה! מקום #${state.position}`, '', 850);
    }
    state.prevPosition = state.position;

    sound.updateEngineRpm(state.rpmNorm, state.nitroActive, true);
  }

  function finishRace() {
    const pos = state.position;
    const ai = getActiveAI();
    const won = pos === 1, podium = pos <= 3;

    if (won) state.stats.wins++;
    if (podium) state.stats.podiums++;
    if (state.maxKmhMatch > state.stats.topKmh) state.stats.topKmh = state.maxKmhMatch;
    saveStats(state.stats);

    const bridgeScore = Math.round(((7 - pos) * 280 + state.overtakes * 65 + state.maxKmhMatch * 2) * ai.scoreMult);
    try {
      if (window.OmniBeatGameBridge && typeof window.OmniBeatGameBridge.saveBestScore === 'function') {
        window.OmniBeatGameBridge.saveBestScore(bridgeScore);
      }
    } catch (_) {}

    dom.endTitle.textContent = won ? 'מקום ראשון על הפודיום!' : (podium ? `פודיום מרשים — מקום #${pos}!` : `סיימת במקום #${pos}`);
    dom.endSub.textContent = `${TRACKS[state.trackKey].name} • מול ${ai.name} (${ai.elo})`;
    dom.endPosBig.textContent = `#${pos}`;
    dom.endTimeBig.textContent = fmtTime(state.raceTime);
    dom.endMaxKmh.textContent = state.maxKmhMatch;
    dom.endOvertakes.textContent = state.overtakes;
    dom.endBestLap.textContent = isFinite(state.bestLapTime) ? fmtTime(state.bestLapTime) : fmtTime(state.raceTime);
    dom.endModal.classList.remove('hidden');
    syncStatsModal();
  }

  // --------------------------------------------------------------------------
  // 9. UI TELEMETRY SYNC
  // --------------------------------------------------------------------------
  function syncStatsModal() {
    dom.statWins.textContent = state.stats.wins;
    dom.statPodiums.textContent = state.stats.podiums;
    dom.statTopKmh.textContent = state.stats.topKmh;
  }

  function syncUI() {
    const ai = getActiveAI();
    const tr = TRACKS[state.trackKey] || TRACKS.neon;
    const kmh = Math.round((state.speed / state.maxSpeed) * 296);

    dom.topSub.textContent = `מול ${ai.name} (${ai.elo}) • ${tr.name}`;
    dom.posVal.textContent = `${state.position} / 6`;
    dom.lapVal.textContent = `הקפה ${state.lap} / ${TOTAL_LAPS}`;
    dom.kmhVal.textContent = `${kmh} קמ"ש`;
    dom.gearVal.textContent = state.nitroActive ? 'NITRO BOOST' : (kmh < 5 ? 'הילוך N' : `הילוך ${state.gear}`);
    dom.timeVal.textContent = fmtTime(state.raceTime);
    dom.slipVal.textContent = state.slipstreaming
      ? 'סליפסטרים +ניטרו!'
      : (state.drifting ? 'דריפט +ניטרו!' : (Math.abs(state.playerX) > 1.04 ? 'שוליים — חזור לכביש' : `עקיפות: ${state.overtakes}`));

    const lapFrac = ((state.totalZ % state.trackLen) / Math.max(1, state.trackLen)) * 100;
    dom.lapFill.style.width = clamp(lapFrac, 0, 100) + '%';
    dom.nitroFill.style.width = clamp(state.nitro, 0, 100) + '%';

    dom.pauseSvg.innerHTML = state.paused
      ? '<polygon points="6 4 20 12 6 20 6 4" fill="currentColor" stroke="none"/>'
      : '<rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/>';
  }

  // --------------------------------------------------------------------------
  // 10. PSEUDO-3D CURVED HIGHWAY RENDERER + 148-FRAME 3D SUPERCAR ATLASES
  // --------------------------------------------------------------------------
  function drawTrapezoid(x1, y1, w1, x2, y2, w2, col) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(x1 - w1, y1);
    ctx.lineTo(x2 - w2, y2);
    ctx.lineTo(x2 + w2, y2);
    ctx.lineTo(x1 + w1, y1);
    ctx.closePath();
    ctx.fill();
  }

  function renderHighway() {
    ctx.clearRect(0, 0, CW, CH);
    ctx.save();

    if (state.shake > 0.01) {
      const m = state.shake * 8;
      ctx.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m);
    }

    const tr = TRACKS[state.trackKey] || TRACKS.neon;
    const horY = Math.round(CH * 0.43);

    // 1. Seamless Parallax Studio Sky & Horizon Panorama (sky_*.webp)
    if (spriteReady(tr.skyKey)) {
      const skyIm = SPRITES[tr.skyKey];
      const drawH = horY + 26;
      const drawW = Math.max(CW, drawH * (skyIm.naturalWidth / skyIm.naturalHeight));
      const shift = -(((state.skyOffset * 1.4) % drawW) + drawW) % drawW;
      ctx.drawImage(skyIm, shift, 0, drawW, drawH);
      ctx.drawImage(skyIm, shift + drawW, 0, drawW, drawH);
      if (shift > 0) ctx.drawImage(skyIm, shift - drawW, 0, drawW, drawH);
    } else {
      ctx.fillStyle = '#070c18';
      ctx.fillRect(0, 0, CW, horY + 20);
    }

    ctx.fillStyle = tr.grassA;
    ctx.fillRect(0, horY, CW, CH - horY);

    // 2. Project 3D Curved & Hilly Road Segments Front-to-Back
    const segs = state.segments;
    const totalSegs = segs.length;
    const lapZ = ((state.totalZ % state.trackLen) + state.trackLen) % state.trackLen;
    const baseSeg = findSegment(lapZ);
    const baseIdx = baseSeg.index;
    const basePct = (lapZ % SEG_LEN) / SEG_LEN;
    const playerY = baseSeg.p1.world.y + (baseSeg.p2.world.y - baseSeg.p1.world.y) * basePct;
    const camDepth = state.nitroActive ? 0.77 : 0.86;

    for (let n = 0; n < DRAW_DIST; n++) segs[(baseIdx + n) % totalSegs].cars.length = 0;
    for (const car of state.rivals) {
      const relZ = car.totalZ - state.totalZ;
      if (relZ > -SEG_LEN && relZ < DRAW_DIST * SEG_LEN) {
        const cLapZ = ((car.totalZ % state.trackLen) + state.trackLen) % state.trackLen;
        findSegment(cLapZ).cars.push(car);
      }
    }

    let x = 0;
    let dx = -(baseSeg.curve * basePct);
    let maxY = CH;
    const drawnSegs = [];

    for (let n = 0; n < DRAW_DIST; n++) {
      const seg = segs[(baseIdx + n) % totalSegs];
      const looped = seg.index < baseIdx;
      const camZ = lapZ - (looped ? state.trackLen : 0);

      seg.p1.world.x = x;
      seg.p2.world.x = x + dx;
      projectPoint(seg.p1, state.playerX * ROAD_W, playerY + CAMERA_H, camZ, camDepth, CW, CH);
      projectPoint(seg.p2, state.playerX * ROAD_W, playerY + CAMERA_H, camZ, camDepth, CW, CH);

      x += dx;
      dx += seg.curve;

      seg.clipY = maxY;
      if (seg.p1.world.z <= camZ || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxY) continue;

      const alt = Math.floor(seg.index / 3) % 2 === 0;
      const isStartLine = seg.index < 3;
      const y1 = seg.p1.screen.y, y2 = seg.p2.screen.y;
      const x1 = seg.p1.screen.x, x2 = seg.p2.screen.x;
      const w1 = seg.p1.screen.w, w2 = seg.p2.screen.w;

      ctx.fillStyle = alt ? tr.grassA : tr.grassB;
      ctx.fillRect(0, y2, CW, y1 - y2 + 1);

      const r1 = w1 * 0.14, r2 = w2 * 0.14;
      const curbCol = isStartLine ? '#ffffff' : (alt ? tr.rumbleA : tr.rumbleB);
      drawTrapezoid(x1 - w1 - r1 * 0.5, y1, r1 * 0.5, x2 - w2 - r2 * 0.5, y2, r2 * 0.5, curbCol);
      drawTrapezoid(x1 + w1 + r1 * 0.5, y1, r1 * 0.5, x2 + w2 + r2 * 0.5, y2, r2 * 0.5, curbCol);

      drawTrapezoid(x1, y1, w1, x2, y2, w2, isStartLine ? '#f8fafc' : (alt ? tr.roadA : tr.roadB));

      if (isStartLine) {
        const checks = 10;
        for (let k = 0; k < checks; k++) {
          if ((k + seg.index) % 2 === 0) {
            const fc = -1 + ((k + 0.5) * 2) / checks;
            const fw = 1 / checks;
            drawTrapezoid(x1 + w1 * fc, y1, w1 * fw, x2 + w2 * fc, y2, w2 * fw, '#0f172a');
          }
        }
      } else if (alt) {
        const l1 = Math.max(1, w1 * 0.022), l2 = Math.max(1, w2 * 0.022);
        drawTrapezoid(x1 - w1 * 0.34, y1, l1, x2 - w2 * 0.34, y2, l2, tr.laneCol);
        drawTrapezoid(x1 + w1 * 0.34, y1, l1, x2 + w2 * 0.34, y2, l2, tr.laneCol);
      }

      maxY = y2;
      drawnSegs.push(seg);
    }

    // Soft atmospheric horizon haze right at the far vanishing edge!
    const fogH = 34;
    const fogG = ctx.createLinearGradient(0, horY - 4, 0, horY + fogH);
    fogG.addColorStop(0, tr.fogCol);
    fogG.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = fogG;
    ctx.fillRect(0, horY - 4, CW, fogH);

    // 3. Painter's Algorithm Back-to-Front: Scenery + Grandstands + OmniBeat Gantry + 88-Frame 3D Rival Cars!
    for (let i = drawnSegs.length - 1; i >= 0; i--) {
      const seg = drawnSegs[i];
      const sc = seg.p1.screen.scale;
      const sx = seg.p1.screen.x;
      const sy = seg.p1.screen.y;
      const sw = seg.p1.screen.w;

      // Overhead Start/Finish OmniBeat GP Steel Truss Gantry Arch at segment 0!
      if (seg.index === 0 && sw > 18) {
        const postH = sw * 0.94;
        const postW = Math.max(4, sw * 0.075);
        ctx.save();
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(sx - sw - postW, sy - postH, postW, postH);
        ctx.fillRect(sx + sw, sy - postH, postW, postH);
        if (spriteReady('billboard')) {
          ctx.drawImage(SPRITES.billboard, sx - sw * 1.06, sy - postH - sw * 0.34, sw * 2.12, sw * 0.48);
        }
        ctx.restore();
      }

      // Roadside Scenery, Grandstands & OmniBeat GP Billboards
      for (const sp of seg.sprites) {
        if (!spriteReady(sp.key)) continue;
        const im = SPRITES[sp.key];
        const drawW = (im.naturalWidth * sc * 2.4 * sp.scale) * (CW / 360);
        const drawH = (im.naturalHeight * sc * 2.4 * sp.scale) * (CW / 360);
        if (drawW < 6 || drawH < 6) continue;
        const px = sx + sp.offset * sw - drawW * 0.5;
        const py = sy - drawH;
        if (seg.clipY <= py) continue;
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, CW, seg.clipY);
        ctx.clip();
        ctx.drawImage(im, px, py, drawW, drawH);
        ctx.restore();
      }

      // 88-Frame True-3D Raymarched Rival Supercars (Dynamic 3D Yaw + Active LED Brake Lights!)
      if (spriteReady('rivals_atlas')) {
        for (const car of seg.cars) {
          const drawW = Math.max(16, sw * 0.56);
          const drawH = drawW * (RIVAL_ATLAS.ch / RIVAL_ATLAS.cw);
          const cxCar = sx + car.offset * sw;
          const py = sy - drawH * 0.88;
          if (py >= seg.clipY) continue;

          // Compute real 3D viewing yaw angle based on relative lane position + corner curvature + steering!
          const viewYawDeg = clamp((car.offset - state.playerX) * -14 + seg.curve * 3.2 + (car.latVel || 0) * 6.0, -24, 24);
          const col = clamp(Math.round(((viewYawDeg + 24) / 48) * (RIVAL_ATLAS.cols - 1)), 0, RIVAL_ATLAS.cols - 1);
          const row = car.liveryIdx * 2 + (car.braking ? 1 : 0);

          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, CW, seg.clipY);
          ctx.clip();
          ctx.drawImage(
            SPRITES.rivals_atlas,
            col * RIVAL_ATLAS.cw, row * RIVAL_ATLAS.ch, RIVAL_ATLAS.cw, RIVAL_ATLAS.ch,
            cxCar - drawW * 0.5, py, drawW, drawH
          );
          ctx.restore();
        }
      }
    }

    // 4. Tire Drift Smoke Clouds behind Player Car
    for (const sm of state.smoke) {
      const a = 1 - sm.age / sm.maxAge;
      ctx.save();
      ctx.fillStyle = sm.color;
      ctx.globalAlpha = a;
      ctx.beginPath();
      ctx.arc(sm.x, sm.y, sm.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 5. Speed-Lines Tunnel Effect during Nitro Boost
    if (state.nitroActive) {
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 232, 255, 0.34)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 14; i++) {
        const ang = (i / 14) * Math.PI * 2 + (state.raceTime * 4.5) % 1;
        const r0 = Math.min(CW, CH) * 0.28;
        const r1 = Math.max(CW, CH) * 0.74;
        ctx.beginPath();
        ctx.moveTo(CW * 0.5 + Math.cos(ang) * r0, horY + Math.sin(ang) * r0);
        ctx.lineTo(CW * 0.5 + Math.cos(ang) * r1, horY + Math.sin(ang) * r1);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 6. 60-Frame True-3D Raymarched Player GT Supercar (15 Smooth 3D Yaw Angles x 4 Dynamic States!)
    if (spriteReady('player_atlas')) {
      const carW = Math.min(CW * 0.52, CH * 0.44);
      const carH = carW * (PLAYER_ATLAS.ch / PLAYER_ATLAS.cw);
      const bounce = state.speed > 500
        ? Math.sin(state.totalZ * 0.036) * (Math.abs(state.playerX) > 1.04 ? 4.8 : 1.4)
        : 0;
      const carX = CW * 0.5 - carW * 0.5;
      const carY = CH - carH - 8 + bounce;

      // Select exact 3D Yaw Column (0..14) from real chassis drift/steering angle!
      const col = clamp(Math.round(((state.driftAngle + 28) / 56) * (PLAYER_ATLAS.cols - 1)), 0, PLAYER_ATLAS.cols - 1);
      // Select Dynamic Row: 0=Normal, 1=Braking, 2=Nitro Afterburner, 3=Uphill Climb!
      const row = state.nitroActive ? 2 : (state.input.brake ? 1 : (baseSeg.slope > 0.14 ? 3 : 0));

      if (state.slipstreaming) {
        ctx.save();
        ctx.strokeStyle = 'rgba(56, 232, 255, 0.62)';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(CW * 0.5, carY + carH * 0.45, carW * 0.50, Math.PI * 1.12, Math.PI * 1.88);
        ctx.stroke();
        ctx.restore();
      }

      ctx.drawImage(
        SPRITES.player_atlas,
        col * PLAYER_ATLAS.cw, row * PLAYER_ATLAS.ch, PLAYER_ATLAS.cw, PLAYER_ATLAS.ch,
        carX, carY, carW, carH
      );
    }

    // 7. Collision Metal Sparks
    for (const sp of state.sparks) {
      const a = 1 - sp.age / sp.maxAge;
      ctx.save();
      ctx.fillStyle = sp.color;
      ctx.globalAlpha = a;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 2.5 + a * 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  // --------------------------------------------------------------------------
  // 11. ANALOG DRAG STEERING + TACTILE TOUCH PADS + KEYBOARD CONTROLS
  // --------------------------------------------------------------------------
  function bindHoldButton(el, prop) {
    const down = (e) => { e.preventDefault(); sound.unlock(); state.input[prop] = true; el.classList.add('pressed'); };
    const up   = (e) => { e.preventDefault(); state.input[prop] = false; el.classList.remove('pressed'); };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('pointerleave', up);
  }
  bindHoldButton(dom.btnSteerLeft, 'left');
  bindHoldButton(dom.btnSteerRight, 'right');
  bindHoldButton(dom.btnBrake, 'brake');
  bindHoldButton(dom.btnNitro, 'nitro');

  // Smooth Analog Steering directly on the canvas (drag left/right from initial touch point!)
  let dragSteerId = null, dragOriginX = 0;
  canvas.addEventListener('pointerdown', (e) => {
    sound.unlock();
    dragSteerId = e.pointerId;
    const rect = canvas.getBoundingClientRect();
    dragOriginX = e.clientX - rect.left;
    // Slight immediate nudge if tapping left or right edge
    const normX = (dragOriginX / rect.width - 0.5) * 2;
    state.input.analogSteer = Math.abs(normX) > 0.22 ? clamp(normX * 1.15, -1, 1) : 0;
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId !== dragSteerId) return;
    const rect = canvas.getBoundingClientRect();
    const curX = e.clientX - rect.left;
    const delta = curX - dragOriginX;
    state.input.analogSteer = clamp(delta / Math.max(55, rect.width * 0.24), -1, 1);
  });
  function endCanvasSteer(e) {
    if (e.pointerId === dragSteerId) {
      dragSteerId = null;
      state.input.analogSteer = null;
    }
  }
  canvas.addEventListener('pointerup', endCanvasSteer);
  canvas.addEventListener('pointercancel', endCanvasSteer);

  window.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') state.input.left = true;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') state.input.right = true;
    if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') state.input.brake = true;
    if (e.key === ' ' || e.key === 'Shift' || e.key === 'ArrowUp') state.input.nitro = true;
  });
  window.addEventListener('keyup', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') state.input.left = false;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') state.input.right = false;
    if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') state.input.brake = false;
    if (e.key === ' ' || e.key === 'Shift' || e.key === 'ArrowUp') state.input.nitro = false;
  });

  dom.btnPause.addEventListener('click', () => { if (!state.raceFinished) { state.paused = !state.paused; syncUI(); } });
  dom.btnSound.addEventListener('click', () => {
    sound.muted = !sound.muted;
    dom.soundSvg.innerHTML = sound.muted
      ? '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/>'
      : '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a9.5 9.5 0 0 1 0 14"/>';
  });
  dom.btnMenu.addEventListener('click', () => { state.paused = true; syncStatsModal(); syncModalChoices(); syncUI(); dom.setupModal.classList.remove('hidden'); });
  dom.btnCloseSetup.addEventListener('click', () => { dom.setupModal.classList.add('hidden'); state.paused = false; syncUI(); });

  let pendingDiff = state.diff, pendingTrack = state.trackKey;
  function syncModalChoices() {
    pendingDiff = state.diff; pendingTrack = state.trackKey;
    dom.diffChoices.querySelectorAll('.choice-card').forEach(b => b.classList.toggle('selected', b.dataset.diff === pendingDiff));
    dom.trackChoices.querySelectorAll('.choice-card').forEach(b => b.classList.toggle('selected', b.dataset.track === pendingTrack));
  }
  dom.diffChoices.addEventListener('click', (e) => {
    const b = e.target.closest('.choice-card');
    if (!b) return;
    pendingDiff = b.dataset.diff;
    dom.diffChoices.querySelectorAll('.choice-card').forEach(el => el.classList.toggle('selected', el === b));
  });
  dom.trackChoices.addEventListener('click', (e) => {
    const b = e.target.closest('.choice-card');
    if (!b) return;
    pendingTrack = b.dataset.track;
    dom.trackChoices.querySelectorAll('.choice-card').forEach(el => el.classList.toggle('selected', el === b));
  });
  dom.btnPlayNow.addEventListener('click', () => { sound.unlock(); state.diff = pendingDiff; state.trackKey = pendingTrack; dom.setupModal.classList.add('hidden'); startNewRace(); });
  dom.btnRematch.addEventListener('click', () => { sound.unlock(); startNewRace(); });
  dom.btnEndMenu.addEventListener('click', () => { dom.endModal.classList.add('hidden'); syncStatsModal(); syncModalChoices(); dom.setupModal.classList.remove('hidden'); });

  // --------------------------------------------------------------------------
  // 12. BOOT & 60 FPS RENDER LOOP
  // --------------------------------------------------------------------------
  state.trackLen = state.segments.length * SEG_LEN;
  spawnRivals();
  syncStatsModal();
  syncModalChoices();
  syncUI();

  let lastTs = performance.now(), hudAccum = 0;
  function loop(ts) {
    const dt = Math.min(0.04, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    stepRace(dt);
    renderHighway();
    hudAccum += dt;
    if (hudAccum >= 0.08) { hudAccum = 0; syncUI(); }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
