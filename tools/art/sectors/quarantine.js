'use strict';
/* SECTOR 5 · Cuarentena: azulejo sanitario sucio, lona amarilla y sangre. Jefe: El Pelotón. */
const { P, render } = require('../../lib/model');
const C = require('../palette');
const { RAMPS: R, LAMP, slab, beam, lamp, quad } = require('../surfaces');
const { solid, corners, stencilText } = require('../tiles');
const { teeth } = require('../enemies');

const TAU = Math.PI * 2, { sin, cos } = Math;
R.tile = ['#0d100d', '#191e1a', '#272e28', '#394239', '#4f594d', '#6a7566', '#8b9684', '#b4bda8'];
R.canvas = ['#1a1204', '#30230a', '#4c3910', '#6c5218', '#8f6f24', '#b08e36', '#cdac52', '#e8cf7c'];

const small = [0, 8, 16, 24].flatMap((y) => [0, 8, 16, 24].map((x) => [x, y, 8, 8]));
const ward = (base) => slab('tile', base, { cells: small, vary: 0.8, grime: 1.7 });
const floors = {
  ward_a: () => ward(2.7).render(),
  ward_b: () => { const s = slab('tile', 2.6, { cells: quad, vary: 0.6, grime: 1.7 }); for (const [x, y] of [[4, 4], [20, 20]]) s.block(x, y, 8, 8, 0.8, 1, { ramp: R.canvas, base: 2 }); return s.render(); },
  ward_crack: () => { const s = ward(2.6); return s.crack(2, 6 + s.r() * 16, 34, { angle: 0.5 }).render(); },
  ward_blood: () => ward(2.5).splash(16, 16, 12, R.blood, 2.2).render(),
  ward_drain: () => {
    const s = ward(2.6);
    s.block(6, 6, 20, 20, 1.6, 1, { ramp: R.metal, base: 2.6 });
    for (let y = 9; y < 24; y += 4) s.each(9, y, 14, 2, (i) => { s.H[i] -= 5; s.B[i] = 0.2; });
    return s.splash(20, 22, 7, R.blood, 1.6).render();
  },
};

const walls = {
  ward: { top: ['tile', 1.5], rim: 'tile', face(s, v) {
    for (let y = 0; y < 14; y += 7) for (let x = 0; x < 32; x += 8) s.block(x, y, 8, 7, 1.8, 1, { tone: (s.r() - 0.5) * 0.8 });
    s.block(0, 14, 32, 7, 2.4, 1, { ramp: R.canvas, base: 3.4 });
    s.each(0, 16, 32, 3, (i, x, y) => { if ((x + y) % 8 < 4) { s.M[i] = R.metal; s.B[i] = 1; } });
    s.drips(4, 2, 12, R.blood, 3);
    if (v === 1) beam(s, 'canvas', 4);
    if (v === 2) { // ventanilla de observación con una mano marcada
      s.block(6, 2, 20, 11, -2.4, 1, { ramp: R.green, base: 1.6 });
      s.disc(16, 9, 2.6, 0.6, { ramp: R.blood, base: 4 });
      for (const x of [12, 14, 17, 19]) s.block(x, 3, 1, 5, 0.4, 0, { ramp: R.blood, base: 4 });
    }
    if (v === 3) lamp(s, LAMP.red);
  }, mat: ['tile', 4.4] },
};

