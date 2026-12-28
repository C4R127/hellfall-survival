'use strict';
/*
 * Bestiario. Cada criatura define su modelo en función de (anim, frame, elite).
 * Animaciones comunes: idle, move, windup (preparación), attack, hurt, death.
 * La variante élite comparte la familia: placas óseas extra y energía dorada.
 */
const { P, xform } = require('../lib/model');
const C = require('./palette');

const TAU = Math.PI * 2;
const sin = Math.sin, cos = Math.cos;
const lerp = (a, b, t) => a + (b - a) * t;

/* ---------------- anatomía infernal común ---------------- */
/** Par de cuernos curvados: salen a los lados de la cabeza y apuntan hacia delante. */
function horns(x, y, z, len, r = 1.3, { out = 0.7, fwd = 0.9, ramp = C.bone, up = 2 } = {}) {
  return [1, -1].flatMap((s) => {
    const mx = x + len * 0.12, my = s * (y + len * out);
    return [
      P.cap({ x0: x, y0: s * y, z0: z, x1: mx, y1: my, z1: z + up * 0.6, r0: r, r1: r * 0.8, ramp, group: 'horn' + s }),
      P.cap({ x0: mx, y0: my, z0: z + up * 0.6, x1: mx + len * fwd, y1: my - s * len * 0.12, z1: z + up, r0: r * 0.8, r1: 0.35, ramp, bias: 1, group: 'horn' + s }),
    ];
  });
}
/** Dientes en abanico delante de la boca. */
const teeth = (x, w, z, n = 4, len = 1.6, r = 0.55) => Array.from({ length: n }, (_, i) => {
  const y = (i / (n - 1) - 0.5) * 2 * w;
  return P.cap({ x0: x - Math.abs(y) * 0.25, y0: y, z0: z, x1: x + len - Math.abs(y) * 0.25, y1: y * 0.85, z1: z, r0: r, r1: 0.25, ramp: C.bone, bias: 1, group: 'tooth' + i });
});
/** Púas de la columna. */
const spikes = (xs, z, len, r = 0.9, y = 0) => xs.map((x, i) => P.cap({ x0: x, y0: y, z0: z, x1: x - len, y1: y, z1: z + 2, r0: r, r1: 0.25, ramp: C.bone, group: 'spk' + y + i }));

/* ================= ERRANTE (enemigo básico) ================= */
function errante(anim, f, elite) {
  const glow = elite ? C.eGold : C.eYellow;
  let ph = 0, swing = 0, crouch = 0, reachR = 0, reachL = 0, lean = 0, collapse = 0;
  if (anim === 'idle') crouch = f ? 0.5 : 0;
  if (anim === 'move') { ph = (f / 4) * TAU; swing = sin(ph) * 3; lean = 0.6; }
  if (anim === 'windup') { reachR = -4 - f * 2; reachL = -3 - f * 1.5; crouch = 1.5; lean = -1; }
  if (anim === 'attack') { reachR = [6, 8, 4][f]; reachL = [3, 6, 3][f]; lean = [2, 3, 1][f]; }
  if (anim === 'hurt') { lean = -2.5; reachR = -2; reachL = -2; }
  if (anim === 'death') collapse = Math.min(1, f / 4);
  const zk = 1 - collapse * 0.75, spread = collapse * 3, off = collapse > 0.6;
  const zc = (z) => z * zk - crouch;
  const prims = [
    // piernas con pezuñas
    ...[1, -1].flatMap((s) => [
      P.cap({ x0: -4, y0: s * 3.6, z0: 6 * zk, x1: -6 + s * sin(ph) * 3.4, y1: s * (5.6 + spread), z1: 1.5, r0: 2.8, r1: 2, ramp: C.flesh, bias: -1, group: 'leg' + s }),
      P.ell({ x: -5 + s * sin(ph) * 3.4, y: s * (6 + spread), z: 0.6, rx: 2.2, ry: 1.7, rz: 1.4, ramp: C.carbon, group: 'hoof' + s }),
    ]),
    // espalda ancha con músculos marcados
    P.ell({ x: -2.6 + lean * 0.5, y: 0, z: zc(3), rx: 6.6, ry: 5.8, rz: 6 * zk, ramp: C.flesh, group: 'back' }),
    ...[1, -1].flatMap((s) => [
      P.ell({ x: -1.6 + lean * 0.6, y: s * 3.2, z: zc(6), rx: 4.8, ry: 3, rz: 3.6 * zk, yaw: s * 0.5, ramp: C.flesh, group: 'lat' + s }),
      P.ell({ x: 2 + lean, y: s * 7, z: zc(7), rx: 3.6, ry: 3.5, rz: 3.6 * zk, ramp: C.flesh, bias: 1, group: 'delt' + s }),
    ]),
    ...spikes([-5.5, -2.6, 0.3].map((x) => x + lean * 0.5), zc(10.4), 2.4),
    // brazos largos y garras
    ...[[1, reachR + swing], [-1, reachL - swing]].flatMap(([s, r]) => [
      P.cap({ x0: 2.4 + lean, y0: s * 7.6, z0: zc(8), x1: 6 + r * 0.6, y1: s * (10.4 + spread), z1: 5 * zk, r0: 2.8, r1: 2, ramp: C.flesh, group: 'uarm' + s }),
      P.cap({ x0: 6 + r * 0.6, y0: s * (10.4 + spread), z0: 5 * zk, x1: 10 + r, y1: s * (8.6 + spread), z1: 4 * zk, r0: 2.1, r1: 1.8, ramp: C.fleshPale, bias: -1, group: 'farm' + s }),
      ...[-1.2, 0, 1.2].map((o, i) => P.cap({ x0: 11 + r, y0: s * (8.4 + spread) + o, z0: 4 * zk, x1: 14 + r, y1: s * (7.4 + spread) + o * 1.5, z1: 3 * zk, r0: 0.8, r1: 0.25, ramp: C.bone, bias: 1, group: 'claw' + s + i })),
    ]),
    // cabeza astada con fauces
    P.ell({ x: 6 + lean, y: 0, z: zc(8), rx: 3.8, ry: 3.3, rz: 3.6 * zk, ramp: C.fleshPale, group: 'head' }),
    P.ell({ x: 8.6 + lean, y: 0, z: zc(7), rx: 2.1, ry: 2.3, rz: 2.2 * zk, ramp: C.flesh, group: 'snout' }),
    ...teeth(9.8 + lean, 1.6, zc(8.6)),
    ...horns(5.4 + lean, 2.6, zc(10), 4.4, 1.2),
    ...[1, -1].map((s) => P.ell({ x: 7.6 + lean, y: s * 1.7, z: zc(10.6), rx: 0.8, emit: glow, emitIdx: off ? 0 : 2 })),
  ];
  if (elite) prims.push(
    P.plate({ pts: [[-7, -4], [-1, -5.5], [1.5, 0], [-1, 5.5], [-7, 4], [-8.5, 0]], z: zc(8.6), h: 2.4, bevel: 1.2, ramp: C.plates, group: 'plate', spec: true }),
    P.box({ x: -3.5, y: 0, hx: 0.7, hy: 4, z: zc(11.2), h: 0.4, emit: C.eGold, emitIdx: 2 }),
  );
  return prims;
}

