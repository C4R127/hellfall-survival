'use strict';
/*
 * Suelos, muros y líquidos del Complejo Hellfall (tiles de 32 × 32).
 * Lenguaje visual: piedra parda, metal oxidado, tecnología verdosa, sangre y carne.
 * Los suelos quedan en la mitad oscura de su rampa para que las criaturas destaquen;
 * los muros enseñan una cara frontal alta (FACE px) con el detalle fuerte.
 */
const { Img, rng, hex } = require('../lib/image');
const { Surface, valueNoise } = require('../lib/surface');

const T = 32;
const FACE = 21;

/* ---------------- materiales (8 tonos, de oscuro a claro) ---------------- */
const R = {
  brown: ['#0e0906', '#18100a', '#241810', '#322216', '#422d1d', '#543a26', '#6b4c32', '#866243'],
  stone: ['#0c0b0a', '#161413', '#211e1c', '#2d2926', '#3a3531', '#4a443e', '#5e574f', '#787064'],
  tan: ['#15100b', '#221a12', '#33271b', '#463626', '#5a4732', '#715a40', '#8c7252', '#aa8f6a'],
  metal: ['#0d0b09', '#181411', '#261f19', '#362d25', '#483d32', '#5d5042', '#786958', '#988772'],
  green: ['#090c07', '#11170d', '#1a2314', '#25311c', '#324126', '#425532', '#566d42', '#718a57'],
  rust: ['#120804', '#200e07', '#33170b', '#4a2210', '#643017', '#814221', '#a05a30', '#bf7844'],
  blood: ['#160303', '#260505', '#3c0808', '#560c0a', '#74120e', '#941c14', '#b52c1e', '#d2472f'],
  flesh: ['#160606', '#280b0a', '#3e1310', '#571d17', '#722b21', '#8f3e2f', '#ac5741', '#c97a5c'],
  hell: ['#0e0504', '#1b0a07', '#2b110b', '#3d1a10', '#522616', '#69351f', '#844a2c', '#a2643f'],
  bone: ['#1c140c', '#33271a', '#4e3f2b', '#6c593e', '#8b7654', '#ab966e', '#c9b68c', '#e6d8b2'],
  iron: ['#0d0908', '#17100d', '#241914', '#33241c', '#443026', '#583f32', '#725443', '#906d57'],
  frost: ['#0a1016', '#121c24', '#1c2a35', '#283a48', '#364c5c', '#486274', '#617f92', '#86a6b6'],
  ice: ['#12222e', '#1c3646', '#2a4e64', '#3c6a84', '#5488a4', '#74a8c0', '#9ccad8', '#d0eef4'],
  slime: ['#0a1604', '#122606', '#1c3a08', '#28500c', '#386c10', '#4c8a16', '#6cae22', '#96d43a'],
  hazard: ['#1c1404', '#33250a', '#4e390e', '#6c5014', '#8c691a', '#ac8424', '#cca232', '#e8c050'],
};
const LAMP = { warm: ['#7a4a14', '#d89030', '#ffd878', '#fff4c8'], red: ['#4a0806', '#a81810', '#ff4a28', '#ffb490'], green: ['#1a4a10', '#3a9a20', '#8aff4a', '#e0ffc0'], cold: ['#1a4a62', '#3a90b8', '#90e0ff', '#eaffff'], violet: ['#3a1068', '#7a2ac0', '#c878ff', '#f4dcff'] };

let seed = 1000;
const surf = (ramp, base, w = T, h = T) => new Surface(w, h, R[ramp], base + 0.7, (seed += 97));

/** Reparte a un sector su propia serie de semillas, sin mover la de los demás. */
const ownSeed = (start) => { let own = start; return (fn) => () => { const keep = seed; seed = own; const im = fn(); own = seed; seed = keep; return im; }; };

/* ================= SUELOS ================= */
const FLOORS = {};
/** Losa con junta: la base de casi todos los suelos. */
function slab(ramp, base, o = {}) {
  const s = surf(ramp, base);
  s.grime(o.grime ?? 1.3, 4, 0.6);
  for (const [x, y, w, h] of o.cells || [[0, 0, T, T]]) s.block(x, y, w, h, 2.2, o.bevel ?? 1, { tone: o.vary ? (s.r() - 0.5) * o.vary : 0 });
  return s;
}
const quad = [[0, 0, 16, 16], [16, 0, 16, 16], [0, 16, 16, 16], [16, 16, 16, 16]];
const bolts4 = (s) => { for (const [x, y] of [[3, 3], [27, 3], [3, 27], [27, 27]]) s.bolt(x, y); return s; };