const props = {
  ward_pillar: () => solid(64, 64, 24, {
    ramp: 'tile', base: 4,
    top: (t, W, H) => { t.block(8, 6, W - 16, H - 12, -1.6, 2); t.disc(31, 18, 9, 2, { flat: true, ramp: R.canvas, base: 4 }); t.disc(31, 18, 5, -2, { flat: true, ramp: R.metal, base: 1 }); corners(t, W, H, 2); },
    front: (t, W, H) => {
      for (let y = 0; y < H; y += 6) for (let x = 0; x < W; x += 9) t.block(x, y, 9, 6, 1.6, 1, { tone: (t.r() - 0.5) });
      t.block(17, 3, 28, 16, 2, 1, { ramp: R.canvas, base: 4.4 });
      // símbolo de riesgo biológico
      for (const [x, y] of [[31, 8], [27, 13], [35, 13]]) { t.disc(x, y, 3.4, 0, { ramp: R.metal, base: 1 }); t.disc(x, y, 1.6, 0, { ramp: R.canvas, base: 4.4 }); }
      t.drips(9, 1, 16, R.blood, 3);
    },
  }),
  iso_tank: () => render([
    P.box({ x: 0, y: 0, hx: 30, hy: 28, z: 0, h: 8, bevel: 2, ramp: C.steel, group: 'base' }),
    P.box({ x: 0, y: 25, hx: 30, hy: 2, z: 8, h: 0.5, ramp: C.yellow, bevel: 0 }),
    P.cyl({ x: 0, y: -2, r: 23, z: 8, h: 6, bevel: 2, ramp: C.gunmetal, group: 'ring' }),
    P.cyl({ x: 0, y: -2, r: 19, z: 14, h: 0.6, bevel: 0, emit: ['#3a0606', '#6e0f0c', '#a82018', '#e05a40'] }),
    P.ell({ x: -3, y: 1, z: 13, rx: 8, ry: 6, rz: 4, ramp: C.fleshPale, group: 'body' }),
    P.ell({ x: 6, y: -5, z: 13.5, rx: 5, ry: 4.6, rz: 4, ramp: C.fleshPale, bias: 1, group: 'head' }),
    P.cap({ x0: -6, y0: 6, z0: 14, x1: 6, y1: 9, r0: 1.8, r1: 1, ramp: C.fleshPale, group: 'arm' }),
    ...[0, 1, 2, 3].map((k) => P.box({ x: cos(k * TAU / 4 + 0.78) * 22, y: sin(k * TAU / 4 + 0.78) * 22 - 2, hx: 3, hy: 3, z: 13, h: 4, bevel: 1, ramp: C.jailIron, group: 'k' + k })),
    P.ell({ x: 24, y: 20, z: 9, rx: 1.4, emit: C.eRed, emitIdx: 3 }),
  ], { w: 64, h: 64 }),
  ward_bed: () => render([
    P.box({ x: 0, y: 0, hx: 30, hy: 13, z: 0, h: 5, bevel: 1.4, ramp: C.gunmetal, group: 'frame' }),
    P.box({ x: 1, y: 0, hx: 27, hy: 11, z: 5, h: 4, bevel: 2, ramp: C.bone, bias: -1, group: 'mat' }),
    P.box({ x: -21, y: 0, hx: 5, hy: 8, z: 9, h: 2, bevel: 1.4, ramp: C.white, bias: -1, group: 'pil' }),
    P.ell({ x: 6, y: 1, z: 8, rx: 15, ry: 7, rz: 5, ramp: C.bone, bias: -1, group: 'shape' }),
    P.ell({ x: 3, y: 3, z: 12, rx: 5, ry: 3.4, rz: 1.4, ramp: C.flesh, group: 'stain' }),
    ...[-9, 4, 17].map((x, i) => P.box({ x, y: 0, hx: 1.2, hy: 12.6, z: 12, h: 1.4, bevel: 0.4, ramp: C.brown, group: 'str' + i })),
  ], { w: 64, h: 32 }),
  stencil_s5: stencilText('SECTOR 5', '#c04a3a'),
  stencil_quar: stencilText('CUARENTENA', '#d8b04a', 1),
};

