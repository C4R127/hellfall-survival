'use strict';
/* SECTOR 3 · Cisterna: sillería verdinosa, óxido y agua. Jefe: El Leviatán. */
const { P, render, xform } = require('../../lib/model');
const C = require('../palette');
const { RAMPS: R, LAMP, slab, beam, idol, quad } = require('../surfaces');
const { solid, corners, stencilText } = require('../tiles');
const { teeth } = require('../enemies');

const TAU = Math.PI * 2, { sin, cos } = Math;
R.brick = ['#070d0c', '#0e1816', '#172522', '#223430', '#30463f', '#425c52', '#587668', '#769682'];
R.moss = ['#071006', '#0e1c0a', '#182c10', '#243e16', '#34541e', '#486c2a', '#62883a', '#84a854'];
const SCALE = ['#04100f', '#0a201e', '#123633', '#1c524c', '#2c766c', '#54aa9a'];
const BELLY = ['#1a1c18', '#33372c', '#565c48', '#808868', '#aab48c', '#d4dcb4'];

const courses = [[0, 0, 20, 10], [20, 0, 12, 10], [-6, 10, 16, 11], [10, 10, 22, 11], [0, 21, 14, 11], [14, 21, 18, 11]];
const floors = {
  cistern_a: () => slab('brick', 2.6, { cells: courses, vary: 0.9, grime: 1.6 }).render(),
  cistern_b: () => slab('brick', 2.4, { cells: quad, vary: 0.8, grime: 1.8 }).splash(10, 22, 6, R.moss, 2.2).render(),
  cistern_moss: () => slab('brick', 2.3, { cells: courses, vary: 0.8 }).splash(14, 14, 12, R.moss, 2.4).splash(24, 25, 6, R.moss, 1.8).render(),
  cistern_grate: () => {
    const s = slab('metal', 2.4); s.block(3, 3, 26, 26, -3, 1, { ramp: R.brick, base: 0.5 });
    for (let k = 5; k < 28; k += 5) { s.block(k, 3, 2, 26, 3.4, 0, { ramp: R.rust, base: 3 }); }
    s.block(3, 15, 26, 2, 3.6, 0, { ramp: R.rust, base: 3.2 });
    return s.render();
  },
};

const walls = {
  cistern: { top: ['brick', 1.6], rim: 'brick', face(s, v) {
    [[0, 0, 13, 7], [13, 0, 19, 7], [-5, 7, 14, 7], [9, 7, 13, 7], [22, 7, 14, 7], [0, 14, 17, 7], [17, 14, 15, 7]].forEach(([x, y, w, h]) => s.block(x, y, w, h, 2.6, 1, { tone: (s.r() - 0.5) * 1.2 }));
    s.drips(5, 0, 14, R.moss, 3);
    s.each(0, 17, 32, 4, (i) => { s.M[i] = R.moss; s.B[i] -= 1; });
    if (v === 1) beam(s, 'rust', 3.6);
    if (v === 2) { // desagüe con reja y chorro
      s.disc(16, 8, 7, 2, { flat: true, ramp: R.rust, base: 3.4 }); s.disc(16, 8, 5, -5, { flat: true, base: 0.4 });
      for (const x of [13, 16, 19]) s.block(x, 4, 1, 9, 3, 0, { ramp: R.rust, base: 4 });
      for (let y = 12; y < 21; y++) for (let x = 14; x < 19; x++) if (s.r() < 0.8) s.px(x, y, ['#165654', '#2a7a74', '#7ad8c8'][Math.floor(s.r() * 2.4)]);
    }
    if (v === 3) idol(s, 'brick', 5, LAMP.green);
  }, mat: ['brick', 4.4] },
};