/* ================= ACECHADOR (enemigo rápido) ================= */
function acechador(anim, f, elite) {
  const eye = elite ? C.eGold : C.eMagenta;
  let ph = 0, crouch = 0, claw = 0, collapse = 0, stretch = 0;
  if (anim === 'idle') ph = f * 0.4;
  if (anim === 'move') { ph = (f / 6) * TAU; stretch = sin(ph * 2) * 0.6; }
  if (anim === 'windup') { crouch = 1.5 + f; claw = -3 - f * 1.5; }
  if (anim === 'attack') { claw = [7, 4][f]; stretch = [2, 1][f]; }
  if (anim === 'hurt') { claw = -2; stretch = -1.5; }
  if (anim === 'death') collapse = Math.min(1, f / 4);
  const zk = 1 - collapse * 0.7;
  const z = 6.5 * zk - crouch * 0.6;
  const prims = [];
  // patas largas (pares delantero y trasero)
  const legs = [[3.5, 1, 8, 9.5, 0], [-3, -1, -7, -10, Math.PI]];
  for (const [hx, kx, fx0, fx1, off] of legs) {
    for (const s of [1, -1]) {
      const sw = anim === 'move' ? sin(ph + off + (s > 0 ? 0 : Math.PI)) * 3.4 : 0;
      const curl = collapse * 5;
      const knee = [hx + kx + sw * 0.5 - (s * 0) , s * (7.5 - curl), 9 * zk];
      const foot = [fx1 * (1 - collapse * 0.5) + sw, s * (9.5 - curl * 1.2), 0.8];
      prims.push(
        P.cap({ x0: hx, y0: s * 2.2, z0: z, x1: knee[0], y1: knee[1], z1: knee[2], r0: 1.7, r1: 1.2, ramp: C.chitin, group: 'th' + hx + s }),
        P.cap({ x0: knee[0], y0: knee[1], z0: knee[2], x1: foot[0], y1: foot[1], z1: foot[2], r0: 1.2, r1: 0.5, ramp: C.chitin, bias: 1, group: 'sh' + hx + s }),
      );
    }
  }
  prims.push(
    // cola
    P.cap({ x0: -6, y0: 0, z0: z, x1: -12 + stretch, y1: anim === 'move' ? sin(ph) * 2 : 0, z1: 3 * zk, r0: 1.6, r1: 0.5, ramp: C.chitin, group: 'tail' }),
    // cuerpo bajo y alargado con espalda arqueada
    P.ell({ x: -1 + stretch * 0.5, y: 0, z: z - 2, rx: 8 + stretch * 0.5, ry: 4.6, rz: 4.8, ramp: C.chitin, group: 'body' }),
    ...[-3.5, -0.5, 2.5].map((x, i) => P.ell({ x: x + stretch * 0.5, y: 0, z: z + 1 - crouch * 0.3, rx: 1.8, ry: 3.4 - i * 0.3, rz: 1.8, ramp: C.chitin, bias: 1, group: 'seg' + i, spec: true })),
    ...[-2, 1].map((x, i) => P.cap({ x0: x, y0: 0, z0: z + 2.4, x1: x - 1.6, y1: 0, z1: z + 4.4, r0: 0.8, r1: 0.2, ramp: C.bone, group: 'spike' + i })),
    // cabeza estrecha
    P.ell({ x: 8 + stretch, y: 0, z: z - 0.5, rx: 3.8, ry: 2.7, rz: 2.8, ramp: C.bone, group: 'head' }),
    ...teeth(11 + stretch, 1.5, z + 0.6, 4, 1.5),
    ...horns(6.6 + stretch, 1.8, z + 1.2, 3.4, 0.9, { fwd: -1.2, out: 0.5 }),
    P.ell({ x: 9.4 + stretch, y: -1.3, z: z + 2, rx: 0.85, emit: eye, emitIdx: collapse > 0.6 ? 0 : 2 }),
    P.ell({ x: 9.4 + stretch, y: 1.3, z: z + 2, rx: 0.85, emit: eye, emitIdx: collapse > 0.6 ? 0 : 2 }),
  );
  // garras visibles (guadañas)
  for (const s of [1, -1]) {
    prims.push(
      P.cap({ x0: 4.5, y0: s * 2.6, z0: z + 0.5, x1: 9 + claw, y1: s * (4.6 + (claw < 0 ? 1.5 : 0)), z1: z + 1.5, r0: 1.1, r1: 0.8, ramp: C.chitin, bias: 1, group: 'arm' + s }),
      P.cap({ x0: 9 + claw, y0: s * (4.6 + (claw < 0 ? 1.5 : 0)), z0: z + 1.5, x1: 13 + claw, y1: s * (2.4 + (claw < 0 ? 2 : 0)), z1: z, r0: 0.9, r1: 0.2, ramp: C.bone, group: 'claw' + s, spec: true }),
    );
  }
  if (elite) prims.push(P.box({ x: 0, y: 0, hx: 4, hy: 0.5, z: z + 2.2, h: 0.4, emit: C.eGold, emitIdx: 2 }));
  return prims;
}

