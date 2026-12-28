'use strict';
/*
 * Danger: indicadores de peligro (solo presentación, no modifica la lógica de combate).
 *  - Flechas hacia los enemigos que están fuera de pantalla.
 *  - Arco alrededor del jugador que señala de dónde vino el daño.
 *  - Micropausa (hit-stop) en los golpes importantes.
 */
(function (HF) {
  const U = HF.U;
  const DIRS = 32, ARC_DIRS = 48, SECTORS = 20, MAX_ARROWS = 10;
  const RANGE = 780;      // distancia máxima a la que se señala un enemigo normal
  const FEW = 5;          // con tan pocos enemigos vivos se señalan todos, estén donde estén
  const HIT_LIFE = 0.9;   // segundos que dura el arco de daño
  const STOP_SCALE = 0.04, STOP_GAP = 0.18;

  // cada clase se distingue por tamaño y forma, no solo por color
  const KIND = {
    normal: { size: 9, color: '#ff5a3a', pr: 0 },
    attack: { size: 10, color: '#ffa03a', pr: 1 },
    elite: { size: 11, color: '#ffcc3a', pr: 2, tail: 1 },
    boss: { size: 13, color: '#ff4af0', pr: 3, tail: 2 },
  };
  const cache = {};

  /** Flecha pixelada con contorno; se genera una vez por clase y dirección. */
  function arrow(kind, dir) {
    const id = kind + dir;
    if (cache[id]) return cache[id];
    const K = KIND[kind], s = K.size, half = s * 2 + 2, n = half * 2 + 1;
    const a = (dir / DIRS) * U.TAU, ca = Math.cos(a), sa = Math.sin(a);
    const chevron = (u, w) => u <= s && u >= -s * 0.7 + Math.max(0, s - Math.abs(w)) * 0.55 && Math.abs(w) <= (s - u) * 0.62;
    const solid = (x, y) => {
      const u = x * ca + y * sa, w = Math.abs(-x * sa + y * ca);
      if (chevron(u, w)) return true;
      if (K.tail === 1) return u > -s * 1.25 && u < -s * 0.8 && w < s * 0.35;
      return K.tail === 2 && chevron(u + s * 0.95, w) && !chevron(u + s * 0.25, w);
    };
    const c = U.makeCanvas(n, n), x = c.getContext('2d');
    const plot = (color, test) => {
      x.fillStyle = color;
      for (let j = -half; j <= half; j++) for (let i = -half; i <= half; i++) if (test(i, j)) x.fillRect(i + half, j + half, 1, 1);
    };
    plot('#05040a', (i, j) => solid(i, j) || solid(i - 1, j) || solid(i + 1, j) || solid(i, j - 1) || solid(i, j + 1));
    plot(K.color, solid);
    return (cache[id] = c);
  }

  /** Arco de daño: level 1..3 = fuerza del golpe (más ancho y grueso); 0 = anillo completo, sin dirección. */
  function arc(dir, level) {
    const id = level ? 'arc' + level + '_' + dir : 'ring';
    if (cache[id]) return cache[id];
    const half = 54, n = half * 2 + 1, R = 44;
    const a = (dir / ARC_DIRS) * U.TAU, w = 0.24 + level * 0.14, thick = 2 + level * 1.5;
    const solid = (x, y) => {
      const d = Math.hypot(x, y) - R;
      if (d < 0 || d > 8) return false;
      if (!level) return d < 2;
      const off = Math.abs(U.angleDiff(a, Math.atan2(y, x))) / w;
      return off < 1 && d < Math.max(1, thick * (1 - off)); // más grueso en el centro: apunta al origen
    };
    const c = U.makeCanvas(n, n), x = c.getContext('2d');
    for (let j = -half; j <= half; j++) for (let i = -half; i <= half; i++) {
      const on = solid(i, j);
      if (!on && !solid(i - 1, j) && !solid(i + 1, j) && !solid(i, j - 1) && !solid(i, j + 1)) continue;
      x.fillStyle = on ? '#ff3a2a' : '#05040a';
      x.fillRect(i + half, j + half, 1, 1);
    }
    return (cache[id] = c);
  }

  const Danger = {
    hits: [],
    stopT: 0,
    gapT: 0,

    reset() { this.hits.length = 0; this.stopT = 0; this.gapT = 0; },

    /* ---------------- micropausa ---------------- */
    /** force ignora el intervalo mínimo que evita tirones al encadenar bajas. */
    stop(g, t, force) {
      if (g.settings.hitstop === false || (this.gapT > 0 && !force)) return;
      this.stopT = Math.max(this.stopT, t);
      this.gapT = STOP_GAP + this.stopT;
    },
    /** Tiempo de juego que corresponde a dt real; nunca es cero para no perder pulsaciones. */
    step(dt) {
      this.gapT = Math.max(0, this.gapT - dt);
      const frozen = Math.min(dt, this.stopT);
      this.stopT -= frozen;
      return dt - frozen * (1 - STOP_SCALE);
    },

    /* ---------------- dirección del daño ---------------- */
    /** opts.dir = ángulo hacia el origen; si falta se calcula con opts.x / opts.y. */
    onHurt(g, amount, opts) {
      const p = g.player;
      let a = opts.dir, all = false;
      if (a === undefined) {
        if (opts.x === undefined) return;
        a = U.angleTo(p.x, p.y, opts.x, opts.y);
        all = U.dist(p.x, p.y, opts.x, opts.y) < 8; // impacto justo debajo: no hay dirección
      }
      const k = U.clamp(amount / (p.maxHp * 0.25), 0, 1);
      const near = this.hits.find((h) => h.all === all && (all || Math.abs(U.angleDiff(h.a, a)) < 0.35));
      if (near) { near.a = a; near.t = HIT_LIFE; near.k = Math.max(near.k, k); return; }
      if (this.hits.length >= 6) this.hits.shift();
      this.hits.push({ a, all, k, t: HIT_LIFE });
    },

    update(dt) {
      for (let i = this.hits.length - 1; i >= 0; i--) if ((this.hits[i].t -= dt) <= 0) this.hits.splice(i, 1);
    },

    /* ---------------- flechas ---------------- */
    /** Enemigos fuera de pantalla: uno por sector angular, los más peligrosos y cercanos primero. */
    targets(g) {
      const p = g.player, v = g.view, best = new Map();
      const all = g.aliveEnemies <= FEW;
      const add = (e, kind) => {
        const m = e.r;
        if (e.x > v.x - m && e.x < v.x + v.w + m && e.y > v.y - m && e.y < v.y + v.h + m) return;
        const d = U.dist(p.x, p.y, e.x, e.y);
        if (kind === 'normal' && !all && d > RANGE) return;
        const a = U.angleTo(v.x + v.w / 2, v.y + v.h / 2, e.x, e.y);
        const s = HF.Assets.dirIndex(a, SECTORS), cur = best.get(s), pr = KIND[kind].pr;
        if (!cur || pr > cur.pr || (pr === cur.pr && d < cur.d)) best.set(s, { e, kind, pr, d, a });
      };
      g.enemies.forEach((e) => { if (e.alive) add(e, e.elite ? 'elite' : e.state === 'attack' ? 'attack' : 'normal'); });
      const b = g.boss;
      if (b && b.alive && !b.hidden) add(b, 'boss');
      return [...best.values()].sort((i, j) => j.pr - i.pr || i.d - j.d).slice(0, MAX_ARROWS);
    },

    render(lc, g) {
      const p = g.player;
      if (!p || !p.alive || (g.state !== 'playing' && g.state !== 'paused')) return;
      if (g.settings.arrows !== false && !p.jammed) this.renderArrows(lc, g);
      if (g.settings.hitDir !== false) this.renderHits(lc, g);
    },
    /** Punto del borde para un ángulo: elipse algo hundida en las diagonales, donde están los paneles del HUD. */
    edge(g, a) {
      const v = g.view, u = g.dpr / g.pixel * g.uiFactor; // px de interfaz → px lógicos
      // en táctil los paneles están arriba y los pulgares abajo: la elipse es más estrecha
      const [ex, ey] = !HF.Touch.on ? [44, 124] : innerHeight < 600 ? [190, 84] : [120, 76];
      const rx = Math.max(60, v.w / 2 - ex * u), ry = Math.max(50, v.h / 2 - ey * u);
      const c = Math.cos(a), s = Math.sin(a);
      const k = Math.pow(Math.abs(c) ** 1.45 + Math.abs(s) ** 1.45, -1 / 1.45);
      return { x: v.w / 2 + c * rx * k, y: v.h / 2 + s * ry * k };
    },
    renderArrows(lc, g) {
      const v = g.view;
      for (const T of this.targets(g).reverse()) {
        const { x, y } = this.edge(g, T.a);
        const dir = HF.Assets.dirIndex(U.angleTo(x, y, T.e.x - v.x, T.e.y - v.y), DIRS);
        const img = arrow(T.kind, dir);
        lc.globalAlpha = T.pr >= 2 ? 1 : U.clamp(1.4 - T.d / RANGE, 0.6, 1);
        lc.drawImage(img, Math.round(x - img.width / 2), Math.round(y - img.height / 2));
      }
      lc.globalAlpha = 1;
    },
    renderHits(lc, g) {
      const p = g.player, max = g.settings.reduceFlash ? 0.6 : 0.95;
      for (const h of this.hits) {
        const img = arc(HF.Assets.dirIndex(h.a, ARC_DIRS), h.all ? 0 : 1 + Math.round(h.k * 2));
        lc.globalAlpha = Math.min(1, (h.t / HIT_LIFE) * 1.8) * max;
        lc.drawImage(img, Math.round(p.x - g.view.x - img.width / 2), Math.round(p.y - g.view.y - img.height / 2));
      }
      lc.globalAlpha = 1;
    },
  };

  HF.Danger = Danger;
})(window.HF);
