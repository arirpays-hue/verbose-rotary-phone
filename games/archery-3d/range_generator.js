/* ============================================================================
 * OmniBeat Procedural Shooting Range Generator Engine (Standalone Module)
 * Generates infinite seeded 3D Archery Courses across 5 Difficulty Tiers & 4 Biomes
 * Uses 96+ depth-sorted 3D Scenery/Prop Sprites from env_elements & fx_arrow atlases
 * ============================================================================ */
(() => {
  'use strict';

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function() {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function pick(arr, rng) {
    return arr[(rng() * arr.length) | 0];
  }

  function randRange(a, b, rng) {
    return a + rng() * (b - a);
  }

  // 5 Escalating Difficulty Profiles for Procedural Range Generation
  const DIFF_PROFILES = {
    easy: {
      id: 'easy', name: 'קל',
      distPool: [15, 25, 35],
      windMax: 1.4, gustAmp: 0.25,
      targetRadius: 0.148,
      motionPool: ['static', 'static', 'slow_h'],
      speedMul: 0.55,
      shieldChance: 0.0,
      balloonCount: 2,
      arrows: 6, passGoal: 34,
      swayAmp: 0.008,
      targetStylePool: [0, 2],
      aiTier: 'novice', scoreMult: 1.0
    },
    medium: {
      id: 'medium', name: 'בינוני',
      distPool: [35, 50],
      windMax: 3.4, gustAmp: 0.55,
      targetRadius: 0.130,
      motionPool: ['static', 'slow_h', 'rail_h', 'bob_v'],
      speedMul: 0.85,
      shieldChance: 0.18,
      balloonCount: 2,
      arrows: 6, passGoal: 40,
      swayAmp: 0.013,
      targetStylePool: [0, 1, 2],
      aiTier: 'tactical', scoreMult: 1.5
    },
    hard: {
      id: 'hard', name: 'קשה',
      distPool: [50, 65, 75],
      windMax: 5.5, gustAmp: 0.90,
      targetRadius: 0.116,
      motionPool: ['rail_h', 'bob_v', 'pendulum', 'orbit'],
      speedMul: 1.12,
      shieldChance: 0.42,
      balloonCount: 3,
      arrows: 6, passGoal: 43,
      swayAmp: 0.018,
      targetStylePool: [0, 1, 2, 3],
      aiTier: 'master', scoreMult: 2.2
    },
    expert: {
      id: 'expert', name: 'מומחה',
      distPool: [65, 75, 90],
      windMax: 7.4, gustAmp: 1.25,
      targetRadius: 0.104,
      motionPool: ['rail_h', 'pendulum', 'figure8', 'orbit'],
      speedMul: 1.38,
      shieldChance: 0.65,
      balloonCount: 3,
      arrows: 6, passGoal: 45,
      swayAmp: 0.022,
      targetStylePool: [1, 2, 3],
      aiTier: 'master', scoreMult: 3.2
    },
    master: {
      id: 'master', name: 'אגדי',
      distPool: [75, 90, 100],
      windMax: 9.2, gustAmp: 1.65,
      targetRadius: 0.094,
      motionPool: ['pendulum', 'figure8', 'orbit', 'rail_h'],
      speedMul: 1.65,
      shieldChance: 0.85,
      balloonCount: 4,
      arrows: 6, passGoal: 47,
      swayAmp: 0.026,
      targetStylePool: [2, 3],
      aiTier: 'grandmaster', scoreMult: 4.5
    }
  };

  const DIST_SIGN_INDEX = { 15: 0, 25: 1, 35: 2, 50: 3, 65: 4, 75: 5, 90: 6, 100: 7 };

  // 4 Distinct Biomes with Curated Sprite Catalogs from BOTH Atlases!
  const BIOMES = {
    meadow: {
      id: 'meadow', name: 'אחו אולימפי', bgKey: 'bg_meadow',
      trees: [{ a: 'env', r: 0, c: 0 }, { a: 'env', r: 0, c: 1 }, { a: 'env', r: 0, c: 3 }, { a: 'env', r: 0, c: 4 }, { a: 'env', r: 0, c: 5 }, { a: 'env', r: 0, c: 7 }],
      rocks: [{ a: 'env', r: 1, c: 3 }, { a: 'env', r: 1, c: 6 }, { a: 'env', r: 1, c: 7 }, { a: 'fx', r: 5, c: 4 }],
      arch:  [{ a: 'env', r: 4, c: 0 }, { a: 'env', r: 4, c: 2 }, { a: 'env', r: 4, c: 3 }, { a: 'env', r: 4, c: 7 }, { a: 'fx', r: 4, c: 0 }, { a: 'fx', r: 4, c: 4 }, { a: 'fx', r: 6, c: 0 }],
      ground:[{ a: 'env', r: 7, c: 2 }, { a: 'env', r: 7, c: 3 }, { a: 'env', r: 7, c: 4 }, { a: 'env', r: 7, c: 6 }, { a: 'fx', r: 5, c: 0 }],
      sky:   [{ a: 'env', r: 5, c: 0 }, { a: 'env', r: 5, c: 1 }, { a: 'env', r: 5, c: 2 }, { a: 'env', r: 5, c: 6 }]
    },
    alpine: {
      id: 'alpine', name: 'פסגות השלג', bgKey: 'bg_alpine',
      trees: [{ a: 'env', r: 0, c: 2 }, { a: 'env', r: 0, c: 0 }, { a: 'env', r: 0, c: 4 }],
      rocks: [{ a: 'env', r: 1, c: 4 }, { a: 'env', r: 1, c: 3 }, { a: 'fx', r: 6, c: 6 }, { a: 'fx', r: 5, c: 6 }],
      arch:  [{ a: 'env', r: 4, c: 1 }, { a: 'env', r: 4, c: 3 }, { a: 'env', r: 4, c: 6 }, { a: 'env', r: 4, c: 7 }, { a: 'fx', r: 4, c: 2 }, { a: 'fx', r: 4, c: 6 }, { a: 'fx', r: 6, c: 2 }],
      ground:[{ a: 'env', r: 7, c: 5 }, { a: 'env', r: 7, c: 6 }, { a: 'fx', r: 5, c: 2 }, { a: 'fx', r: 7, c: 6 }],
      sky:   [{ a: 'env', r: 5, c: 1 }, { a: 'env', r: 5, c: 2 }, { a: 'env', r: 5, c: 3 }]
    },
    desert: {
      id: 'desert', name: 'קניון הזהב', bgKey: 'bg_desert',
      trees: [{ a: 'env', r: 0, c: 6 }, { a: 'env', r: 1, c: 0 }, { a: 'env', r: 1, c: 1 }, { a: 'env', r: 1, c: 2 }],
      rocks: [{ a: 'env', r: 1, c: 5 }, { a: 'env', r: 1, c: 3 }, { a: 'fx', r: 6, c: 5 }, { a: 'fx', r: 5, c: 5 }],
      arch:  [{ a: 'env', r: 4, c: 0 }, { a: 'env', r: 4, c: 1 }, { a: 'env', r: 4, c: 2 }, { a: 'env', r: 4, c: 5 }, { a: 'env', r: 4, c: 6 }, { a: 'fx', r: 4, c: 1 }, { a: 'fx', r: 4, c: 5 }],
      ground:[{ a: 'env', r: 7, c: 6 }, { a: 'fx', r: 5, c: 1 }, { a: 'fx', r: 7, c: 5 }, { a: 'fx', r: 6, c: 1 }],
      sky:   [{ a: 'env', r: 5, c: 0 }, { a: 'env', r: 5, c: 3 }]
    },
    stadium: {
      id: 'stadium', name: 'אצטדיון לילה', bgKey: 'bg_stadium',
      trees: [{ a: 'env', r: 4, c: 4 }, { a: 'env', r: 4, c: 3 }, { a: 'env', r: 4, c: 7 }, { a: 'fx', r: 4, c: 2 }, { a: 'fx', r: 4, c: 3 }],
      rocks: [{ a: 'env', r: 4, c: 1 }, { a: 'env', r: 4, c: 5 }, { a: 'fx', r: 7, c: 2 }, { a: 'fx', r: 7, c: 3 }],
      arch:  [{ a: 'env', r: 4, c: 4 }, { a: 'env', r: 4, c: 7 }, { a: 'fx', r: 4, c: 6 }, { a: 'fx', r: 4, c: 7 }, { a: 'fx', r: 6, c: 2 }, { a: 'fx', r: 6, c: 3 }, { a: 'fx', r: 7, c: 7 }],
      ground:[{ a: 'env', r: 7, c: 2 }, { a: 'fx', r: 7, c: 0 }, { a: 'fx', r: 7, c: 2 }, { a: 'fx', r: 7, c: 4 }],
      sky:   [{ a: 'env', r: 5, c: 7 }, { a: 'env', r: 5, c: 7 }]
    }
  };
  const BIOME_KEYS = ['meadow', 'alpine', 'desert', 'stadium'];

  class ProceduralRangeGenerator {
    getDifficultyProfile(diffId) {
      return DIFF_PROFILES[diffId] || DIFF_PROFILES.medium;
    }

    generateCourse(diffId, stageNum, seedNum) {
      const prof = this.getDifficultyProfile(diffId);
      const rng = mulberry32(seedNum);

      // Cycle + randomize biome so every course feels visually fresh
      const biomeId = BIOME_KEYS[(stageNum - 1 + ((rng() * 2) | 0)) % BIOME_KEYS.length];
      const biome = BIOMES[biomeId];

      // Escalate slight difficulty inside Endless mode as stageNum rises!
      const stageBoost = Math.min(0.35, (stageNum - 1) * 0.045);
      const distanceM = pick(prof.distPool, rng);
      const distSignCol = DIST_SIGN_INDEX[distanceM] ?? 3;

      // Wind vector (horizontal crosswind m/s + slight vertical thermal)
      const windMag = randRange(prof.windMax * 0.25, prof.windMax * (1 + stageBoost * 0.4), rng);
      const windSign = rng() < 0.5 ? -1 : 1;
      const windBaseX = Math.round(windMag * windSign * 10) / 10;
      const windBaseY = Math.round(randRange(-0.8, 0.8, rng) * 10) / 10;

      // Target motion pattern & style
      const motion = pick(prof.motionPool, rng);
      const targetStyle = pick(prof.targetStylePool, rng);
      const radius = Math.max(0.082, prof.targetRadius * (1 - stageBoost * 0.22));
      const speed = prof.speedMul * (1 + stageBoost * 0.45);
      const standType = (motion === 'rail_h' || motion === 'slow_h') ? 'rail' : 'tripod';

      // Optional oscillating steel shield blocker on harder courses!
      let shield = null;
      if (rng() < Math.min(0.92, prof.shieldChance + stageBoost * 0.35)) {
        shield = {
          ampX: randRange(0.14, 0.24, rng),
          speed: randRange(1.2, 2.2, rng) * speed,
          phase: rng() * Math.PI * 2,
          w: radius * 0.85,
          h: radius * 1.15
        };
      }

      // Bonus floating balloons (shooting them awards +8 bonus pts & extra time in Blitz!)
      const balloons = [];
      for (let i = 0; i < prof.balloonCount; i++) {
        const side = (i % 2 === 0 ? -1 : 1);
        balloons.push({
          id: i,
          baseX: clampNum(side * randRange(0.18, 0.36, rng), -0.40, 0.40),
          baseY: randRange(-0.18, 0.08, rng),
          phase: rng() * Math.PI * 2,
          bobSpeed: randRange(1.3, 2.3, rng),
          colorIdx: (i + ((rng() * 4) | 0)) % 4,
          popped: false,
          popAge: 0
        });
      }

      // ----------------------------------------------------------------------
      // PROCEDURAL 3D DEPTH-SORTED SCENERY POPULATION (32–42 Elements!)
      // Coordinates: u ∈ [-0.52, +0.52] horizontal offset from range center,
      //              z ∈ [0.10, 0.98] depth (0.10 = far horizon, 0.98 = near foreground)
      // ----------------------------------------------------------------------
      const props = [];

      // 1. Sky elements (clouds / birds / night fireflies)
      const skyCnt = 5 + ((rng() * 4) | 0);
      for (let i = 0; i < skyCnt; i++) {
        const isBird = biomeId !== 'stadium' && i < 2;
        props.push({
          kind: isBird ? 'bird' : 'sky',
          atlas: 'env',
          row: 5,
          col: isBird ? 4 : pick(biome.sky, rng).c,
          u: randRange(-0.48, 0.48, rng),
          skyY: randRange(0.08, 0.36, rng),
          z: randRange(0.08, 0.28, rng),
          scale: randRange(0.75, 1.35, rng),
          driftSpeed: (isBird ? 0.045 : 0.008) * (rng() < 0.5 ? 1 : -1),
          phase: rng() * 6.28
        });
      }

      // 2. Far Horizon Tree/Structure Line (12–16 elements framing both sides of the target!)
      const farCnt = 12 + ((rng() * 5) | 0);
      for (let i = 0; i < farCnt; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const spr = pick(biome.trees, rng);
        props.push({
          kind: 'ground',
          atlas: spr.a, row: spr.r, col: spr.c,
          u: side * randRange(0.20, 0.52, rng),
          z: randRange(0.14, 0.42, rng),
          scale: randRange(0.88, 1.28, rng)
        });
      }

      // 3. Mid-Range Architecture, Rocks, Archways & Range Banners (10–14 elements)
      const midCnt = 10 + ((rng() * 5) | 0);
      for (let i = 0; i < midCnt; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const pool = (i % 3 === 0) ? biome.arch : biome.rocks;
        const spr = pick(pool, rng);
        props.push({
          kind: 'ground',
          atlas: spr.a, row: spr.r, col: spr.c,
          u: side * randRange(0.24, 0.50, rng),
          z: randRange(0.36, 0.72, rng),
          scale: randRange(0.78, 1.15, rng)
        });
      }

      // 4. Twin Live Fluttering Wind-Sock Flags right beside the shooting lane!
      props.push({ kind: 'windflag', atlas: 'env', row: 2, col: 0, u: -0.26, z: 0.52, scale: 0.96 });
      props.push({ kind: 'windflag', atlas: 'env', row: 2, col: 0, u:  0.29, z: 0.34, scale: 0.92 });

      // 5. Official Distance Marker Sign matching exact stage meters (15m..100m)!
      props.push({ kind: 'ground', atlas: 'env', row: 3, col: distSignCol, u: 0.25, z: 0.64, scale: 0.88 });

      // 6. Near Foreground Ground Tufts / Crates / Bollards (6–8 elements)
      const nearCnt = 6 + ((rng() * 3) | 0);
      for (let i = 0; i < nearCnt; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const spr = pick(biome.ground, rng);
        props.push({
          kind: 'ground',
          atlas: spr.a, row: spr.r, col: spr.c,
          u: side * randRange(0.28, 0.50, rng),
          z: randRange(0.66, 0.92, rng),
          scale: randRange(0.72, 1.02, rng)
        });
      }

      // Sort static depth order far -> near!
      props.sort((a, b) => a.z - b.z);

      return {
        seedHex: '#' + (seedNum & 0xFFFF).toString(16).toUpperCase().padStart(4, '0'),
        stageNum,
        diff: prof,
        biome,
        distanceM,
        windBaseX,
        windBaseY,
        gustAmp: prof.gustAmp,
        arrows: prof.arrows,
        passGoal: Math.min(prof.arrows * 10 - 3, Math.round(prof.passGoal + stageBoost * 10)),
        target: {
          style: targetStyle,
          standType,
          radius,
          motion,
          speed,
          phase: rng() * Math.PI * 2,
          ampX: motion === 'static' ? 0 : randRange(0.14, 0.24, rng),
          ampY: (motion === 'bob_v' || motion === 'figure8' || motion === 'orbit') ? randRange(0.06, 0.11, rng) : 0,
          x: 0, y: 0,
          recoil: 0
        },
        shield,
        balloons,
        props
      };
    }
  }

  function clampNum(v, a, b) { return v < a ? a : (v > b ? b : v); }

  window.OmniBeatRangeGenerator = new ProceduralRangeGenerator();
})();