/* ================= COLOSO (tanque) ================= */
function coloso(anim, f, elite) {
  const core = elite ? C.eGold : C.eOrange;
  let ph = 0, roll = 0, fistZ = 8, fistX = 15, crouch = 0, collapse = 0, fistIn = 0;
  if (anim === 'idle') crouch = f ? 0.6 : 0;
  if (anim === 'move') { ph = (f / 4) * TAU; roll = sin(ph) * 1.4; }
  if (anim === 'windup') { fistZ = 14 + f * 5; fistX = 9 - f * 2.5; crouch = -1 - f; fistIn = f * 1.5; }
  if (anim === 'attack') { fistZ = [5, 3, 6][f]; fistX = [19, 20, 17][f]; fistIn = [5, 6, 4][f]; crouch = [2, 2.5, 1][f]; }
  if (anim === 'hurt') { crouch = -1.5; fistX = 12; }
  if (anim === 'death') collapse = Math.min(1, f / 4);
  const zk = 1 - collapse * 0.6, off = collapse > 0.6;
  const zc = (z) => z * zk - crouch;
  const hx = -crouch * 0.6;
  const prims = [
    // piernas con pezuñas
    ...[1, -1].flatMap((s) => [
      P.cap({ x0: -8, y0: s * 7 + roll, z0: 9 * zk, x1: -12 + s * sin(ph) * 4, y1: s * 11 + roll, z1: 2, r0: 5, r1: 4, ramp: C.hide, bias: -1, group: 'leg' + s }),
      P.ell({ x: -11 + s * sin(ph) * 4, y: s * 12 + roll, z: 0.5, rx: 4, ry: 3.4, rz: 2.6, ramp: C.carbon, group: 'hoof' + s }),
    ]),
    // tronco: dorsales, trapecios y espinazo ardiente
    P.ell({ x: -6, y: roll, z: zc(4), rx: 11.5 + collapse * 3, ry: 10.5 + collapse * 2, rz: 11 * zk, ramp: C.hide, bias: -1, group: 'body' }),
    ...[1, -1].flatMap((s) => [
      P.ell({ x: -5, y: s * 6 + roll, z: zc(9), rx: 9, ry: 5.6, rz: 7 * zk, yaw: s * 0.45, ramp: C.hide, group: 'lat' + s }),
      P.ell({ x: 3, y: s * 6 + roll, z: zc(11), rx: 6.4, ry: 5.4, rz: 6 * zk, yaw: -s * 0.4, ramp: C.hide, group: 'trap' + s }),
      P.ell({ x: 1, y: s * 13 + roll, z: zc(11), rx: 7, ry: 6.6, rz: 6.4 * zk, ramp: C.hide, group: 'delt' + s }),
      // hombreras atornilladas a la carne
      P.plate({ pts: [[-6, 11], [2, 10], [7, 13], [5, 19], [-3, 20], [-7, 16]].map(([x, y]) => [x, s * y + roll]), z: zc(15), h: 4, bevel: 2, ramp: C.plates, group: 'pad' + s, spec: true }),
      ...[[-3, 14], [2, 15.5]].map(([x, y], i) => P.cap({ x0: x, y0: s * y + roll, z0: zc(18), x1: x - 1, y1: s * (y + 5) + roll, z1: zc(21), r0: 1.5, r1: 0.3, ramp: C.bone, group: 'pspk' + s + i })),
    ]),
    P.cap({ x0: -14, y0: roll, z0: zc(13), x1: 2, y1: roll, z1: zc(15.6), r0: 1.1, r1: 1.5, emit: core, emitIdx: collapse > 0.8 ? 0 : 2 }),
    ...spikes([-12, -7, -2], zc(16), 3.4, 1.5, 0),
    // costurones y sangre seca
    P.cap({ x0: -9, y0: 5 + roll, z0: zc(15.4), x1: -2, y1: 9 + roll, z1: zc(15.4), r0: 0.7, ramp: C.flesh, group: 'scar' }),
    P.cap({ x0: -8, y0: -9 + roll, z0: zc(15), x1: -4, y1: -5 + roll, z1: zc(15.6), r0: 0.7, ramp: C.flesh, group: 'scar2' }),
    // cabeza de toro infernal
    P.ell({ x: 11 + hx, y: roll, z: zc(11), rx: 6, ry: 5.2, rz: 5.4 * zk, ramp: C.hide, group: 'head' }),
    P.ell({ x: 15.6 + hx, y: roll, z: zc(10), rx: 3.4, ry: 3.4, rz: 3.6 * zk, ramp: C.fleshPale, group: 'snout' }),
    ...[1, -1].map((s) => P.ell({ x: 17.6 + hx, y: s * 1.3 + roll, z: zc(13), rx: 0.6, ramp: C.carbon, bias: -2, group: 'nose' + s })),
    ...xform(horns(9.5 + hx, 4, zc(15), 7.5, 2.2, { fwd: 1, out: 0.75, up: 3 }), { dy: roll }),
    ...xform(teeth(17.6 + hx, 2.6, zc(11), 4, 2, 0.7), { dy: roll }),
    ...[1, -1].map((s) => P.ell({ x: 13.4 + hx, y: s * 2.8 + roll, z: zc(15.6), rx: 1.1, emit: C.eRed, emitIdx: off ? 0 : 3 })),
  ];
  if (elite) prims.push(P.plate({ pts: [[-13, -3.4], [-1, -3.4], [1, 0], [-1, 3.4], [-13, 3.4]].map(([x, y]) => [x, y + roll]), z: zc(15.5), h: 3, bevel: 1.5, ramp: C.bone, group: 'plE' }));
  // brazos enormes con puños de hierro
  for (const s of [1, -1]) {
    const fx = (fistX + (anim === 'move' ? s * sin(ph) * 2.5 : 0)) * (1 - collapse * 0.4);
    const fy = s * (16.5 - fistIn) + roll, ex = fx * 0.5 + 2, ey = s * 19 + roll;
    prims.push(
      P.cap({ x0: 2, y0: s * 14.5 + roll, z0: zc(13), x1: ex, y1: ey, z1: (fistZ + 3) * zk, r0: 5.4, r1: 4.4, ramp: C.hide, group: 'arm' + s }),
      P.cap({ x0: ex, y0: ey, z0: (fistZ + 3) * zk, x1: fx, y1: fy, z1: fistZ * zk, r0: 4.6, r1: 4, ramp: C.hide, bias: 1, group: 'fore' + s }),
      P.ell({ x: fx + 1.5, y: fy, z: fistZ * zk, rx: 5, ry: 4.8, rz: 4.6, ramp: C.plates, group: 'fist' + s, spec: true }),
      ...[-2.8, 0, 2.8].map((o, i) => P.cap({ x0: fx + 4.5, y0: fy + o, z0: fistZ * zk + 1, x1: fx + 8, y1: fy + o, z1: fistZ * zk, r0: 1.3, r1: 0.3, ramp: C.bone, bias: 1, group: 'kn' + s + i })),
    );
  }
  return prims;
}