const props = {
  cistern_column: () => solid(64, 64, 26, {
    ramp: 'brick', base: 4,
    top: (t, W, H) => { t.disc(31, 17, 16, 2, { flat: true }); t.disc(31, 17, 11, 2.4, { flat: true, base: 4.4 }); t.splash(16, 24, 8, R.moss, 3.4).splash(48, 8, 6, R.moss, 3); corners(t, W, H, 3); },
    front: (t, W, H) => {
      for (const x of [2, 12, 42, 52]) t.block(x, 0, 8, H, 2.4, 2);
      idol(t, 'brick', 5.2, LAMP.green, 31, 2); t.drips(12, 0, 18, R.moss, 3.4);
      t.each(0, H - 6, W, 6, (i) => { t.M[i] = R.moss; t.B[i] -= 0.8; });
    },
  }),
  pump: () => render([
    P.box({ x: 0, y: 0, hx: 30, hy: 28, z: 0, h: 7, bevel: 2, ramp: C.jailIron, group: 'base' }),
    P.cyl({ x: -6, y: 0, r: 19, z: 7, h: 15, bevel: 5, ramp: C.rust, group: 'tank' }),
    P.cyl({ x: -6, y: 0, r: 9, z: 22, h: 3, bevel: 1.4, ramp: C.gunmetal, group: 'cap' }),
    P.cyl({ x: -6, y: 0, r: 7.4, z: 25, h: 1, bevel: 0.6, ramp: ['#3a0806', '#6a0e0a', '#a01a10', '#d03a1c', '#f0683a'], group: 'wheel' }),
    P.cyl({ x: -6, y: 0, r: 2.4, z: 26, h: 1, bevel: 0.4, ramp: C.steel, group: 'hub' }),
    P.cap({ x0: 10, y0: -14, z0: 12, x1: 30, y1: -14, r0: 5.4, ramp: C.steel, group: 'p1', spec: true }),
    P.cap({ x0: 10, y0: 14, z0: 12, x1: 30, y1: 14, r0: 5.4, ramp: C.steel, group: 'p2', spec: true }),
    P.box({ x: 22, y: 0, hx: 6, hy: 6, z: 7, h: 7, bevel: 1, ramp: C.gunmetal, group: 'gauge' }),
    P.cyl({ x: 22, y: 0, r: 4, z: 14, h: 0.6, bevel: 0, emit: C.eCyan, emitIdx: 2 }),
    P.box({ x: 23, y: -1, hx: 2, hy: 0.6, yaw: -0.8, z: 14.7, h: 0.4, bevel: 0, ramp: C.carbon }),
  ], { w: 64, h: 64 }),
  stencil_s3: stencilText('SECTOR 3', '#3aa894'),
  stencil_volt: stencilText('ALTA TENSION', '#e0c040', 1),
};

