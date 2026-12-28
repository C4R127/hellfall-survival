'use strict';
/* SECTOR 1 · Atalaya. El puesto de mando de superficie, tomado por la voz que guiaba a K-7. */
(function (HF) {
  const U = HF.U;

  function layout(B) {
    // búnker central con tres accesos por lado
    B.wallH(13, 20, 55, [[25, 4], [36, 4], [47, 4]]); B.wallH(41, 20, 55, [[25, 4], [36, 4], [47, 4]]);
    B.wallV(20, 13, 42, [[17, 4], [26, 4], [35, 4]]); B.wallV(54, 13, 42, [[17, 4], [26, 4], [35, 4]]);
    // antenas, munición y parapetos
    for (const [x, y] of [[7, 6], [67, 6], [7, 48], [67, 48], [29, 21], [45, 21], [29, 33], [45, 33]]) B.pillar(x, y);
    for (const [x, y] of [[13, 13], [61, 13], [13, 41], [61, 41], [24, 27], [50, 27]]) B.crate(x, y, 2, 2);
    for (const [x, y] of [[24, 6], [30, 6], [44, 6], [50, 6], [24, 49], [30, 49], [44, 49], [50, 49], [34, 17], [40, 17], [34, 38], [40, 38]]) B.crate(x, y, 2, 1);
    for (const [x, y] of [[8, 20], [8, 24], [8, 30], [8, 34], [67, 20], [67, 24], [67, 30], [67, 34]]) B.crate(x, y, 1, 2);
    B.generator(14, 27); B.generator(60, 27);
    B.consoles(34, 2, 8, 1); B.consoles(34, 53, 8, 1); B.consoles(2, 25, 1, 6); B.consoles(73, 25, 1, 6);
    for (const v of [[3, 3], [72, 3], [3, 52], [72, 52], [16, 3], [59, 3], [16, 52], [59, 52], [3, 16], [72, 16], [3, 39], [72, 39], [23, 16], [52, 16], [23, 39], [52, 39]]) B.vent(...v);
    B.pool(12, 9, 50); B.pool(64, 9, 50); B.pool(12, 46, 50); B.pool(64, 46, 50); B.pool(38, 9.5, 46); B.pool(38, 46, 46); B.pool(26, 22, 36); B.pool(50, 35, 36);
    for (const [x, y] of [[38, 18], [38, 37], [28, 28], [48, 28], [10, 27], [66, 27], [28, 8], [48, 8], [28, 47], [48, 47]]) B.glow('255,215,120', x, y, 215, { flicker: (x * y) % 4 === 0 });
    for (const [x, y] of [[20, 13], [56, 13], [20, 43], [56, 43], [4, 28], [72, 28]]) B.light('alarm', x, y);
    for (const b of [[18, 9], [57, 9], [18, 46], [57, 46], [33, 24], [42, 24], [33, 32], [42, 32], [12, 23], [63, 32]]) B.barrel(...b);
    B.stencil('stencil_s1', 38, 34.1); B.stencil('stencil_tower', 38, 11.5); B.stencil('stencil_tower', 38, 44.5);
  }

  HF.addSector({
    id: 'watchtower', act: 2, code: 'SECTOR 1', name: 'Atalaya',
    desc: 'El puesto de mando de superficie. Alguien sigue transmitiendo desde dentro.',
    fauna: ['mortar', 'riot'],
    layout, zone: (tx, ty) => (tx >= 20 && tx <= 55 && ty >= 13 && ty <= 42 ? 'command' : 'yard'), wall: () => 'bunker',
    accent: '#ffd24a', lamp: '255,215,120', darkness: 0.62, seed: 101,
    floors: {
      command: [['bunker_a', 60], ['bunker_b', 30], ['bunker_c', 10]],
      yard: [['yard_a', 62], ['yard_b', 26], ['bunker_c', 12]],
    },
    nearWall: ['bunker_grate'], poolFloor: 'yard_b',
    props: { pillar: 'prop_radar', crate2x2: 'prop_ammo_pallet', crate2x1: 'prop_sandbags_h', crate1x2: 'prop_sandbags_v' },
    hazard: { id: 'static', name: 'Estática', dps: 0, slow: 0.75, jam: true, bubble: '#ffffff', light: '200,205,225', shine: '#ffffff' },

    boss: {
      id: 'sentinel', name: 'EL CENTINELA', hp: 6800, speed: 60, r: 44, dmg: 28, blood: '#3a3632', color: '255,200,70', family: 'oil',
      keep: 300, summon: ['mortar', 1], corpse: true,
      patterns(g, T, ph, toP) {
        const p = g.player;
        if (ph >= 4 && T.f <= 0) { // FUEGO DE SATURACIÓN: solo queda un círculo a salvo
          T.f = 13;
          this.barrage(g, 2.5);
          g.ui.toast('¡FUEGO DE SATURACIÓN! Corre al círculo verde', 'power');
          return;
        }
        if (T.c <= 0) { // REFLECTOR: rayo que barre la sala
          T.c = [0, 10, 9, 8, 7][ph];
          const dir = U.chance(0.5) ? 1 : -1, spin = dir * (0.5 + ph * 0.05);
          this.sweep(g, toP - dir * 0.95, spin, 3);
          if (ph >= 3) this.sweep(g, toP - dir * 0.95 + Math.PI, spin, 3);
          HF.Audio.play('shield');
          return;
        }
        if (T.a <= 0) { // ametralladora rotatoria
          T.a = [0, 3.6, 3.2, 2.9, 2.6][ph];
          this.stream({ aim: 0.09, every: 0.09, time: 0.9 + ph * 0.15, speed: 360, r: 6, color: '#ffe080' });
          HF.Audio.play('enemyShot');
        }
        if (T.b <= 0) { // misiles rastreadores
          T.b = [0, 5, 4.4, 3.8, 3.3][ph];
          for (let i = 0; i < 1 + ph; i++) {
            const pr = g.enemyShot(this.x, this.y, toP + (i - ph / 2) * 0.55, 185, this.dmg * 0.5, 7, 'orb', '#ff9a4a');
            if (pr) pr.homing = 1.25;
          }
          this.attackVis = 0.25;
        }
        if (ph >= 2 && T.d <= 0) { // cortina de obuses que avanza hacia el jugador
          T.d = ph >= 4 ? 5 : 6.5;
          for (let i = 0; i < 8; i++) {
            const d = 110 + i * 78;
            g.addHazard({ src: 'boss_area', kind: 'telegraph', x: this.x + Math.cos(toP) * d, y: this.y + Math.sin(toP) * d, r: 56, delay: 0.75 + i * 0.15, dmg: this.dmg * 0.8, color: '255,200,70', quiet: i % 2 === 1 });
          }
        }
        if (ph >= 3 && T.e <= 0) { T.e = 15; g.summon(this, 'mortar', this.tier); }
      },
    },

    story: {
      arrive: [['signal', 'Bienvenido a Atalaya, operador. Pasa, no hay nadie. Hace horas que no hay nadie.']],
      waves: {
        2: [['archive', 'Última grabación del Cte. Reyes, 11:31: «Si oyes mi voz después de este mensaje, no soy yo. No la sigas. No abras nada que te pida».']],
        3: [['archive', 'Manual del Artillero, pág. 4: «Con interferencia no hay blanco. Si el objetivo entra en la estática, alto el fuego». Dentro tampoco verás tú el mapa.']],
        5: [['signal', 'Cerrasteis la puerta y me quedé a este lado. Perdí la voz de ella. La de él también servía.']],
        7: [['varga', 'K-7, te oigo. Va a usar la antena del puesto. Cada radio encendida del mundo será una Brecha.']],
      },
      lowHp: ['signal', 'Tu pulso se acelera. Es un ritmo precioso. No te resistas a él.'],
      bossSpawn: [['varga', 'Es el sistema de defensa del puesto. Lo mueve la misma cosa que hablaba con la voz de Reyes. Si aparece un círculo verde, corre hacia él.']],
      bossFinal: [['signal', HF.glitch('OBJETIVO: K-7')]],
      bossScene: [
        { art: 'boss_sentinel', title: 'EL CENTINELA', text: 'Dentro de la cabina, atado al asiento de mando, está el comandante Reyes. Lleva muerto desde las 11:31. En la mano aprieta la llave de la carga térmica: no llegó a girarla. El micrófono sigue abierto frente a su boca.' },
        { art: 'portrait_varga', speaker: 'varga', title: 'DESDE EL OTRO LADO', text: '«La antena ya está emitiendo. No se puede apagar desde aquí, K-7. Hay que callar a quien habla. Cruza. Yo mantengo el paso abierto todo lo que pueda.»' },
        { art: 'player', title: 'LA LLAVE', text: 'K-7 guarda la llave de Reyes y programa la carga para las 12:00. Quedan minutos. En lo alto de la antena, el aire se abre como una herida blanca.' },
      ],
      logs: [
        ['Cuaderno de Reyes', 'Varga ha cerrado la Brecha. Las lecturas caen a cero. He mandado a los chicos a casa y me quedo hasta que suba K-7. Hay un zumbido en la línea. Se parece a mí cuando carraspeo.'],
        ['Protocolo ATALAYA', 'El puesto no puede quedar sin voz. Si el oficial al mando no responde en sesenta segundos, el sistema CENTINELA asume las comunicaciones y la defensa. Imitará su tono para no alarmar a la tropa.'],
        ['Lista de frecuencias', 'Bomberos, hospital comarcal, taxis, radio local, walkie-talkies del colegio. Todas marcadas con un visto. Al pie, repetido en cada línea: ¿HAY ALGUIEN AHÍ?'],
        ['Última voluntad — Cte. Reyes', 'La carga térmica necesita que alguien gire la llave. Tenía que ser yo. Si lees esto, me ha faltado un minuto. Dásela a K-7. Es de los que terminan la ronda.'],
      ],
    },
  });
})(window.HF);