/* ================= TEJEDOR (a distancia) ================= */
function tejedor(anim, f, elite) {
  const glow = elite ? C.eGold : C.eToxic;
  let ph = 0, swell = 0, recoil = 0, collapse = 0, conv = 0;
  if (anim === 'idle') swell = f * 0.4;
  if (anim === 'move') ph = (f / 4) * TAU;
  if (anim === 'windup') { swell = 0.6 + f * 0.7; conv = f * 0.8; }
  if (anim === 'attack') { recoil = [-2.5, -1][f]; swell = [1.6, 0.5][f]; }
  if (anim === 'hurt') recoil = -2;
  if (anim === 'death') collapse = Math.min(1, f / 4);
  const zk = 1 - collapse * 0.7;
  const prims = [];
  // patas traseras finas (aracnoides)
  for (const [hx, ang] of [[-2, 1.9], [-4.5, 2.4]]) for (const s of [1, -1]) {
    const sw = anim === 'move' ? sin(ph + hx + (s > 0 ? 0 : Math.PI)) * 0.35 : 0;
    const a = s * (ang + sw);
    const kx = hx + cos(a) * 6, ky = sin(a) * 6;
    prims.push(
      P.cap({ x0: hx, y0: s * 1.6, z0: 7 * zk, x1: kx, y1: ky, z1: 8 * zk, r0: 0.9, r1: 0.8, ramp: C.sick, group: 'l' + hx + s }),
      P.cap({ x0: kx, y0: ky, z0: 8 * zk, x1: kx + cos(a) * 3.4 * (1 - collapse * 0.6), y1: ky + sin(a) * 3.4 * (1 - collapse * 0.6), z1: 0.6, r0: 0.8, r1: 0.4, ramp: C.sick, bias: 1, group: 'f' + hx + s }),
    );
  }
  prims.push(
    // cuerpo delgado
    P.ell({ x: -1 + recoil * 0.5, y: 0, z: 3 * zk, rx: 8, ry: 6.2, rz: 6.5 * zk, ramp: C.sick, group: 'body' }),
    P.plate({ pts: [[-6, -4], [1, -5], [3, 0], [1, 5], [-6, 4], [-8, 0]].map(([x, y]) => [x + recoil * 0.5, y]), z: 7 * zk, h: 2, bevel: 1, ramp: C.sick, bias: 1, group: 'carapace' }),
    // núcleo energético dorsal con conductos
    P.ell({ x: -4.6 + recoil * 0.5, y: 0, z: 9 * zk, rx: 3.3 + swell, ry: 3.3 + swell, rz: 3, emit: glow, emitIdx: collapse > 0.8 ? 0 : undefined }),
    P.cap({ x0: -3, y0: -1.4, z0: 9 * zk, x1: 4, y1: -2.4, z1: 8.4 * zk, r0: 0.6, r1: 0.5, emit: glow, emitIdx: collapse > 0.8 ? 0 : 1 }),
    P.cap({ x0: -3, y0: 1.4, z0: 9 * zk, x1: 4, y1: 2.4, z1: 8.4 * zk, r0: 0.6, r1: 0.5, emit: glow, emitIdx: collapse > 0.8 ? 0 : 1 }),
    // cabeza
    P.ell({ x: 6 + recoil, y: 0, z: 6 * zk, rx: 3.4, ry: 3, rz: 3, ramp: C.bone, group: 'head' }),
    ...teeth(8.8 + recoil, 1.8, 6.8 * zk, 4, 1.6),
    ...horns(4.6 + recoil, 2.2, 8 * zk, 3.6, 1, { fwd: -0.9, out: 0.6 }),
    ...[1, -1].map((s) => P.ell({ x: 7.2 + recoil, y: s * 1.4, z: 8.6 * zk, rx: 0.8, emit: glow, emitIdx: collapse > 0.6 ? 0 : 3 })),
  );
  // extremidades delanteras-cañón con boquillas luminosas
  for (const s of [1, -1]) {
    const tipY = s * (2.6 - conv);
    prims.push(
      P.cap({ x0: 2.5, y0: s * 2.8, z0: 7 * zk, x1: 11 + recoil, y1: tipY, z1: 6.5 * zk, r0: 1.7, r1: 1.2, ramp: C.sick, group: 'can' + s }),
      P.ell({ x: 6 + recoil * 0.5, y: s * 2.8, z: 8.2 * zk, rx: 1.6, ry: 1.1, rz: 1, ramp: C.bone, group: 'canR' + s }),
      P.ell({ x: 11.4 + recoil, y: tipY, z: 6.8 * zk, rx: 1.2 + swell * 0.3, emit: glow, emitIdx: collapse > 0.6 ? 0 : (anim === 'attack' && f === 0 ? 3 : 2) }),
    );
  }
  if (elite) prims.push(P.plate({ pts: [[-2, -3], [3, -2.5], [3, 2.5], [-2, 3]], z: 7.8 * zk, h: 1.6, bevel: 0.8, ramp: C.bone, group: 'eplate' }));
  return prims;
}

/* ================= INCINERADOR (explosivo) ================= */
function incinerador(anim, f, elite) {
  let ph = 0, swell = 0, heat = 1, collapse = 0, wob = 0;
  if (anim === 'idle') swell = f * 0.3;
  if (anim === 'move') { ph = (f / 4) * TAU; wob = sin(ph) * 0.6; }
  if (anim === 'windup') { swell = 0.8 + f * 0.7; heat = 2 + (f % 2); }
  if (anim === 'attack') { swell = 3; heat = 3; }
  if (anim === 'hurt') { wob = -1; heat = 2; }
  if (anim === 'death') collapse = Math.min(1, f / 3);
  const crack = heat >= 3 ? C.eWhite : heat >= 2 ? C.eYellow : (elite ? C.eGold : C.eOrange);
  const R = 9.6 + swell;
  const prims = [];
  // patas pequeñas
  for (const [x, s] of [[3, 1], [3, -1], [-3.5, 1], [-3.5, -1]]) {
    const sw = anim === 'move' ? sin(ph + x + s) * 1.6 : 0;
    prims.push(P.cap({ x0: x, y0: s * 6, z0: 4, x1: x + 1 + sw, y1: s * (R + 0.6), z1: 0.6, r0: 1.6, r1: 1.1, ramp: C.char, group: 'leg' + x + s }));
  }
  prims.push(
    P.ell({ x: wob, y: 0, z: 1 - collapse * 4, rx: R, ry: R - 0.6, rz: (10 + swell) * (1 - collapse * 0.6), ramp: C.char, group: 'body' }),
  );
  // grietas de energía en el caparazón
  const cracks = [[-6, -4, -1, -6], [-1, -6, 4, -3], [2, 3, 6, 6], [-5, 5, -1, 2], [-7, 0, -4, 1]];
  cracks.forEach(([x0, y0, x1, y1], i) => prims.push(
    P.cap({ x0: x0 + wob, y0, x1: x1 + wob, y1, z0: (8.6 + swell * 0.6) * (1 - collapse * 0.6), z1: (8.6 + swell * 0.6) * (1 - collapse * 0.6), r0: 0.6 + heat * 0.12, r1: 0.5, emit: crack, emitIdx: 2 }),
  ));
  prims.push(
    // núcleo luminoso visible
    P.ell({ x: -1 + wob, y: 0, z: (10.5 + swell) * (1 - collapse * 0.6), rx: 1.6 + swell * 0.6 + heat * 0.3, rz: 1.5, emit: crack }),
    // cabeza pequeña
    P.ell({ x: 7.6 + swell * 0.7, y: 0, z: 6, rx: 3.4, ry: 5, rz: 2.6, ramp: C.char, bias: 1, group: 'head' }),
    P.box({ x: 9 + swell * 0.7, y: 0, hx: 1.3, hy: 3.6, z: 8, h: 0.6, emit: crack, emitIdx: collapse > 0.6 ? 0 : 2 }),
    ...teeth(8.6 + swell * 0.7, 3.2, 9, 6, 2, 0.6),
    ...horns(2.5 + wob, R * 0.62, 7 * (1 - collapse * 0.5), 5, 1.6, { fwd: 1, out: 0.5 }),
    ...[-7, -4].flatMap((x) => [1, -1].map((s) => P.cap({ x0: x + wob, y0: s * 4.4, z0: 8 - collapse * 4, x1: x - 3.4 + wob, y1: s * 7.4, z1: 10 - collapse * 5, r0: 1.3, r1: 0.3, ramp: C.bone, group: 'cr' + x + s }))),
    P.ell({ x: 6 + swell * 0.7, y: -2.2, z: 9.4, rx: 0.9, emit: C.eYellow, emitIdx: 2 }),
    P.ell({ x: 6 + swell * 0.7, y: 2.2, z: 9.4, rx: 0.9, emit: C.eYellow, emitIdx: 2 }),
  );
  if (elite) prims.push(P.cyl({ x: -1 + wob, y: 0, r: 4.2, z: 9 + swell, h: 1.2, bevel: 0.8, ramp: C.plates, group: 'ring' }), P.ell({ x: -1 + wob, y: 0, z: 10.6 + swell, rx: 2.2, rz: 1, emit: C.eGold }));
  return prims;
}

