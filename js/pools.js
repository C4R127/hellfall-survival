'use strict';
/*
 * Peligros del suelo con mecánica propia. Se activan con campos de POOL_KINDS (ver sectors.js):
 *   grip     hielo: agarre del jugador (el suelo normal es 16); cuanto menor, más patina
 *   portal   grietas gemelas: { cost, cd, iframes }. Cada charco lleva `pair` y sale por su `link`
 * No afectan a los jefes ni a sus copias; las grietas tampoco dejan pasar a las criaturas pesadas.
 */
(function (HF) {
  const U = HF.U;
  const CORE = 0.6;        // fracción del radio en la que la grieta te traga
  const HEAVY = 5;         // masa a partir de la cual una criatura no cabe (Coloso)
  const FOLLOW_R = 340;    // los que te ven cruzar desde tan cerca van detrás

  const Pools = {
    /* ---------------- hielo ---------------- */
    onIce(map, e) { return !!map.poolKind.grip && !(e.def && e.def.hidden) && map.inToxic(e.x, e.y); },
    /** Tras chocar con un muro, el impulso que iba contra él se pierde. */
    stopAtWall(e, ox, oy, dt) {
      const ax = (e.x - ox) / dt, ay = (e.y - oy) / dt;
      if (Math.abs(ax) < Math.abs(e.vx) * 0.9) e.vx = ax;
      if (Math.abs(ay) < Math.abs(e.vy) * 0.9) e.vy = ay;
    },

    /* ---------------- grietas gemelas ---------------- */
    canCross(e) { return e.alive && !e.isBoss && !e.def.hidden && e.def.mass < HEAVY && e.state !== 'latched'; },
    /** Grieta que está tragando ese punto. */
    mouth(map, x, y) {
      for (const t of map.toxic) if (t.link && (x - t.x) ** 2 + (y - t.y) ** 2 < (t.r * CORE) ** 2) return t;
      return null;
    },
    /** Punto libre al borde de la grieta de salida, siguiendo la dirección de entrada. */
    exit(map, t, r, dir) {
      for (let k = 0; k < 16; k++) {
        const a = dir + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 8), d = t.r + r + 8;
        const x = t.x + Math.cos(a) * d, y = t.y + Math.sin(a) * d;
        if (map.isFreeCircle(x, y, r + 2) && map.flowDist(x, y) < 65535) return { x, y };
      }
      return null;
    },
    flash(g, t, x, y) {
      g.particles.anim('fx_portalViolet', x, y, { speed: 2.2 });
      g.particles.burst(x, y, 10, { type: 'spark', speed: [60, 200], life: [0.2, 0.45], size: [1, 2], color: [t.shine, t.bubble], add: true });
      g.particles.light(x, y, 150, t.light, 0.8, 0.25);
    },
    cross(e, dir, g, t) {
      const out = this.exit(g.map, t.link, e.r, dir);
      if (!out) return null;
      const from = { x: e.x, y: e.y };
      this.flash(g, t, e.x, e.y);
      e.x = out.x; e.y = out.y;
      e.portalT = g.map.poolKind.portal.cd;
      this.flash(g, t.link, e.x, e.y);
      return from;
    },
    updatePlayer(p, dt, g) {
      p.portalT -= dt;
      const P = g.map.poolKind.portal;
      if (!P || p.portalT > 0 || !p.alive || g.state !== 'playing') return;
      const t = this.mouth(g.map, p.x, p.y);
      if (!t) return;
      const still = Math.hypot(p.vx, p.vy) < 20;
      const from = this.cross(p, still ? U.angleTo(p.x, p.y, t.x, t.y) : Math.atan2(p.vy, p.vx), g, t);
      if (!from) return;
      const cost = Math.min(P.cost, Math.max(0, p.hp - 1)); // el cruce nunca mata
      p.hp -= cost;
      p.iframes = Math.max(p.iframes, P.iframes);
      p.kx = p.ky = 0; p.pullT = 0;
      if (cost >= 1) g.particles.text(p.x, p.y - 26, '-' + Math.round(cost), t.shine, 13);
      // la cámara salta con el jugador en vez de barrer el mapa
      g.cam.x += p.x - from.x; g.cam.y += p.y - from.y;
      HF.Audio.play('summon', { pitch: 1.4 });
      g.enemies.forEach((e) => {
        if (this.canCross(e) && e.hasLos && U.dist(e.x, e.y, from.x, from.y) < FOLLOW_R) e.portalGoal = { x: t.x, y: t.y, t: 3.5 };
      });
    },
    updateEnemy(e, dt, g) {
      e.portalT -= dt;
      if (e.portalGoal && (e.portalGoal.t -= dt) <= 0) e.portalGoal = null;
      if (!g.map.poolKind.portal || e.portalT > 0 || e.state === 'attack' || !this.canCross(e)) return;
      const t = this.mouth(g.map, e.x, e.y);
      if (!t || !this.cross(e, Math.atan2(e.vy, e.vx), g, t)) return;
      e.vx = e.vy = e.kx = e.ky = 0;
      e.portalGoal = null;
      e.stuckT = 0; e.losT = 0;
      e.setState('hurt', 0.4); // sale aturdido: da tiempo a reaccionar
    },

    /** Marcas de cada pareja: 1, 2 o 3 destellos en órbita. Se apagan mientras no puedes volver a cruzar. */
    render(ctx, g, v) {
      const t = g.time, p = g.player, closed = !!p && p.portalT > 0;
      for (const q of g.map.toxic) {
        if (!q.link || q.x + q.r < v.x || q.x - q.r > v.x + v.w || q.y + q.r < v.y || q.y - q.r > v.y + v.h) continue;
        if (closed) { ctx.fillStyle = 'rgba(6,2,10,0.5)'; HF.PX.disc(ctx, q.x, q.y, Math.round(q.r * CORE)); }
        else { ctx.fillStyle = q.bubble; HF.PX.ring(ctx, q.x, q.y, Math.round(q.r * CORE - (t * 14) % (q.r * CORE - 4)), 1); }
        const n = q.pair + 1, R = q.r * 0.4;
        ctx.fillStyle = closed ? q.bubble : '#ffffff';
        for (let k = 0; k < n; k++) {
          const a = t * 1.6 + k / n * U.TAU, x = Math.round(q.x + Math.cos(a) * R), y = Math.round(q.y + Math.sin(a) * R);
          ctx.fillRect(x - 1, y - 3, 2, 6); ctx.fillRect(x - 3, y - 1, 6, 2);
        }
      }
    },
  };
  HF.Pools = Pools;
})(window.HF);
