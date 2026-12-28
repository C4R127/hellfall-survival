'use strict';
/*
 * Poderes del personaje: la segunda habilidad (tecla F), que se desbloquea en el árbol de mejoras y se
 * elige antes de empezar la partida. Añadir uno: su ficha en POWERS, su nodo en el árbol (upgrade.js) y su icono.
 *   cd      recarga de cada uso           dur     segundos activo (0 = instantáneo)
 *   use(p, g)          al activarlo       tick(p, g, dt)   mientras dura
 * También viven aquí los estados que dejan en los enemigos: arder y quedar congelado.
 */
(function (HF) {
  const U = HF.U;

  const FLAME = { range: 215, half: 0.42, dmg: 14, every: 0.2, burn: 3, burnDps: 10 };
  const CRYO = { r: 240, dmg: 20, freeze: 3, chill: 4 };
  const TURRET = { life: 10, rate: 5, dmg: 10, range: 430, turn: 9 };

  /** Distancia libre desde (x, y) en una dirección. */
  const reach = (g, x, y, a, max) => {
    let d = 0;
    while (d < max && !g.map.blocksShot(x + Math.cos(a) * (d + 12), y + Math.sin(a) * (d + 12))) d += 12;
    return Math.min(d, max);
  };

  const POWERS = {
    flame: {
      id: 'flame', name: 'Llamarada', color: '#ff9a3a', cd: 18, dur: 2.4,
      desc: 'Cono de fuego durante 2,4 s: quema, rodea escudos y prende gas, cultivos y barriles.',
      use(p) { p.special.tickT = 0; HF.Audio.play('shoot_launcher', { vol: 0.7, pitch: 0.7 }); },
      tick(p, g, dt) {
        const S = p.special, F = FLAME, P = g.particles, a = p.angle, ox = p.x + Math.cos(a) * 20, oy = p.y + Math.sin(a) * 20;
        Powers.flameFx(p, g);
        S.tickT -= dt;
        if (S.tickT > 0) return;
        S.tickT += F.every;
        P.light(ox + Math.cos(a) * 80, oy + Math.sin(a) * 80, 230, '255,150,60', 0.9, 0.25);
        HF.Audio.play('spit', { vol: 0.8, pitch: 0.6 });
        const inCone = (x, y, r) => {
          const d = U.dist(p.x, p.y, x, y);
          return d < F.range + r && (d < r + p.r + 8 || Math.abs(U.angleDiff(a, U.angleTo(p.x, p.y, x, y))) < F.half + Math.atan2(r, d) * 0.7) && g.map.los(p.x, p.y, x, y);
        };
        g.forEachEnemyInRadius(p.x, p.y, F.range, (e) => {
          if (e.invulnerable || !inCone(e.x, e.y, e.r)) return;
          // sin dirección: el fuego rodea el escudo del Baluarte
          g.damageEnemy(e, F.dmg * p.dmgTotal, { x: e.x, y: e.y, quiet: true });
          e.burnT = F.burn; e.burnDps = F.burnDps * p.dmgTotal;
          if (HF.Coop.client) HF.Coop.emit('afflict', e.isBoss ? 65535 : e.nid, e.burnT, e.burnDps, 0);
        });
        for (const b of g.barrels) if (b.alive && inCone(b.x, b.y, b.r)) g.hitBarrel(b, 9);
        for (let d = 40, max = reach(g, p.x, p.y, a, F.range); d <= max; d += 50) HF.Pools.ignite(g, p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, d * 0.3, true);
      },
    },
    cryo: {
      id: 'cryo', name: 'Criopulso', color: '#8adcff', cd: 15, dur: 0,
      desc: 'Congela 3 s a los enemigos cercanos. A los jefes los frena 4 s.',
      use(p, g) {
        Powers.cryoFx(p.x, p.y, g);
        HF.Coop.emit('fx', 'cryo', Math.round(p.x), Math.round(p.y));
        g.shake(5);
        g.forEachEnemyInRadius(p.x, p.y, CRYO.r, (e) => {
          if (HF.Coop.client) HF.Coop.emit('afflict', e.isBoss ? 65535 : e.nid, 0, 0, 1); else Powers.freeze(e, p, g);
          g.damageEnemy(e, CRYO.dmg * p.dmgTotal, { x: e.x, y: e.y, quiet: true });
        });
        p.latched = 0;
      },
    },
    turret: {
      id: 'turret', name: 'Torreta', color: '#ffd04a', cd: 24, dur: 0,
      desc: 'Despliega una torreta que dispara sola durante 10 s.',
      use(p, g) {
        const d = reach(g, p.x, p.y, p.angle, 36);
        let x = p.x + Math.cos(p.angle) * d, y = p.y + Math.sin(p.angle) * d;
        if (!g.map.isFreeCircle(x, y, 12)) { x = p.x; y = p.y; }
        g.turrets.push({ x, y, angle: p.angle, life: TURRET.life, cool: 0.35, scanT: 0, shot: 0, target: null });
        HF.Coop.emit('turret', Math.round(x), Math.round(y), p.angle);
        HF.Audio.play('reload');
        g.particles.spawn('ring', x, y, 0, 0, 0.3, 34, '#ffd04a', { add: true });
        for (let i = 0; i < 3; i++) HF.FX.smoke(x + U.rand(-8, 8), y + U.rand(-8, 8));
      },
    },
  };

  const Powers = {
    POWERS, FLAME, CRYO, TURRET,

    owned(id) { return !!HF.SaveManager.data.meta['pw_' + id]; },
    /** Poder elegido en el menú, si está desbloqueado. */
    get equipped() { const id = HF.SaveManager.data.power; return id && POWERS[id] && this.owned(id) ? id : null; },
    equip(id) { if (!this.owned(id)) return; HF.SaveManager.data.power = id; HF.SaveManager.save(); },
    /** Estado del poder durante la partida. */
    slot(id, max = 1) { return id && POWERS[id] ? { id, max, charges: max, t: 0, active: 0, tickT: 0 } : null; },

    updatePlayer(p, dt, g) {
      const S = p.special;
      if (!S) return;
      const def = POWERS[S.id];
      if (S.charges < S.max) {
        S.t += dt;
        if (S.t >= def.cd * p.cdMult) { S.t = 0; S.charges++; }
      }
      if (HF.Input.pressed('power')) {
        if (S.charges > 0 && S.active <= 0) {
          S.charges--;
          S.active = def.dur;
          def.use(p, g);
          g.ui.toast(def.name.toUpperCase() + '!', 'special');
        } else HF.Audio.play('deny');
      }
      if (S.active > 0) { S.active -= dt; def.tick(p, g, dt); }
    },

    /* ---------------- efectos (también para los del compañero) ---------------- */
    flameFx(p, g) {
      const F = FLAME, a = p.angle, ox = p.x + Math.cos(a) * 20, oy = p.y + Math.sin(a) * 20;
      for (let i = 0; i < 3; i++) {
        const b = a + U.rand(-F.half, F.half) * 0.8, d = reach(g, ox, oy, b, F.range - 30), sp = d * U.rand(2.2, 3.1);
        g.particles.anim('fx_flame', ox, oy, { vx: Math.cos(b) * sp, vy: Math.sin(b) * sp, drag: 1.4, speed: U.rand(0.9, 1.2) });
      }
    },
    cryoFx(x, y, g) {
      const P = g.particles;
      HF.Audio.play('shockwave', { pitch: 1.5 });
      HF.Audio.play('shield');
      for (const [k, c] of [[1, '#8adcff'], [0.7, '#ffffff'], [0.4, '#4ab8f0']]) P.spawn('ring', x, y, 0, 0, 0.4 * k + 0.1, CRYO.r * k, c, { add: true });
      P.burst(x, y, 34, { type: 'dot', speed: [120, 620], life: [0.4, 0.9], size: [1, 3], color: ['#ffffff', '#c8f0ff', '#6ac8f8'], drag: 3 });
      P.light(x, y, 360, '120,210,255', 0.9, 0.4);
    },

    /* ---------------- estados de los enemigos ---------------- */
    /** Congela a un enemigo (al jefe solo lo frena); suelta a los Parásitos enganchados a `p`. */
    freeze(e, p, g) {
      if (e.isBoss) { e.chillT = CRYO.chill; return; }
      if (e.state === 'latched') {
        const x = p.x + Math.cos(e.latchA) * 34, y = p.y + Math.sin(e.latchA) * 34;
        if (g.map.isFreeCircle(x, y, e.r)) { e.x = x; e.y = y; }
        e.setState('chase');
      }
      e.frozenT = CRYO.freeze;
      e.vx = e.vy = 0;
    },
    burn(e, dt, g) {
      const before = Math.ceil(e.burnT * 2);
      e.burnT -= dt;
      if (Math.random() < 0.4) g.particles.spawn('dot', e.x + U.rand(-e.r, e.r) * 0.7, e.y + U.rand(-e.r, e.r) * 0.7, 0, U.rand(-70, -30), 0.35, 2, U.pick(['#ffb040', '#ff6a1a']), { drag: 0, add: true });
      if (Math.ceil(e.burnT * 2) < before) g.damageEnemy(e, e.burnDps / 2, { x: e.x, y: e.y, quiet: true });
    },
    /** Hielo que cubre a un enemigo congelado; tiembla justo antes de soltarlo. */
    renderFrozen(ctx, e, t) {
      const rnd = U.mulberry32(e.id), n = 5 + Math.round(e.r / 4), sh = e.frozenT < 0.5 && Math.floor(t * 24) % 2 ? 1 : 0;
      for (let k = 0; k < n; k++) {
        const a = k / n * Math.PI + 0.1, x = Math.round(e.x + Math.cos(a) * e.r * 0.95) + sh, y = Math.round(e.y + Math.sin(a) * e.r * 0.55 + e.r * 0.4), h = Math.round(5 + rnd() * e.r * 0.5);
        for (const [c, w, f] of [['#2a7aa8', 5, 1], ['#8adcff', 3, 0.85], ['#ffffff', 1, 0.6]]) ctx.fillStyle = c, ctx.fillRect(x - (w >> 1), y - Math.round(h * f), w, Math.round(h * f));
        ctx.fillStyle = '#8adcff'; ctx.fillRect(x, y - h - 1, 1, 2);
      }
    },

    /* ---------------- torretas ---------------- */
    updateTurrets(dt, g) {
      for (let i = g.turrets.length - 1; i >= 0; i--) {
        const q = g.turrets[i], T = TURRET;
        q.life -= dt; q.cool -= dt; q.scanT -= dt; q.shot -= dt;
        if (q.life <= 0) {
          g.turrets.splice(i, 1);
          HF.FX.smoke(q.x, q.y);
          g.particles.burst(q.x, q.y, 10, { type: 'debris', speed: [60, 180], life: [0.3, 0.6], size: [2, 3], color: ['#45403a', '#a8821a'] });
          continue;
        }
        if (q.scanT <= 0 || (q.target && !q.target.alive)) {
          q.scanT = 0.15; q.target = null;
          let bd = Infinity;
          g.forEachEnemyInRadius(q.x, q.y, T.range, (e, d) => {
            if (e.invulnerable || e.state === 'latched') return;
            const s = d * (e.guards && e.guards(U.angleTo(q.x, q.y, e.x, e.y)) ? 3 : 1); // evita disparar a un escudo
            if (s < bd && g.map.los(q.x, q.y, e.x, e.y)) { bd = s; q.target = e; }
          });
        }
        const e = q.target;
        if (!e) continue;
        const lead = U.dist(q.x, q.y, e.x, e.y) / 900, want = U.angleTo(q.x, q.y, e.x + (e.vx || 0) * lead, e.y + (e.vy || 0) * lead);
        const off = U.angleDiff(q.angle, want);
        q.angle += U.clamp(off, -T.turn * dt, T.turn * dt);
        if (q.ghost || q.cool > 0 || Math.abs(off) > 0.2) continue; // la del compañero la dispara él
        q.cool = 1 / T.rate; q.shot = 0.08;
        const pr = g.projectiles.get();
        if (!pr) continue;
        const x = q.x + Math.cos(q.angle) * 17, y = q.y + Math.sin(q.angle) * 17;
        pr.init({ x, y, angle: q.angle + U.rand(-0.03, 0.03), speed: 900, dmg: T.dmg * g.player.dmgTotal, owner: 'player', type: 'bullet', color: '#ffd04a', range: T.range + 60, knock: 30, r: 3 });
        HF.FX.muzzle('rifle', x, y, q.angle);
        HF.Audio.play('shoot_rifle', { vol: g.sfxVol(q.x, q.y) * 0.5, pitch: 1.3 });
      }
    },
    renderTurrets(ctx, g) {
      const A = HF.Assets;
      for (const q of g.turrets) {
        A.drawImage(ctx, 'shadow_m', q.x + 2, q.y + 6);
        A.drawImage(ctx, 'prop_turret_base', q.x, q.y);
        if (q.life < 2 && Math.floor(q.life * 8) % 2) ctx.globalAlpha = 0.6;
        A.draw(ctx, 'turret', q.shot > 0 ? 'shoot' : 'idle', 0, A.dirIndex(q.angle, 32), q.x, q.y - 4);
        const w = Math.round(20 * q.life / TURRET.life);
        ctx.fillStyle = '#05040a'; ctx.fillRect(Math.round(q.x) - 11, Math.round(q.y) + 16, 22, 4);
        ctx.fillStyle = '#ffd04a'; ctx.fillRect(Math.round(q.x) - 10, Math.round(q.y) + 17, w, 2);
      }
    },
  };

  HF.Powers = Powers;
})(window.HF);