/* ================= GUARDIÁN (especial) ================= */
function guardian(anim, f, elite) {
  const glow = elite ? C.eGold : C.eViolet;
  let rotA = 0, expand = 0, flare = 0, collapse = 0, ph = 0;
  if (anim === 'idle') rotA = f * 0.2;
  if (anim === 'move') { rotA = (f / 4) * (TAU / 6); ph = (f / 4) * TAU; }
  if (anim === 'windup') { expand = 1.5 + f * 1.4; flare = 1; rotA = f * 0.3; }
  if (anim === 'attack') { expand = [4, 2, 1][f]; flare = 2; rotA = f * 0.4; }
  if (anim === 'hurt') { expand = -1; }
  if (anim === 'death') collapse = Math.min(1, f / 4);
  const prims = [];
  // patas cortas
  for (const a of [0.9, -0.9, Math.PI]) {
    const sw = anim === 'move' ? sin(ph + a) * 1.5 : 0;
    prims.push(P.cap({ x0: cos(a) * 5, y0: sin(a) * 5, z0: 6, x1: cos(a) * 11 + sw, y1: sin(a) * 11, z1: 0.8, r0: 2, r1: 1.4, ramp: C.obsidian, group: 'leg' + a }));
  }
  // cuerpo hexagonal
  const hex = Array.from({ length: 6 }, (_, i) => [cos(i * TAU / 6 + 0.52) * 10.5, sin(i * TAU / 6 + 0.52) * 10.5]);
  prims.push(P.plate({ pts: hex, z: 6 - collapse * 5, h: 7 * (1 - collapse * 0.5), bevel: 2, ramp: C.obsidian, group: 'body', spec: true }));
  // placas externas orbitales
  for (let i = 0; i < 4; i++) {
    const a = rotA + i * (TAU / 4) + Math.PI / 4;
    const r = 13 + expand + collapse * 6;
    const cx = cos(a) * r, cy = sin(a) * r;
    const pa = a + Math.PI / 2;
    const pts = [[-4, -1.6], [4, -1.6], [3, 1.6], [-3, 1.6]].map(([x, y]) => [cx + x * cos(pa) - y * sin(pa), cy + x * sin(pa) + y * cos(pa)]);
    prims.push(P.plate({ pts, z: (12 - collapse * 11), h: 2.4, bevel: 0.9, ramp: elite ? C.bone : C.plates, group: 'op' + i, spec: true }));
    prims.push(P.ell({ x: cos(a) * (r - 2.2), y: sin(a) * (r - 2.2), z: 14.6 - collapse * 12, rx: 0.7, emit: glow, emitIdx: collapse > 0.5 ? 0 : 2 }));
  }
  // núcleo dorsal y cráneo astado
  const dz = -collapse * 6;
  prims.push(
    P.ell({ x: -4.6, y: 0, z: 12 + dz, rx: 2.8 + flare * 0.7, rz: 2.6, emit: glow, emitIdx: collapse > 0.8 ? 0 : undefined }),
    ...[1, -1].map((s) => P.plate({ pts: [[-4, 4], [4, 4.6], [6, 8], [1, 11.4], [-5, 9.6]].map(([x, y]) => [x, s * y]), z: 11 + dz, h: 3, bevel: 1.6, ramp: C.plates, group: 'sh' + s, spec: true })),
    P.ell({ x: 5, y: 0, z: 13 + dz, rx: 5, ry: 4.2, rz: 4.2, ramp: C.bone, group: 'skull' }),
    P.ell({ x: 9, y: 0, z: 12.4 + dz, rx: 2.4, ry: 2.4, rz: 2.6, ramp: C.bone, bias: -1, group: 'jaw' }),
    ...teeth(10.6, 1.8, 13.6 + dz, 4, 1.6),
    ...horns(3.4, 3.4, 16 + dz, 6.4, 1.8, { fwd: 0.9, out: 0.8, ramp: C.jailIron }),
    ...[1, -1].map((s) => P.ell({ x: 7.2, y: s * 1.9, z: 16.4 + dz, rx: 1.1, emit: glow, emitIdx: collapse > 0.6 ? 0 : flare > 1 ? 3 : 2 })),
  );
  return prims;
}


/* ================= ESPECTRO (dimensional) ================= */
const SPECTRAL = ['#060e14', '#0c1c28', '#16303e', '#24485a', '#386678', '#5a8c9c'];
const ICE = ['#1a2a38', '#2e4a60', '#4a7090', '#7aa8c8', '#b8d8ec', '#e8f6ff'];
function espectro(anim, f, elite) {
  const eye = elite ? C.eGold : C.eCyan;
  let bob = 0, flutter = 0, armR = 0, armL = 0, lean = 0, fade = 0;
  if (anim === 'idle') bob = f * 0.8;
  if (anim === 'move') { flutter = Math.sin((f / 4) * TAU) * 1.6; bob = (f % 2) * 0.6; lean = 1; }
  if (anim === 'windup') { armR = -4 - f * 2; armL = -4 - f * 2; lean = -1; }
  if (anim === 'attack') { armR = [7, 9, 4][f]; armL = [5, 9, 3][f]; lean = [2, 3, 1][f]; }
  if (anim === 'hurt') { lean = -2.5; armR = armL = -2; }
  if (anim === 'death') fade = Math.min(1, f / 5);
  const zk = 1 - fade * 0.7, z = 8 + bob;
  const prims = [
    // sudario desgarrado que ondea hacia atrás
    P.plate({ pts: [[2, -6], [-6, -7 + flutter], [-13, -4 - flutter], [-11, 0], [-14, 4 + flutter], [-6, 7 - flutter], [2, 6]], z: (z - 3) * zk, h: 2.5, bevel: 1, ramp: SPECTRAL, group: 'shroud' }),
    P.ell({ x: lean * 0.5, y: 0, z: (z - 2) * zk, rx: 6, ry: 6.4, rz: 5 * zk, ramp: SPECTRAL, bias: 1, group: 'body' }),
    // capucha
    P.ell({ x: 4 + lean, y: 0, z: (z + 1) * zk, rx: 4.2, ry: 4.2, rz: 3.4, ramp: SPECTRAL, bias: 1, group: 'hood' }),
    P.ell({ x: 6.6 + lean, y: 0, z: (z + 2) * zk, rx: 3.2, ry: 2.7, rz: 2.8, ramp: ICE, group: 'skull' }),
    ...teeth(9 + lean, 1.4, (z + 3.2) * zk, 3, 1.4),
    ...horns(4 + lean, 3, (z + 4) * zk, 4, 1.1, { ramp: ICE, fwd: -1, out: 0.5 }),
    P.ell({ x: 7.4 + lean, y: -1.4, z: (z + 4.6) * zk, rx: 0.9, emit: eye, emitIdx: fade > 0.6 ? 0 : 3 }),
    P.ell({ x: 7.4 + lean, y: 1.4, z: (z + 4.6) * zk, rx: 0.9, emit: eye, emitIdx: fade > 0.6 ? 0 : 3 }),
    P.ell({ x: -2, y: 0, z: (z + 2.5) * zk, rx: 1.6, emit: eye, emitIdx: fade > 0.6 ? 0 : 1 }),
  ];
  // brazos-guadaña de hielo
  for (const [s, ex] of [[1, armR], [-1, armL]]) {
    prims.push(
      P.cap({ x0: 2, y0: s * 5, z0: z * zk, x1: 7 + ex, y1: s * 8.5, z1: (z - 1) * zk, r0: 1.4, r1: 1, ramp: SPECTRAL, group: 'arm' + s }),
      P.cap({ x0: 7 + ex, y0: s * 8.5, z0: (z - 1) * zk, x1: 12 + ex, y1: s * 4.5, z1: (z - 2) * zk, r0: 1.1, r1: 0.2, ramp: ICE, group: 'blade' + s, spec: true }),
    );
  }
  if (elite) prims.push(P.box({ x: 0, y: 0, hx: 3, hy: 0.5, z: (z + 3) * zk, h: 0.4, emit: C.eGold, emitIdx: 2 }));
  return fade > 0 ? xform(prims, { s: 1 - fade * 0.45 }) : prims;
}