FLOORS.metal_a = () => bolts4(slab('brown', 2.6)).render();
FLOORS.metal_b = () => { const s = slab('brown', 2.5, { cells: [[0, 0, T, 16], [0, 16, T, 16]], vary: 0.5 }); for (const y of [3, 19]) { s.bolt(3, y); s.bolt(27, y); } return s.render(); };
FLOORS.metal_c = () => bolts4(slab('brown', 2.6)).scratch(6, 6).render();
FLOORS.metal_d = () => bolts4(slab('brown', 2.5)).splash(16, 17, 11, R.blood, 1.6).render();
FLOORS.tread = () => {
  const s = slab('metal', 2.2, { bevel: 1 });
  for (let y = 4; y < 28; y += 6) for (let x = 3; x < 28; x += 6) {
    const o = ((x - 3) / 6 + (y - 4) / 6) % 2;
    for (let k = 0; k < 4; k++) s.each(x + k, o ? y + 3 - k : y + k, 1, 1, (i) => { s.H[i] += 1.6; s.B[i] += 0.5; });
  }
  return s.render();
};
FLOORS.lab_a = () => slab('stone', 3.1, { cells: quad, vary: 0.7, grime: 1.1 }).render();
FLOORS.lab_b = () => { const s = slab('stone', 3, { cells: quad, vary: 0.7 }); s.block(4, 4, 8, 8, -1.6, 1, { ramp: R.green, base: 2.6 }); s.block(20, 20, 8, 8, -1.6, 1, { ramp: R.green, base: 2.6 }); return s.render(); };
FLOORS.lab_crack = () => { const s = slab('stone', 3, { cells: quad, vary: 0.7 }); return s.crack(2, 8 + s.r() * 12, 34, { angle: 0.4 }).render(); };
FLOORS.lab_stain = () => slab('stone', 3, { cells: quad, vary: 0.7 }).splash(16, 15, 12, R.blood, 2).render();
FLOORS.control_a = () => {
  const s = slab('green', 2.3, { cells: [[0, 0, 13, T], [19, 0, 13, T]] });
  s.block(13, 0, 6, T, -2, 1, { ramp: R.metal, base: 1.5 });
  for (let y = 3; y < T; y += 8) { s.px(15, y, LAMP.green[1]); s.px(16, y, LAMP.green[2]); s.px(15, y + 1, LAMP.green[0]); s.px(16, y + 1, LAMP.green[1]); }
  return s.render();
};
FLOORS.control_b = () => { const s = bolts4(slab('green', 2.4)); s.block(8, 8, 16, 16, 1, 1, { tone: -0.5 }); return s.render(); };
function rock(ramp, base, z = 3.4) { const s = surf(ramp, base); s.rough(z, [4, 8, 16]); s.grime(1.2, 2); return s; }
FLOORS.concrete_a = () => rock('stone', 2.7, 2.4).render();
FLOORS.concrete_crack = () => { const s = rock('stone', 2.7, 2.4); return s.crack(3, 6 + s.r() * 16, 36, { angle: 0.5 }).render(); };
FLOORS.concrete_stain = () => rock('stone', 2.6, 2.4).splash(16, 16, 12, R.blood, 1.8).render();
FLOORS.concrete_patch = () => { const s = rock('stone', 2.6, 2.4); s.block(6, 7, 19, 17, 1.8, 1, { ramp: R.rust, base: 2.6 }); for (const [x, y] of [[8, 9], [21, 9], [8, 20], [21, 20]]) s.bolt(x, y); return s.render(); };
FLOORS.toxic = () => rock('slime', 1.6, 2.6).render();
function grate(vert, frame, slot, glow) {
  const s = surf(frame, 2.8);
  s.block(0, 0, T, T, 1.6, 1);
  s.each(3, 3, 26, 26, (i) => { s.H[i] = -3; s.B[i] = 0.4; });
  if (glow) s.each(3, 3, 26, 26, (i, x, y) => { if (s.r() < 0.72) s.E[i] = glow[Math.min(glow.length - 1, Math.floor(s.r() * 1.5 + (Math.hypot(x - 16, y - 16) < 9 ? 1 : 0)))]; });
  for (let k = 4; k < 28; k += 5) {
    const put = (i) => { s.E[i] = null; s.H[i] = 0; s.B[i] = 3.1; s.M[i] = R[slot]; };
    if (vert) s.each(k, 3, 2, 26, put); else s.each(3, k, 26, 2, put);
  }
  bolts4(s);
  return s.render();
}
FLOORS.grate_a = () => grate(false, 'metal', 'metal');
FLOORS.grate_b = () => grate(true, 'metal', 'metal');
function cables(vert) {
  const s = bolts4(slab('brown', 2.5));
  s.each(...(vert ? [10, 0, 13, T] : [0, 10, T, 13]), (i) => { s.H[i] -= 3; s.B[i] = 0.8; });
  [['metal', 3], ['blood', 3.4], ['hazard', 3], ['metal', 2.6]].forEach(([m, b], n) => {
    for (let k = 0; k < T; k++) {
      const c = 11 + n * 3 + Math.round(Math.sin((k + n * 5) * Math.PI / 8) * 0.6);
      s.each(...(vert ? [c, k, 2, 1] : [k, c, 1, 2]), (i, x, y) => { s.M[i] = R[m]; s.B[i] = b - ((vert ? x : y) > c ? 1.6 : 0); s.H[i] = 0; });
    }
  });
  return s.render({ relief: 0.35 });
}
FLOORS.cable_h = () => cables(false);
FLOORS.cable_v = () => cables(true);
FLOORS.hazard = () => {
  const s = surf('hazard', 3.4); s.grime(2, 4, 0.4);
  s.each(0, 0, T, T, (i, x, y) => { if (Math.floor((x + y) / 8) % 2) { s.M[i] = R.metal; s.B[i] -= 1.8; } });
  return s.scratch(5, 5).render();
};
FLOORS.track = () => { const s = slab('metal', 2.3, { cells: [[0, 0, T, 16], [0, 16, T, 16]] }); for (const y of [7, 23]) { s.groove(0, y, T, 3, 2.6); } return s.render(); };
FLOORS.damaged = () => {
  const s = bolts4(slab('brown', 2.6));
  const hole = (r, z, b, m) => s.each(0, 0, T, T, (i, x, y) => { const a = Math.atan2(y - 15, x - 17); if (Math.hypot(x - 17, y - 15) < r + Math.sin(a * 5) * 1.4) { s.H[i] = z; s.B[i] = b; s.M[i] = R[m]; } });
  hole(10, 1.4, 3, 'rust'); hole(7.5, -4, 0.2, 'metal');
  for (const x of [12, 17, 21]) s.each(x, 8, 1, 14, (i) => { s.H[i] = -1; s.M[i] = R.rust; s.B[i] = 3; });
  return s.render();
};
// --- Fundición
FLOORS.foundry_a = () => bolts4(slab('iron', 2.5, { grime: 1.8 })).scratch(3, 5).render();
FLOORS.foundry_b = () => { const s = slab('iron', 2.4, { cells: quad, vary: 0.8 }); s.disc(16, 16, 5, 2.2); s.disc(16, 16, 2.4, -2); return s.render(); };
FLOORS.foundry_c = () => { const s = slab('iron', 2, { grime: 1.8 }), g = ['#a03408', '#d85a10', '#ff9a2a', '#ffcf60']; s.crack(1, 8 + s.r() * 14, 36, { angle: 0.3, glow: g }); s.crack(12, 1, 18, { angle: 1.4, glow: g }); return s.render(); };
FLOORS.foundry_grill = () => grate(false, 'iron', 'iron', ['#3a0e04', '#7a2406', '#c8500c', '#ff8a1e']);
// --- Criogenia
FLOORS.cryo_a = () => { const s = slab('frost', 2.8, { cells: [[0, 0, T, 15], [0, 17, T, 15]] }); s.each(0, 15, T, 2, (i) => { s.M[i] = R.ice; s.B[i] = 2.4; }); return s.render(); };
FLOORS.cryo_b = () => slab('frost', 2.9, { cells: quad, vary: 0.9 }).render();
FLOORS.cryo_c = () => { const s = slab('frost', 2.8, { cells: quad, vary: 0.6 }); s.splash(16, 16, 12, R.ice, 2.6); return s.crack(3, 8 + s.r() * 14, 30, { angle: 0.4 }).render(); };
FLOORS.cryo_grate = () => grate(false, 'frost', 'frost', ['#0e2a3a', '#164258', '#20607c', '#3a90b0']);
// --- La Brecha: roca infernal con venas dimensionales
FLOORS.rift_a = () => rock('hell', 2.4, 4.6).render();
FLOORS.rift_b = () => { const s = rock('hell', 2.4, 4.4); for (let k = 0; k < 3; k++) { const x = 5 + s.r() * 22, y = 5 + s.r() * 22; s.disc(x, y, 2 + s.r() * 1.6, 3, { ramp: R.bone, base: 3 }); } return s.crack(4, 6 + s.r() * 18, 14, { angle: 0.8 }).render(); };
FLOORS.rift_c = () => { const s = rock('hell', 1.9, 4.6), g = ['#4a1480', '#7a2ac0', '#b45aff', '#e8b0ff']; s.crack(1, 9 + s.r() * 12, 36, { angle: 0.2, glow: g }); return s.crack(10, 2, 14, { angle: 1.2, glow: g }).render(); };

