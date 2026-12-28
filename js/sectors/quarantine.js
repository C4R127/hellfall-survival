'use strict';
/* SECTOR 5 · Cuarentena. Salas de aislamiento donde se confinó a los heridos y a la Unidad 7. */
(function (HF) {
  const U = HF.U;

  function layout(B) {
    const doors = [[8, 4], [26, 4], [46, 4], [64, 4]];
    B.wallH(14, 2, 73, doors); B.wallH(40, 2, 73, doors);
    for (const x of [20, 54]) { B.wallV(x, 2, 13, [[6, 4]]); B.wallV(x, 42, 53, [[46, 4]]); }
    // camas en las salas
    for (const y of [4, 11, 44, 51]) for (const x of [4, 13, 24, 31, 43, 50, 59, 68]) B.crate(x, y, 2, 1);
    // tanques de aislamiento y mamparas en el pasillo central
    for (const [x, y] of [[8, 20], [8, 34], [66, 20], [66, 34], [28, 27], [46, 27]]) B.crate(x, y, 2, 2);
    B.rect(16, 21, 2, 5); B.rect(16, 30, 2, 5); B.rect(58, 21, 2, 5); B.rect(58, 30, 2, 5);
    B.rect(30, 20, 5, 2); B.rect(41, 20, 5, 2); B.rect(30, 35, 5, 2); B.rect(41, 35, 5, 2);
    for (const [x, y] of [[23, 20], [51, 20], [23, 34], [51, 34], [37, 7], [37, 47]]) B.pillar(x, y);
    B.consoles(35, 2, 6, 1); B.consoles(35, 53, 6, 1); B.consoles(2, 26, 1, 4); B.consoles(73, 26, 1, 4);
    for (const v of [[3, 8], [17, 3], [3, 47], [17, 52], [23, 8], [51, 8], [23, 47], [51, 47], [57, 3], [72, 8], [57, 52], [72, 47], [4, 18], [71, 18], [4, 37], [71, 37]]) B.vent(...v);
    B.pool(12.5, 28, 66); B.pool(63.5, 28, 66); B.pool(10, 8, 40); B.pool(66, 48, 40); B.pool(32, 8, 38); B.pool(44, 48, 38); B.pool(38, 18, 34); B.pool(38, 38.5, 34);
    for (const [x, y] of [[11, 8], [28, 8], [48, 8], [65, 8], [11, 48], [28, 48], [48, 48], [65, 48], [20, 28], [56, 28], [38, 22], [38, 35]]) B.glow('215,235,205', x, y, 205, { flicker: (x + y) % 3 === 0 });
    for (const [x, y] of [[20, 14], [56, 14], [20, 42], [56, 42]]) B.light('alarm', x, y);
    for (const b of [[18, 17], [57, 17], [18, 38], [57, 38], [26, 24], [49, 24], [26, 31], [49, 31], [34, 11], [41, 44]]) B.barrel(...b);
    B.stencil('stencil_s5', 38, 34.1); B.stencil('stencil_quar', 11, 18); B.stencil('stencil_quar', 65, 38);
  }

  HF.addSector({
    id: 'quarantine', act: 2, code: 'SECTOR 5', name: 'Cuarentena',
    desc: 'Salas de aislamiento selladas desde fuera. Aquí se perdió la señal de tu escuadra.',
    fauna: ['bloater', 'riot'],
    layout, zone: (tx, ty) => (ty <= 15 || ty >= 40 ? 'ward' : 'hall'), wall: () => 'ward',
    accent: '#ff6a6a', lamp: '225,240,200', darkness: 0.62, seed: 505,
    floors: {
      hall: [['ward_a', 62], ['ward_b', 22], ['ward_crack', 9], ['ward_blood', 5]],
      ward: [['ward_b', 50], ['ward_a', 30], ['ward_blood', 9], ['ward_crack', 9]],
    },
    nearWall: ['ward_drain'], poolFloor: 'ward_blood',
    props: { pillar: 'prop_ward_pillar', crate2x2: 'prop_iso_tank', crate2x1: 'prop_ward_bed' },
    hazard: {
      id: 'culture', name: 'Cultivo vivo', dps: 9, slow: 0.72,
      gas: { fire: true, heal: { flat: 4, share: 0.09, seek: 300 }, fuse: 0.5, burn: 3, rest: 14, dps: 14, share: 0.14, bossDps: 60, playerDps: 16 },
      bubble: '#ff7a60', light: '255,60,50', shine: '#ffb09a',
    },

    boss: {
      id: 'squad', name: 'EL PELOTÓN', hp: 6200, speed: 76, r: 42, dmg: 26, blood: '#c03020', color: '255,150,80', family: 'crimson',
      keep: 230, summon: ['stalker', 2], corpse: true,
      patterns(g, T, ph, toP) {
        const p = g.player;
        if (T.d <= 0 && ph >= 3) { // FUEGO CRUZADO: los cinco fusiles giran a la vez
          T.d = ph >= 4 ? 8 : 10;
          this.stream({ arms: 5, a: toP + 0.6, spin: U.chance(0.5) ? 0.55 : -0.55, every: 0.17, time: 2.6, speed: 230, color: '#ffd070' });
          this.root(2.7);
          g.ui.toast('¡FUEGO CRUZADO!', 'power');
          return;
        }
        if (T.a <= 0) { // ráfaga de fusil dirigida
          T.a = [0, 3.4, 3, 2.7, 2.3][ph];
          this.stream({ aim: 0.13, every: 0.12, time: 0.7 + ph * 0.16, speed: 320, r: 6, color: '#ffd070' });
          HF.Audio.play('enemyShot');
        }
        if (T.b <= 0) { // granadas alrededor de la posición del jugador
          T.b = [0, 4.8, 4.2, 3.7, 3.2][ph];
          for (let i = 0; i < 1 + ph; i++) {
            const a = Math.random() * U.TAU, r = i ? U.rand(80, 190) : 0;
            g.addHazard({ src: 'boss_area', kind: 'telegraph', x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r, r: 72, delay: 1 + i * 0.16, dmg: this.dmg * 0.75, color: '255,150,60' });
          }
        }
        if (ph >= 2 && T.c <= 0) { // CERRAD FILAS: cerco de balas con un hueco
          T.c = ph >= 4 ? 7 : 9;
          const gap = Math.random() * U.TAU;
          this.cage(g, { gap, hex: '#ffb060' });
          if (ph >= 4) this.cage(g, { gap: gap + 1.6, delay: 2.3, hex: '#ffb060' });
          g.ui.toast('¡CERRAD FILAS! Busca el hueco', 'power');
        }
        if (ph >= 3 && T.e <= 0) { T.e = 13; g.summon(this, 'stalker', 2 + this.tier); }
      },
    },

    story: {
      arrive: [['reyes', 'Atalaya a K-7. El montacargas ha caído: tendrás que subir a pie. Lo primero es Cuarentena. Sigue mi voz y no te desvíes.']],
      waves: {
        2: [['reyes', 'Tu escuadra pasó por ahí. Once operadores. Ninguno salió. No busques sus placas: no hay tiempo.']],
        3: [['archive', 'Norma de esterilización 5-C: «El cultivo regenera el tejido herido. Las balas no le hacen nada; el fuego sí. Granadas autorizadas en planta».']],
        5: [['archive', 'Transmisión recuperada · Unidad 7: «Atalaya nos ordena quitarnos el casco y esperar juntos. ¿Por qué iba a pedirnos eso?»']],
        8: [['reyes', 'Se mueve algo en el ala sur. Oigo muchos pasos, K-7… y un solo latido.']],
      },
      bossSpawn: [['reyes', 'Esas matrículas… Es la Unidad 7. Entera. Han cerrado filas en un solo cuerpo. No los llames por su nombre.']],
      bossFinal: [['signal', HF.glitch('VUELVE A LA FORMACIÓN')]],
      bossScene: [
        { art: 'boss_squad', title: 'EL PELOTÓN', text: 'Once operadores recibieron la orden de quitarse el casco y no separarse. Obedecieron. La anomalía hizo el resto: un cuerpo, once fusiles y una única disciplina. En la última placa se lee un número que aún no se ha usado: K-7.' },
        { art: 'portrait_reyes', speaker: 'reyes', title: 'ATALAYA', text: '«Lo siento por ellos. Sigue subiendo: la Cisterna está encima. Cuando llegues, necesito que abras la compuerta norte. Es importante. Tú solo ábrela.»' },
      ],
      logs: [
        ['Parte médico — ala norte', 'Cuarenta ingresos en dos horas. Todos describen la misma voz en los auriculares: tranquila, conocida, distinta para cada uno. A mí me habla mi hermana. Mi hermana murió en 2011.'],
        ['Grabación del cabo Ibarra, Unidad 7', '«Atalaya dice que nos quitemos los cascos. El sargento ha pedido confirmación y ha contestado… con la voz del sargento. Nos hemos reído. Luego ya no.»'],
        ['Norma de aislamiento 5-A', 'Las puertas de Cuarentena se sellan desde fuera. Quien pida salir con argumentos razonables será considerado positivo.'],
        ['Placas de identificación', 'K-1, K-2, K-3, K-4, K-5, K-6, K-8, K-9, K-10, K-11, K-12. Alguien las ha ordenado sobre la mesa y ha dejado un espacio vacío entre la sexta y la octava.'],
      ],
    },
  });
})(window.HF);