/* ================= ARTILLERO (artillería) ================= */
const SLAG = ['#180a06', '#34160a', '#5a2810', '#84401a', '#ac602c', '#d48a4a'];
function artillero(anim, f, elite) {
  let ph = 0, crouch = 0, recoil = 0, heat = 1, collapse = 0, tubeUp = 0;
  if (anim === 'idle') crouch = f * 0.4;
  if (anim === 'move') ph = (f / 4) * TAU;
  if (anim === 'windup') { crouch = 1 + f; heat = 2; tubeUp = 1 + f; }
  if (anim === 'attack') { recoil = [-2.5, -1][f]; heat = 3; tubeUp = 2; }
  if (anim === 'hurt') recoil = -2;
  if (anim === 'death') collapse = Math.min(1, f / 4);
  const zk = 1 - collapse * 0.6;
  const glow = heat >= 3 ? C.eYellow : elite ? C.eGold : C.eOrange;
  const prims = [];
  // seis patas cortas
  for (const [x, s, o] of [[5, 1, 0], [5, -1, 1], [0, 1, 1], [0, -1, 0], [-5, 1, 0], [-5, -1, 1]]) {
    const sw = anim === 'move' ? Math.sin(ph + o * Math.PI) * 2 : 0;
    prims.push(P.cap({ x0: x * 0.8, y0: s * 7, z0: 5 * zk, x1: x + sw, y1: s * 13 * (1 - collapse * 0.2), z1: 0.8, r0: 1.6, r1: 1, ramp: C.chitin, group: 'leg' + x + s }));
  }
  prims.push(
    // caparazón ancho
    P.ell({ x: recoil, y: 0, z: 2 * zk - crouch * 0.5, rx: 11.5, ry: 12, rz: 8 * zk, ramp: SLAG, group: 'shell' }),
    P.plate({ pts: [[-8, -9], [3, -10], [8, -5], [8, 5], [3, 10], [-8, 9], [-11, 0]].map(([x, y]) => [x + recoil, y]), z: 7.5 * zk - crouch * 0.5, h: 2.5, bevel: 1.8, ramp: C.jailIron, group: 'plates', spec: true }),
    ...[1, -1].flatMap((s) => [-7, -1, 5].map((x, i) => P.cap({ x0: x + recoil, y0: s * 8, z0: 9 * zk, x1: x - 1 + recoil, y1: s * 12.5, z1: 11 * zk, r0: 1.5, r1: 0.3, ramp: C.bone, group: 'ms' + s + i }))),
    // mortero dorsal con interior incandescente
    P.cyl({ x: -2 + recoil - tubeUp * 0.3, y: 0, r: 4.6, z: 10 * zk, h: 4 + tubeUp, bevel: 1.2, ramp: C.gunmetal, group: 'tube' }),
    P.cyl({ x: -2 + recoil - tubeUp * 0.3, y: 0, r: 2.8, z: 14.2 * zk + tubeUp, h: 0.5, bevel: 0, emit: glow, emitIdx: collapse > 0.7 ? 0 : heat >= 2 ? 3 : 2 }),
    // cabeza y pinzas
    P.ell({ x: 10.6 + recoil, y: 0, z: 5 * zk, rx: 4, ry: 4.4, rz: 3.4, ramp: C.flesh, group: 'head' }),
    ...teeth(13.6 + recoil, 2.6, 6 * zk, 5, 1.8, 0.6),
    P.ell({ x: 11.6 + recoil, y: -2.1, z: 8.2 * zk, rx: 0.9, emit: C.eRed, emitIdx: 2 }),
    P.ell({ x: 11.6 + recoil, y: 2.1, z: 8.2 * zk, rx: 0.9, emit: C.eRed, emitIdx: 2 }),
    P.cap({ x0: 11 + recoil, y0: -3.4, z0: 2, x1: 15 + recoil, y1: -2, z1: 2, r0: 1.3, r1: 0.4, ramp: C.bone, group: 'p1' }),
    P.cap({ x0: 11 + recoil, y0: 3.4, z0: 2, x1: 15 + recoil, y1: 2, z1: 2, r0: 1.3, r1: 0.4, ramp: C.bone, group: 'p2' }),
  );
  if (elite) prims.push(P.box({ x: 3 + recoil, y: 0, hx: 1, hy: 9, z: 10 * zk, h: 0.5, emit: C.eGold, emitIdx: 2 }));
  return prims;
}

/* ================= PARÁSITO (enjambre) ================= */
function parasito(anim, f, elite) {
  let ph = 0, lunge = 0, collapse = 0;
  if (anim === 'move') ph = (f / 4) * TAU;
  if (anim === 'windup') lunge = -1 - f;
  if (anim === 'attack') lunge = [3, 1][f];
  if (anim === 'hurt') lunge = -1.5;
  if (anim === 'death') collapse = Math.min(1, f / 3);
  const zk = 1 - collapse * 0.6;
  const prims = [];
  for (const [x, s, o] of [[2, 1, 0], [2, -1, 1], [0, 1, 1], [0, -1, 0], [-2, 1, 0], [-2, -1, 1]]) {
    const sw = anim === 'move' ? Math.sin(ph + o * Math.PI) * 1.6 : 0;
    const curl = collapse * 3;
    prims.push(P.cap({ x0: x, y0: s * 2.5, z0: 3 * zk, x1: x * 1.6 + sw, y1: s * (7 - curl), z1: 0.5, r0: 0.7, r1: 0.4, ramp: C.chitin, bias: 1, group: 'l' + x + s }));
  }
  prims.push(
    P.ell({ x: lunge * 0.5, y: 0, z: 1 * zk, rx: 5.2, ry: 4.4, rz: 3.6 * zk, ramp: C.flesh, group: 'body' }),
    P.ell({ x: -1 + lunge * 0.5, y: 0, z: 3.5 * zk, rx: 1.6, emit: elite ? C.eGold : C.eRed, emitIdx: collapse > 0.6 ? 0 : 2 }),
    P.cap({ x0: -3, y0: -2, z0: 3.6 * zk, x1: 1, y1: -2.2, z1: 3.6 * zk, r0: 0.6, ramp: C.bone, group: 'r1' }),
    P.cap({ x0: -3, y0: 2, z0: 3.6 * zk, x1: 1, y1: 2.2, z1: 3.6 * zk, r0: 0.6, ramp: C.bone, group: 'r2' }),
    P.ell({ x: 4.6 + lunge, y: 0, z: 2.4 * zk, rx: 2.6, ry: 2.3, rz: 2.2, ramp: C.bone, group: 'head' }),
    ...[1, -1].map((s) => P.ell({ x: 5.2 + lunge, y: s * 1.1, z: 4.2 * zk, rx: 0.65, emit: C.eRed, emitIdx: collapse > 0.6 ? 0 : 2 })),
    P.cap({ x0: 6.5 + lunge, y0: -1, z0: 1.5, x1: 8.5 + lunge, y1: -0.3, z1: 1.5, r0: 0.5, r1: 0.2, ramp: C.bone, group: 'm1' }),
    P.cap({ x0: 6.5 + lunge, y0: 1, z0: 1.5, x1: 8.5 + lunge, y1: 0.3, z1: 1.5, r0: 0.5, r1: 0.2, ramp: C.bone, group: 'm2' }),
  );
  return prims;
}

