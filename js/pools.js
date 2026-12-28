'use strict';
/*
 * Peligros del suelo con mecánica propia. Se activan con campos de POOL_KINDS (ver sectors.js):
 *   grip     hielo: agarre del jugador (el suelo normal es 16); cuanto menor, más patina
 *   portal   grietas gemelas: { cost, cd, iframes }. Cada charco lleva `pair` y sale por su `link`
 *   gas      gas inflamable: { fuse, burn, rest, dps }. Cada charco pasa por null → fuse → burn → spent
 *   tide     mareas: { low, high, times: [bajo, aviso, sube, alto, baja] }. Cambian el radio de cada charco
 * El hielo y las grietas no afectan a los jefes ni a sus copias; las grietas tampoco dejan pasar a las criaturas pesadas.
 */
(function (HF) {
  const U = HF.U;
  const CORE = 0.6;        // fracción del radio en la que la grieta te traga
  const HEAVY = 5;         // masa a partir de la cual una criatura no cabe (Coloso)
  const FOLLOW_R = 340;    // los que te ven cruzar desde tan cerca van detrás

  const TIDE_STEPS = 6;    // tamaños dibujados de cada charco con marea

  const tideRadius = (t, K, step) => t.base * (K.low + (K.high - K.low) * step / (TIDE_STEPS - 1));
  const visible = (t, r, v) => t.x + r > v.x && t.x - r < v.x + v.w && t.y + r > v.y && t.y - r < v.y + v.h;

  const Pools = {
    /* ---------------- hielo ---------------- */
    onIce(map, e) { return !!map.poolKind.grip && !(e.def && e.def.hidden) && map.inToxic(e.x, e.y); },
    /** Tras chocar con un muro, el impulso que iba contra él se pierde. */
    stopAtWall(e, ox, oy, dt) {
      const ax = (e.x - ox) / dt, ay = (e.y - oy) / dt;
      if (Math.abs(ax) < Math.abs(e.vx) * 0.9) e.vx = ax;
      if (Math.abs(ay) < Math.abs(e.vy) * 0.9) e.vy = ay;
    },

    /* ---------------- gas inflamable ---------------- */
    reset(map) { for (const t of map.toxic) { t.gas = null; t.gasT = 0; t.tick = 0; } },
    /** Una chispa en (x, y) con radio R prende los charcos que toca. */
    ignite(g, x, y, R = 0) {
      const G = g.map.poolKind.gas;
      if (!G) return;
      for (const t of g.map.toxic) {
        if (t.gas || (x - t.x) ** 2 + (y - t.y) ** 2 > (t.r * 0.8 + R) ** 2) continue;
        t.gas = 'fuse'; t.gasT = G.fuse;
        HF.Audio.play('fuse', { vol: g.sfxVol(t.x, t.y) });
      }
    },
    updateGas(dt, g) {
      const G = g.map.poolKind.gas, P = g.particles;
      for (const t of g.map.toxic) {
        if (!t.gas) continue;
        t.gasT -= dt;
        if (t.gas === 'burn') {
          t.tick -= dt;
          if (t.tick <= 0) {
            t.tick = 0.3;
            g.forEachEnemyInRadius(t.x, t.y, t.r * 0.8, (e) => {
              const dps = e.isBoss ? G.bossDps : G.dps + e.maxHp * G.share;
              g.damageEnemy(e, dps * 0.3, { x: e.x, y: e.y });
            });
            P.light(t.x, t.y, t.r * 3, '255,140,50', 0.8, 0.35);
          }
          const a = Math.random() * U.TAU, r = Math.sqrt(Math.random()) * t.r * 0.75;
          P.spawn('dot', t.x + Math.cos(a) * r, t.y + Math.sin(a) * r, U.rand(-8, 8), U.rand(-70, -30), U.rand(0.3, 0.7), 2, Math.random() < 0.5 ? '#ffb040' : '#ff6a1a', { drag: 0, add: true });
        }
        if (t.gasT > 0) continue;
        if (t.gas === 'fuse') {
          t.gas = 'burn'; t.gasT = G.burn; t.tick = 0;
          HF.Audio.play('explosion', { vol: g.sfxVol(t.x, t.y) * 0.5, pitch: 1.3 });
        } else if (t.gas === 'burn') {
          t.gas = 'spent'; t.gasT = G.rest;
          for (let i = 0; i < 4; i++) HF.FX.smoke(t.x + U.rand(-0.5, 0.5) * t.r, t.y + U.rand(-0.5, 0.5) * t.r);
        } else t.gas = null;
      }
    },
    renderGas(ctx, g, v) {
      for (const t of g.map.toxic) {
        if ((t.gas !== 'fuse' && t.gas !== 'burn') || !visible(t, t.r, v)) continue;
        if (t.gas === 'fuse') { // aviso: borde encendido que parpadea y chispas
          ctx.fillStyle = Math.floor(g.time * (g.settings.reduceFlash ? 3 : 14)) % 2 ? '#fff0a0' : '#ff8a2a';
          HF.PX.ring(ctx, t.x, t.y, Math.round(t.r * 0.85), 2);
          for (let k = 0; k < 6; k++) { const a = Math.random() * U.TAU, r = Math.random() * t.r * 0.7; ctx.fillRect(Math.round(t.x + Math.cos(a) * r), Math.round(t.y + Math.sin(a) * r), 2, 2); }
          continue;
        }
        // lenguas de fuego ancladas al charco
        const rnd = U.mulberry32(Math.round(t.x * 7 + t.y)), n = Math.round(t.r * 0.55), k = Math.min(1, t.gasT * 2);
        const tongues = Array.from({ length: n }, () => { const a = rnd() * U.TAU, r = Math.sqrt(rnd()) * t.r * 0.76; return [t.x + Math.cos(a) * r, t.y + Math.sin(a) * r, rnd() * 6, 7 + rnd() * 9]; });
        tongues.sort((a, b) => a[1] - b[1]);
        for (const [x, y, ph, size] of tongues) {
          const h = Math.round(size * k * (0.7 + 0.3 * Math.sin(Math.floor(g.time * 12) * 1.3 + ph)));
          const sway = Math.round(Math.sin(Math.floor(g.time * 10) * 0.8 + ph));
          for (const [c, w, f] of [['#c8380a', 6, 1], ['#ff8a1e', 4, 0.75], ['#ffe27a', 2, 0.45]]) {
            ctx.fillStyle = c;
            const hh = Math.round(h * f), bx = Math.round(x) - w / 2, by = Math.round(y);
            ctx.fillRect(bx, by - Math.ceil(hh / 2), w, Math.ceil(hh / 2));
            ctx.fillRect(bx + w / 4 + sway, by - hh, Math.max(1, w / 2), Math.floor(hh / 2) + 1);
          }
        }
      }
    },

    /* ---------------- mareas ---------------- */
    /** Altura de la marea de un charco: f de 0 (baja) a 1 (alta); warn: va a subir o está subiendo. */
    tideAt(kind, i, time) {
      const [low, warn, up, high, down] = kind.tide.times, cycle = low + warn + up + high + down;
      let k = (time + (i >> 1) * cycle / 3) % cycle; // los charcos simétricos van juntos; los demás, por turnos
      if (k < low) return { f: 0, warn: false };
      if ((k -= low) < warn) return { f: 0, warn: true };
      if ((k -= warn) < up) return { f: k / up, warn: true };
      if ((k -= up) < high) return { f: 1, warn: false };
      return { f: 1 - (k - high) / down, warn: false };
    },
    syncTide(map, time) {
      const K = map.poolKind.tide;
      map.toxic.forEach((t, i) => {
        const s = this.tideAt(map.poolKind, i, time);
        t.step = Math.round(s.f * (TIDE_STEPS - 1));
        t.warn = s.warn;
        t.r = tideRadius(t, K, t.step);
        t.high = t.base * K.high;
      });
    },
    renderTide(ctx, g, v) {
      for (const t of g.map.toxic) {
        if (!t.warn || !visible(t, t.high, v)) continue;
        // hasta dónde llegará: borde incandescente con brasas que lo recorren
        const R = t.high * 0.85, n = Math.round(R / 7), on = Math.floor(g.time * 8);
        ctx.fillStyle = '#ff6a1a';
        HF.PX.ring(ctx, t.x, t.y, Math.round(R), 2);
        for (let k = 0; k < n; k++) {
          const a = k / n * U.TAU, big = (k + on) % 3 === 0, z = big ? 6 : 4;
          ctx.fillStyle = big ? '#fff0b0' : '#ffa030';
          ctx.fillRect(Math.round(t.x + Math.cos(a) * R) - z / 2, Math.round(t.y + Math.sin(a) * R) - z / 2, z, z);
        }
      }
    },
    /** ¿La marea va a cubrir ese punto enseguida? */
    rising(map, x, y) {
      return !!map.poolKind.tide && map.toxic.some((t) => t.warn && (x - t.x) ** 2 + (y - t.y) ** 2 < (t.high * 0.85) ** 2);
    },

    /* ---------------- comunes ---------------- */
    /** Aspecto que debe dibujarse: { frames, x0, y0 }. Los charcos sin mecánica usan siempre el mismo. */
    look(t) {
      if (!t.looks) return t;
      const k = t.gas === 'burn' || t.gas === 'spent' ? t.gas : t.step || 0;
      return t.looks[k] || (t.looks[k] = t.makeLook(k)); // se dibuja la primera vez que se ve: así el mapa carga igual de rápido
    },
    buildLooks(map, t) {
      const K = map.poolKind;
      if (K.gas) {
        t.looks = { 0: t };
        t.makeLook = (k) => map.poolFrames(t, t.r, 'toxic_' + k);
      }
      if (K.tide) {
        t.base = t.r;
        t.looks = {};
        t.makeLook = (k) => map.poolFrames(t, tideRadius(t, K.tide, k), t.liquid, true);
      }
    },
    /** Daño por segundo que hace al jugador ese charco. */
    dps(map, t) { return t.gas === 'burn' ? map.poolKind.gas.playerDps : map.poolKind.dps; },
    update(dt, g) {
      if (g.map.poolKind.gas) this.updateGas(dt, g);
      if (g.map.poolKind.tide) this.syncTide(g.map, g.time);
    },
    render(ctx, g, v) {
      const K = g.map.poolKind;
      if (K.portal) this.renderPortals(ctx, g, v);
      if (K.gas) this.renderGas(ctx, g, v);
      if (K.tide) this.renderTide(ctx, g, v);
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
    renderPortals(ctx, g, v) {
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
