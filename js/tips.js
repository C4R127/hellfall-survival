'use strict';
/*
 * Consejos contextuales para jugadores nuevos.
 * Cada consejo aparece una sola vez, cuando la situación lo pide, y se cierra solo
 * al realizar la acción que explica (o pasado un tiempo). Lo visto se guarda en
 * SaveManager.data.tips y puede repetirse desde CONFIGURACIÓN > ACCESIBILIDAD.
 */
(function (HF) {
  const $ = (id) => document.getElementById(id);
  const key = (a) => `<kbd>${HF.Input.codeLabel(HF.Input.bindings[a][0])}</kbd>`;
  const btn = (t) => `<kbd>${t}</kbd>`;

  // when(g, p, s): la situación lo pide · done(g, p, s): el jugador ya lo ha hecho
  // learn: si ya lo hace antes de que aparezca, se da por aprendido y no se muestra
  const TIPS = [
    {
      id: 'move', learn: true, icon: 'play', title: 'MOVIMIENTO Y DISPARO', dur: 16,
      text: () => `${key('up')}${key('left')}${key('down')}${key('right')} para moverte. Apunta con el ratón y mantén ${btn('Clic izq.')} para disparar.`,
      when: (g, p, s) => s.age > 1.2,
      done: (g, p, s) => s.moved > 160 && g.run.shots > 0,
    },
    {
      id: 'terminal', icon: 'coin', title: 'ZONA SEGURA', dur: 20,
      text: () => `La terminal parpadea en el minimapa. Acércate y pulsa ${key('interact')} para gastar monedas en armas, mejoras y habilidades. ${key('ready')} inicia la oleada.`,
      when: (g) => g.waves.state === 'intermission' && g.waves.prep,
      done: (g, p, s) => s.shopOpened || g.waves.state === 'active',
    },
    {
      id: 'dash', learn: true, icon: 'dash', title: 'ESQUIVA', dur: 14,
      text: () => `Mantén ${key('sprint')} para correr (gasta energía). ${key('dash')} hace un dash: eres invulnerable mientras dura.`,
      when: (g, p, s) => g.waves.state === 'active' && s.age > 10,
      done: (g, p) => p.dash.charges < p.dash.max,
    },
    {
      id: 'reload', icon: 'ammo_light', title: 'RECARGA', dur: 9,
      text: () => `${key('reload')} recarga en cualquier momento. La pistola tiene munición infinita; las demás armas gastan la reserva que ves abajo a la derecha.`,
      when: (g, p) => p.weapon.reloading || p.weapon.mag <= p.weapon.magSize(p) * 0.25,
    },
    {
      id: 'grenade', learn: true, icon: 'grenade', title: 'GRANADAS', dur: 14,
      text: () => `${btn('Clic der.')} (o ${key('grenade')}) lanza una granada hacia el cursor. Daña en área y se recarga sola.`,
      when: (g) => g.waves.state === 'active' && g.waves.wave >= 2,
      done: (g, p) => p.grenade.t > 0,
    },
    {
      id: 'weapons', learn: true, icon: 'arsenal', title: 'NUEVA ARMA', dur: 12,
      text: () => `Cambia de arma con ${key('weapon1')}–${key('weapon6')} o con la rueda del ratón. Cada una gasta su propio tipo de munición.`,
      when: (g, p) => Object.keys(p.weapons).length > 1,
      done: (g, p) => p.current !== 'pistol',
    },
    {
      id: 'ability', learn: true, icon: 'shockwave', title: 'HABILIDAD', dur: 14,
      text: (g, p) => `${key('ability')} activa tu habilidad: <b>${p.abilityDef.name}</b>. ${p.abilityDef.desc}`,
      when: (g, p) => g.waves.state === 'active' && g.waves.wave >= 3 && p.ability.t <= 0,
      done: (g, p) => p.ability.t > 0,
    },
    {
      id: 'power', learn: true, icon: 'flame', title: 'PODER', dur: 14,
      text: (g, p) => `${key('power')} usa tu poder: <b>${HF.Powers.POWERS[p.special.id].name}</b>. ${HF.Powers.POWERS[p.special.id].desc}`,
      when: (g, p) => p.special && g.waves.state === 'active' && p.special.charges > 0 && g.aliveEnemies >= 3,
      done: (g, p) => p.special && p.special.charges < p.special.max,
    },
    {
      id: 'intermission', icon: 'clock', title: 'DESCANSO', dur: 10,
      text: () => `Respiro entre oleadas: recoge monedas y botiquines. ${key('ready')} adelanta la siguiente.`,
      when: (g) => g.waves.state === 'intermission' && !g.waves.prep && g.waves.wave >= 1,
      done: (g) => g.waves.state === 'active',
    },
    {
      id: 'pool', icon: 'danger', title: 'SUELO PELIGROSO', dur: 7,
      text: (g) => `<b>${g.map.poolKind.name}</b>: ${g.map.poolKind.tip || 'hace daño y te frena mientras estés dentro. Sal cuanto antes.'}`,
      when: (g, p) => g.map.poolKind.dps > 0 && !g.map.poolKind.gas && !g.map.poolKind.tide && !g.map.poolKind.well && g.map.inToxic(p.x, p.y),
    },
    {
      id: 'gas', icon: 'danger', title: 'GAS INFLAMABLE', dur: 10,
      text: () => 'Daña y frena, pero un disparo o una explosión lo prende. Atrae enemigos dentro y préndelo: quema a todos, también a ti. Luego queda limpio unos segundos.',
      when: (g, p) => g.map.poolKind.gas && !g.map.poolKind.gas.fire && g.map.toxic.some((t) => Math.hypot(p.x - t.x, p.y - t.y) < t.r + 90),
    },
    {
      id: 'tide', icon: 'danger', title: 'MAREAS DE ESCORIA', dur: 9,
      text: () => 'La escoria sube y baja. El círculo encendido marca hasta dónde va a llegar: apártate, y cruza cuando se retire. A ellos también los quema.',
      when: (g, p) => g.map.poolKind.tide && g.map.toxic.some((t) => Math.hypot(p.x - t.x, p.y - t.y) < t.high + 60),
    },
    {
      id: 'culture', icon: 'up_regen', title: 'CULTIVO VIVO', dur: 11,
      text: () => 'Cura a los enemigos, y los heridos corren a refugiarse en él. A ti te daña. Las balas no le afectan: <b>quémalo</b> con granadas, barriles o la Llamarada.',
      when: (g, p) => g.map.poolKind.gas && g.map.poolKind.gas.fire && g.map.toxic.some((t) => Math.hypot(p.x - t.x, p.y - t.y) < t.r + 130),
    },
    {
      id: 'static', icon: 'danger', title: 'ESTÁTICA', dur: 10,
      text: () => 'Dentro te mueves más lento y pierdes el minimapa y las flechas. A cambio, los <b>Artilleros</b> y los misiles rastreadores no pueden localizarte.',
      when: (g, p) => g.map.poolKind.jam && g.map.toxic.some((t) => Math.hypot(p.x - t.x, p.y - t.y) < t.r + 60),
    },
    {
      id: 'void', icon: 'danger', title: 'VACÍO', dur: 10,
      text: () => 'Tira de todo lo que se acerca, y el centro daña a todos. También <b>curva las balas</b>, las tuyas y las suyas. Un dash siempre te saca.',
      when: (g, p) => g.map.poolKind.well && HF.Pools.wellAt(g.map, p.x, p.y),
    },
    {
      id: 'ice', icon: 'up_speed', title: 'HIELO', dur: 9,
      text: () => 'Aquí no puedes frenar ni girar de golpe, y corriendo patinas más. El <b>DASH</b> te devuelve el control. Ellos también resbalan.',
      when: (g, p) => g.map.poolKind.grip && g.map.inToxic(p.x, p.y),
    },
    {
      id: 'portal', icon: 'dash', title: 'GRIETAS GEMELAS', dur: 11,
      text: (g) => `Entras por una y sales por la del mismo color y número de destellos. Cruzar cuesta ${g.map.poolKind.portal.cost} de vida, y quien te vea puede seguirte.`,
      when: (g, p) => g.map.poolKind.portal && g.map.toxic.some((t) => Math.hypot(p.x - t.x, p.y - t.y) < t.r + 110),
    },
    {
      id: 'latch', icon: 'dash', title: 'PARÁSITOS ENCIMA', dur: 9,
      text: () => `Se han enganchado a ti: te frenan y te muerden. ${key('dash')} los arranca de golpe.`,
      when: (g, p) => p.latched > 0,
      done: (g, p, s) => p.dash.active > 0,
    },
    {
      id: 'boss', icon: 'boss', title: 'JEFE', dur: 10,
      text: () => `Las zonas marcadas en el suelo avisan de su próximo ataque. Sal de ellas o atraviésalas con ${key('dash')}.`,
      when: (g) => g.boss && g.boss.alive,
    },
    {
      id: 'lowhp', icon: 'hp', title: 'SALUD BAJA', dur: 9,
      text: () => 'Los enemigos sueltan botiquines y la terminal vende curas. La armadura absorbe parte del daño antes que la salud.',
      when: (g, p) => p.hp < p.maxHp * 0.35,
    },
    {
      id: 'stamina', icon: 'up_stamina', title: 'SIN ENERGÍA', dur: 7,
      text: () => 'Deja de correr un momento y la energía se recargará. El dash no la gasta.',
      when: (g, p) => p.exhausted,
    },
    {
      id: 'combo', icon: 'combo', title: 'COMBO', dur: 8,
      text: () => 'Encadena bajas sin pausa para mantener el combo: multiplica los puntos de cada enemigo.',
      when: (g) => g.combo >= 8,
    },
  ];
  // los mismos consejos explicados para pantalla táctil
  const TOUCH = {
    move: () => (HF.Touch.dual
      ? 'Joystick izquierdo para moverte y derecho para elegir a quién apuntas. El disparo es automático.'
      : 'Arrastra el pulgar izquierdo para moverte. Apuntas y disparas automáticamente al enemigo más cercano.'),
    terminal: () => 'La terminal parpadea en el minimapa. Acércate y toca <b>ABRIR TERMINAL</b> para gastar monedas. Toca el aviso de arriba a la derecha para iniciar la oleada.',
    dash: () => 'Empuja el joystick más allá del borde para correr (gasta energía). El botón <b>DASH</b> te hace invulnerable mientras dura.',
    reload: () => 'Se recarga solo. También puedes tocar el botón de recarga. La pistola tiene munición infinita.',
    latch: () => 'Se han enganchado a ti: te frenan y te muerden. El botón <b>DASH</b> los arranca de golpe.',
    grenade: () => 'El botón <b>GRANADA</b> la lanza al enemigo que tienes marcado. Daña en área y se recarga sola.',
    weapons: () => 'Toca un arma en la barra de abajo para cambiar. Si te quedas sin munición, se cambia sola.',
    ability: (g, p) => `Toca el botón de tu habilidad: <b>${p.abilityDef.name}</b>. ${p.abilityDef.desc}`,
    power: (g, p) => `Toca el botón de tu poder: <b>${HF.Powers.POWERS[p.special.id].name}</b>. ${HF.Powers.POWERS[p.special.id].desc}`,
    intermission: () => 'Respiro entre oleadas: recoge monedas y botiquines. Toca el aviso de arriba a la derecha para adelantar la siguiente.',
    boss: () => 'Las zonas marcadas en el suelo avisan de su próximo ataque. Sal de ellas o atraviésalas con el <b>DASH</b>.',
  };
  const ICON = (id) => HF.Assets.url('icon_' + id) || `assets/ui/icons/${id}.png`;

  const Tips = {
    TIPS,
    cur: null,
    t: 0,
    gap: 0,
    s: { age: 0, moved: 0, shopOpened: false, lx: 0, ly: 0 },
    get on() { return HF.SaveManager.settings.tips !== false; },
    get seen() { return HF.SaveManager.data.tips; },

    /** Al empezar o reanudar una partida. */
    reset(p) {
      this.hide();
      this.s = { age: 0, moved: 0, shopOpened: false, lx: p ? p.x : 0, ly: p ? p.y : 0 };
      this.gap = 0;
    },
    /** Vuelve a mostrar todos los consejos. */
    clearSeen() {
      HF.SaveManager.data.tips = {};
      HF.SaveManager.save();
    },

    show(tip, g) {
      this.cur = tip;
      this.t = tip.dur;
      this.seen[tip.id] = 1;
      HF.SaveManager.save();
      const box = $('tip');
      box.classList.remove('hidden', 'done');
      box.style.animation = 'none';
      void box.offsetWidth;
      box.style.animation = '';
      $('tip-icon').src = ICON(tip.id === 'ability' ? g.player.ability.id : tip.id === 'power' ? g.player.special.id : tip.icon);
      $('tip-title').textContent = tip.title;
      $('tip-text').innerHTML = (HF.Touch.on && TOUCH[tip.id] || tip.text)(g, g.player);
      HF.Audio.play('switch');
    },
    hide() {
      this.cur = null;
      $('tip').classList.add('hidden');
    },
    complete() {
      this.cur = null;
      const box = $('tip');
      box.classList.add('done');
      $('tip-icon').src = ICON('check');
      setTimeout(() => { if (!this.cur) box.classList.add('hidden'); }, 900);
      this.gap = 2;
    },

    update(dt, g) {
      const p = g.player, box = $('tip');
      if (!p || !g.waves) return;
      if (g.state === 'shop') this.s.shopOpened = true;
      box.classList.toggle('paused', g.state !== 'playing');
      if (g.state !== 'playing') return;
      const s = this.s;
      s.age += dt;
      s.moved += Math.min(40, Math.hypot(p.x - s.lx, p.y - s.ly));
      s.lx = p.x; s.ly = p.y;

      const hold = HF.Touch.holdTip; // en móvil espera a que se vaya el mensaje que ocupa su sitio
      if (this.cur) {
        const tip = this.cur;
        if (!hold) this.t -= dt;
        $('tip-bar').style.width = Math.max(0, this.t / tip.dur * 100) + '%';
        if (tip.done && tip.done(g, p, s)) this.complete();
        else if (this.t <= 0) { this.hide(); this.gap = 2.5; }
        return;
      }
      if (!this.on) return;
      this.gap -= dt;
      if (this.gap > 0 || hold) return;
      const seen = this.seen;
      for (const tip of TIPS) {
        if (seen[tip.id]) continue;
        // si el jugador ya lo hace por su cuenta, no hace falta explicárselo
        if (tip.learn && tip.done(g, p, s)) { seen[tip.id] = 1; continue; }
        if (tip.when(g, p, s)) { this.show(tip, g); break; }
      }
    },
  };

  HF.Tips = Tips;
})(window.HF);