/* ================= BALUARTE (escudo frontal) ================= */
function baluarte(anim, f, elite) {
  let ph = 0, push = 0, aside = 0, lean = 0, collapse = 0;
  if (anim === 'idle') lean = f * 0.4;
  if (anim === 'move') { ph = (f / 4) * TAU; lean = 0.6; }
  if (anim === 'windup') { push = -4 - f; aside = 0.35; lean = -1.5; }
  if (anim === 'attack') { push = [6, 3][f]; lean = [3, 2][f]; }
  if (anim === 'hurt') { aside = 1; lean = -1; }
  if (anim === 'death') collapse = Math.min(1, f / 4);
  const zk = 1 - collapse * 0.7;
  const cloth = ['#0b0d10', '#161a20', '#242a32', '#363e48', '#4e5862', '#707a84'];
  // el escudo cubre el frente; al abrir la guardia se va hacia un lado
  const yaw = aside * 1.25 + collapse * 0.5, sx = 11 + push - aside * 5 + collapse * 4, sy = aside * 11 + collapse * 5;
  const at = (x, y) => [sx + x * cos(yaw) - y * sin(yaw), sy + x * sin(yaw) + y * cos(yaw)];
  const sh = 15 * (1 - collapse * 0.75);
  const pane = (y, dx, w, a) => { const [px, py] = at(dx, y); return P.box({ x: px, y: py, hx: 2.4, hy: w, yaw: yaw + a, z: 1, h: sh, bevel: 0.8, ramp: elite ? C.copper : C.steel, spec: true, group: 'shield' }); };
  const prims = [
    ...[1, -1].map((s) => P.cap({ x0: -2, y0: s * 3.4, z0: 6 * zk, x1: -3 + s * sin(ph) * 3.6, y1: s * (4.6 + collapse * 3), z1: 1.2, r0: 2.7, r1: 2.2, ramp: C.rubber, bias: 1, group: 'leg' + s })),
    P.ell({ x: -2 + lean, y: 0, z: 5 * zk, rx: 6, ry: 7.6, rz: 6 * zk, ramp: cloth, group: 'torso' }),
    // chaleco con franja reflectante
    P.box({ x: -3 + lean, y: 0, hx: 3.6, hy: 5.4, z: 9 * zk, h: 2.2, bevel: 1.4, ramp: C.gunmetal, group: 'vest' }),
    P.box({ x: -4.4 + lean, y: 0, hx: 0.8, hy: 4.6, z: 11.4 * zk, h: 0.5, bevel: 0, ramp: C.yellow, bias: 1, group: 'vest' }),
    ...[1, -1].map((s) => P.ell({ x: -0.6 + lean, y: s * 7.6, z: 8 * zk, rx: 3.4, ry: 3, rz: 3, ramp: C.gunmetal, spec: true, group: 'pad' + s })),
    // brazos: uno sujeta el escudo, el otro acaba en garra
    P.cap({ x0: 1 + lean, y0: 7, z0: 7 * zk, x1: at(-2, 3)[0], y1: at(-2, 3)[1], z1: 7 * zk, r0: 2.3, r1: 1.8, ramp: cloth, group: 'armL' }),
    P.cap({ x0: 1 + lean, y0: -7, z0: 7 * zk, x1: 7 + push * 0.5, y1: -8.4 - collapse * 3, z1: 5 * zk, r0: 2.4, r1: 2, ramp: C.flesh, group: 'armR' }),
    ...[-1.6, 0, 1.6].map((o, i) => P.cap({ x0: 8 + push * 0.5, y0: -8.4 + o - collapse * 3, z0: 5 * zk, x1: 11 + push * 0.5, y1: -7.8 + o - collapse * 3, z1: 4 * zk, r0: 0.8, r1: 0.25, ramp: C.bone, group: 'cl' + i })),
    // casco partido por los cuernos
    P.ell({ x: 1.6 + lean, y: 0, z: 13 * zk, rx: 4.4, ry: 4, rz: 3.8, ramp: C.gunmetal, spec: true, group: 'helmet' }),
    P.box({ x: 4.6 + lean, y: 0, hx: 1.3, hy: 2.8, z: 14 * zk, h: 1.2, bevel: 0.4, emit: elite ? C.eGold : C.eRed, emitIdx: collapse > 0.6 ? 0 : 2 }),
    ...horns(1 + lean, 3.4, 14 * zk, 4, 1.2, { out: 0.7, fwd: 0.7 }),
    // escudo en tres paños con franja de peligro y mirilla
    pane(0, 0, 7, 0), pane(9.6, -1.9, 4, 0.45), pane(-9.6, -1.9, 4, -0.45),
  ];
  for (const y of [-4.6, -1.6, 1.4, 4.4]) { const [px, py] = at(0, y); prims.push(P.box({ x: px, y: py, hx: 1.2, hy: 0.8, yaw, z: 1 + sh, h: 0.4, bevel: 0, ramp: C.yellow, bias: 1, group: 'stripe' })); }
  const [vx, vy] = at(2.5, 0);
  prims.push(P.box({ x: vx, y: vy, hx: 0.5, hy: 3, yaw, z: sh * 0.55, h: 2.4, bevel: 0, ramp: C.carbon, group: 'slit' }));
  return prims;
}

