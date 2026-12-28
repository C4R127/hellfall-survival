'use strict';
/*
 * Touch: controles para móvil y tablet.
 *  - Joystick izquierdo flotante para moverse (empujarlo más allá del borde = correr).
 *  - Apuntado y disparo automáticos. Con el ajuste «touchAim: dual» aparece un segundo
 *    joystick que elige hacia dónde apuntar; el disparo sigue siendo automático.
 * Se activa al tocar la pantalla y se desactiva al usar el ratón o el teclado.
 */
(function (HF) {
  const U = HF.U;
  const $ = (id) => document.getElementById(id);
  const R = 52;             // radio del joystick en px CSS
  const DEAD = 0.18;        // zona muerta (fracción del radio)
  const RUN = 1.35;         // a partir de aquí se corre
  const NEAR = 440;         // alcance del apuntado automático fuera de pantalla
  const FALLBACK = ['rifle', 'plasma', 'tesla', 'shotgun', 'launcher', 'pistol'];
  const stick = () => ({ id: null, ox: 0, oy: 0, x: 0, y: 0, raw: 0 });

  const Touch = {
    on: false,
    move: stick(),
    aimS: stick(),
    target: null,
    scanT: 0,
    idleT: 0,
    perfT: 0,
    perfLevel: 0,

    get dual() { return HF.SaveManager.settings.touchAim === 'dual'; },
    get sprint() { return this.on && this.move.id !== null && this.move.raw > RUN; },

    init(game) {
      this.g = game;
      const canvas = game.canvas;
      const isTouch = (e) => e.pointerType === 'touch' || e.pointerType === 'pen';
      addEventListener('pointerdown', (e) => this.set(isTouch(e)), true);
      addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && (e.movementX || e.movementY)) this.set(false); }, true);
      addEventListener('keydown', (e) => { if (e.isTrusted) this.set(false); }, true);
      document.addEventListener('contextmenu', (e) => { if (this.on) e.preventDefault(); });

      canvas.addEventListener('pointerdown', (e) => {
        if (!isTouch(e)) return;
        e.preventDefault(); // evita los eventos de ratón simulados
        if (game.state !== 'playing') return;
        const s = this.dual && e.clientX > innerWidth * 0.5 ? this.aimS : e.clientX < innerWidth * 0.62 ? this.move : null;
        if (!s || s.id !== null) return;
        s.id = e.pointerId; s.ox = e.clientX; s.oy = e.clientY; s.x = s.y = s.raw = 0;
      });
      addEventListener('pointermove', (e) => {
        const s = this.stickOf(e.pointerId);
        if (!s) return;
        const dx = (e.clientX - s.ox) / R, dy = (e.clientY - s.oy) / R, d = Math.hypot(dx, dy);
        s.raw = d;
        if (d < DEAD) { s.x = s.y = 0; return; }
        const k = Math.min(1, (d - DEAD) / (0.8 - DEAD)) / d;
        s.x = dx * k; s.y = dy * k;
        // la base sigue al pulgar si se aleja demasiado
        const max = RUN + 0.35;
        if (d > max) { s.ox += dx * R * (1 - max / d); s.oy += dy * R * (1 - max / d); }
      });
      const end = (e) => { const s = this.stickOf(e.pointerId); if (s) Object.assign(s, stick()); };
      addEventListener('pointerup', end);
      addEventListener('pointercancel', end);

      // botones: cada elemento táctil lanza una acción del mapa de controles
      const bind = (id, action) => $(id).addEventListener('pointerdown', (e) => {
        if (!this.on) return;
        e.preventDefault();
        HF.Input.tap(action);
      });
      bind('sk-dash', 'dash'); bind('sk-grenade', 'grenade'); bind('sk-ability', 'ability'); bind('sk-power', 'power');
      bind('tc-reload', 'reload'); bind('tc-pause', 'pause'); bind('tc-action', 'interact'); bind('h-intermission', 'ready');
      $('h-slots').addEventListener('pointerdown', (e) => {
        const s = e.target.closest('.slot');
        if (!this.on || !s) return;
        e.preventDefault();
        HF.Input.tap('weapon' + ([...s.parentElement.children].indexOf(s) + 1));
      });

      this.portrait = matchMedia('(orientation: portrait) and (max-width: 600px)');
      const turned = () => { if (this.on && this.portrait.matches) game.pause(); };
      this.portrait.addEventListener ? this.portrait.addEventListener('change', turned) : this.portrait.addListener(turned);
      document.addEventListener('fullscreenchange', () => {
        const o = screen.orientation;
        if (this.on && document.fullscreenElement && o && o.lock) o.lock('landscape').catch(() => {});
      });
      if (matchMedia('(hover: none) and (pointer: coarse)').matches) this.set(true);
      this.sync();
    },

    stickOf(id) { return this.move.id === id ? this.move : this.aimS.id === id ? this.aimS : null; },
    release() { Object.assign(this.move, stick()); Object.assign(this.aimS, stick()); },

    set(on) {
      if (on === this.on) return;
      this.on = on;
      this.release();
      this.target = null;
      HF.Input.mouse.left = HF.Input.mouse.right = false;
      this.sync();
      this.g.resize();
      HF.UI.renderControlsHint();
    },
    sync() {
      document.body.classList.toggle('touch', this.on);
      document.body.classList.toggle('touch-dual', this.on && this.dual);
    },

    /* ---------------- una vez por frame ---------------- */
    frame(dt, g) {
      if (!this.on) return;
      const playing = g.state === 'playing';
      if (!playing && (this.move.id !== null || this.aimS.id !== null)) this.release();
      $('tc-action').classList.toggle('hidden', !(playing && g.nearTerminal()));
      this.lanes(g);
      if (playing) this.adapt(dt, g);
    },
    /**
     * En pantallas pequeñas los mensajes comparten la franja superior y se turnan:
     * avisos y cartel central > radio (solo junto a la terminal, donde el botón ocupa su sitio) > consejos.
     * Lo que espera no gasta su tiempo, así que ningún mensaje se pierde.
     */
    lanes(g) {
      const c = document.body.classList;
      const live = g.state === 'playing' || g.state === 'dying';
      this.busy = live && (g.ui.bannerT > 0 || $('toasts').childElementCount > 0);
      this.radioTop = live && g.nearTerminal();
      c.toggle('tl-live', live);
      c.toggle('tl-boss', !$('boss-bar').classList.contains('hidden'));
      c.toggle('tl-busy', this.busy);
      c.toggle('tl-radio', this.radioTop);
    },
    get holdRadio() { return this.on && this.busy && this.radioTop; },
    get holdTip() { return this.on && (this.busy || (this.radioTop && !$('radio').classList.contains('hidden'))); },
    /** Si el dispositivo no llega a 40 FPS de forma sostenida, reduce efectos (no cambia los ajustes guardados). */
    adapt(dt, g) {
      if (this.perfLevel >= 2) return;
      this.perfT = g.fps < 40 ? this.perfT + dt : Math.max(0, this.perfT - dt * 2);
      if (this.perfT < 4) return;
      this.perfT = 0;
      this.perfLevel++;
      g.applySettings(g.settings);
      g.ui.toast('EFECTOS REDUCIDOS PARA MANTENER LA FLUIDEZ', 'info');
    },

    /* ---------------- puntería ---------------- */
    /** Mejor objetivo en alcance y sin muros de por medio. test filtra por ángulo (joystick derecho). */
    pick(g, p, range, test) {
      const v = g.view, launcher = p.weapon.def.explode, list = [];
      const add = (e) => {
        if (!e.alive || e.hidden || e.invulnerable || e.state === 'latched') return;
        const d = U.dist(p.x, p.y, e.x, e.y);
        if (d > range + e.r) return;
        // fuera de pantalla solo alcanza a los cercanos (en móvil se ve poco en vertical)
        const out = e.x < v.x - e.r || e.x > v.x + v.w + e.r || e.y < v.y - e.r || e.y > v.y + v.h + e.r;
        if (out && d > NEAR) return;
        const off = test ? test(e) : 0;
        if (off === false) return;
        let s = d * (1 + off * 3);
        if (out) s += 300;                                                 // antes, los que se ven
        if (e === this.target) s *= 0.75;                                  // no salta de uno a otro sin motivo
        if (e.def.behavior === 'explode' && d < 260) s *= 0.5;             // los que explotan, primero
        if (!launcher && e.guards && e.guards(U.angleTo(p.x, p.y, e.x, e.y))) s += 260; // de frente, el escudo lo para todo
        if (launcher && d < 100) s += 400;                                 // cohetes: evita la explosión propia
        list.push({ e, s });
      };
      g.enemies.forEach(add);
      if (g.boss) add(g.boss);
      list.sort((a, b) => a.s - b.s);
      for (const c of list) if (g.map.los(p.x, p.y, c.e.x, c.e.y)) return c.e;
      return null;
    },
    /** Orienta al jugador y dispara cuando toca. Sustituye al ratón en Player.update. */
    aim(dt, p, g) {
      const w = p.weapon, def = w.def, S = this.aimS;
      const range = w.stats(p).range * 0.95;
      const manual = this.dual && S.id !== null && (S.x || S.y);
      const sa = manual ? Math.atan2(S.y, S.x) : 0;

      this.scanT -= dt;
      const lost = this.target && (!this.target.alive || this.target.hidden);
      if (this.scanT <= 0 || lost || manual !== this.wasManual) {
        this.scanT = 0.08;
        this.wasManual = manual;
        const cone = (e) => { const o = Math.abs(U.angleDiff(sa, U.angleTo(p.x, p.y, e.x, e.y))); return o < 0.32 ? o : false; };
        this.target = this.pick(g, p, range, manual ? cone : null);
        this.barrel = manual && !this.target ? g.barrels.find((b) => b.alive && U.dist(p.x, p.y, b.x, b.y) < range && cone(b) !== false && cone(b) < 0.2 && g.map.los(p.x, p.y, b.x, b.y)) : null;
      }

      const e = this.target || this.barrel;
      let want = p.angle;
      if (e) {
        const t = def.speed ? U.dist(p.x, p.y, e.x, e.y) / def.speed * 0.8 : 0;
        want = U.angleTo(p.x, p.y, e.x + (e.vx || 0) * t, e.y + (e.vy || 0) * t);
      } else if (manual) want = sa;
      else if (this.move.x || this.move.y) want = Math.atan2(this.move.y, this.move.x);
      const a = p.angle + U.angleDiff(p.angle, want) * (1 - Math.exp(-22 * dt));
      p.angle = Math.atan2(Math.sin(a), Math.cos(a));

      if (w.mag <= 0 && w.reserve(p) <= 0 && !p.overdriveActive) {
        const id = FALLBACK.find((k) => p.weapons[k] && (p.weapons[k].mag > 0 || p.weapons[k].reserve(p) > 0));
        if (id) p.switchTo(id);
      } else if (e) {
        this.idleT = 0;
        if (Math.abs(U.angleDiff(p.angle, want)) < 0.2) w.tryFire(p, g);
      } else {
        // sin enemigos a tiro se recarga solo
        this.idleT += dt;
        if (this.idleT > 1.2 && w.mag < w.magSize(p) * 0.6) w.startReload(p);
      }
    },
    /** Punto al que se apunta (granadas). */
    aimPoint(p) {
      const e = this.target;
      if (e && e.alive) return { x: e.x, y: e.y };
      return { x: p.x + Math.cos(p.angle) * 180, y: p.y + Math.sin(p.angle) * 180 };
    },

    /* ---------------- dibujo (lienzo lógico) ---------------- */
    render(lc, g) {
      const p = g.player;
      if (!p || g.state !== 'playing') return;
      const k = g.dpr / g.pixel, v = g.view, PX = HF.PX;
      const e = this.target || this.barrel;
      if (e && (e.alive)) {
        // esquinas que enmarcan al objetivo
        const x = Math.round(e.x - v.x), y = Math.round(e.y - v.y), r = Math.round(e.r + 5);
        for (const pass of [1, 0]) {
          lc.fillStyle = pass ? '#05040a' : '#ff5a3a';
          for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
            const cx = x + sx * r, cy = y + sy * r;
            lc.fillRect(Math.min(cx, cx - sx * 4) - pass, cy - pass, 5 + 2 * pass, 1 + 2 * pass);
            lc.fillRect(cx - pass, Math.min(cy, cy - sy * 4) - pass, 1 + 2 * pass, 5 + 2 * pass);
          }
        }
      }
      const w = p.weapon;
      if (w.reloading) {
        const x = Math.round(p.x - v.x) - 12, y = Math.round(p.y - v.y) + 20;
        lc.fillStyle = '#05040a'; lc.fillRect(x - 1, y - 1, 26, 5);
        lc.fillStyle = '#ffd03a'; lc.fillRect(x, y, Math.round(24 * (1 - w.reloadT / w.reloadMax)), 3);
      }
      const draw = (s, hx, hy, run) => {
        const act = s.id !== null, r = R * k;
        const bx = (act ? s.ox : hx) * k, by = (act ? s.oy : hy) * k;
        const m = act ? Math.min(1, s.raw) : 0, l = Math.hypot(s.x, s.y) || 1;
        const col = run ? '#ffcc3a' : '#d8e0ea';
        lc.globalAlpha = act ? 0.55 : 0.28;
        lc.fillStyle = '#05040a'; PX.ring(lc, bx, by, r + 1, 3);
        lc.fillStyle = col; PX.ring(lc, bx, by, r, 1);
        const kx = bx + (s.x / l) * m * r, ky = by + (s.y / l) * m * r, kr = Math.round(r * 0.42);
        lc.fillStyle = col;
        for (let j = -kr; j <= kr; j++) { const h = Math.floor(Math.sqrt(kr * kr - j * j)); lc.fillRect(Math.round(kx) - h, Math.round(ky) + j, h * 2 + 1, 1); }
      };
      draw(this.move, 96, innerHeight - 92, this.sprint);
      if (this.dual) draw(this.aimS, innerWidth - 96, innerHeight - 92, false);
      lc.globalAlpha = 1;
    },
  };

  HF.Touch = Touch;
})(window.HF);