/* ================= MUROS ================= */
/*
 * face(s, v): esculpe la cara frontal en una superficie de 32 × FACE.
 * v = 0 lisa · 1 viga · 2 detalle técnico · 3 motivo especial (relieve, luz o rejilla)
 */
const beam = (s, ramp, base) => { s.block(11, 0, 10, FACE, 3.4, 2, { ramp: R[ramp], base }); for (const y of [2, 9, 16]) s.bolt(15, y); return s; };
/** Lámpara mural encastrada (color según sector). */
const lamp = (s, c) => {
  s.block(9, 3, 14, 9, -3, 1, { ramp: R.metal, base: 1.4 });
  for (let y = 0; y < 5; y++) for (let x = 0; x < 10; x++) s.px(11 + x, 5 + y, c[(y === 0 || y === 4 || x === 0 || x === 9) ? 1 : y === 2 ? 3 : 2]);
  s.each(8, 13, 16, 5, (i) => { if (!s.E[i]) s.B[i] += 1.4; });
  return s;
};
/** Relieve original del complejo: calavera astada de cuatro cuencas, emblema de la anomalía. */
const idol = (s, ramp, base, eyes, cx = 16, cy = 0) => {
  const o = { ramp: R[ramp], base };
  s.disc(cx, cy + 9, 7.4, 4.4, o); s.block(cx - 4, cy + 13, 8, 7, 2.6, 1, o);
  for (const d of [-1, 1]) {
    for (let k = 0; k < 8; k++) s.disc(cx + d * (6 + k * 1.05), cy + 6 - Math.sin(k / 7 * 2.4) * 4.2, 1.9 - k * 0.17, 2, o);
    s.disc(cx + d * 3.2, cy + 9, 2.1, -5, { base: 0.6 }); s.disc(cx + d * 5.4, cy + 6, 1.1, -3, { base: 0.8 });
    s.px(cx + (d > 0 ? 3 : -4), cy + 9, eyes[2]); s.px(cx + (d > 0 ? 3 : -4), cy + 8, eyes[1]);
  }
  s.each(cx - 1, cy + 11, 2, 2, (i) => { s.H[i] -= 3; s.B[i] = 0.6; });
  for (const x of [-3, -1, 1, 3]) s.groove(cx + x, cy + 16, 1, 4, 1.6);
  return s;
};
const STYLES = {
  // metal pardo del complejo, con óxido
  steel: { top: ['metal', 1.7], rim: 'tan', face(s, v) {
    s.block(0, 0, 16, 12, 2, 1); s.block(16, 0, 16, 12, 2, 1); s.block(0, 12, T, 9, 2.6, 1, { ramp: R.metal, base: 3 });
    for (const x of [2, 28]) s.bolt(x, 15);
    s.drips(4, 12, 6, R.rust, 2.6);
    if (v === 1) beam(s, 'metal', 4);
    if (v === 2) { s.block(6, 2, 20, 9, -2.4, 1, { ramp: R.metal, base: 1.6 }); for (let y = 3; y < 10; y += 2) s.each(8, y, 16, 1, (i) => { s.H[i] += 2; s.B[i] = 3.4; }); }
    if (v === 3) lamp(s, LAMP.warm);
  }, mat: ['brown', 4.6] },
  // laboratorio: piedra clara y tecnología verde
  lab: { top: ['stone', 1.9], rim: 'stone', face(s, v) {
    for (const x of [0, 8, 16, 24]) s.block(x, 0, 8, 14, 2, 1, { tone: (s.r() - 0.5) * 0.7 });
    s.block(0, 14, T, 7, 2.4, 1, { ramp: R.green, base: 3.4 });
    if (v === 1) beam(s, 'green', 4.4);
    if (v === 2) { s.block(4, 2, 24, 11, -2, 1, { ramp: R.green, base: 1.6 }); for (let k = 0; k < 9; k++) s.px(6 + (k * 5) % 20, 4 + (k * 3) % 7, LAMP[k % 3 ? 'green' : 'red'][2]); s.block(17, 4, 8, 6, 2, 1, { ramp: R.metal, base: 3 }); }
    if (v === 3) lamp(s, LAMP.green);
  }, mat: ['stone', 4.9] },
  // hormigón y bloques de piedra
  concrete: { top: ['stone', 1.5], rim: 'stone', face(s, v) {
    [[0, 0, 16, 7], [16, 0, 16, 7], [-8, 7, 16, 7], [8, 7, 16, 7], [24, 7, 16, 7], [0, 14, 16, 7], [16, 14, 16, 7]].forEach(([x, y, w, h]) => s.block(x, y, w, h, 2.4, 1, { tone: (s.r() - 0.5) * 1.1 }));
    s.drips(3, 0, 12, R.slime, 2);
    if (v === 1) beam(s, 'tan', 4);
    if (v === 2) s.crack(6, 2, 22, { angle: 1 });
    if (v === 3) idol(s, 'stone', 4.6, LAMP.red);
  }, mat: ['stone', 4.1] },
  foundry: { top: ['iron', 1.7], rim: 'rust', face(s, v) {
    s.block(0, 0, T, 7, 2, 1); s.block(0, 7, T, 7, 2, 1); s.block(0, 14, T, 7, 3, 1, { ramp: R.rust, base: 3.4 });
    for (const x of [3, 13, 23]) { s.bolt(x, 2); s.bolt(x + 4, 9); s.bolt(x, 16); }
    s.drips(4, 7, 8, R.rust, 3);
    if (v === 1) beam(s, 'rust', 4);
    if (v === 2) { s.block(5, 2, 22, 13, -3, 1, { ramp: R.iron, base: 1 }); for (let y = 0; y < 9; y++) for (let x = 0; x < 18; x++) if ((x + 1) % 4) s.px(7 + x, 4 + y, ['#7a2406', '#c8500c', '#ff8a1e', '#ffd060'][Math.min(3, Math.floor(y / 3 + s.r() * 1.6))]); }
    if (v === 3) idol(s, 'rust', 4.6, LAMP.warm);
  }, mat: ['iron', 4.5] },
  cryo: { top: ['frost', 1.8], rim: 'ice', face(s, v) {
    s.block(0, 0, 16, 14, 2, 1); s.block(16, 0, 16, 14, 2, 1); s.block(0, 14, T, 7, 2.4, 1, { ramp: R.metal, base: 3.2 });
    s.each(0, 0, T, 3, (i) => { s.M[i] = R.ice; s.B[i] = 4.6; });
    for (let k = 0; k < 7; k++) { const x = Math.floor(s.r() * 30), l = 2 + Math.floor(s.r() * 6); s.each(x, 3, 2, l, (i, px, py) => { if (py - 3 > l - 3 && px > x) return; s.M[i] = R.ice; s.B[i] = 5.4; s.H[i] += 1; }); }
    if (v === 1) beam(s, 'frost', 4.6);
    if (v === 2) { s.block(5, 4, 22, 9, -2, 1, { ramp: R.ice, base: 2 }); s.disc(16, 8, 3.4, 2, { ramp: R.flesh, base: 3 }); s.block(10, 9, 12, 4, 1.4, 1, { ramp: R.flesh, base: 2.4 }); }
    if (v === 3) lamp(s, LAMP.cold);
  }, mat: ['frost', 4.6] },
  // La Brecha: carne y hueso devorando la roca
  rift: { top: ['hell', 1.3], rim: 'flesh', face(s, v) {
    s.rough(6, [4, 8, 16]);
    for (const x of [3, 14, 25]) { s.block(x, 0, 5, FACE, 2.6, 2); }
    s.drips(6, 0, 16, R.blood, 3);
    if (v === 1) for (const y of [2, 7, 12, 17]) { for (let k = 0; k < 12; k++) s.disc(10 + k, y + Math.sin(k / 11 * Math.PI) * 2, 1.5, 2.4, { ramp: R.bone, base: 4 }); }
    if (v === 2) { s.disc(16, 10, 6, 3); s.disc(16, 10, 4, 2, { ramp: R.bone, base: 5 }); s.disc(16, 10, 2, 0, { ramp: R.blood, base: 5 }); s.px(15, 10, '#0a0404'); s.px(16, 10, '#0a0404'); s.px(15, 9, '#0a0404'); s.px(16, 9, '#0a0404'); }
    if (v === 3) idol(s, 'flesh', 4.6, LAMP.violet);
  }, mat: ['flesh', 3.9] },
};
const WALL_VARIANTS = 4;
/** mask: 1=N abierto, 2=E, 4=S, 8=W (abierto = suelo vecino). */
function wallTile(styleName, mask, variant) {
  const st = STYLES[styleName];
  const s = new Surface(T, T, R[st.top[0]], st.top[1], (seed += 97));
  // techo del muro: oscuro y poco detallado para que mande la cara frontal
  if (styleName === 'rift') s.rough(4.4, [4, 8]);
  else { s.grime(1, 4, 0.5); s.block(0, 0, T, T, 0.6, 0); if (variant % 2) s.groove(15, 0, 2, T, 1); else s.groove(0, 15, T, 2, 1); }
  const rim = { ramp: R[st.rim], base: 4 };
  if (mask & 8) s.block(0, 0, 3, T, 1.6, 0, rim);
  if (mask & 1) s.block(0, 0, T, 3, 1.6, 0, rim);
  if (mask & 2) s.block(T - 3, 0, 3, T, 1.6, 0, { ramp: R[st.rim], base: 2.4 });
  const im = s.render({ grain: 0.8 });
  if (mask & 4) {
    const f = new Surface(T, FACE, R[st.mat[0]], st.mat[1], (seed += 97));
    f.grime(1.5, 4, 0.8);
    st.face(f, variant);
    // la cara se oscurece hacia el suelo y en los cantos
    f.each(0, 0, T, FACE, (i, x, y) => { if (y >= FACE - 5) f.B[i] -= (y - (FACE - 6)) * 0.45; if ((mask & 2) && x > T - 4) f.B[i] -= 1.2; });
    const face = f.render({ relief: 0.62, grain: 0.9 });
    im.blit(face, 0, T - FACE);
    const lip = R[st.rim];
    im.rect(0, T - FACE - 2, T, 1, lip[6]); im.rect(0, T - FACE - 1, T, 1, lip[4]); im.rect(0, T - FACE, T, 1, lip[0]);
    im.rect(0, T - 1, T, 1, '#070504');
    if (mask & 8) im.rect(0, T - FACE, 1, FACE - 1, lip[5]);
  }
  return im;
}

