'use strict';
/* UMBRAL · El otro lado. Muros en forma de ondas de radio alrededor del recuerdo del Sector 7. */
(function (HF) {
  const U = HF.U;

  function layout(B) {
    // ondas concéntricas que emiten desde el centro, partidas en las diagonales
    const cx = 38, cy = 28;
    const near = (a, g, w) => Math.abs(((a - g + Math.PI * 3) % (Math.PI * 2)) - Math.PI) < w;
    for (let y = 2; y < B.H - 2; y++) for (let x = 2; x < B.W - 2; x++) {
      const dx = x + 0.5 - cx, dy = (y + 0.5 - cy) * 1.12, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
      const wave = d > 12.4 && d < 14 ? [0.62, [0.8, 2.35, -0.8, -2.35], 0.17] : d > 20 && d < 21.7 ? [0.42, [0.62, 2.52, -0.62, -2.52], 0.11] : d > 28 && d < 29.7 ? [0.32, [0, Math.PI], 0.09] : null;
      if (wave && wave[1].some((g) => near(a, g, wave[0]) && !near(a, g, wave[2]))) B.rect(x, y, 1, 1);
    }
    for (const [x, y] of [[8, 7], [66, 7], [8, 47], [66, 47], [37, 5], [37, 49], [21, 27], [53, 27]]) B.pillar(x, y);
    for (const [x, y] of [[26, 9], [48, 9], [26, 46], [48, 46], [14, 18], [60, 18], [14, 37], [60, 37]]) B.crate(x, y, 2, 2);
    for (const v of [[3, 3], [72, 3], [3, 52], [72, 52], [18, 4], [57, 4], [18, 51], [57, 51], [3, 20], [72, 20], [3, 36], [72, 36], [31, 4], [44, 51]]) B.vent(...v);
    B.pool(14, 11, 52); B.pool(62, 11, 52); B.pool(14, 45, 52); B.pool(62, 45, 52); B.pool(31, 12, 38); B.pool(45, 44, 38); B.pool(5.5, 28, 46); B.pool(70.5, 28, 46); B.pool(30, 28, 32); B.pool(46, 28, 32);
    for (const [x, y] of [[38, 18], [38, 38], [26, 28], [50, 28], [12, 16], [64, 16], [12, 40], [64, 40], [38, 8], [38, 48]]) B.glow('205,235,255', x, y, 235, { pulse: true });
    for (const [x, y] of [[22, 14], [54, 14], [22, 42], [54, 42]]) B.light('rift', x, y, 180);
    for (const b of [[20, 20], [55, 20], [20, 35], [55, 35], [34, 8], [41, 8], [34, 47], [41, 47]]) B.barrel(...b);
    B.stencil('stencil_echo', 38, 34.1);
  }

  HF.addSector({
    id: 'umbral', act: 2, code: 'UMBRAL', name: 'El otro lado',
    desc: 'Un lugar hecho de lo que la anomalía recuerda de vosotros. Aquí nace la voz.',
    fauna: ['phantom', 'relay'],
    layout, zone: (tx, ty) => (Math.hypot(tx - 38, ty - 28) < 14 ? 'core' : 'outer'), wall: () => 'umbral',
    accent: '#e0f0ff', lamp: '215,240,255', darkness: 0.6, seed: 11,
    pipes: false,
    floors: {
      core: [['umbral_a', 60], ['umbral_b', 28], ['umbral_c', 12]],
      outer: [['umbral_a', 70], ['umbral_c', 18], ['umbral_b', 12]],
    },
    nearWall: ['umbral_c'], poolFloor: 'umbral_c',
    props: { pillar: 'prop_monolith', crate2x2: 'prop_masks' },
    hazard: { id: 'void', name: 'Vacío', dps: 9, slow: 0.9, well: { range: 2.6, pull: 100, bend: 2.4 }, hurts: { dps: 6, share: 0.08 }, bubble: '#c8f4ff', light: '130,200,255', shine: '#d8f8ff' },

    boss: {
      id: 'signal', name: 'LA SEÑAL', hp: 7600, speed: 84, r: 40, dmg: 27, blood: '#e0f0ff', color: '255,90,230', family: 'energy',
      keep: 300, summon: ['phantom', 1], shot: 'rift', blast: 'energy', far: true,
      patterns(g, T, ph, toP) {
        if (ph >= 4 && T.f <= 0) { // ECO: aprende tu voz y te repite; hay que seguir moviéndose sin volver atrás
          T.f = 16;
          T.e = Math.max(T.e, 5);
          this.echo(g);
          g.ui.toast('¡ECO! No vuelvas sobre tus pasos', 'power');
        }
        if (ph >= 3 && T.e <= 0) { // TRIANGULACIÓN: tres haces que giran
          T.e = 14;
          const spin = (U.chance(0.5) ? 1 : -1) * 0.42;
          for (let k = 0; k < 3; k++) this.sweep(g, toP + Math.PI / 3 + k * U.TAU / 3, spin, 3.4);
          HF.Audio.play('shield');
          return;
        }
        if (T.b <= 0) { // ONDA PORTADORA: espiral de proyectiles
          T.b = [0, 9, 8.5, 8, 7][ph];
          this.stream({ arms: ph >= 3 ? 5 : 4, a: toP + 0.4, spin: (U.chance(0.5) ? 1 : -1) * 0.8, every: 0.17, time: 2.4, speed: 185, color: '#ff8af4' });
          this.root(2.5);
          HF.Audio.play('boss');
          return;
        }
        if (T.c <= 0) { // cambia de emisora
          T.c = ph >= 3 ? 6 : 7.5;
          g.particles.anim('fx_portalViolet', this.x, this.y, { speed: 1.5 });
          this.vanish(g, 0.7);
          HF.Audio.play('summon');
          return;
        }
        if (T.a <= 0) { // alterna orbes rastreadores y anillo con hueco
          T.a = [0, 2.5, 2.2, 2, 1.7][ph];
          this.odd = !this.odd;
          if (this.odd) {
            for (let i = 0; i < 2 + ph; i++) {
              const pr = g.enemyShot(this.x, this.y, toP + (i - (1 + ph) / 2) * 0.34, 195, this.dmg * 0.5, 7, 'orb', '#ff8af4');
              if (pr) pr.homing = 1;
            }
            this.attackVis = 0.25;
          } else this.fan(g, toP, 5 + ph, 0.16, 260, 8, '#ffffff');
          HF.Audio.play('enemyShot');
        }
        if (ph >= 2 && T.d <= 0) { // imita a los jefes anteriores: cerco u ola
          T.d = [0, 0, 8, 7.5, 7][ph];
          if (U.chance(0.5)) this.cage(g, { hex: '#ff8af4' }); else this.tide(g, { hex: '#ff8af4' });
        }
      },
    },

    story: {
      arrive: [['varga', 'Has cruzado. No te fíes de lo que reconozcas: este sitio está hecho con recuerdos nuestros. Yo sujeto la puerta.']],
      waves: {
        2: [['signal', 'Este pasillo es del Sector 7. Lo he construido con el miedo de cuarenta y tres personas. ¿Te gusta?']],
        3: [['varga', 'Esos pozos tiran de todo lo que pasa cerca: de ti, de ellos y de las balas. Apunta contando con la curva. Un dash te saca.']],
        5: [['varga', 'Ya entiendo lo que es. No quería invadirnos. Oyó nuestra frecuencia en un lugar sin nadie y contestó. No sabe parar de contestar.']],
        8: [['signal', 'Tu baliza, K-7. Seis horas transmitiendo sin descanso. Por ella te encontré. Por ella sigo aquí.']],
      },
      lowHp: ['varga', 'Aguanta, K-7. Respira. Mientras yo te oiga, sigues siendo tú.'],
      bossSpawn: [['varga', 'Ahí está: La Señal. Lleva las caras de todos los que le contestaron. Hazla callar.']],
      bossFinal: [['signal', HF.glitch('¿HAY ALGUIEN AHÍ?')]],
      bossScene: [
        { art: 'boss_signal', title: 'LA SEÑAL', text: 'Una llamada perdida entre dos mundos que aprendió a usar las voces de quienes respondían. Detrás de cada máscara no hay un rostro: hay otra pregunta.' },
      ],
      ending: {
        flag: 'finaleSeen', achievement: 'finale', toast: 'MODO INFINITO: la anomalía regresa más fuerte', label: 'FINAL VERDADERO',
        slides: [
          { art: 'portrait_signal', speaker: 'signal', title: 'LA ÚLTIMA PREGUNTA', text: '«Si nadie escucha, no existo. No me dejes solo otra vez. Di algo. Cualquier cosa. ¿Hay alguien ahí?»' },
          { art: 'portrait_k7', speaker: 'k7', title: 'OPERADOR K-7', text: 'K-7 no responde. Se lleva la mano al pecho y, por primera vez en todo el día, apaga la baliza.' },
          { art: 'portrait_varga', speaker: 'varga', title: 'DRA. VARGA', text: '«Eso era. Solo había que dejar de contestar. Vete ya, el paso se cierra. No, yo no… Aquí por fin hay silencio, K-7. Creo que voy a dormir.»' },
          { art: 'player', title: '12:00', text: 'La carga térmica convierte el pozo en cristal. En la ladera, bajo una luz que ya había olvidado, K-7 se quita el casco y deja once placas en la hierba. Luego añade la suya.' },
          { art: 'logo', title: 'FIN', text: 'Esa noche, en una emisora comarcal, entre dos canciones, hay un segundo de estática. Nadie llama para preguntar. (La partida continúa en modo infinito.)' },
        ],
      },
      logs: [
        ['Eco de un aviso', '«Marta, si lees esto, no abras la puerta.» La taquilla está aquí, idéntica, con la nota pegada. La letra es perfecta. El papel no tiene reverso.'],
        ['Registro sin fecha — Dra. Varga', 'El reloj sigue en las 05:40. He contado las ondas: salen del centro, chocan con el borde y vuelven. Es un sonar. Lleva una eternidad preguntando y nosotros fuimos la primera pared.'],
        ['Conversación con la anomalía', '— ¿Qué quieres? — Que quieras algo. — ¿Por qué los mataste? — No los maté. Los repetí. — Eso no es estar vivo. — ¿Cómo lo sabes? Repítelo.'],
        ['Frecuencia base', 'La primera emisión registrada no fue suya. Fue nuestra: una prueba de Umbral, tres años antes. Cuatro palabras de cortesía de un técnico aburrido: «Hola, ¿hay alguien ahí?».'],
      ],
    },
  });
})(window.HF);