/* ================= EL PELOTÓN: once operadores en un solo cuerpo ================= */
function squad(anim, f, rage) {
  const visor = rage ? C.eRed : C.eCyan, mass = rage ? ['#1e0404', '#440806', '#74100a', '#a81e10', '#d8381c', '#ff7a40'] : C.flesh;
  let ph = 0, breathe = 0, kick = 0, aim = 0, lean = 0, col = 0;
  if (anim === 'idle') breathe = [0, 0.7, 1.2, 0.7][f];
  if (anim === 'move') { ph = (f / 4) * TAU; lean = 1.4; breathe = 0.5; }
  if (anim === 'windup') { aim = 3 + f * 2; breathe = 1.4; }
  if (anim === 'attack') { kick = [-4, -2][f]; aim = 4; }
  if (anim === 'hurt') { lean = -3; aim = -3; }
  if (anim === 'death') col = Math.min(1, f / 6);
  const zk = 1 - col * 0.62, zc = (z) => z * zk, dead = col > 0.55;
  const prims = [];
  // muchas botas moviéndose a destiempo
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + 0.39, st = anim === 'move' ? sin(ph + i * 1.9) * 5 : 0;
    const bx = cos(a) * 28 + st - 3, by = sin(a) * 31;
    prims.push(
      P.cap({ x0: cos(a) * 15, y0: sin(a) * 17, z0: zc(12), x1: bx, y1: by, z1: 3, r0: 6.4, r1: 4.4, ramp: C.suit, bias: 1, group: 'leg' + i }),
      P.ell({ x: bx + 2.4, y: by, z: 0, rx: 5.6, ry: 3.8, rz: 4, ramp: C.rubber, bias: 1, group: 'boot' + i }),
    );
  }
  // masa de carne que los une
  prims.push(P.ell({ x: -4 + lean, y: 0, z: zc(7), rx: 25 + breathe + col * 5, ry: 26 + breathe + col * 4, rz: 17 * zk, ramp: mass, bias: -1, group: 'mass' }));
  for (const [x, y, r] of [[-14, 9, 8], [-11, -11, 9], [2, 15, 8], [3, -15, 8], [-21, -1, 7], [-3, 1, 9]]) prims.push(P.ell({ x: x + lean, y, z: zc(14), rx: r + breathe * 0.4, rz: 8 * zk, ramp: mass, bias: -0.5, group: 'lump' + x }));
  // costuras de cable y vértebras
  for (let i = 0; i < 6; i++) prims.push(P.ell({ x: -20 + i * 4 + lean, y: sin(i * 1.4) * 2, z: zc(25), rx: 2.6, ry: 3.4, rz: 3, ramp: C.bone, group: 'v' + i }));
  // operadores: hombros, casco, visor y fusil. [x, y, orientación, escala]
  const men = [[14, 0, 0, 1.4], [5, 18, 0.2, 1.25], [5, -18, -0.2, 1.25], [-15, 22, 0.7, 1.1], [-15, -22, -0.7, 1.1], [-27, 7, 2.7, 1], [-27, -8, -2.7, 1]];
  men.forEach(([mx, my, a, k], i) => {
    const wob = anim === 'idle' || anim === 'move' ? sin(f * 1.57 + i * 2) * 0.6 : 0;
    const x = mx + lean + cos(a) * (aim * 0.4) + wob, y = my + sin(a) * (aim * 0.4), z = 20 - i * 0.7;
    const at = (u, v) => [x + (u * cos(a) - v * sin(a)) * k, y + (u * sin(a) + v * cos(a)) * k];
    const g = 'm' + i;
    for (const s of [1, -1]) { const [sx, sy] = at(-1.5, s * 7); prims.push(P.ell({ x: sx, y: sy, z: zc(z), rx: 5.4 * k, ry: 4.6 * k, rz: 5 * k * zk, yaw: a, ramp: i % 3 === 2 ? C.fabric : C.suit, bias: 1, group: g + 's' + s })); }
    const [hx, hy] = at(1.5, 0);
    prims.push(P.ell({ x: hx, y: hy, z: zc(z + 4), rx: 6.4 * k, ry: 5.8 * k, rz: 6 * k * zk, yaw: a, ramp: C.helmet, bias: 1, group: g + 'h', spec: true }));
    const [vx, vy] = at(6, 0);
    prims.push(P.ell({ x: vx, y: vy, z: zc(z + 6.4), rx: 2 * k, ry: 4.4 * k, rz: 4 * k, yaw: a, emit: visor, emitIdx: dead ? 0 : i % 4 === 3 && !rage ? 1 : undefined }));
    // fusil empuñado a un lado
    if (i < 5) {
      const o = i === 0 ? 7 : (my > 0 ? 6 : -6), r = kick - (i > 2 ? 4 : 0);
      const [ax, ay] = at(2, o), [bx, by] = at(12 + aim + r, o * 0.9), [cx, cy] = at(20 + aim + r, o * 0.9);
      prims.push(
        P.cap({ x0: ax, y0: ay, z0: zc(z), x1: bx, y1: by, z1: zc(z - 1), r0: 3 * k, r1: 2.4 * k, ramp: rage ? mass : C.suit, bias: 1, group: g + 'a' }),
        P.box({ x: (ax + cx) / 2 + 3 * cos(a), y: (ay + cy) / 2 + 3 * sin(a), hx: 9 * k, hy: 1.9 * k, z: zc(z + 1), h: 3, yaw: a, bevel: 0.8, ramp: C.gunmetal, bias: 1, group: g + 'g' }),
        P.cap({ x0: cx, y0: cy, z0: zc(z + 2.4), x1: cx + cos(a) * 5, y1: cy + sin(a) * 5, r0: 1.2, r1: 1.1, ramp: C.steel, group: g + 'b' }),
      );
      if (anim === 'attack' && f === 0) prims.push(P.ell({ x: cx + cos(a) * 7, y: cy + sin(a) * 7, z: zc(z + 3), rx: 3.4, ry: 2.2, yaw: a, emit: C.eYellow }));
    }
  });
  // boca abierta en mitad de la masa
  prims.push(P.ell({ x: -5 + lean, y: 0, z: zc(23), rx: 3 + (anim === 'attack' ? 2 : 0), ry: 6, rz: 4.4 * zk, ramp: C.void, bias: -2, group: 'maw' }), ...teeth(-9 + lean, 4.4, zc(28), 5, 3.2, 0.9));
  if (rage) for (const [x, y] of [[-16, 18], [-16, -18], [-28, 5], [-28, -5], [0, 9], [0, -9]]) prims.push(P.cap({ x0: x + lean, y0: y, z0: zc(23), x1: x * 1.25 + lean, y1: y * 1.25, z1: zc(33), r0: 2.4, r1: 0.4, ramp: C.bone, group: 'sp' + x + y }));
  return prims;
}

module.exports = {
  floors, walls, props,
  liquids: { culture: ['#2a0406', '#4a070a', '#70100f', '#9a1a16', '#c43a2c', '#f0907a'], culture_spent: ['#0c0908', '#141010', '#1d1716', '#272020', '#332a28', '#463a36'] },
  bosses: { squad: { fn: squad, file: 'squad', size: 112, anims: { idle: 4, move: 4, windup: 2, attack: 2, hurt: 1, death: 8 }, fps: { idle: 5, move: 7, windup: 6, attack: 12, hurt: 1, death: 8 } } },
};
