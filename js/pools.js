'use strict';
/*
 * Peligros del suelo con mecánica propia. Se activan con campos de POOL_KINDS (ver sectors.js):
 *   grip     hielo: agarre del jugador (el suelo normal es 16); cuanto menor, más patina
 *   portal   grietas gemelas: { cost, cd, iframes }. Cada charco lleva `pair` y sale por su `link`
 *   gas      charco que arde: { fuse, burn, rest, dps }. Cada uno pasa por null → fuse → burn → spent
 *              fire: solo lo prenden las explosiones y la Llamarada (las balas no)
 *              heal: { flat, share, seek }. Mientras vive cura a los enemigos; los heridos a menos de `seek` van a él
 *   tide     mareas: { low, high, times: [bajo, aviso, sube, alto, baja] }. Cambian el radio de cada charco
 *   hurts    { dps, share }: también daña a los enemigos (dps + share × su vida máxima, por segundo)
 *   jam      estática: dentro no hay minimapa ni flechas, pero ni los Artilleros ni lo que rastrea te localizan
 *   well     vacío: { range, pull, bend }. Atrae hasta range × radio, curva los proyectiles y se los traga en el centro
 * Ninguno daña ni cura a los jefes, salvo el fuego. El hielo y las grietas no afectan a los jefes ni a sus copias; las grietas tampoco dejan pasar a las criaturas pesadas.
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
    /** Una chispa en (x, y) con radio R prende los charcos que toca. fire: es fuego o explosión, no una bala. */
    ignite(g, x, y, R = 0, fire = false) {
      const G = g.map.poolKind.gas;
      if (!G || (G.fire && !fire)) return;
      for (const t of g.map.toxic) {
        if (t.gas || (x - t.x) ** 2 + (y - t.y) ** 2 > (t.r * 0.8 + R) ** 2) continue;
        if (HF.Coop.client) { // lo prende el anfitrión
          if (g.time - (t.asked ?? -9) > 0.4) { t.asked = g.time; HF.Coop.emit('ignite', Math.round(x), Math.round(y), Math.round(R), fire ? 1 : 0); }
          continue;
        }
        t.gas = 'fuse'; t.gasT = G.fuse;
        HF.Audio.play('fuse', { vol: g.sfxVol(t.x, t.y) });
      }
    },
    /** Estado de un charco según el anfitrión. */
    setGas(g, t, state) {
      const G = g.map.poolKind.gas;
      if (!G || (t.gas || null) === state) return;
      t.gas = state; t.tick = 0;
      t.gasT = state === 'fuse' ? G.fuse : state === 'burn' ? G.burn : state === 'spent' ? G.rest : 0;
      if (state === 'fuse') HF.Audio.play('fuse', { vol: g.sfxVol(t.x, t.y) });
      if (state === 'burn') HF.Audio.play('explosion', { vol: g.sfxVol(t.x, t.y) * 0.5, pitch: 1.3 });
    },
    updateGas(dt, g) {
      const G = g.map.poolKind.gas, P = g.particles, sim = !HF.Coop.client;
      for (const t of g.map.toxic) {
        if (!t.gas) { if (G.heal && sim) this.healIn(t, dt, g, G.heal); continue; }
        t.gasT -= dt;
        if (t.gas === 'burn') {
          t.tick -= dt;
          if (t.tick <= 0) {
            t.tick = 0.3;
            if (sim) g.forEachEnemyInRadius(t.x, t.y, t.r * 0.8, (e) => {
              const dps = e.isBoss ? G.bossDps : G.dps + e.maxHp * G.share;
              g.damageEnemy(e, dps * 0.3, { x: e.x, y: e.y });
            });
            P.light(t.x, t.y, t.r * 3, '255,140,50', 0.8, 0.35);
          }
          const a = Math.random() * U.TAU, r = Math.sqrt(Math.random()) * t.r * 0.75;
          P.spawn('dot', t.x + Math.cos(a) * r, t.y + Math.sin(a) * r, U.rand(-8, 8), U.rand(-70, -30), U.rand(0.3, 0.7), 2, Math.random() < 0.5 ? '#ffb040' : '#ff6a1a', { drag: 0, add: true });
        }
        if (t.gasT > 0 || !sim) { if (!sim) t.gasT = Math.max(0.05, t.gasT); continue; }
        if (t.gas === 'fuse') {
          t.gas = 'burn'; t.gasT = G.burn; t.tick = 0;
          HF.Audio.play('explosion', { vol: g.sfxVol(t.x, t.y) * 0.5, pitch: 1.3 });
        } else if (t.gas === 'burn') {
          t.gas = 'spent'; t.gasT = G.rest;
          for (let i = 0; i < 4; i++) HF.FX.smoke(t.x + U.rand(-0.5, 0.5) * t.r, t.y + U.rand(-0.5, 0.5) * t.r);
        } else t.gas = null;
      }
    },
    /** Cultivo vivo: regenera a los enemigos que tiene dentro. */
    healIn(t, dt, g, H) {
      t.tick -= dt;
      if (t.tick > 0) return;
      t.tick = 0.4;
      g.forEachEnemyInRadius(t.x, t.y, t.r * 0.85, (e, d) => {
        if (e.isBoss || e.hp >= e.maxHp || d > t.r * 0.85) return;
        e.hp = Math.min(e.maxHp, e.hp + (H.flat + e.maxHp * H.share) * 0.4);
        g.particles.text(e.x, e.y - e.r - 6, '+', '#ff9a8a', 12, 0.5);
        g.particles.spawn('ring', t.x, t.y, 0, 0, 0.4, t.r * 0.8, '#ff6a5a', { layer: -1 });
      });
    },
    /** Un herido con un cultivo cerca y a la vista va a curarse (una sola vez). */
    seekCulture(e, g, H) {
      if (e.goal && e.hp >= e.maxHp * 0.9) e.goal = null;
      if (e.sheltered || e.goal || e.hp > e.maxHp * 0.45 || e.def.range || e.def.hidden || (e.state !== 'chase' && e.state !== 'search')) return;
      const t = g.map.toxic.find((q) => !q.gas && U.dist2(q.x, q.y, e.x, e.y) < H.seek * H.seek && g.map.los(e.x, e.y, q.x, q.y));
      if (!t) return;
      e.sheltered = true;
      e.goal = { x: t.x, y: t.y, t: 4 };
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

    /* ---------------- daño a los enemigos ---------------- */
    hurtEnemies(dt, g) {
      const map = g.map, H = map.poolKind.hurts;
      map.hurtT = (map.hurtT || 0) - dt;
      if (map.hurtT > 0) return;
      map.hurtT = 0.3;
      g.enemies.forEach((e) => {
        if (!e.alive || e.invulnerable || e.def.hidden || e.state === 'latched') return;
        const t = map.poolAt(e.x, e.y);
        if (!t) return;
        g.damageEnemy(e, (H.dps + e.maxHp * H.share) * 0.3, { x: e.x, y: e.y, quiet: true });
        g.particles.burst(e.x, e.y, 3, { type: 'dot', speed: [20, 70], life: [0.3, 0.6], size: [1, 2], color: t.bubble, add: true });
      });
    },

    /* ---------------- estática ---------------- */
    renderJam(ctx, g, v) {
      const step = Math.floor(g.time * (g.settings.reduceFlash ? 2 : 15));
      for (const t of g.map.toxic) {
        if (!visible(t, t.r, v)) continue;
        const rnd = U.mulberry32(step * 97 + Math.round(t.x)), R = t.r * 0.8;
        for (let k = 0; k < t.r * 0.5; k++) { // líneas de ruido, como un televisor sin señal
          const y = (rnd() * 2 - 1) * R, w = Math.sqrt(R * R - y * y), x = (rnd() * 2 - 1) * w, n = Math.min(3 + rnd() * 12, w - x);
          ctx.fillStyle = rnd() < 0.4 ? '#ffffff' : rnd() < 0.5 ? '#8a8a98' : '#17171c';
          ctx.fillRect(Math.round(t.x + x), Math.round(t.y + y), Math.max(1, Math.round(n)), 1);
        }
      }
    },
    /** Interferencia en los bordes de la pantalla mientras estás dentro. */
    renderScreenNoise(lc, g) {
      const calm = g.settings.reduceFlash, W = lc.canvas.width, H = lc.canvas.height;
      const rnd = U.mulberry32(Math.floor(g.time * (calm ? 1.5 : 20)) + 5);
      lc.globalAlpha = calm ? 0.25 : 0.5;
      for (let k = 0; k < 230; k++) {
        const x = rnd() * W, y = rnd() * H, d = Math.hypot((x / W - 0.5) * 2, (y / H - 0.5) * 2);
        if (d < 0.62 + rnd() * 0.3) continue;
        lc.fillStyle = rnd() < 0.5 ? '#c8ccd8' : '#0a0a0e';
        lc.fillRect(Math.round(x), Math.round(y), 4 + Math.round(rnd() * 26), rnd() < 0.8 ? 1 : 2);
      }
      lc.globalAlpha = 1;
    },

    /* ---------------- vacío ---------------- */
    /** Tirón del vacío en un punto: { a: hacia dónde, f: 0..1, d, t } o null. */
    wellAt(map, x, y) {
      const W = map.poolKind.well;
      for (const t of map.toxic) {
        const R = t.r * W.range, d2 = (x - t.x) ** 2 + (y - t.y) ** 2;
        if (d2 < R * R) { const d = Math.sqrt(d2); return { a: Math.atan2(t.y - y, t.x - x), f: 1 - d / R, d, t }; }
      }
      return null;
    },
    drag(e, map, force, dt) {
      const w = this.wellAt(map, e.x, e.y);
      if (!w || w.d < 6) return;
      const s = Math.min(w.d, force * (0.35 + 0.65 * w.f) * dt);
      e.x += Math.cos(w.a) * s; e.y += Math.sin(w.a) * s;
    },
    /** Curva un proyectil. Devuelve true si el vacío se lo traga. */
    bend(pr, dt, g) {
      const W = g.map.poolKind.well;
      if (!W) return false;
      const w = this.wellAt(g.map, pr.x, pr.y);
      if (!w) return false;
      if (pr.type === 'grenade') { pr.vx += Math.cos(w.a) * 700 * w.f * dt; pr.vy += Math.sin(w.a) * 700 * w.f * dt; return false; }
      if (w.d < w.t.r * 0.32) {
        if (pr.explode) pr.detonate(g);
        else g.particles.spawn('dot', pr.x, pr.y, 0, 0, 0.25, 3, w.t.shine, { add: true });
        return true;
      }
      const turn = W.bend * w.f * dt;
      pr.angle = Math.atan2(pr.vy, pr.vx);
      pr.angle += U.clamp(U.angleDiff(pr.angle, w.a), -turn, turn);
      pr.vx = Math.cos(pr.angle) * pr.speed; pr.vy = Math.sin(pr.angle) * pr.speed;
      return false;
    },
    renderWells(ctx, g, v) {
      const W = g.map.poolKind.well, time = g.time;
      for (const t of g.map.toxic) {
        const R = t.r * W.range;
        if (!visible(t, R, v)) continue;
        // borde del tirón y brazos en espiral que caen hacia el centro
        ctx.fillStyle = t.bubble; ctx.globalAlpha = 0.45;
        for (let k = 0, n = Math.round(R / 4); k < n; k++) { const a = k / n * U.TAU + time * 0.15; ctx.fillRect(Math.round(t.x + Math.cos(a) * R), Math.round(t.y + Math.sin(a) * R), 2, 2); }
        for (let arm = 0; arm < 5; arm++) for (let k = 0; k < 13; k++) {
          const f = (k / 13 + time * 0.22) % 1, d = R * (1 - f), a = arm / 5 * U.TAU + f * 2.6 + time * 0.25;
          if (d < t.r * 0.25) continue;
          ctx.globalAlpha = Math.min(1, f * 2.5 + 0.25);
          ctx.fillStyle = f > 0.55 ? '#ffffff' : t.bubble;
          const s = f > 0.4 ? 3 : 2;
          ctx.fillRect(Math.round(t.x + Math.cos(a) * d), Math.round(t.y + Math.sin(a) * d), s, s);
        }
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#010104'; HF.PX.disc(ctx, t.x, t.y, Math.round(t.r * 0.3));
        ctx.fillStyle = t.shine; HF.PX.ring(ctx, t.x, t.y, Math.round(t.r * 0.32), 1);
      }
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
        t.makeLook = (k) => map.poolFrames(t, t.r, k === 'burn' ? 'toxic_burn' : t.liquid + '_spent');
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
      if (g.map.poolKind.hurts && !HF.Coop.client) this.hurtEnemies(dt, g);
    },
    render(ctx, g, v) {
      const K = g.map.poolKind;
      if (K.portal) this.renderPortals(ctx, g, v);
      if (K.gas) this.renderGas(ctx, g, v);
      if (K.tide) this.renderTide(ctx, g, v);
      if (K.jam) this.renderJam(ctx, g, v);
      if (K.well) this.renderWells(ctx, g, v);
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
      const K = g.map.poolKind, P = K.portal;
      p.jammed = !!K.jam && g.map.inToxic(p.x, p.y);
      if (K.well && p.dash.active <= 0) this.drag(p, g.map, K.well.pull, dt); // el dash escapa siempre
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
      if (HF.Coop.client) HF.Coop.emit('portal', Math.round(from.x), Math.round(from.y), g.map.toxic.indexOf(t)); else this.follow(g, from, t, p);
    },
    /** Los que vieron cruzar a `p` van detrás. */
    follow(g, from, t, p) {
      g.enemies.forEach((e) => {
        if (this.canCross(e) && e.hasLos && (!g.mates.length || e.tgt === p) && U.dist(e.x, e.y, from.x, from.y) < FOLLOW_R) e.goal = { x: t.x, y: t.y, t: 3.5 };
      });
    },
    updateEnemy(e, dt, g) {
      e.portalT -= dt;
      if (e.goal && (e.goal.t -= dt) <= 0) e.goal = null;
      const K = g.map.poolKind;
      if (K.gas && K.gas.heal) this.seekCulture(e, g, K.gas.heal);
      if (K.well && !e.def.hidden) this.drag(e, g.map, Math.min(K.well.pull, e.speed * 0.7), dt); // los frena, pero no los atrapa
      if (!K.portal || e.portalT > 0 || e.state === 'attack' || !this.canCross(e)) return;
      const t = this.mouth(g.map, e.x, e.y);
      if (!t || !this.cross(e, Math.atan2(e.vy, e.vx), g, t)) return;
      e.vx = e.vy = e.kx = e.ky = 0;
      e.goal = null;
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