/* ================= LÍQUIDOS ANIMADOS ================= */
const LIQUIDS = {
  toxic: ['#14300a', '#1e4a0c', '#2c6810', '#3e8a16', '#58b020', '#8ade3c'],
  toxic_burn: ['#4a1004', '#8a2606', '#d04c0a', '#f8841a', '#ffb83c', '#fff0a0'],
  toxic_spent: ['#0c0e0a', '#13160f', '#1a1e14', '#22271a', '#2c3220', '#3c442c'],
  magma: ['#3a0a04', '#7a1c06', '#b83a08', '#e8680e', '#ff9c28', '#ffdc70'],
  cryo: ['#12303e', '#1c4a60', '#2a6884', '#408cac', '#68b8d0', '#b8eef8'],
  rift: ['#1c0834', '#34105c', '#541c8c', '#7c34bc', '#b060f0', '#ecb8ff'],
  rift_teal: ['#04241f', '#083e38', '#0e6258', '#189080', '#38c8b0', '#b0fff0'],
  rift_amber: ['#2c1604', '#502a06', '#80480c', '#b87014', '#eca030', '#ffe6a0'],
};
const LIQUID_FRAMES = 4, LIQUID_SIZE = 64;
/** Hielo sólido: placa lisa con vetas, grietas fijas y un brillo que la recorre. */
function ice(ramp) {
  const N = LIQUID_SIZE, im = new Img(N * LIQUID_FRAMES, N), r = rng(1207);
  const a = valueNoise(r, N, 4), b = valueNoise(r, N, 12), crack = new Set();
  const mod = (v) => ((Math.round(v) % N) + N) % N;
  for (let i = 0; i < 4; i++) {
    let x = r() * N, y = r() * N, d = r() * Math.PI * 2;
    for (let s = 0, n = 16 + r() * 18; s < n; s++) {
      crack.add(mod(y) * N + mod(x));
      if (r() < 0.22) d += (r() - 0.5) * 1.8;
      x += Math.cos(d); y += Math.sin(d);
    }
  }
  for (let f = 0; f < LIQUID_FRAMES; f++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let k = 3 + Math.round((a(x, y) * 0.7 + b(x, y) * 0.3 - 0.5) * 2.4);
    const band = (x + y) % N; // reflejo diagonal
    if ((band < 5 || (band > 8 && band < 10)) && a(x + 9, y) > 0.42) k += 1;
    if (crack.has(y * N + x)) k = 5; else if (crack.has(mod(y - 1) * N + x)) k = 1;
    if (((x * 7 + y * 13 + f * 16) % N) === 0 && b(x, y) > 0.68) k = 5;
    im.set(f * N + x, y, hex(ramp[Math.max(1, Math.min(5, k))]));
  }
  return im;
}
/** Hoja horizontal de fotogramas de 64 × 64 que encajan entre sí en todas direcciones. */
function liquid(id) {
  if (id === 'cryo') return ice(LIQUIDS.cryo);
  const ramp = LIQUIDS[id], N = LIQUID_SIZE, im = new Img(N * LIQUID_FRAMES, N), r = rng(id.length * 91 + 7);
  const a = valueNoise(r, N, 5), b = valueNoise(r, N, 9), c = valueNoise(r, N, 18);
  const bubbles = Array.from({ length: 7 }, () => [r() * N, r() * N, 1.5 + r() * 2.5, Math.floor(r() * LIQUID_FRAMES)]);
  for (let f = 0; f < LIQUID_FRAMES; f++) {
    const t = f / LIQUID_FRAMES * Math.PI * 2;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const wx = x + Math.sin(y / N * Math.PI * 4 + t) * 3, wy = y + Math.cos(x / N * Math.PI * 4 + t) * 3;
      const v = 1 - Math.abs(a(wx, wy) * 0.55 + b(wx + 7, wy) * 0.3 + c(wx, wy + 5) * 0.15 - 0.5) * 5.2;
      let k = 1.2 + v * 2.6;
      for (const [bx, by, br, bf] of bubbles) {
        const dx = Math.min(Math.abs(x - bx), N - Math.abs(x - bx)), dy = Math.min(Math.abs(y - by), N - Math.abs(y - by));
        const d = Math.hypot(dx, dy), R1 = br * (0.4 + 0.6 * (((f + bf) % LIQUID_FRAMES) / 3));
        if (d < R1) k = d > R1 - 1.2 ? 5 : 1;
      }
      im.set(f * N + x, y, hex(ramp[Math.max(0, Math.min(5, Math.round(k)))]));
    }
  }
  return im;
}

module.exports = { FLOORS, STYLES, WALL_VARIANTS, wallTile, LIQUIDS, LIQUID_FRAMES, LIQUID_SIZE, liquid, RAMPS: R, LAMP, idol, T, FACE, ownSeed, slab, rock, grate, beam, lamp, bolts4, quad };