/* ================= EL LEVIATÁN: lamprea acorazada con cuerpo enroscado ================= */
function leviathan(anim, f, rage) {
  const glow = rage ? C.eOrange : C.eCyan, skin = rage ? ['#100406', '#240a10', '#42121c', '#66202a', '#8e343a', '#c0605a'] : SCALE;
  let sway = f, open = 0, rear = 0, col = 0, sc = 1, glowIdx;
  if (anim === 'idle') open = [0, 0.6, 1.2, 0.6][f];
  if (anim === 'move') { open = 0.5; rear = 1; }
  if (anim === 'windup') { rear = -5 - f * 3; open = 3 + f * 1.5; sway = 0; }
  if (anim === 'attack') { rear = [9, 6][f]; open = [6, 4][f]; sway = 0; }
  if (anim === 'hurt') { rear = -4; open = 3; sway = 2; }
  if (anim === 'death') { col = Math.min(1, f / 6); sway = 0; open = 3 - col * 2; }
  if (anim === 'phase') { sc = 1 - f * 0.2; open = 2; }
  const zk = 1 - col * 0.55, w = (sway / 4) * TAU;
  if (col > 0.6) glowIdx = 0;
  const prims = [];
  // cuerpo: anillos que se enroscan detrás de la cabeza
  const N = 20, path = [];
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1), a = Math.PI + t * 4.5, rad = 11 + t * 25 + col * 4;
    path.push([-9 + cos(a) * rad * 0.94 + rear * 0.3 * (1 - t) + sin(w + i * 0.8) * 1.4, sin(a) * rad + cos(w + i * 0.7) * 1.4, 12.5 - t * 8.5, a]);
  }
  for (let i = N - 1; i >= 0; i--) {
    const [x, y, r, a] = path[i], t = i / (N - 1), z = (3 + (1 - t) * 6) * zk;
    prims.push(
      P.ell({ x, y, z, rx: r * 0.86, ry: r, rz: r * 0.95 * zk, yaw: a + Math.PI / 2, ramp: skin, bias: i % 2 ? 0 : -1, group: 'seg' + i }),
      P.plate({ pts: [[-3, -4], [3, -3], [4, 0], [3, 3], [-3, 4]].map(([u, v]) => { const k = r / 11, b = a + Math.PI / 2; return [x + (u * cos(b) - v * sin(b)) * k, y + (u * sin(b) + v * cos(b)) * k]; }), z: z + r * 0.72 * zk, h: 2.4, bevel: 1.2, ramp: C.plates, group: 'sc' + i, spec: true }),
    );
    if (i % 3 === 1) prims.push(P.ell({ x: x + cos(a) * r * 0.7, y: y + sin(a) * r * 0.7, z: z + r * 0.6, rx: 1.5, emit: glow, emitIdx: glowIdx ?? 2 }));
    if (i % 2 === 0 && i > 1) prims.push(P.cap({ x0: x, y0: y, z0: z + r * 0.8 * zk, x1: x + cos(a) * r * 1.1, y1: y + sin(a) * r * 1.1, z1: z + r * 1.3 * zk, r0: 1.8, r1: 0.35, ramp: C.bone, group: 'fin' + i }));
  }
  // cuello
  const hx = 21 + rear, hz = 15 * zk;
  prims.push(
    P.cap({ x0: -10, y0: 0, z0: 11 * zk, x1: hx - 4, y1: 0, z1: hz, r0: 14, r1: 15, ramp: skin, group: 'neck' }),
    ...[-6, 1, 8].map((x, i) => P.plate({ pts: [[x - 5, -11 + i], [x + 3, -8], [x + 5, 0], [x + 3, 8], [x - 5, 11 - i], [x - 2, 0]], z: hz + 11, h: 3, bevel: 1.6, ramp: C.plates, group: 'np' + i, spec: true })),
  );
  // aletas membranosas a los lados de la cabeza
  for (const s of [1, -1]) for (let k = 0; k < 4; k++) {
    const a = s * (1.25 + k * 0.36 + open * 0.02), len = 24 - k * 2.5, a2 = s * (1.25 + (k + 1) * 0.36);
    const p0 = [hx - 4, s * 10], p1 = [hx - 4 + cos(a) * len, s * 9 + sin(a) * len], p2 = [hx - 4 + cos(a2) * (len - 6), s * 9 + sin(a2) * (len - 6)];
    prims.push(
      P.plate({ pts: [p0, p1, p2], z: 8 * zk, h: 1.4, bevel: 0.4, ramp: skin, bias: -1, group: 'mem' + s + k }),
      P.cap({ x0: p0[0], y0: p0[1], z0: 11 * zk, x1: p1[0], y1: p1[1], z1: 9 * zk, r0: 1.8, r1: 0.5, ramp: C.bone, group: 'ray' + s + k }),
    );
  }
  // cabeza con boca circular en espiral
  const R0 = 13 + open * 0.5;
  prims.push(
    P.ell({ x: hx, y: 0, z: hz, rx: 16, ry: 17, rz: 14 * zk, ramp: skin, bias: 1, group: 'head' }),
    P.ell({ x: hx + 7, y: 0, z: hz + 6, rx: R0, ry: R0 + 1.4, rz: 9 * zk, ramp: BELLY, group: 'lip' }),
    P.ell({ x: hx + 8, y: 0, z: hz + 10, rx: 9.5 + open * 0.5, ry: 10.5 + open * 0.5, rz: 7 * zk, ramp: C.flesh, bias: -1, group: 'gum' }),
    P.ell({ x: hx + 8, y: 0, z: hz + 14, rx: 5 + open * 0.6, ry: 5.6 + open * 0.6, rz: 4 * zk, ramp: C.void, bias: -3, group: 'throat' }),
    P.ell({ x: hx + 8, y: 0, z: hz + 16.5, rx: 1.6 + open * 0.35, rz: 2, emit: glow, emitIdx: glowIdx }),
  );
  for (const [n, r, l, zz] of [[14, 11.5 + open * 0.5, 4, 15], [9, 7.6 + open * 0.5, 3, 17]]) for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + (n === 9 ? 0.2 : 0);
    prims.push(P.cap({ x0: hx + 8 + cos(a) * r, y0: sin(a) * r, z0: hz + zz * zk, x1: hx + 8 + cos(a) * (r - l), y1: sin(a) * (r - l), z1: hz + (zz + 3) * zk, r0: 1.3, r1: 0.35, ramp: C.bone, bias: 1, group: 't' + n + i }));
  }
  // hileras de ojos y barbas
  for (const s of [1, -1]) {
    for (let k = 0; k < 3; k++) prims.push(P.ell({ x: hx - 3 - k * 5, y: s * (11.5 - k * 0.6), z: hz + 10 * zk, rx: 2.2 - k * 0.35, emit: glow, emitIdx: glowIdx ?? 3 }));
    prims.push(P.cap({ x0: hx + 13, y0: s * 12, z0: 9 * zk, x1: hx + 24 - Math.abs(open), y1: s * (18 + sin(w) * 2), z1: 5, r0: 2, r1: 0.5, ramp: BELLY, group: 'barb' + s }));
  }
  return xform(prims, { dx: -3, s: sc * 1.08 });
}

module.exports = {
  floors, walls, props,
  liquids: { water: ['#04181a', '#08282a', '#0e3c3e', '#165654', '#2a7a74', '#7ad8c8'] },
  bosses: { leviathan: { fn: leviathan, file: 'leviathan', size: 112, anims: { idle: 4, move: 4, windup: 2, attack: 2, hurt: 1, death: 8, phase: 4 }, fps: { idle: 5, move: 8, windup: 6, attack: 10, hurt: 1, death: 8, phase: 10 } } },
};
