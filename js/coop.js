'use strict';
/*
 * Cooperativo para 2 a 5 jugadores sobre las salas de net.js.
 *
 * Reparto: cada jugador simula su personaje, sus disparos y el daño que recibe (responde al instante). El
 * anfitrión («host», asiento 0) simula además el mundo: enemigos, jefe, oleadas, objetos y peligros. Los invitados
 * («guest», asientos 1 a 4) los ven como réplicas y le envían sus golpes.
 *   - g.player es siempre el jugador local; g.mates, los demás (Player que se mueven con lo que llega, con m.seat).
 *   - Canal fiable: sucesos, agrupados por fotograma ([tipo, ...datos], ver ON).
 *   - Canal rápido: posición de cada jugador (30/s) e instantánea del mundo (20/s).
 *   - Los invitados solo hablan con el anfitrión. Él reenvía a los demás lo que deben ver, precedido de quién fue:
 *     ['by', asiento, tipo, ...datos].
 * Sin compañeros nada de esto interviene: el juego para uno sigue el mismo camino de siempre.
 * Lo que llega de fuera no es de fiar: los números pasan por num() y los textos nunca se insertan como HTML.
 */
(function (HF) {
  const U = HF.U;
  const $ = (id) => document.getElementById(id);
  const VERSION = 'coop-4';                       // debe coincidir en todos: cámbiala si cambian los mensajes
  /*
   * Dificultad según cuántos juegan (posición 0: dos jugadores). Con cada uno hay más enemigos, más duros, y jefes con
   * más vida. early: enemigos extra hasta la oleada 20; late: desde la 41, con el Acto II en marcha.
   */
  const SCALE = {
    early: [1.35, 1.9, 2.45, 3],
    late: [1.7, 2.35, 3, 3.7],
    hp: [1, 1.1, 1.2, 1.3],
    dmg: [1, 1.08, 1.16, 1.24],
    boss: [1.5, 2.2, 2.9, 3.7],
  };
  const RULES = { down: 20, revive: 3, reviveR: 46, cards: 20, shop: 60, maxAlive: 175 };
  // color de cada asiento y giro de tono con el que se repinta la armadura (null: el dorado original)
  const SEATS = [
    { name: 'JUGADOR 1', tag: 'J1', color: '#ffd04a', hue: null },
    { name: 'JUGADOR 2', tag: 'J2', color: '#6ee06a', hue: '#30c030' },
    { name: 'JUGADOR 3', tag: 'J3', color: '#ff7ad8', hue: '#ff30c0' },
    { name: 'JUGADOR 4', tag: 'J4', color: '#a992ff', hue: '#6a40ff' },
    { name: 'JUGADOR 5', tag: 'J5', color: '#ff9a7a', hue: '#ff3a10' },
  ];
  const BOSS_ID = 65535;
  const PROJ = ['bullet', 'pellet', 'plasma', 'rocket', 'grenade', 'acid', 'orb', 'rift', 'boss'];
  const STATES = ['idle', 'hurt', 'chase', 'search', 'latched', 'attack'];
  const BOSS_STATES = ['intro', 'transition', 'fight', 'windup', 'charge', 'stunned', 'rooted', 'burrow'];
  const GAS = [null, 'fuse', 'burn', 'spent'];
  const SHARED = ['coin', 'crate', 'log'];         // lo recoge uno y cuenta para todos
  const BUSY = { levelup: 1, shop: 2, paused: 3, story: 4, menu: 5, gameover: 5 };
  const BUSY_TEXT = [null, 'ESTÁ ELIGIENDO UNA MEJORA', 'ESTÁ EN LA TERMINAL', 'HA PAUSADO LA PARTIDA', 'ESTÁ VIENDO UNA ESCENA', null];

  const num = (v, lo = -1e7, hi = 1e7, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
  const r2 = (v) => Math.round(v * 100) / 100;
  const typeIds = () => Object.keys(HF.ENEMIES);
  const isSeat = (v) => Number.isInteger(v) && v >= 0 && v < SEATS.length;

  const Coop = {
    RULES, SCALE, SEATS,
    role: null,        // null | 'host' | 'guest'
    seats: [],         // asientos ocupados, el mío incluido
    me: 0,
    out: [],           // invitado: sucesos para el anfitrión
    queues: new Map(), // anfitrión: asiento → sucesos ya convertidos a texto
    seen: new Map(),   // asiento → última vez que dio señales
    gotP: new Map(),   // asiento → última posición recibida (no se reinicia entre partidas: pueden quedar mensajes de la anterior)
    shots: [], drops: [], dangers: [],
    rep: new Map(), dead: new Map(),
    from: null,        // quién ha causado el suceso que se está atendiendo

    get g() { return HF.game; },
    /** Hay alguien más en la sala. */
    get linked() { return !!this.role && this.seats.length > 1; },
    /** Partida en grupo en marcha. */
    get on() { return this.linked && HF.game.mates.length > 0; },
    /** Soy un invitado en una partida: el mundo lo lleva el anfitrión. */
    get client() { return this.role === 'guest' && this.on; },
    /** Cuántos juegan. */
    get count() { return this.g.mates.length + 1; },
    mate(seat) { return this.g.mates.find((m) => m.seat === seat) || null; },
    who(seat) { return seat === this.me ? this.g.player : this.mate(seat) || this.g.player; },
    index(p) { return p && p.isMate ? p.seat : this.me; },
    name(m) { return this.g.mates.length === 1 ? 'TU COMPAÑERO' : SEATS[m.seat].name; },

    /* ---------------- dificultad ---------------- */
    scale(k) { return SCALE[k][U.clamp(this.count - 2, 0, SCALE[k].length - 1)]; },
    /** Enemigos en la oleada n respecto a jugar solo: igual hasta la 20 y creciendo hasta el Acto II. */
    crowd(n) { return this.on ? U.lerp(this.scale('early'), this.scale('late'), U.clamp((n - 20) / 21, 0, 1)) : 1; },
    /** Ritmo de aparición: sube con la cantidad para que las oleadas no se alarguen. */
    rush(n) { return this.on ? this.crowd(n) / SCALE.early[0] : 1; },
    get bossHp() { return this.on ? this.scale('boss') : 1; },
    toughen(mods) { if (this.on) { mods.hp *= this.scale('hp'); mods.dmg *= this.scale('dmg'); } },
    /** Enemigos que habría con dos jugadores: la referencia para repartir recompensas. */
    pair(n) { return U.lerp(SCALE.early[0], SCALE.late[0], U.clamp((n - 20) / 21, 0, 1)); },
    /** Experiencia y monedas cuentan para todos: con más de dos, cada baja da menos y se sube de nivel al mismo ritmo. */
    share(n) { return this.on ? this.pair(n) / this.crowd(n) : 1; },
    /** Munición y botiquines los recoge uno solo: con más de dos caen más a menudo, para que toque lo mismo a cada uno. */
    loot(n) { return this.on ? (this.count / this.crowd(n)) / (2 / this.pair(n)) : 1; },

    /* ======================= SALA ======================= */
    init() {
      const N = HF.Net;
      N.onReady = () => this.renderLobby();
      N.onOpen = (seat) => {
        this.gotP.delete(seat);
        this.seen.set(seat, performance.now());
        N.send(JSON.stringify([['hello', VERSION]]), seat);
        if (!N.hosting) { this.role = 'guest'; this.gotW = this.seq = 0; document.body.classList.add('coop-guest'); }
      };
      N.onError = (t) => { this.reset(); this.renderLobby(t); };
      N.onClose = (seat) => { if (N.hosting) this.gone(seat); else this.closed(); };
      N.onText = (t, seat) => this.receive(t, seat);
      N.onFast = (d, seat) => {
        try {
          if (typeof d !== 'string') { if (!N.hosting) this.readWorld(new DataView(d)); return; }
          const a = JSON.parse(d);
          if (N.hosting) this.readMate(seat, a); else if (Array.isArray(a)) for (const q of a.slice(0, SEATS.length)) if (Array.isArray(q)) this.readMate(q[0], q.slice(1));
        } catch (e) { /* mensaje incompleto: ya llegará otro */ }
      };
      addEventListener('beforeunload', () => N.close());
      $('coop-create').onclick = () => { this.reset(); N.create(); this.role = 'host'; this.seats = [0]; this.renderLobby(); };
      $('coop-join').onclick = () => this.tryJoin();
      $('coop-code').addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') this.tryJoin(); });
      $('coop-leave').onclick = () => { this.leave(); this.renderLobby(); };
      $('coop-go').onclick = () => HF.UI.go('play');
      $('coop-copy').onclick = () => {
        const code = N.pretty(N.code), done = () => HF.UI.toast('Código copiado', 'info');
        if (navigator.clipboard) navigator.clipboard.writeText(code).then(done, () => {});
      };
    },
    tryJoin() {
      const code = HF.Net.clean($('coop-code').value);
      this.reset();
      if (!code) { this.renderLobby('Ese código no es válido: son 5 letras o números, como K7-4QX.'); return; }
      HF.Net.join(code);
      this.renderLobby();
    },
    reset() {
      this.role = null; this.seats = []; this.me = 0; this.from = null;
      this.out.length = this.shots.length = this.drops.length = this.dangers.length = 0;
      for (const m of [this.queues, this.seen, this.gotP, this.rep, this.dead]) m.clear();
      if (this.g) { for (const m of this.g.mates) this.forget(m); this.g.mates = []; }
      document.body.classList.remove('coop-guest');
      HF.UI.coopMsg('');
      HF.UI.renderMates([]);
    },
    leave() { HF.Net.close(); this.reset(); },
    /** Anfitrión: el invitado se ha presentado y tiene la misma versión. */
    welcome(seat) {
      if (this.role !== 'host' || this.seats.includes(seat)) return;
      if (HF.Net.locked) { HF.Net.drop(seat); return; } // llegó cuando la partida ya empezaba
      this.seats = [...this.seats, seat].sort();
      this.queues.set(seat, []);
      this.post(['seat', seat], seat);
      this.roster();
      HF.Audio.play('achievement');
      HF.UI.toast(`${SEATS[seat].name} HA ENTRADO EN LA SALA`, 'info');
    },
    roster() { this.post(['room', this.seats]); this.renderLobby(); },
    /** Anfitrión: un invitado se ha ido. */
    gone(seat) {
      const g = this.g, m = this.mate(seat);
      const was = this.seats.includes(seat);
      this.seats = this.seats.filter((s) => s !== seat);
      this.queues.delete(seat); this.seen.delete(seat);
      if (!was) return;
      const playing = !!m && !['menu', 'gameover'].includes(g.state);
      const name = m ? this.name(m) : SEATS[seat].name;
      this.remove(seat);
      this.roster();
      HF.UI.toast(name + ' SE HA IDO' + (playing && !g.mates.length ? ': SIGUES SOLO' : ''), 'info');
      if (!g.mates.length && playing) { // se acabó el grupo: la partida sigue para uno
        this.leave();
        if (!g.player.alive) this.getUp(0.5);
        this.renderLobby('La sala se ha cerrado.');
      }
    },
    /** Invitado: se ha ido el anfitrión, y con él el mundo. */
    closed() {
      const g = this.g, playing = this.on && !['menu', 'gameover'].includes(g.state);
      this.reset();
      HF.UI.toast('EL ANFITRIÓN HA CERRADO LA SALA', 'info');
      if (playing) { HF.Story.clearRadio(); g.gameOver(); }
      this.renderLobby('La sala se ha cerrado.');
    },
    remove(seat) {
      const g = this.g, m = this.mate(seat);
      if (!m) return;
      g.mates = g.mates.filter((q) => q !== m);
      this.forget(m);
      HF.UI.renderMates(g.mates);
    },
    /** Que nada siga pendiente de quien ya no está. */
    forget(m) {
      const g = this.g;
      if (g.aim === m) g.aim = null;
      if (this.saving === m) { this.saving = null; this.reviveT = 0; }
      g.enemies.forEach((e) => { if (e.tgt !== m) return; e.tgt = null; e.tgtT = 0; if (e.state === 'latched' && this.role !== 'guest') e.setState('hurt', 0.4); });
      if (g.boss && g.boss.tgt === m) { g.boss.tgt = null; g.boss.tgtT = 0; }
      g.projectiles.forEach((p) => { if (p.tgt === m) p.tgt = null; });
      g.items.forEach((it) => { if (it.grabbed === m) { it.grabbed = null; it.magnetized = false; } });
    },
    renderLobby(error) {
      const N = HF.Net, inside = !!N.code, full = this.seats.length >= N.MAX, host = this.role === 'host';
      $('coop-error').textContent = error || '';
      $('coop-room').classList.toggle('hidden', !inside);
      $('coop-start').classList.toggle('hidden', inside);
      $('coop-codebox').classList.toggle('hidden', !(host && !full));
      $('coop-shown').textContent = N.pretty(N.code);
      const n = this.seats.length, names = (k) => `${k} ${k === 1 ? 'jugador' : 'jugadores'}`;
      $('coop-status').textContent = host
        ? (n < 2 ? `Pásale este código a tu grupo (hasta ${names(N.MAX - 1)} más). Esperando a que entren…`
          : full ? 'Sala completa. Elige sector para empezar.'
            : `${names(n)} en la sala. Puedes esperar a más o elegir sector para empezar.`)
        : this.linked ? 'Dentro. La partida empezará cuando el anfitrión elija sector.' : 'Entrando en la sala…';
      const list = $('coop-list');
      list.textContent = '';
      for (let s = 0; this.linked && s < N.MAX; s++) {
        const li = document.createElement('li'), used = this.seats.includes(s);
        li.style.setProperty('--seat', SEATS[s].color);
        li.className = used ? '' : 'free';
        li.textContent = used ? SEATS[s].name + (s === this.me ? ' (tú)' : s === 0 ? ' (anfitrión)' : '') : 'LIBRE';
        list.appendChild(li);
      }
      $('coop-go').classList.toggle('hidden', !(this.linked && host));
      if (!N.supported) $('coop-error').textContent = 'Este navegador no permite conexiones directas entre jugadores.';
      HF.UI.renderPowerPick('coop-power');
    },

    /* ======================= PARTIDA ======================= */
    /** Al empezar una partida (la abre el anfitrión; los invitados la reciben). */
    startRun(sector) {
      if (!this.linked) return;
      const g = this.g;
      if (this.role === 'host') HF.Net.lock();
      this.rep.clear(); this.dead.clear();
      this.shots.length = this.drops.length = this.dangers.length = 0;
      this.tP = this.tW = this.tStat = 0;
      this.reviveT = 0; this.overT = 0; this.waitT = 0; this.saving = null;
      this.nid = 1;
      g.run.shared = true;
      g.mates = this.seats.filter((s) => s !== this.me).map((s) => this.makeMate(s));
      this.spread();
      if (this.role === 'host') this.post(['start', sector, this.seats]);
      HF.UI.renderMates(g.mates);
    },
    /** Hojas del compañero con el color de su asiento. */
    skin(seat) {
      const hue = SEATS[seat].hue;
      if (!hue) return 'mate';
      HF.Assets.recolor('mate_', `mate${seat}_`, hue);
      return 'mate' + seat;
    },
    makeMate(seat) {
      const m = new HF.Player(this.g);
      this.seen.set(seat, performance.now());
      Object.assign(m, { isMate: true, seat, skin: this.skin(seat), tx: m.x, ty: m.y, tvx: 0, tvy: 0, age: 0, ta: m.angle, busy: 0, down: 0, missing: true, special: null, fresh: true, raw: null });
      m.power = { quad: 0, rapid: 0, invul: 0 };
      m.takeDamage = (amount, o = {}) => this.hurtMate(m, amount, o);
      m.pull = () => {};
      return m;
    },
    /** Todos empiezan juntos: en pareja, uno al lado del otro; si son más, en círculo. */
    spread() {
      const g = this.g, s = g.map.playerStart, all = this.seats, n = all.length;
      for (const seat of all) {
        const p = this.who(seat), i = all.indexOf(seat), a = Math.PI + (i / n) * U.TAU, R = n > 2 ? 38 : 26;
        p.x = s.x + Math.cos(a) * R; p.y = s.y + Math.sin(a) * R;
        if (!g.map.isFreeCircle(p.x, p.y, p.r)) { p.x = s.x; p.y = s.y; }
        if (p.isMate) { p.tx = p.x; p.ty = p.y; p.fresh = true; }
      }
    },
    /** Encola un suceso: el anfitrión, para un asiento o para todos menos `except`; el invitado, para el anfitrión. */
    post(msg, seat, except) {
      if (this.role !== 'host') { this.out.push(msg); return; }
      const text = JSON.stringify(msg);
      for (const [s, q] of this.queues) if ((seat === undefined || s === seat) && s !== except) q.push(text);
    },
    emit(...m) { if (this.on) this.post(m); },
    /** Solo para un jugador. Entre invitados pasa por el anfitrión. */
    emitTo(m, ...msg) { if (this.on) this.post(msg, m.seat); },

    /** Jugador al que persigue un enemigo: el vivo más cercano, sin cambiar de uno a otro por poco. */
    pick(e) {
      const g = this.g;
      if (e.state === 'latched' && e.tgt) return e.tgt;
      if (e.tgt && e.tgt.alive && g.time < (e.tgtT || 0)) return e.tgt;
      let best = null, bd = 1e9;
      const see = (p) => {
        if (!p.alive) return;
        const d = U.dist(e.x, e.y, p.x, p.y) * (e.tgt === p ? 0.75 : 1);
        if (d < bd) { bd = d; best = p; }
      };
      see(g.player);
      for (const m of g.mates) see(m);
      e.tgtT = g.time + 0.5;
      return (e.tgt = best || g.player);
    },

    /* ---------------- caídas ---------------- */
    /** Mi personaje cae. Devuelve true si la partida sigue. */
    fall() {
      if (!this.on) return false;
      const p = this.g.player;
      p.down = RULES.down;
      p.latched = 0;
      HF.Audio.play('death');
      this.g.shake(14);
      this.g.map.splat(p.x, p.y, 24, 'crimson');
      return true;
    },
    getUp(frac) {
      const g = this.g, p = g.player;
      p.alive = true; p.down = 0;
      p.hp = Math.round(p.maxHp * frac);
      p.vx = p.vy = p.kx = p.ky = 0;
      p.power.invul = Math.max(p.power.invul, 2);
      HF.FX.levelUp(p);
      HF.Audio.play('levelup');
    },
    /** Al completar la oleada vuelve quien estuviera fuera. */
    onWaveDone() {
      const g = this.g, p = g.player;
      if (!this.on || p.alive) return;
      const m = g.mates.find((q) => q.alive);
      if (m) {
        const a = (this.me / HF.Net.MAX) * U.TAU, x = m.x + Math.cos(a) * 30, y = m.y + Math.sin(a) * 30;
        const free = g.map.isFreeCircle(x, y, p.r);
        p.x = free ? x : m.x; p.y = free ? y : m.y;
      }
      this.getUp(0.5);
    },
    over() {
      const g = this.g;
      if (g.state === 'dying' || g.state === 'gameover') return;
      if (g.state !== 'playing') g.ui.hideOverlays();
      g.player.alive = false; g.player.down = 0;
      g.onPlayerDeath(true);
    },
    /** Compañero caído al que aún se puede reanimar, el más cercano a (x, y). */
    fallen(x, y) {
      let best = null, bd = 1e9;
      for (const m of this.g.mates) if (!m.alive && m.down > 0) { const d = U.dist(x, y, m.x, m.y); if (d < bd) { bd = d; best = m; } }
      return best;
    },
    revive(dt) {
      const p = this.g.player, m = p.alive ? this.fallen(p.x, p.y) : null;
      const near = m && U.dist(p.x, p.y, m.x, m.y) < RULES.reviveR ? m : null;
      if (near !== this.saving) { this.saving = near; this.reviveT = 0; }
      if (!near) return;
      this.reviveT += dt;
      if (this.reviveT < RULES.revive) return;
      this.reviveT = 0; this.saving = null;
      m.alive = true; m.down = 0; m.fresh = true; m.upAt = this.g.time;
      if (this.role === 'host') this.emitTo(m, 'revive', m.seat); else this.emit('revive', m.seat);
      HF.Audio.play('heal');
    },

    /* ---------------- cada fotograma ---------------- */
    silent(m, now) { return now - (this.seen.get(m.seat) || 0) > 1500; },
    /** El juego se detiene para todos mientras alguien elige, pausa o no responde. */
    get held() {
      if (!this.on) return false;
      const now = performance.now();
      return this.g.mates.some((m) => m.busy > 0 || this.silent(m, now));
    },
    tick(dt) {
      const g = this.g;
      // tras una partida, la sala vuelve a admitir gente
      if (this.role === 'host' && HF.Net.locked && g.state === 'gameover') HF.Net.unlock();
      if (!this.linked) return;
      const now = performance.now();
      this.busy = BUSY[g.state] || 0;
      if (this.on) {
        const p = g.player, live = g.state === 'playing' && !this.held;
        if (live) {
          if (!p.alive && p.down > 0) p.down = Math.max(0, p.down - dt);
          this.revive(dt);
          if (this.role === 'host' && !p.alive && !g.mates.some((m) => m.alive)) { this.overT += dt; if (this.overT > 0.5) { this.emit('over'); this.flush(0); this.over(); } } else this.overT = 0;
        }
        // las cartas también se pueden elegir mientras los demás eligen las suyas
        if (g.state === 'playing' && this.held && g.mates.some((m) => m.busy === 1) && g.pendingLevelUps > 0) g.openLevelUp('playing');
        this.limit(dt);
        this.message(now);
        HF.UI.updateMates(g.mates);
      }
      this.tP = (this.tP || 0) - dt;
      if (this.tP <= 0) { this.tP = 1 / 30; this.sendPlayers(); }
    },
    /** Límite de tiempo para elegir, si los demás están esperando. */
    limit(dt) {
      const g = this.g, max = g.state === 'levelup' ? RULES.cards : g.state === 'shop' ? RULES.shop : 0;
      if (this.limitOf !== g.state) { this.limitOf = g.state; this.waitT = max; }
      if (!max) return;
      this.waitT -= dt;
      if (this.waitT > 0) return;
      this.waitT = max;
      if (g.state === 'shop') g.closeShop(); else { HF.UI.luReadyAt = 0; HF.UI.pickLevelUp(0); }
    },
    message(now) {
      const g = this.g, p = g.player, pair = g.mates.length === 1;
      let t = '';
      if (g.state === 'levelup' || g.state === 'shop') t = `${pair ? 'TU COMPAÑERO ESPERA' : 'TU GRUPO ESPERA'} · ${Math.ceil(this.waitT)} S`;
      else if (g.state === 'playing') {
        const busy = g.mates.filter((m) => BUSY_TEXT[m.busy]), quiet = g.mates.filter((m) => m.busy === 5 || this.silent(m, now));
        const down = this.saving || this.fallen(p.x, p.y);
        if (busy.length > 1) t = `ESPERANDO A ${busy.length} JUGADORES`;
        else if (busy.length) t = `${this.name(busy[0])} ${BUSY_TEXT[busy[0].busy]}`;
        else if (quiet.length) t = `ESPERANDO A ${quiet.length > 1 ? quiet.length + ' JUGADORES' : this.name(quiet[0])}…`;
        else if (!p.alive) t = p.down > 0 ? `HAS CAÍDO · ${pair ? 'TU COMPAÑERO PUEDE' : 'TU GRUPO PUEDE'} REANIMARTE · ${Math.ceil(p.down)} S` : 'VUELVES EN LA SIGUIENTE OLEADA';
        else if (this.reviveT > 0) t = 'REANIMANDO… NO TE ALEJES';
        else if (down) t = `¡${this.name(down)} HA CAÍDO! ACÉRCATE A REANIMARLO · ${Math.ceil(down.down)} S`;
      }
      HF.UI.coopMsg(t);
    },
    /** Tras actualizar el juego: envía lo ocurrido en este fotograma. */
    flush(dt) {
      if (!this.role) return;
      const N = HF.Net;
      if (this.on) {
        const g = this.g;
        this.tStat -= dt;
        if (this.tStat <= 0) { this.tStat = 0.5; this.emit('stat', this.stat()); }
        if (this.shots.length) {
          const list = [];
          for (const [pr, sn] of this.shots.splice(0)) if (pr.sn === sn) list.push(this.packShot(pr));
          if (list.length) this.emit('shots', list);
        }
        if (this.role === 'host') {
          for (const it of this.drops.splice(0)) if (it.active) this.sendItem(it);
          for (const h of this.dangers.splice(0)) this.emit('haz', this.packHazard(h));
          this.tW -= dt;
          if (this.tW <= 0 && (g.state === 'playing' || g.state === 'dying')) { this.tW = 0.05; const w = this.writeWorld(); for (const s of this.queues.keys()) N.fast(w, s); }
        }
      }
      if (this.role === 'host') { for (const [s, q] of this.queues) if (q.length) N.send('[' + q.splice(0).join(',') + ']', s); } else if (this.out.length) N.send(JSON.stringify(this.out.splice(0)), 0);
    },
    receive(text, seat) {
      let list;
      try { list = JSON.parse(text); } catch (e) { return; }
      if (!Array.isArray(list)) return;
      this.seen.set(seat, performance.now());
      const host = HF.Net.hosting;
      for (let m of list) {
        if (!Array.isArray(m)) continue;
        let who = seat;
        if (m[0] === 'by') { if (host || !isSeat(m[1]) || m[1] === this.me) continue; who = m[1]; m = m.slice(2); }
        if (!Object.prototype.hasOwnProperty.call(ON, m[0])) continue;
        const [fn, when, relay] = ON[m[0]];
        if ((when === 'host' && !host) || (when === 'guest' && host)) continue; // no le corresponde enviarlo
        if (when !== 'room') {
          this.from = this.mate(who);
          if (!this.on || !this.from) continue;
        }
        try {
          // los sucesos de un invitado que ven todos los reenvía el anfitrión, salvo que los descarte
          const keep = fn.apply(this, when === 'room' && m[0] === 'hello' ? [seat, m[1]] : m.slice(1));
          if (host && relay && keep !== false) this.post(['by', seat, ...m], undefined, seat);
        } catch (e) { if ((this.bad = (this.bad || 0) + 1) < 5) console.error('coop', m[0], e); }
        if (!this.role) return; // la sala se ha cerrado al atenderlo
      }
      this.from = null;
    },

    /* ======================= COMPAÑEROS ======================= */
    /** El invitado envía su posición; el anfitrión, a cada uno las de todos los demás. */
    sendPlayers() {
      const N = HF.Net, mine = this.writeMe();
      if (this.role !== 'host') { N.fast(JSON.stringify(mine), 0); return; }
      const rows = [[0, JSON.stringify([0, ...mine])]];
      for (const m of this.g.mates) if (m.raw) rows.push([m.seat, JSON.stringify([m.seat, ...m.raw])]);
      for (const s of this.queues.keys()) N.fast('[' + rows.filter((r) => r[0] !== s).map((r) => r[1]).join(',') + ']', s);
    },
    writeMe() {
      const p = this.g.player;
      if (!p) return [++this.seq || (this.seq = 1), this.busy];
      const w = p.weapon;
      const fl = (p.dash.active > 0 ? 1 : 0) | (p.iframes > 0 ? 2 : 0) | (p.power.invul > 0 ? 4 : 0) | (p.power.quad > 0 ? 8 : 0) | (p.power.rapid > 0 ? 16 : 0) | (p.jammed ? 32 : 0) | (p.alive ? 64 : 0);
      return [++this.seq, this.busy, r2(p.x), r2(p.y), Math.round(p.vx), Math.round(p.vy), r2(p.angle), Math.ceil(p.hp), Math.ceil(p.armor), fl, HF.WEAPON_ORDER.indexOf(p.current),
        w.reloading ? r2(1 - w.reloadT / w.reloadMax) : -1, p.latched, r2(p.down || 0), r2(Math.max(0, p.ability.active)), r2(p.special ? Math.max(0, p.special.active) : 0)];
    },
    readMate(seat, a) {
      if (!isSeat(seat) || seat === this.me || !Array.isArray(a) || num(a[0]) <= (this.gotP.get(seat) || 0)) return;
      this.gotP.set(seat, num(a[0]));
      this.seen.set(seat, performance.now());
      const m = this.mate(seat);
      if (!m) return;
      if (this.role === 'host') m.raw = a.slice(0, 16).map((v) => num(v)); // lo que se reenvía a los demás
      m.busy = num(a[1], 0, 5) | 0;
      if (a.length < 16) return;
      const g = this.g, fl = num(a[9]) | 0;
      m.tx = num(a[2], 0, g.map.pw); m.ty = num(a[3], 0, g.map.ph);
      m.tvx = num(a[4], -1500, 1500); m.tvy = num(a[5], -1500, 1500);
      m.ta = num(a[6], -10, 10);
      m.age = 0;
      const hp = num(a[7], 0, 1e5);
      if (hp < m.hp - 0.5) m.hurtFlash = 0.2;
      m.hp = hp; m.armor = num(a[8], 0, 1e5);
      m.dash.active = fl & 1 ? 0.1 : 0;
      m.safe = !!(fl & 2);
      m.power.invul = fl & 4 ? 1 : 0; m.power.quad = fl & 8 ? 1 : 0; m.power.rapid = fl & 16 ? 1 : 0;
      m.jammed = !!(fl & 32);
      const alive = !!(fl & 64);
      if (alive && !m.alive) { m.fresh = true; HF.FX.levelUp(m); }
      // justo tras reanimarlo aún llegan mensajes suyos de cuando estaba caído
      if (alive || !m.alive || g.time - (m.upAt || -9) > 1) m.alive = alive;
      m.down = m.alive ? 0 : num(a[13], 0, 60);
      const id = HF.WEAPON_ORDER[num(a[10], 0, 5) | 0];
      if (!m.weapons[id]) m.addWeapon(id);
      m.current = id;
      const w = m.weapon, rl = num(a[11], -1, 1);
      w.reloading = rl >= 0; w.reloadMax = 1; w.reloadT = 1 - rl;
      m.latched = num(a[12], 0, 20) | 0;
      m.ability.active = num(a[14], 0, 30);
      if (m.special) m.special.active = num(a[15], 0, 30);
    },
    stat() {
      const p = this.g.player;
      return { mh: p.maxHp, ma: p.maxArmor, mg: Math.round(p.magnet), sp: Math.round(p.speed), lv: p.level, dm: r2(p.dmgTotal), dr: r2(p.dropMult), ex: p.execute, am: p.ammo, amx: r2(p.ammoMult), ab: p.ability.id, pw: p.special ? p.special.id : null, w: Object.keys(p.weapons), ms: !!this.g.nextWeapon() };
    },
    stepMates(dt) { for (const m of this.g.mates) this.stepMate(m, dt); },
    stepMate(m, dt) {
      const g = this.g;
      m.age += dt;
      const k = Math.min(m.age, 0.2), x = m.tx + m.tvx * k, y = m.ty + m.tvy * k;
      if (m.fresh || U.dist2(x, y, m.x, m.y) > 170 * 170) { m.x = x; m.y = y; m.fresh = false; }
      m.x = U.damp(m.x, x, 18, dt); m.y = U.damp(m.y, y, 18, dt);
      m.vx = m.tvx; m.vy = m.tvy;
      m.angle += U.angleDiff(m.angle, m.ta) * (1 - Math.exp(-20 * dt));
      m.iframes = Math.max(0, m.iframes - dt);
      m.hurtFlash -= dt;
      if (m.kx || m.ky) { if (this.role === 'host' && Math.abs(m.kx) + Math.abs(m.ky) > 30) this.emitTo(m, 'push', Math.round(m.kx), Math.round(m.ky)); m.kx = m.ky = 0; } // empujones de los enemigos
      if (m.dash.active > 0) HF.FX.smoke(m.x, m.y);
      if (m.special && m.special.id === 'flame' && m.special.active > 0) HF.Powers.flameFx(m, g);
      m.animate(dt);
    },
    /** Un enemigo golpea al compañero: él decide si lo esquiva. */
    hurtMate(m, amount, o) {
      if (!m.alive || m.power.invul > 0 || (m.ability.id === 'shield' && m.ability.active > 0)) return false;
      if (!o.env && (m.iframes > 0 || m.safe || m.dash.active > 0)) return false;
      if (!o.env) m.iframes = o.iframes ?? 0.4;
      const c = {};
      for (const k of ['x', 'y', 'dir', 'iframes', 'flash']) if (o[k] !== undefined) c[k] = r2(o[k]);
      if (o.env) c.env = 1;
      this.emitTo(m, 'hurt', r2(amount), c, o.source || '');
      return true;
    },

    /* ======================= PROYECTILES, OBJETOS Y PELIGROS ======================= */
    trackShot(pr) { if (this.on) { pr.sn = (this.sn = (this.sn || 0) + 1); this.shots.push([pr, pr.sn]); } },
    packShot(p) {
      return [p.owner === 'enemy' ? 0 : 1, PROJ.indexOf(p.type), r2(p.x), r2(p.y), r2(Math.atan2(p.vy, p.vx)), Math.round(Math.hypot(p.vx, p.vy)), p.r, r2(p.owner === 'enemy' ? p.dmg : 0), Math.round(p.range - p.travel), p.color,
        p.explode ? 1 : 0, r2(p.fuse), p.drag, r2(p.homing), this.index(p.tgt), HF.WEAPON_ORDER.indexOf(p.weapon), p.crit ? 1 : 0];
    },
    unpackShot(a) {
      const g = this.g, enemy = !a[0], pr = g.projectiles.get();
      if (!pr) return;
      pr.init({
        x: num(a[2]), y: num(a[3]), angle: num(a[4], -10, 10), speed: num(a[5], 0, 3000), r: num(a[6], 1, 40), dmg: enemy ? num(a[7], 0, 1000) : 0, range: num(a[8], 0, 5000),
        color: /^#[0-9a-f]{3,8}$/i.test(a[9]) ? a[9] : '#ffffff', explode: num(a[10]), fuse: num(a[11], 0, 5), drag: num(a[12], 0, 20), homing: enemy ? num(a[13], 0, 5) : 0,
        owner: enemy ? 'enemy' : 'mate', type: PROJ[num(a[1]) | 0] || 'bullet', weapon: HF.WEAPON_ORDER[num(a[15], -1, 5)] || null, crit: !!a[16],
      });
      pr.tgt = enemy ? this.who(num(a[14]) | 0) : null;
      return pr;
    },
    trackItem(it) { if (this.role === 'host' && this.on) { it.nid = this.nid++; this.drops.push(it); } },
    sendItem(it) { this.emit('item', it.nid, it.type, r2(it.x), r2(it.y), r2(it.vx), r2(it.vy), r2(it.life), it.data ?? null); },
    /** Lo he recogido yo. Si acababa de aparecer, los demás todavía no saben que existe. */
    taken(it) {
      if (!this.on) return;
      const i = this.drops.indexOf(it);
      if (i >= 0) { this.drops.splice(i, 1); this.sendItem(it); }
      this.emit('take', it.nid);
    },
    item(nid) { return this.g.items.items.find((it) => it.active && it.nid === nid); },
    isShared(type) { return SHARED.includes(type); },
    trackHazard(h) {
      if (this.role !== 'host' || !this.on) return;
      if (h.track) h.tgt = this.index(this.g.aim);
      this.dangers.push(h);
    },
    packHazard(h) {
      const o = {};
      for (const k in h) {
        const v = h[k];
        if (k === 'boss') o.b = 1;
        else if (typeof v === 'number') o[k] = r2(v);
        else if (typeof v === 'string' || typeof v === 'boolean') o[k] = v;
      }
      return o;
    },

    /* ======================= MUNDO: INSTANTÁNEA ======================= */
    writeWorld() {
      const g = this.g, W = g.waves, r = g.run, b = g.boss, list = [], types = this.types || (this.types = typeIds());
      g.enemies.forEach((e) => { if (e.alive) list.push(e); });
      const pools = g.map.poolKind.gas ? g.map.toxic : [];
      const buf = new ArrayBuffer(64 + pools.length + 40 + list.length * 14), d = new DataView(buf);
      let o = 0;
      const u8 = (v) => { d.setUint8(o, U.clamp(Math.round(v), 0, 255)); o += 1; }, u16 = (v) => { d.setUint16(o, U.clamp(Math.round(v), 0, 65535)); o += 2; };
      const u32 = (v) => { d.setUint32(o, Math.max(0, Math.round(v))); o += 4; }, f32 = (v) => { d.setFloat32(o, v); o += 4; };
      const ang = (a) => u8((((a / U.TAU) % 1) + 1) % 1 * 255);
      u32(this.wseq = (this.wseq || 0) + 1);
      f32(g.time); f32(r.time); u16(W.wave); u8((W.state === 'active' ? 1 : 0) | (W.prep ? 2 : 0)); f32(W.timer); u16(W.remaining); u32(r.score); u16(r.kills); u8(r.bosses);
      u8(pools.length);
      for (const t of pools) u8(GAS.indexOf(t.gas || null));
      const live = b && b.alive;
      u8(live ? 1 : 0);
      if (live) {
        f32(b.x); f32(b.y); ang(b.angle); f32(b.hp); u8(b.phase); u8(BOSS_STATES.indexOf(b.state)); f32(b.stateT); f32(b.chargeA || 0); f32(b.burrowDur || 0);
        u8((b.hidden ? 1 : 0) | (b.invulnerable ? 2 : 0) | (b.chillT > 0 ? 4 : 0) | (b.burnT > 0 ? 8 : 0) | (b.attackVis > 0 ? 16 : 0) | (b.emergeAt ? 32 : 0));
        if (b.emergeAt) { f32(b.emergeAt.x); f32(b.emergeAt.y); }
      }
      u16(list.length);
      for (const e of list) {
        u16(e.id & 0xffff); u8(types.indexOf(e.type) | (e.elite ? 128 : 0)); u16(e.x * 16); u16(e.y * 16);
        ang(e.angle); u8(Math.max(0, STATES.indexOf(e.state)) | (this.index(e.tgt) << 4)); u8((e.blinkWind > 0 ? e.blinkWind : Math.max(0, e.stateT)) * 100); u8(Math.max(1, e.hp / e.maxHp * 255));
        u8((e.shielded ? 1 : 0) | (e.frozenT > 0 ? 2 : 0) | (e.burnT > 0 ? 4 : 0) | (e.slowT > 0 ? 8 : 0) | (e.openT > 0 ? 32 : 0) | (e.blinkWind > 0 ? 64 : 0) | (e.attackVis > 0 ? 128 : 0));
      }
      return buf.slice(0, o);
    },
    readWorld(d) {
      const g = this.g;
      if (!this.client || !g.waves) return;
      let o = 0;
      const u8 = () => { const v = d.getUint8(o); o += 1; return v; }, u16 = () => { const v = d.getUint16(o); o += 2; return v; };
      const u32 = () => { const v = d.getUint32(o); o += 4; return v; }, f32 = () => { const v = d.getFloat32(o); o += 4; return Number.isFinite(v) ? v : 0; };
      const ang = () => u8() / 255 * U.TAU;
      const seq = u32();
      if (seq <= (this.gotW || 0)) return;
      this.gotW = seq;
      const now = performance.now(), gap = U.clamp((now - (this.wAt || now - 50)) / 1000, 0.02, 0.3);
      this.wAt = now;
      const time = f32(), diff = time - g.time;
      g.time = Math.abs(diff) > 0.4 ? time : g.time + diff * 0.15;
      const W = g.waves, r = g.run;
      r.time = f32();
      const wave = u16(), st = u8(), timer = f32();
      W.net = { remaining: u16() };
      r.score = u32(); r.kills = u16(); r.bosses = u8();
      // el cambio de oleada llega por el canal fiable; aquí solo se afinan los contadores
      if (wave === W.wave && (st & 1 ? 'active' : 'intermission') === W.state) { W.timer = timer; W.prep = !!(st & 2); }
      const n = u8();
      for (let i = 0; i < n; i++) { const s = GAS[u8()] || null, t = g.map.toxic[i]; if (t) HF.Pools.setGas(g, t, s); }
      if (u8()) {
        const s = { x: f32(), y: f32(), a: ang(), hp: f32(), phase: u8(), state: BOSS_STATES[u8()] || 'fight', stateT: f32(), chargeA: f32(), dur: f32(), fl: u8() };
        const at = s.fl & 32 ? { x: f32(), y: f32() } : null, b = g.boss;
        if (b && b.alive) {
          this.aimAt(b, s.x, s.y, gap, s.a);
          b.hp = Math.min(b.maxHp, s.hp); b.state = s.state; b.stateT = s.stateT; b.chargeA = s.chargeA; b.burrowDur = s.dur; b.emergeAt = at;
          if (b.hidden && !(s.fl & 1)) { b.x = s.x; b.y = s.y; g.shake(8); HF.Audio.play('roar', { vol: g.sfxVol(b.x, b.y) }); }
          b.hidden = !!(s.fl & 1); b.invulnerable = !!(s.fl & 2);
          b.chillT = s.fl & 4 ? 0.3 : 0; b.burnT = s.fl & 8 ? 0.3 : 0;
          if (s.fl & 16) b.attackVis = Math.max(b.attackVis || 0, 0.15);
          if (s.phase > b.phase && s.phase < 5) b.showPhase(s.phase, g);
        }
      }
      const types = this.types || (this.types = typeIds()), count = u16();
      for (let i = 0; i < count; i++) {
        const id = u16(), t = u8(), x = u16() / 16, y = u16() / 16, a = ang(), sb = u8(), state = STATES[sb & 15] || 'chase', stateT = u8() / 100, hp = u8() / 255, fl = u8();
        if (this.dead.has(id)) continue;
        let e = this.rep.get(id);
        if (!e) {
          const type = types[t & 127];
          e = type && g.enemies.get();
          if (!e) continue;
          e.init(type, x, y, { hp: 1, dmg: 1, speed: 1, elite: !!(t & 128) });
          e.id = e.nid = id; e.angle = a; e.tx = x; e.ty = y; e.tvx = e.tvy = 0; e.rage = 0;
          this.rep.set(id, e);
          HF.Story.onEnemySeen(type);
          HF.FX.spawnBurst(x, y, e.elite);
        }
        this.aimAt(e, x, y, gap, a);
        e.seen = seq;
        if (e.state === 'attack' && state !== 'attack' && e.def.behavior === 'slam') this.slam(e);
        e.state = state; e.stateT = fl & 64 ? 0 : stateT; e.blinkWind = fl & 64 ? stateT : 0;
        e.hp = hp * e.maxHp;
        e.shielded = !!(fl & 1); e.frozenT = fl & 2 ? 0.6 : 0; e.burnT = fl & 4 ? 0.3 : 0; e.slowT = fl & 8 ? 0.3 : 0;
        e.tgt = this.who(sb >> 4); e.openT = fl & 32 ? 0.3 : 0;
        if (fl & 128 && e.attackVis <= 0) e.attackVis = 0.2;
      }
    },
    aimAt(e, x, y, gap, a) {
      if (e.tx !== undefined) { e.tvx = U.clamp((x - e.tx) / gap, -900, 900); e.tvy = U.clamp((y - e.ty) / gap, -900, 900); } else e.tvx = e.tvy = 0;
      e.tx = x; e.ty = y; e.ta = a; e.age = 0;
    },
    slam(e) {
      const g = this.g, x = e.x + Math.cos(e.angle) * 18, y = e.y + Math.sin(e.angle) * 18;
      HF.Audio.play('slam', { vol: g.sfxVol(x, y) });
      g.particles.spawn('ring', x, y, 0, 0, 0.35, e.def.slamR * e.scale, '#c8b890');
      if (U.dist(x, y, g.player.x, g.player.y) < 260) g.shake(5);
    },
    /** Réplica de un enemigo o del jefe en el invitado. Devuelve false cuando hay que retirarla. */
    stepReplica(e, dt) {
      const g = this.g;
      if (!e.alive) {
        e.dying -= dt;
        if (e.isBoss && Math.random() < 0.5) { const a = Math.random() * U.TAU, r = Math.random() * e.r; g.particles.spawn('flash', e.x + Math.cos(a) * r, e.y + Math.sin(a) * r, 0, 0, 0.2, U.rand(10, 26), '#ffb060', { add: true }); }
        if (e.dying > 0) return true;
        if (e.leavesCorpse && !e.gone && g.quality !== 'low') g.map.corpse(e.anim.sheet, HF.Assets.dirIndex(e.angle, 8), e.x, e.y);
        return false;
      }
      e.flash -= dt;
      if (e.tx === undefined) return true; // aún no ha llegado su primera posición
      e.age += dt;
      if (e.state === 'latched' && e.tgt) { // pegado a un jugador: sigue su posición exacta
        e.angle = e.ta; const d = e.tgt.r + 2;
        e.x = e.tgt.x - Math.cos(e.angle) * d; e.y = e.tgt.y - Math.sin(e.angle) * d;
        return true;
      }
      const k = Math.min(e.age, 0.15), x = e.tx + e.tvx * k, y = e.ty + e.tvy * k;
      if (U.dist2(x, y, e.x, e.y) > 150 * 150) { e.x = x; e.y = y; } else { e.x = U.damp(e.x, x, 14, dt); e.y = U.damp(e.y, y, 14, dt); }
      e.vx = e.tvx; e.vy = e.tvy;
      e.angle += U.angleDiff(e.angle, e.ta) * (1 - Math.exp(-14 * dt));
      e.stateT = Math.max(0, e.stateT - dt);
      if (e.isBoss) return true;
      e.blockT -= dt; e.openT -= dt; e.slowT -= dt;
      // el aviso de su muerte pudo perderse de vista: se retira sin más
      if (this.gotW - e.seen > 16) { e.alive = false; e.gone = true; e.dying = 0; this.rep.delete(e.nid); }
      return true;
    },

    /* ---------------- golpes del invitado ---------------- */
    /** El invitado golpea a una réplica: muestra el daño al momento y lo envía. */
    hit(e, dmg, o) {
      const g = this.g;
      if (!e.alive || e.invulnerable) return 0;
      const id = e.isBoss ? BOSS_ID : e.nid;
      const row = [id, r2(dmg), (o.crit ? 1 : 0) | (o.stagger ? 2 : 0), Math.round(o.kx || 0), Math.round(o.ky || 0), o.slow || 0];
      if (o.dir !== undefined) row.push(r2(o.dir));
      const last = this.out[this.out.length - 1];
      if (last && last[0] === 'hit') last[1].push(row); else this.out.push(['hit', [row]]);
      if (o.dir !== undefined && e.guards && e.guards(o.dir)) { e.blockT = 0.1; return 0; }
      const dealt = dmg * (e.shielded ? 0.5 : 1) * (1 - (e.def.armor || 0));
      e.flash = 0.08;
      g.run.damage += dealt;
      if (g.settings.damageNumbers) g.particles.text(e.x, e.y - e.r - 4, String(Math.round(dealt)), o.crit ? '#ff7a3a' : e.shielded ? '#c79aff' : '#ffffff', o.crit ? 17 : 12, 0.55);
      if (!o.quiet) HF.Audio.play(o.crit ? 'crit' : 'hit', { vol: 0.6, pitch: U.rand(0.9, 1.1) });
      return dealt;
    },
    find(id) {
      const g = this.g;
      if (id === BOSS_ID) return g.boss;
      let f = null;
      g.enemies.forEach((e) => { if ((e.id & 0xffff) === id && e.alive) f = e; });
      return f;
    },

    /* ======================= DIBUJO ======================= */
    render(lc) { for (const m of this.g.mates) this.renderTag(lc, m); },
    /** Vida y nombre sobre cada compañero, o el círculo para reanimarlo. */
    renderTag(lc, m) {
      const g = this.g, PX = HF.PX, x = Math.round(m.x), y = Math.round(m.y), S = SEATS[m.seat];
      if (m.alive) {
        const w = 26;
        lc.fillStyle = '#05040a'; lc.fillRect(x - w / 2 - 1, y - 31, w + 2, 5);
        lc.fillStyle = S.color; lc.fillRect(x - w / 2, y - 30, Math.max(1, Math.round(w * U.clamp(m.hp / m.maxHp, 0, 1))), 3);
        if (g.mates.length > 1) HF.PixelFont.draw(lc, S.tag, x, y - 41, S.color, { align: 'center' });
        return;
      }
      if (m.down <= 0) return;
      // caído: círculo donde hay que ponerse y progreso
      lc.fillStyle = Math.floor(g.time * 4) % 2 ? S.color : '#ff5a4a';
      PX.ring(lc, x, y, RULES.reviveR, 2);
      if (this.saving === m && this.reviveT > 0) { lc.fillStyle = '#7affc8'; const n = 40, k = Math.round(n * this.reviveT / RULES.revive); for (let i = 0; i < k; i++) { const a = -Math.PI / 2 + i / n * U.TAU; lc.fillRect(Math.round(x + Math.cos(a) * 34) - 2, Math.round(y + Math.sin(a) * 34) - 2, 4, 4); } }
    },
    /** Marca en el borde por cada compañero que no se ve. */
    renderEdge(lc) {
      const g = this.g, v = g.view;
      for (const m of g.mates) {
        if (m.x > v.x && m.x < v.x + v.w && m.y > v.y && m.y < v.y + v.h) continue;
        const a = U.angleTo(v.x + v.w / 2, v.y + v.h / 2, m.x, m.y), p = HF.Danger.edge(g, a), x = Math.round(p.x), y = Math.round(p.y);
        for (const [s, col] of [[13, '#05040a'], [9, this.color(m)]]) {
          lc.fillStyle = col;
          for (let k = 0; k < s; k++) { const w = (s - k) * 0.8, cx = x + Math.cos(a) * (k - 4), cy = y + Math.sin(a) * (k - 4); PX_line(lc, cx - Math.sin(a) * w * 0.6, cy + Math.cos(a) * w * 0.6, cx + Math.sin(a) * w * 0.6, cy - Math.cos(a) * w * 0.6); }
        }
      }
    },
    /** Color del compañero; parpadea en rojo si ha caído. */
    color(m) { return m.alive || Math.floor(this.g.time * 4) % 2 ? SEATS[m.seat].color : '#ff5a4a'; },
  };
  const PX_line = (lc, a, b, c, d) => HF.PX.line(lc, a, b, c, d, 2);

  /* ======================= SUCESOS ======================= */
  // tipo: [qué hacer al recibirlo, quién puede recibirlo ('host' | 'guest' | 'any' | 'room': también fuera de partida), ¿lo reenvía el anfitrión?]
  // this.from es el compañero que lo ha causado. Si la función devuelve false, no se reenvía.
  const ON = {
    hello: [function (seat, v) {
      if (v === VERSION) { this.welcome(seat); return; }
      if (HF.Net.hosting) { HF.Net.drop(seat); HF.UI.toast('ALGUIEN CON OTRA VERSIÓN DEL JUEGO NO HA PODIDO ENTRAR', 'info'); return; } // ya le ha llegado mi saludo y verá el aviso
      this.leave();
      this.renderLobby('Tenéis versiones distintas del juego. Actualizad todos a la misma.');
    }, 'room'],
    seat: [function (n) { if (HF.Net.hosting || !isSeat(n) || !n) return; this.me = n; HF.Audio.play('achievement'); }, 'room'],
    room: [function (list) {
      if (HF.Net.hosting || !Array.isArray(list)) return;
      this.seats = list.filter(isSeat);
      for (const s of [...this.gotP.keys()]) if (!this.seats.includes(s)) this.gotP.delete(s); // quien ocupe ese sitio empezará a contar de cero
      for (const m of this.g.mates.slice()) if (!this.seats.includes(m.seat)) { HF.UI.toast(this.name(m) + ' SE HA IDO', 'info'); this.remove(m.seat); }
      this.renderLobby();
    }, 'room'],
    start: [function (sector, list) {
      if (HF.Net.hosting || !HF.SECTORS[sector] || !Array.isArray(list)) return;
      this.seats = list.filter(isSeat);
      if (this.seats.includes(this.me)) this.g.newRun(sector, false, true);
    }, 'room'],
    over: [function () { this.over(); }, 'guest'],
    /* -- jugadores -- */
    stat: [function (s) {
      const m = this.from;
      m.maxHp = num(s.mh, 1, 1e5, 100); m.maxArmor = num(s.ma, 1, 1e5, 50); m.magnet = num(s.mg, 0, 2000); m.speed = num(s.sp, 50, 1000, 205); m.level = num(s.lv, 1, 999, 1);
      m.dmgMult = num(s.dm, 0, 100, 1); m.dropMult = num(s.dr, 0, 20, 1); m.execute = num(s.ex, 0, 0.5); m.ammoMult = num(s.amx, 0.1, 50, 1);
      for (const k in m.ammo) m.ammo[k] = num(s.am && s.am[k], 0, 1e5);
      if (HF.ABILITIES[s.ab] && m.ability.id !== s.ab) m.ability = { id: s.ab, t: 0, active: 0 };
      if (HF.Powers.POWERS[s.pw] && (!m.special || m.special.id !== s.pw)) m.special = HF.Powers.slot(s.pw);
      for (const id of Array.isArray(s.w) ? s.w : []) if (HF.WEAPONS[id] && !m.weapons[id]) m.weapons[id] = new HF.Weapon(id);
      m.missing = !!s.ms;
    }, 'any', true],
    hurt: [function (amount, o, source) {
      const c = { source: String(source).slice(0, 30) };
      for (const k of ['x', 'y', 'dir', 'iframes', 'flash']) if (o && o[k] !== undefined) c[k] = num(o[k]);
      if (o && o.env) c.env = true;
      this.g.player.takeDamage(num(amount, 0, 5000), c);
    }, 'guest'],
    push: [function (x, y) { const p = this.g.player; if (p.dash.active > 0 || !p.alive) return; p.kx += num(x, -1500, 1500); p.ky += num(y, -1500, 1500); }, 'guest'],
    revive: [function (seat) {
      const p = this.g.player, m = this.mate(seat);
      if (seat === this.me) { if (!p.alive && p.down > 0) this.getUp(0.4); } else if (m && this.role === 'host') this.emitTo(m, 'revive', seat);
    }, 'any'],
    ready: [function () { this.g.waves.skipIntermission(); }, 'host'],
    shop: [function () { const g = this.g; if (g.state === 'playing' && g.waves.state === 'intermission' && g.waves.prep) g.openShop(true); }, 'any', true],

    /* -- combate -- */
    hit: [function (list) {
      const g = this.g;
      for (const [id, dmg, fl, kx, ky, slow, dir] of list) {
        const e = this.find(id);
        if (!e) continue;
        const o = { crit: !!(fl & 1), stagger: !!(fl & 2), kx: num(kx, -5000, 5000), ky: num(ky, -5000, 5000), x: e.x, y: e.y, quiet: true, mate: this.from };
        if (slow) o.slow = num(slow, 0, 5);
        if (dir !== undefined) o.dir = num(dir);
        g.damageEnemy(e, num(dmg, 0, 1e5), o);
      }
    }, 'host'],
    afflict: [function (id, burnT, burnDps, freeze) {
      const e = this.find(id);
      if (!e || !e.alive) return;
      if (freeze) HF.Powers.freeze(e, this.from, this.g); else { e.burnT = num(burnT, 0, 10); e.burnDps = num(burnDps, 0, 5000); }
    }, 'host'],
    shake: [function (a) { HF.Player.prototype.shakeOff.call(this.from, num(a)); }, 'host'],
    shove: [function (x, y) { this.g.shove(num(x), num(y)); }, 'host'],
    portal: [function (x, y, i) { const t = this.g.map.toxic[num(i, 0, 99) | 0]; if (t) HF.Pools.follow(this.g, { x: num(x), y: num(y) }, t, this.from); }, 'host'],
    ignite: [function (x, y, R, fire) { HF.Pools.ignite(this.g, num(x), num(y), num(R, 0, 400), !!fire); }, 'host'],
    barrel: [function (i, dmg) { const b = this.g.barrels.find((q) => q.i === i && q.alive); if (b) this.g.hitBarrel(b, num(dmg, 0, 1e5)); }, 'host'],
    shots: [function (list) {
      const g = this.g, m = this.from;
      let mine = null, foe = null;
      for (const a of list.slice(0, 400)) {
        if (this.role === 'host' && !a[0]) return false; // solo el anfitrión dispara por los enemigos
        const pr = this.unpackShot(a);
        if (pr) { if (pr.owner === 'mate') mine = pr; else foe = pr; }
      }
      if (mine && mine.type !== 'grenade') {
        const w = mine.weapon || 'rifle', d = HF.WEAPONS[w];
        if (mine.weapon) { const z = m.muzzlePoint(); HF.FX.muzzle(w, z.x, z.y, z.a); m.shootT = 0.09; }
        HF.Audio.play(d.sfx, { vol: g.sfxVol(mine.x, mine.y) * 0.6 });
      }
      if (foe) HF.Audio.play(foe.type === 'acid' ? 'spit' : 'enemyShot', { vol: g.sfxVol(foe.x, foe.y) });
    }, 'any', true],
    bolts: [function (list) {
      const g = this.g, m = this.from;
      for (const b of list.slice(0, 20)) { g.particles.bolt(num(b[0]), num(b[1]), num(b[2]), num(b[3]), '#c9b8ff', 0.1, 1); HF.FX.zap(num(b[2]), num(b[3])); }
      m.shootT = 0.09;
      HF.Audio.play('shoot_tesla', { vol: g.sfxVol(m.x, m.y) * 0.6 });
    }, 'any', true],
    boom: [function (x, y, R, dmg, o) {
      o = o || {};
      this.g.explode(num(x), num(y), num(R, 0, 600), num(dmg, 0, 5000), { byPlayer: !!o.p, hurtPlayer: num(o.h, 0, 2), energy: !!o.e, world: !!o.w, remote: true });
    }, 'any', true],
    clear: [function (x, y, R) { this.g.clearShots(num(x), num(y), num(R, -1, 2000), true); }, 'any', true],
    fx: [function (kind, x, y) { x = num(x); y = num(y); if (kind === 'cryo') HF.Powers.cryoFx(x, y, this.g); else HF.FX.shockwave(x, y, 230); }, 'any', true],
    turret: [function (x, y, a) { this.g.turrets.push({ x: num(x), y: num(y), angle: num(a), life: HF.Powers.TURRET.life, cool: 0, scanT: 0, shot: 0, target: null, ghost: true }); }, 'any', true],

    /* -- objetos -- */
    item: [function (nid, type, x, y, vx, vy, life, data) {
      const g = this.g;
      if (!['health', 'armor', 'ammo', 'coin', 'energy', 'power', 'crate', 'log'].includes(type)) return;
      if (type === 'ammo' ? !(data && HF.AMMO_TYPES[data.type]) : type === 'power' ? !HF.POWERUPS[data] : type === 'crate' ? false : type === 'log' ? typeof data !== 'string' : typeof data !== 'number') return;
      const it = g.items.get();
      if (!it) return;
      it.init(type, num(x), num(y), type === 'ammo' ? { type: data.type, amount: num(data.amount, 0, 1000) } : data);
      it.vx = num(vx, -900, 900); it.vy = num(vy, -900, 900); it.life = num(life, 0, 300); it.nid = nid;
    }, 'guest'],
    grab: [function (nid) {
      const it = this.item(nid);
      if (!it || (it.magnetized && this.role === 'host')) return false; // decide el anfitrión: el primero que lo pide se lo lleva
      it.magnetized = true; it.grabbed = this.from;
    }, 'any', true],
    take: [function (nid) {
      const g = this.g, it = this.item(nid);
      if (!it) return false;
      if (this.isShared(it.type)) it.apply(g, g.player); else HF.FX.pickup(it.x, it.y);
      g.items.release(it);
    }, 'any', true],

    /* -- mundo -- */
    mark: [function (x, y, type, elite, summoned, t) { if (HF.ENEMIES[type]) { const T = num(t, 0.05, 5, 0.9); this.g.spawnMarkers.push({ x: num(x), y: num(y), type, elite: !!elite, mods: { summoned: !!summoned }, t: T, max: T }); } }, 'guest'],
    kill: [function (id, self, xp) {
      xp = num(xp, 0, 10000);
      const e = this.rep.get(id);
      this.dead.set(id, this.g.time);
      for (const [k, t] of this.dead) if (this.g.time - t > 5) this.dead.delete(k);
      this.rep.delete(id);
      if (!e || !e.alive) { if (!self) this.g.player.gainXp(xp); return; } // murió antes de llegar a verse: la experiencia cuenta igual
      e.alive = false; e.state = 'dead'; e.dying = 0.45;
      this.g.onEnemyKilled(e, self ? { selfDestruct: true } : { xp });
    }, 'guest'],
    wave: [function (n, isBoss, total, barrels) {
      const g = this.g, W = g.waves;
      W.wave = num(n, 1, 9999) | 0; W.state = 'active'; W.prep = false; W.cfg = { isBoss: !!isBoss, total: num(total, 0, 5000), mods: { hp: 1, dmg: 1, speed: 1 } };
      g.player.hitThisWave = false;
      g.respawnBarrels(Array.isArray(barrels) ? barrels : []);
      g.onWaveStart(W.wave, W.cfg);
    }, 'guest'],
    done: [function (n, prep, crate) {
      const g = this.g, W = g.waves;
      W.state = 'intermission'; W.prep = !!prep; W.timer = 7;
      g.onWaveComplete(num(n, 1, 9999) | 0, !!prep, !!crate);
    }, 'guest'],
    boss: [function (type, tier, x, y, hp) { if (HF.BOSSES[type]) this.g.spawnBoss(type, num(tier, 1, 99) | 0, { x: num(x), y: num(y), hp: num(hp, 1, 1e9) }); }, 'guest'],
    bosskill: [function () { const b = this.g.boss; if (b && b.alive) { b.hp = 0; b.alive = false; b.dying = 1.6; this.g.onBossKilled(b); } }, 'guest'],
    broken: [function (i) { const b = this.g.barrels.find((q) => q.i === i); if (b) b.alive = false; }, 'guest'],
    haz: [function (o) {
      const g = this.g;
      if (!o || !['telegraph', 'cage', 'tide', 'echo', 'safe', 'chain', 'well', 'beam', 'acid'].includes(o.kind)) return;
      const h = {};
      for (const k in o) if (k !== '__proto__' && ['number', 'string', 'boolean'].includes(typeof o[k])) h[k] = o[k];
      if (typeof h.color === 'string' && !/^[\d., ]+$/.test(h.color)) h.color = '255,120,40';
      if (h.b) h.boss = g.boss;
      if (h.kind === 'echo') { h.trail = []; h.shots = g.run.shots; h.echoes = [1.6, 2.9].map((lag) => ({ lag, i: 0, s: null, cool: 0, hitT: 0 })); }
      if (h.src === 'mortar' && h.fx !== undefined) g.mortarShell(h);
      if (h.b && !h.boss) return;
      g.hazards.push(h);
    }, 'guest'],
    grow: [function () { this.g.growAcid(); }, 'guest'],
    say: [function (text) { this.g.ui.toast(String(text).slice(0, 80), 'power'); }, 'guest'],
  };

  HF.Coop = Coop;
})(window.HF);