/* ================= REPETIDOR (levanta a los caídos) ================= */
function repetidor(anim, f, elite) {
  const glow = elite ? C.eGold : C.eMagenta;
  let ph = 0, bow = 0, pulse = 1, wave = 0, collapse = 0, arms = 0;
  if (anim === 'idle') bow = f * 0.6;
  if (anim === 'move') ph = (f / 4) * TAU;
  if (anim === 'windup') { arms = 1 + f; pulse = 2 + (f > 0 ? 1 : 0); wave = f + 1; bow = -1; }
  if (anim === 'attack') { arms = 3 - f; pulse = 3; wave = 4 + f * 2; }
  if (anim === 'hurt') { bow = 2; pulse = 0; }
  if (anim === 'death') { collapse = Math.min(1, f / 4); pulse = 0; }
  const zk = 1 - collapse * 0.7, k = collapse;
  const robe = ['#120812', '#221022', '#381c36', '#54304e', '#744a6a', '#9a7090'];
  const prims = [
    // jirones que arrastra
    ...[-0.75, -0.25, 0.25, 0.75].map((a, i) => P.cap({ x0: -4, y0: a * 6, z0: 4 * zk, x1: -11 - (i % 2) * 2 + sin(ph + i * 1.7) * 1.4, y1: a * 11, z1: 0.6, r0: 2.6, r1: 0.8, ramp: robe, bias: -1, group: 'rag' + i })),
    P.ell({ x: -1.5 + bow * 0.3, y: 0, z: 4 * zk, rx: 7, ry: 6.6, rz: 7 * zk, ramp: robe, group: 'body' }),
    ...[1, -1].map((s) => P.ell({ x: 0, y: s * 5.8, z: 8 * zk, rx: 3.2, ry: 2.8, rz: 2.8, ramp: robe, bias: 1, group: 'sh' + s })),
    // brazos huesudos que se abren al llamar
    ...[1, -1].flatMap((s) => [
      P.cap({ x0: 1, y0: s * 6.4, z0: 8 * zk, x1: 5 - arms * 0.6, y1: s * (8.6 + arms * 1.6 + k * 3), z1: 7 * zk, r0: 1.7, r1: 1.3, ramp: C.fleshPale, group: 'ua' + s }),
      P.cap({ x0: 5 - arms * 0.6, y0: s * (8.6 + arms * 1.6 + k * 3), z0: 7 * zk, x1: 10, y1: s * (6 + arms * 2.4 + k * 3), z1: 6 * zk, r0: 1.2, r1: 0.7, ramp: C.fleshPale, group: 'fa' + s }),
      P.ell({ x: 10.6, y: s * (6 + arms * 2.4 + k * 3), z: 6 * zk, rx: 1.2, emit: glow, emitIdx: k > 0.4 ? 0 : arms ? 3 : 1 }),
    ]),
    // cráneo inclinado con altavoz por boca
    P.ell({ x: 6 + bow, y: 0, z: 9 * zk, rx: 4, ry: 3.4, rz: 3.4, ramp: C.bone, group: 'skull' }),
    P.cyl({ x: 9 + bow, y: 0, r: 2, z: 9 * zk, h: 1.6, bevel: 0.5, ramp: C.carbon, group: 'mouth' }),
    ...[1, -1].map((s) => P.ell({ x: 7 + bow, y: s * 1.9, z: 12 * zk, rx: 0.9, emit: glow, emitIdx: k > 0.6 ? 0 : 2 })),
    // plato de antena clavado en la espalda
    P.cyl({ x: -4 - k * 4, y: k * 5, r: 7, z: 12 * zk, h: 1.6, bevel: 1, ramp: C.steel, spec: true, group: 'dish' }),
    P.cyl({ x: -4 - k * 4, y: k * 5, r: 5.2, z: 13.4 * zk, h: 0.6, bevel: 0.4, ramp: C.gunmetal, group: 'dish2' }),
    P.ell({ x: -4 - k * 4, y: k * 5, z: 17.5 * zk, rx: 1.9 + pulse * 0.5, rz: 1.6, emit: glow, emitIdx: k > 0.4 ? 0 : Math.min(3, 1 + pulse) }),
  ];
  // varillas de la antena
  for (let i = 0; i < 2; i++) {
    const x = -4 - k * 4, y = k * 5;
    prims.push(P.cap({ x0: x - 4 + i * 8, y0: y - 9 + i * 3, z0: 17 * zk, x1: x - 4 + i * 8, y1: y + 9 - i * 3, z1: 17 * zk, r0: 0.55, ramp: C.steel, bias: 2, group: 'rod' + i }));
  }
  prims.push(P.cap({ x0: -9 - k * 4, y0: k * 5, z0: 17 * zk, x1: 1 - k * 4, y1: k * 5, z1: 17 * zk, r0: 0.6, ramp: C.steel, bias: 2, group: 'mast' }));
  // pulso que emite al llamar a los caídos
  if (wave) for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU + wave; prims.push(P.ell({ x: -4 + cos(a) * (9 + wave), y: sin(a) * (9 + wave), z: 15, rx: 0.8, emit: glow, emitIdx: 2 })); }
  return prims;
}

const ENEMY_MODELS = {
  crawler: { fn: errante, size: 38, scale: 1, anims: { idle: 2, move: 4, windup: 2, attack: 3, hurt: 1, death: 6 }, fps: { idle: 3, move: 9, windup: 8, attack: 14, hurt: 1, death: 14 } },
  stalker: { fn: acechador, size: 36, scale: 1, anims: { idle: 2, move: 6, windup: 2, attack: 2, hurt: 1, death: 6 }, fps: { idle: 3, move: 16, windup: 10, attack: 14, hurt: 1, death: 14 } },
  brute: { fn: coloso, size: 60, scale: 1, anims: { idle: 2, move: 4, windup: 3, attack: 3, hurt: 1, death: 6 }, fps: { idle: 2, move: 6, windup: 5, attack: 12, hurt: 1, death: 10 } },
  spitter: { fn: tejedor, size: 36, scale: 1.15, anims: { idle: 2, move: 4, windup: 3, attack: 2, hurt: 1, death: 6 }, fps: { idle: 3, move: 8, windup: 8, attack: 10, hurt: 1, death: 12 } },
  bloater: { fn: incinerador, size: 38, scale: 1, anims: { idle: 2, move: 4, windup: 4, attack: 1, hurt: 1, death: 4 }, fps: { idle: 3, move: 8, windup: 10, attack: 1, hurt: 1, death: 14 } },
  warlock: { fn: guardian, size: 46, scale: 1, anims: { idle: 2, move: 4, windup: 3, attack: 3, hurt: 1, death: 6 }, fps: { idle: 3, move: 6, windup: 6, attack: 10, hurt: 1, death: 10 } },
  phantom: { fn: espectro, size: 36, scale: 1, anims: { idle: 2, move: 4, windup: 2, attack: 3, hurt: 1, death: 6 }, fps: { idle: 3, move: 8, windup: 8, attack: 14, hurt: 1, death: 12 } },
  mortar: { fn: artillero, size: 42, scale: 1, anims: { idle: 2, move: 4, windup: 3, attack: 2, hurt: 1, death: 6 }, fps: { idle: 2, move: 7, windup: 5, attack: 10, hurt: 1, death: 10 } },
  swarm: { fn: parasito, size: 22, scale: 1, anims: { idle: 2, move: 4, windup: 2, attack: 2, hurt: 1, death: 4 }, fps: { idle: 4, move: 16, windup: 10, attack: 14, hurt: 1, death: 14 } },
  riot: { fn: baluarte, size: 46, scale: 1, anims: { idle: 2, move: 4, windup: 2, attack: 2, hurt: 1, death: 6 }, fps: { idle: 2, move: 8, windup: 6, attack: 12, hurt: 1, death: 11 } },
  relay: { fn: repetidor, size: 46, scale: 1, anims: { idle: 2, move: 4, windup: 3, attack: 2, hurt: 1, death: 6 }, fps: { idle: 2, move: 7, windup: 5, attack: 10, hurt: 1, death: 11 } },
};

module.exports = { ENEMY_MODELS, horns, teeth, spikes };
