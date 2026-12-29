'use strict';
/*
 * WaveManager: crea oleadas, controla la dificultad, genera enemigos con
 * distintos patrones de aparición y detecta cuándo termina cada oleada.
 */
(function (HF) {
  const U = HF.U;
  const MIN_SPAWN_DIST = 400;

  // oleada en la que aparece por primera vez cada tipo
  const INTRO = { crawler: 1, stalker: 3, spitter: 4, warlock: 5, bloater: 6, brute: 8, swarm: 7, phantom: 12, mortar: 14, riot: 41, relay: 43 };

  // refuerzo de la fauna característica del sector en las primeras oleadas
  const EARLY = {
    mortar: (n) => 1 + Math.floor(n / 3), phantom: (n) => 2 + Math.floor(n / 2), swarm: (n) => 6 + n,
    bloater: (n) => 1 + Math.floor(n / 2), spitter: (n) => 1 + Math.floor(n / 2), stalker: (n) => 2 + Math.floor(n / 2),
    warlock: (n) => Math.floor(n / 4), brute: (n) => Math.floor(n / 4),
    riot: (n) => 1 + Math.floor(n / 3), relay: (n) => 1 + Math.floor(n / 5),
  };

  // peso de cada tipo en la amenaza total de una oleada
  const COST = { crawler: 1, stalker: 1.2, spitter: 1.6, bloater: 1.5, warlock: 4, brute: 5, swarm: 0.4, phantom: 1.9, mortar: 2.6, riot: 2.8, relay: 4 };
  const HARD = ['brute', 'warlock', 'mortar', 'riot', 'relay'];
  // protagonistas posibles de una oleada; se sortean sin repetir el anterior
  const THEMES = [
    {}, { crawler: 1.9 }, { stalker: 2.3 }, { swarm: 2.6 }, { spitter: 2, warlock: 1.4 }, { bloater: 2.2 }, { brute: 1.9, riot: 1.9 }, { phantom: 2.2, stalker: 1.4 }, { mortar: 1.8, spitter: 1.5 },
  ];

  class WaveManager {
    constructor(g) {
      this.g = g;
      this.wave = 0;
      this.state = 'intermission'; // intermission | active
      this.timer = 4;
      this.prep = false;
      this.queue = [];
      this.spawnT = 0;
      this.cfg = null;
      this.bossWave = false;
      this.maxAlive = 40;
      this.bossesDefeated = 0;
      this.lastSize = 1;     // tamaño sorteado de la oleada anterior
      this.lastTheme = null;
    }

    /**
     * Azar de cada oleada: cuántos enemigos salen (entre un 30 % menos y un 35 % más), de qué tipos y quién predomina.
     * La dificultad media no cambia, y tras una oleada muy grande nunca viene otra igual.
     */
    shuffleCounts(counts, n) {
      const gentle = n <= 2;
      const lo = this.lastSize < 0.85 ? 0.95 : gentle ? 0.8 : 0.7, hi = this.lastSize > 1.15 ? 1.05 : gentle ? 1.2 : 1.35;
      const size = this.lastSize = U.rand(lo, hi);
      const theme = this.lastTheme = U.pick(THEMES.filter((t) => t !== this.lastTheme && (t === THEMES[0] || Object.keys(t).some((k) => counts[k]))));
      // de vez en cuando se adelanta alguna criatura que aún no tocaba
      if (n >= 3 && Math.random() < 0.15) {
        const soon = Object.keys(INTRO).filter((t) => !counts[t] && INTRO[t] > n && INTRO[t] - n <= 4);
        if (soon.length) counts[U.pick(soon)] = U.randInt(1, 2);
      }
      let before = 0, after = 0;
      for (const t in counts) {
        before += counts[t] * COST[t];
        counts[t] *= U.rand(0.5, 1.5) * (theme[t] || 1);
        after += counts[t] * COST[t];
      }
      for (const t in counts) {
        const c = counts[t] * size * before / after;
        counts[t] = Math.floor(c) + (Math.random() < c % 1 ? 1 : 0);
      }
      if (!Object.values(counts).some((c) => c > 0)) counts.crawler = 4;
    }

    get remaining() {
      if (HF.Coop.client) return this.net ? this.net.remaining : 0;
      return this.queue.length + this.g.spawnMarkers.length + this.g.aliveEnemies + (this.g.boss && this.g.boss.alive ? 1 : 0);
    }
    get total() { return this.cfg ? this.cfg.total : 0; }

    /** Composición y escalado de la oleada n. */
    config(n) {
      const isBoss = n % 10 === 0;
      const mods = {
        hp: 1 + 0.1 * (n - 1) + 0.0025 * (n - 1) ** 2,
        dmg: 1 + 0.04 * (n - 1),
        speed: 1 + Math.min(0.35, 0.012 * (n - 1)),
      };
      // segundo sector: el primer muro para quien aún no tiene mejoras
      if (n > 10 && n <= 20) mods.soft = { stalker: 0.75, spitter: 0.75 };
      const elite = n < 7 ? 0 : Math.min(0.28, 0.025 * (n - 6));
      const counts = {};
      const add = (t, c) => { counts[t] = (counts[t] || 0) + Math.round(c); };

      const fixed = {
        1: { crawler: 10 },
        2: { crawler: 16 },
        3: { crawler: 12, stalker: 6 },
        4: { crawler: 12, stalker: 5, spitter: 5 },
        5: { crawler: 12, stalker: 6, spitter: 4, warlock: 2 },
        6: { crawler: 14, stalker: 6, spitter: 5, warlock: 1, bloater: 5 },
        7: { crawler: 20, stalker: 9, spitter: 6, warlock: 2, bloater: 6 },
        8: { crawler: 18, stalker: 8, spitter: 6, warlock: 2, bloater: 5, brute: 2 },
        9: { crawler: 20, stalker: 10, spitter: 7, warlock: 3, bloater: 7, brute: 3 },
      };
      // fauna característica del sector actual: aparece antes y con más frecuencia
      const fauna = (this.g.map && this.g.map.sector.fauna) || [];
      if (fixed[n]) {
        for (const t in fixed[n]) add(t, fixed[n][t]);
        if (n >= 7) add('swarm', 4 + n);
        if (n >= 3) {
          for (const t of fauna) add(t, EARLY[t] ? EARLY[t](n) : 2);
        }
      } else if (isBoss) {
        add('crawler', 6 + n * 0.6);
        add('stalker', n * 0.3);
        if (n >= 20) add('spitter', n * 0.15);
      } else {
        const budget = (30 + n * 5.5) * (n <= 20 ? 0.8 : 1); // el segundo sector no salta de golpe de 60 a 90 enemigos
        const w = {
          crawler: 1, stalker: 0.55, spitter: 0.35, bloater: 0.3,
          warlock: Math.min(0.14, 0.05 + n * 0.004), brute: Math.min(0.2, 0.06 + n * 0.005),
          swarm: 0.45, phantom: 0.22, mortar: Math.min(0.18, 0.08 + n * 0.003),
          riot: 0.12, relay: 0.05,
        };
        for (const t in w) if (n < INTRO[t] && !fauna.includes(t)) delete w[t];
        for (const t of fauna) if (w[t]) w[t] *= 2.2;
        let total = 0;
        for (const t in w) total += w[t];
        for (const t in w) add(t, (budget * (w[t] / total)) / COST[t]);
      }
      this.shuffleCounts(counts, n);

      // en cooperativo hay más enemigos; al crecer con las oleadas también aparecen más deprisa, para no alargarlas
      const crowd = this.g.mate ? HF.Coop.crowd(n) : 1, rush = this.g.mate ? crowd / HF.Coop.RULES.crowd : 1;
      if (crowd > 1) for (const t in counts) counts[t] = Math.round(counts[t] * crowd);
      const list = [];
      for (const t in counts) for (let i = 0; i < counts[t]; i++) list.push(t);
      // orden de llegada: los duros tienden a venir después, unas veces más y otras nada
      const bias = U.pick([0, 0.3, 0.6, 1]);
      const order = list.map((t) => [Math.random() + (HARD.includes(t) ? bias : 0), t]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);

      return {
        n, isBoss, mods, list: order,
        elite: elite * U.rand(0.5, 1.5),
        total: list.length + (isBoss ? 1 : 0),
        interval: Math.max(0.8, 2.2 - n * 0.07) * U.rand(0.8, 1.25),
        group: Math.round(Math.min(8, 3 + Math.floor(n / 2.5)) * rush),
        maxAlive: Math.min(80, 28 + n * 3) + (this.g.mate ? Math.round(15 + 95 * (rush - 1)) : 0),
        patterns: n < 3 ? ['groups', 'frontal'] : n < 6 ? ['groups', 'frontal', 'lateral', 'circular'] : ['groups', 'frontal', 'lateral', 'circular', 'surround', 'combined'],
      };
    }

    startNext() {
      const g = this.g;
      this.wave++;
      this.cfg = this.config(this.wave);
      this.queue = this.cfg.list.slice();
      this.maxAlive = this.cfg.maxAlive;
      this.state = 'active';
      this.prep = false;
      this.spawnT = 1;
      this.bossWave = this.cfg.isBoss;
      g.player.hitThisWave = false;
      g.respawnBarrels();
      HF.Coop.emit('wave', this.wave, this.cfg.isBoss ? 1 : 0, this.cfg.total, g.barrels.map((b) => b.i));
      g.onWaveStart(this.wave, this.cfg);
      if (this.bossWave) {
        // jefe del sector actual; el nivel sube con cada vuelta completa al complejo
        const tier = Math.max(1, Math.ceil(Math.floor(this.wave / 10) / HF.SECTOR_ORDER.length));
        g.spawnBoss(g.map.sector.boss, tier);
        this.spawnT = 6;
      }
    }

    update(dt) {
      const g = this.g;
      if (HF.Coop.client) { if (this.state === 'intermission' && !this.prep) this.timer = Math.max(0, this.timer - dt); return; }
      if (this.state === 'intermission') {
        if (!this.prep) {
          this.timer -= dt;
          if (this.timer <= 0) this.startNext();
        }
        return;
      }
      // oleada activa
      this.spawnT -= dt;
      if (this.spawnT <= 0 && this.queue.length) {
        if (g.aliveEnemies + g.spawnMarkers.length < this.maxAlive) this.spawnGroup();
        // ritmo irregular: a veces llegan dos grupos seguidos y a veces hay un respiro
        const beat = Math.random(), gap = beat < 0.18 ? 0.25 : beat > 0.9 ? 2 : U.rand(0.7, 1.4);
        this.spawnT = this.cfg.interval * gap * (this.bossWave ? 2.2 : 1);
      }
      if (!this.queue.length && !g.spawnMarkers.length && g.aliveEnemies === 0 && !(g.boss && g.boss.alive)) {
        this.complete();
      }
    }

    complete() {
      const g = this.g;
      this.state = 'intermission';
      this.prep = this.wave % 5 === 0;
      this.timer = 7;
      g.onWaveComplete(this.wave, this.prep);
    }

    skipIntermission() {
      if (HF.Coop.client) { HF.Coop.emit('ready'); return; }
      if (this.state === 'intermission') { this.prep = false; this.timer = 0; }
    }

    spawnGroup() {
      const c = this.cfg;
      const pattern = U.pick(c.patterns);
      const n = Math.min(this.queue.length, U.randInt(Math.max(1, c.group - 2), c.group));
      const pts = this.pickPoints(pattern, n);
      for (const pt of pts) {
        const type = this.queue.shift();
        if (!type) break;
        this.g.addSpawnMarker(pt.x, pt.y, type, Math.random() < c.elite, c.mods);
      }
    }

    validPoint(x, y) {
      const g = this.g, p = g.player, m = g.mate;
      if (!g.map.isFreeCircle(x, y, 22)) return false;
      if (U.dist2(x, y, p.x, p.y) < MIN_SPAWN_DIST * MIN_SPAWN_DIST) return false;
      if (m && U.dist2(x, y, m.x, m.y) < MIN_SPAWN_DIST * MIN_SPAWN_DIST) return false;
      return g.map.flowDist(x, y) < 65535;
    }

    /** Devuelve posiciones válidas según el patrón de ataque. */
    pickPoints(pattern, n) {
      const g = this.g, p = g.anchor();
      const out = [];
      const ventFallback = () => {
        const vents = g.map.spawnVents.filter((v) => this.validPoint(v.x, v.y));
        return vents.length ? U.pick(vents) : null;
      };
      const ringPoint = (ang, rMin = 460, rMax = 640) => {
        for (let k = 0; k < 8; k++) {
          const a = ang + U.rand(-0.25, 0.25) * (k + 1) * 0.5;
          const r = U.rand(rMin, rMax);
          const x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r;
          if (this.validPoint(x, y)) return { x, y };
        }
        return null;
      };
      const cluster = (c) => {
        for (let k = 0; k < 6; k++) {
          const x = c.x + U.rand(-50, 50), y = c.y + U.rand(-50, 50);
          if (g.map.isFreeCircle(x, y, 16)) return { x, y };
        }
        return { x: c.x, y: c.y };
      };

      if (pattern === 'groups') {
        const v = ventFallback();
        if (v) for (let i = 0; i < n; i++) out.push(cluster(v));
      } else if (pattern === 'frontal' || pattern === 'lateral') {
        const base = pattern === 'frontal' ? p.angle : p.angle + (Math.random() < 0.5 ? 1 : -1) * Math.PI / 2;
        for (let i = 0; i < n; i++) {
          const pt = ringPoint(base + (i - (n - 1) / 2) * 0.18);
          if (pt) out.push(pt);
        }
      } else if (pattern === 'circular' || pattern === 'surround') {
        const off = Math.random() * U.TAU;
        const rr = pattern === 'surround' ? [430, 520] : [480, 660];
        for (let i = 0; i < n; i++) {
          const pt = ringPoint(off + (i / n) * U.TAU, rr[0], rr[1]);
          if (pt) out.push(pt);
        }
      } else { // combined
        const v = ventFallback();
        for (let i = 0; i < n; i++) {
          const pt = i % 2 && v ? cluster(v) : ringPoint(Math.random() * U.TAU);
          if (pt) out.push(pt);
        }
      }
      // completar con rejillas si faltan puntos
      while (out.length < n) {
        const v = ventFallback();
        if (!v) {
          // último recurso: cualquier rejilla lejos del jugador
          const far = g.map.spawnVents.slice().sort((a, b) => U.dist2(b.x, b.y, p.x, p.y) - U.dist2(a.x, a.y, p.x, p.y))[0];
          out.push(cluster(far));
        } else out.push(cluster(v));
      }
      return out;
    }
  }

  HF.WaveManager = WaveManager;
  HF.ENEMY_INTRO = INTRO;
})(window.HF);
