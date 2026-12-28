'use strict';
/* SECTOR 3 · Cisterna. El depósito que abastece a la superficie; el agua se electrifica a intervalos. */
(function (HF) {
  const U = HF.U;

  function layout(B) {
    // bosque de columnas
    for (const y of [7, 17, 36, 46]) for (const x of [9, 19, 29, 45, 55, 65]) B.pillar(x, y);
    // diques rotos
    B.rect(2, 26, 7, 2); B.rect(67, 28, 7, 2); B.rect(16, 27, 6, 2); B.rect(54, 27, 6, 2);
    B.rect(37, 2, 2, 8); B.rect(37, 46, 2, 8);
    B.rect(24, 12, 2, 5); B.rect(50, 39, 2, 5); B.rect(50, 12, 2, 5); B.rect(24, 39, 2, 5);
    for (const [x, y] of [[4, 12], [70, 12], [4, 42], [70, 42], [33, 13], [41, 13], [33, 41], [41, 41]]) B.crate(x, y, 2, 2);
    B.generator(12, 22); B.generator(62, 32);
    B.consoles(24, 2, 4, 1); B.consoles(48, 53, 4, 1); B.consoles(2, 34, 1, 3); B.consoles(73, 19, 1, 3);
    for (const v of [[3, 3], [72, 3], [3, 52], [72, 52], [15, 4], [60, 4], [15, 51], [60, 51], [3, 22], [72, 34], [27, 22], [48, 33], [33, 4], [42, 51]]) B.vent(...v);
    B.pool(15, 12.5, 92); B.pool(61, 12.5, 92); B.pool(15, 42.5, 92); B.pool(61, 42.5, 92);
    B.pool(28, 28, 70); B.pool(48, 28, 70); B.pool(38, 17.5, 58); B.pool(38, 40, 58); B.pool(9, 32.5, 54); B.pool(67, 23, 54);
    for (const [x, y] of [[15, 12], [61, 12], [15, 43], [61, 43], [28, 28], [48, 28], [38, 17], [38, 40]]) B.glow('90,225,200', x, y, 215, { pulse: true });
    for (const [x, y] of [[4, 26], [71, 30], [38, 10], [38, 46]]) B.light('alarm', x, y);
    for (const [x, y] of [[22, 22], [54, 22], [22, 34], [54, 34], [6, 6], [70, 6], [6, 50], [70, 50]]) B.light('work', x, y, 190);
    for (const b of [[22, 9], [53, 9], [22, 47], [53, 47], [33, 22], [42, 22], [33, 35], [42, 35], [7, 24], [68, 32]]) B.barrel(...b);
    B.stencil('stencil_s3', 38, 34.1); B.stencil('stencil_volt', 21, 31); B.stencil('stencil_volt', 55, 25);
  }

  HF.addSector({
    id: 'cistern', act: 2, code: 'SECTOR 3', name: 'Cisterna',
    desc: 'El agua que bebe la superficie. Los cables sueltos la electrifican cada pocos segundos.',
    fauna: ['swarm', 'relay'],
    layout, zone: (tx, ty) => (ty >= 22 && ty <= 33 ? 'walk' : 'tank'), wall: () => 'cistern',
    accent: '#4ae0c0', lamp: '120,240,205', darkness: 0.64, seed: 303,
    floors: {
      walk: [['cistern_a', 60], ['cistern_b', 28], ['cistern_moss', 12]],
      tank: [['cistern_b', 45], ['cistern_a', 28], ['cistern_moss', 27]],
    },
    nearWall: ['cistern_grate', 'cistern_moss'], poolFloor: 'cistern_moss',
    props: { pillar: 'prop_cistern_column', crate2x2: 'prop_pump' },
    hazard: {
      id: 'water', name: 'Agua electrificada', dps: 22, slow: 0.72, bubble: '#c8fff4', light: '70,210,190', shine: '#a8ffee',
      pulse: { on: 1.5, off: 3.4 }, tip: 'el agua te frena siempre, pero solo hace daño cuando saltan arcos. Las chispas avisan: crúzala entre descargas.',
    },

    boss: {
      id: 'leviathan', name: 'EL LEVIATÁN', hp: 6400, speed: 86, r: 42, dmg: 27, blood: '#2c9a8a', color: '90,230,210', family: 'frost',
      keep: 150, summon: ['swarm', 5], shot: 'rift', corpse: true, dive: '#5ae0d0',
      submerge(g, t) {
        this.vanish(g, t);
        g.particles.burst(this.x, this.y, 30, { type: 'dot', speed: [80, 260], life: [0.4, 0.9], size: [2, 4], color: ['#2a7a74', '#7ad8c8', '#e0fff8'] });
        g.particles.spawn('ring', this.x, this.y, 0, 0, 0.5, 120, '#7ad8c8', { add: true });
        g.addHazard({ src: 'boss_area', kind: 'telegraph', boss: this, track: t - 0.55, x: g.target(this).x, y: g.target(this).y, r: this.r + 62, delay: t, dmg: this.dmg, color: '90,230,210' });
        HF.Audio.play('slam');
      },
      patterns(g, T, ph, toP) {
        if (T.b <= 0) { // INMERSIÓN: persigue bajo el agua y salta sobre la marca
          this.again = ph >= 3 && !this.again;
          T.b = this.again ? 0.8 : [0, 8.5, 7.5, 7, 6][ph];
          this.def.submerge.call(this, g, this.again || ph < 3 ? 1.9 : 1.5);
          return;
        }
        if (T.a <= 0) { // chorro en abanico
          T.a = [0, 2.1, 1.9, 1.7, 1.4][ph];
          this.fan(g, toP, 4 + ph, 0.17, 255, 8, '#7ff6ff');
          HF.Audio.play('spit');
        }
        if (ph >= 4 && T.e <= 0) { // MAREA VIVA: tres olas seguidas desde lados distintos
          T.e = 13; T.c = 8;
          const a = Math.floor(Math.random() * 4);
          for (let i = 0; i < 3; i++) this.tide(g, { a: (a + i) * Math.PI / 2, delay: 1.2 + i * 1.9 });
          g.announce('¡MAREA VIVA! Sigue los pasillos verdes');
          HF.Audio.play('boss');
        } else if (ph >= 2 && T.c <= 0) { // ola con un pasillo seguro
          T.c = [0, 0, 7.5, 6.5, 6][ph];
          this.tide(g);
        }
        if (ph >= 3 && T.d <= 0) { T.d = 13; g.summon(this, 'swarm', 4 + this.tier); }
      },
    },

    story: {
      arrive: [['reyes', 'Estás en la Cisterna. Abastece a doce mil personas ahí arriba. El agua se electrifica por tramos: fíjate en las chispas antes de cruzar.']],
      waves: {
        2: [['reyes', 'La compuerta norte da al río. Ábrela y podrás salir por el colector. Hazme caso, K-7.']],
        5: [['varga', '…siete… no… abras… Esa voz no es…']],
        6: [['reyes', 'Interferencias. No escuches nada que no sea yo.']],
        8: [['archive', 'Alerta del depósito: masa orgánica de nueve toneladas contra la compuerta norte. Está empujando.']],
      },
      bossSpawn: [['reyes', 'Déjalo pasar, K-7. Solo quiere salir. Solo queremos salir.']],
      bossFinal: [['signal', HF.glitch('TENEMOS SED DE VOSOTROS')]],
      bossScene: [
        { art: 'boss_leviathan', title: 'EL LEVIATÁN', text: 'Era lo que arañaba las rejillas. Bajó por los conductos buscando agua, creció en la oscuridad y aprendió hacia dónde corría la corriente: a los grifos de doce mil casas. Solo le faltaba que alguien abriera la compuerta.' },
        { art: 'player', title: 'LA COMPUERTA NORTE', text: 'La palanca está intacta. Junto a ella, una nota con la letra de Reyes, fechada ayer: «No abrir bajo ningún concepto. Ni aunque lo ordene yo».' },
        { art: 'portrait_reyes', speaker: 'reyes', title: 'ATALAYA', text: '«…Decepcionante, operador. Sube, entonces. Te espero en el puesto de mando. Tengo muchas ganas de verte la cara.»' },
      ],
      logs: [
        ['Informe de caudal', 'El nivel del depósito sube dos centímetros por hora con todas las entradas cerradas. No está entrando agua. Algo la está desplazando.'],
        ['Buzo de mantenimiento Salas', '«Hay marcas en el fondo. Al principio creí que eran arañazos. Son letras. Alguien ha escrito los nombres del turno de noche, y el mío está a medias.»'],
        ['Orden manuscrita — Cte. Reyes', 'La compuerta norte queda condenada. Si esa cosa llega al río, no habrá perímetro que valga. No abrir bajo ningún concepto. Ni aunque lo ordene yo.'],
        ['Transcripción de radio, 11:34', 'ATALAYA: «Abrid la compuerta». CISTERNA: «Comandante, usted mismo la condenó». ATALAYA: «Repita, por favor». CISTERNA: «Que usted mismo…». ATALAYA: «No. El tono. Repita el tono».'],
      ],
    },
  });
})(window.HF);
