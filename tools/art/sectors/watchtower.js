'use strict';
/* SECTOR 1 · Atalaya: hormigón militar, sacos terreros y pantallas ámbar. Jefe: El Centinela. */
const { P, render, xform } = require('../../lib/model');
const C = require('../palette');
const { RAMPS: R, LAMP, slab, rock, beam, lamp, bolts4, quad } = require('../surfaces');
const { solid, corners, stencilText } = require('../tiles');

const TAU = Math.PI * 2, { sin, cos } = Math;
R.olive = ['#0c0d07', '#17180d', '#242615', '#34371f', '#484c2c', '#60653c', '#7e8452', '#a4a972'];
R.dirt = ['#0f0c08', '#1b150e', '#292016', '#392d1f', '#4c3d2b', '#62503a', '#7d684d', '#9c8465'];

const floors = {
  bunker_a: () => bolts4(slab('olive', 2.5, { grime: 1.6 })).render(),
  bunker_b: () => { const s = slab('olive', 2.4, { cells: quad, vary: 0.9, grime: 1.6 }); s.groove(15, 0, 2, 32, 1.4); return s.render(); },
  bunker_c: () => { const s = slab('olive', 2.3, { grime: 1.8 }); s.block(5, 5, 22, 22, -1.6, 1, { ramp: R.metal, base: 2 }); for (let y = 8; y < 25; y += 5) s.block(8, y, 16, 2, 2, 0, { ramp: R.metal, base: 3 }); return s.render(); },
  bunker_grate: () => {
    const s = slab('metal', 2.3); s.block(3, 3, 26, 26, -3, 1, { base: 0.4 });
    s.each(4, 4, 24, 24, (i) => { if (s.r() < 0.3) s.E[i] = ['#3a2a06', '#6e5210', '#a8821a'][Math.floor(s.r() * 2.4)]; });
    for (let y = 5; y < 28; y += 5) s.block(3, y, 26, 2, 3.4, 0, { ramp: R.olive, base: 3.4 });
    return s.render();
  },
  yard_a: () => rock('dirt', 2.5, 3).render(),
  yard_b: () => { const s = rock('dirt', 2.3, 3); for (let k = 0; k < 6; k++) s.disc(4 + s.r() * 24, 4 + s.r() * 24, 1 + s.r() * 1.8, 2, { ramp: R.stone, base: 3.6 }); return s.crack(3, 10 + s.r() * 12, 24, { angle: 0.4 }).render(); },
};

const walls = {
  bunker: { top: ['olive', 1.6], rim: 'olive', face(s, v) {
    s.block(0, 0, 32, 9, 2.2, 1); s.block(0, 9, 16, 12, 2.2, 1, { tone: -0.3 }); s.block(16, 9, 16, 12, 2.2, 1, { tone: 0.2 });
    for (const x of [3, 13, 19, 28]) s.disc(x + 0.5, 4.5, 1.4, -2, { base: 1.4 });
    s.drips(4, 9, 9, R.rust, 2.6);
    if (v === 1) beam(s, 'olive', 5);
    if (v === 2) { // aspillera con luz ámbar
      s.block(3, 3, 26, 8, 1.4, 1, { ramp: R.metal, base: 3 }); s.block(6, 5, 20, 4, -4, 0, { base: 0.4 });
      for (let x = 7; x < 25; x++) if (x % 5) s.px(x, 7, LAMP.warm[x % 3 ? 1 : 2]);
      s.block(4, 13, 24, 5, 0.6, 0, { ramp: R.hazard, base: 3.6 }); s.each(4, 13, 24, 5, (i, x, y) => { if ((x + y) % 8 < 4) { s.M[i] = R.metal; s.B[i] = 1; } });
    }
    if (v === 3) lamp(s, LAMP.warm);
  }, mat: ['olive', 4.3] },
};

/** Fila de sacos terreros vista desde arriba. */
const sandbags = (w, h) => () => {
  const long = Math.max(w, h), across = w > h, prims = [];
  const bag = (u, v, z, i) => P.ell({ x: across ? u : v, y: across ? v : u, z, rx: across ? 8.4 : 5.6, ry: across ? 5.6 : 8.4, rz: 5, ramp: C.hide, bias: i % 3 === 0 ? 0 : -1, group: 'b' + i + z });
  for (let i = 0; i < 4; i++) for (const v of [-8, 1, 10]) prims.push(bag(-long / 2 + 8.6 + i * ((long - 17) / 3), v, 0, i * 3 + v));
  for (let i = 0; i < 3; i++) for (const v of [-4, 6]) prims.push(bag(-long / 2 + 16 + i * ((long - 32) / 2), v - 1, 6, i * 5 + v));
  return render(prims, { w, h });
};
const props = {
  radar: () => render([
    P.box({ x: 0, y: 0, hx: 30, hy: 30, z: 0, h: 6, bevel: 2, ramp: C.military, group: 'base' }),
    ...[[-24, -24], [24, -24], [-24, 24], [24, 24]].map(([x, y], i) => P.cyl({ x, y, r: 3.4, z: 6, h: 4, bevel: 1, ramp: C.gunmetal, group: 'k' + i })),
    P.cyl({ x: 0, y: 0, r: 9, z: 6, h: 10, bevel: 1.4, ramp: C.gunmetal, group: 'mast' }),
    P.cyl({ x: 0, y: 0, r: 26, z: 16, h: 6, bevel: 3, ramp: C.steel, group: 'rim' }),
    P.ell({ x: 0, y: 0, z: 22, rx: 22, rz: 0.4, ramp: C.gunmetal, bias: -1, group: 'dish' }),
    ...[17, 11].map((r, i) => P.cyl({ x: 0, y: 0, r, z: 22.6 + i * 0.6, h: 0.4, bevel: 1.4, ramp: C.steel, bias: -1, group: 'in' + i })),
    ...[0, 1, 2].map((k) => P.cap({ x0: cos(k * TAU / 3 + 0.5) * 21, y0: sin(k * TAU / 3 + 0.5) * 21, z0: 25, x1: 0, y1: 0, z1: 34, r0: 1.3, r1: 1.1, ramp: C.armorLight, group: 'arm' + k })),
    P.ell({ x: 0, y: 0, z: 34, rx: 4, rz: 3, ramp: C.gunmetal, group: 'feed' }),
    P.ell({ x: 0, y: 0, z: 37, rx: 2, emit: C.eRed, emitIdx: 3 }),
  ], { w: 64, h: 64 }),
  ammo_pallet: () => render([
    P.box({ x: 0, y: 0, hx: 30, hy: 28, z: 0, h: 4, bevel: 1, ramp: C.brown, group: 'pal' }),
    ...[[-15, -14], [14, -14], [-15, 13]].map(([x, y], i) => [
      P.box({ x, y, hx: 13, hy: 12, z: 4, h: 12, bevel: 1.6, ramp: C.military, bias: i === 1 ? 1 : 0, group: 'box' + i }),
      P.box({ x, y, hx: 13.2, hy: 1.6, z: 16, h: 0.8, bevel: 0.3, ramp: C.yellow, bias: -1, group: 'st' + i }),
      ...[-8, 8].map((d) => P.box({ x: x + d, y: y + 10.6, hx: 2, hy: 1.6, z: 12, h: 5, bevel: 0.4, ramp: C.steel, group: 'l' + i + d })),
    ]).flat(),
    // caja abierta con obuses
    P.box({ x: 14, y: 13, hx: 13, hy: 12, z: 4, h: 9, bevel: 1.4, ramp: C.gunmetal, group: 'open' }),
    P.box({ x: 14, y: 13, hx: 10.6, hy: 9.6, z: 13, h: 0.3, bevel: 0, ramp: C.carbon, bias: -1, group: 'hole' }),
    ...[-6, 0, 6].flatMap((dx) => [-5, 3].map((dy) => P.ell({ x: 14 + dx, y: 13.6 + dy, z: 13, rx: 2.8, ry: 3.6, rz: 3.4, ramp: C.copper, group: 'sh' + dx + dy, spec: true }))),
  ], { w: 64, h: 64 }),
  sandbags_h: sandbags(64, 32), sandbags_v: sandbags(32, 64),
  stencil_s1: stencilText('SECTOR 1', '#d0a83a'),
  stencil_tower: stencilText('PUESTO DE MANDO', '#c8c08a', 1),
};

/* ================= EL CENTINELA: torreta andante con la cabina de Reyes ================= */
function sentinel(anim, f, rage) {
  const eye = rage ? C.eRed : C.eYellow, hull = rage ? C.rust : C.fabric, plate = rage ? C.jailIron : C.steel;
  let ph = 0, crouch = 0, recoil = 0, charge = 0, spin = f, tilt = 0, col = 0;
  if (anim === 'idle') crouch = [0, 0.5, 1, 0.5][f];
  if (anim === 'move') ph = (f / 4) * TAU;
  if (anim === 'windup') { crouch = 2 + f; charge = 1 + f; }
  if (anim === 'attack') { recoil = [4, 2][f]; charge = 1; }
  if (anim === 'hurt') { tilt = -3; crouch = 2; }
  if (anim === 'death') { col = Math.min(1, f / 6); spin = 0; }
  const zk = 1 - col * 0.6, zc = (z) => Math.max(0, z * zk - crouch), idx = col > 0.7 ? 0 : col > 0.35 ? 1 : undefined;
  const prims = [];
  // cuatro patas hidráulicas
  [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([sx, sy], i) => {
    const lift = anim === 'move' ? Math.max(0, sin(ph + (sx * sy > 0 ? 0 : Math.PI))) : 0, st = anim === 'move' ? cos(ph + (sx * sy > 0 ? 0 : Math.PI)) * 4 : 0;
    const kx = sx * 27 + st * 0.5 - 4, ky = sy * (30 + col * 4), fx = sx * 37 + st - 5, fy = sy * (41 + col * 3);
    prims.push(
      P.cap({ x0: sx * 13 - 4, y0: sy * 15, z0: zc(16), x1: kx, y1: ky, z1: zc(20 + lift * 3), r0: 6, r1: 5, ramp: hull, group: 'th' + i }),
      P.cyl({ x: kx, y: ky, r: 6, z: zc(20 + lift * 3), h: 4, bevel: 1.4, ramp: C.gunmetal, bias: 1, group: 'kn' + i, spec: true }),
      P.cap({ x0: kx, y0: ky, z0: zc(18 + lift * 3), x1: fx, y1: fy, z1: 4 + lift * 4, r0: 4.4, r1: 3.2, ramp: plate, group: 'sh' + i }),
      P.box({ x: fx, y: fy, hx: 6.4, hy: 5, z: lift * 4, h: 4, yaw: sx * sy * 0.6, bevel: 1.4, ramp: C.gunmetal, bias: 1, group: 'ft' + i }),
      ...[-0.5, 0.5].map((o, k) => P.cap({ x0: fx, y0: fy, z0: 3 + lift * 4, x1: fx + cos(Math.atan2(sy, sx) + o) * 8, y1: fy + sin(Math.atan2(sy, sx) + o) * 8, z1: 0.5 + lift * 4, r0: 2, r1: 0.6, ramp: C.steel, group: 'cl' + i + k })),
    );
  });
  // casco octogonal
  const oct = (r, sx = 1, x0 = 0) => Array.from({ length: 8 }, (_, k) => [x0 + cos(k * TAU / 8 + TAU / 16) * r * sx, sin(k * TAU / 8 + TAU / 16) * r]);
  prims.push(
    P.plate({ pts: oct(27, 1, -3 + tilt), z: zc(12), h: 12 * zk, bevel: 4, ramp: hull, group: 'hull', spec: true }),
    P.plate({ pts: oct(20, 1, -4 + tilt), z: zc(24), h: 5 * zk, bevel: 2.4, ramp: plate, group: 'deck', spec: true }),
    ...[1, -1].map((s) => P.box({ x: -4 + tilt, y: s * 21, hx: 12, hy: 1.2, z: zc(24.4), h: 0.6, bevel: 0, emit: C.eYellow, emitIdx: idx ?? 1 })),
  );
  // antena parabólica en la espalda
  prims.push(
    P.cyl({ x: -23 + tilt, y: 0, r: 13, z: zc(27), h: 4, bevel: 2, ramp: plate, group: 'dish' }),
    P.ell({ x: -23 + tilt, y: 0, z: zc(31), rx: 10.4, rz: 0.4, ramp: C.gunmetal, bias: -1, group: 'dishin' }),
    P.cyl({ x: -23 + tilt, y: 0, r: 5.6, z: zc(31.6), h: 0.4, bevel: 0, emit: eye, emitIdx: idx ?? (charge ? 2 : 1) }),
    P.cap({ x0: -23 + tilt, y0: 0, z0: zc(31), x1: -23 + tilt, y1: 0, z1: zc(39), r0: 1.8, r1: 2.2, ramp: C.steel, group: 'feed' }),
  );
  // cabina con el comandante dentro
  prims.push(
    P.box({ x: 0 + tilt, y: 0, hx: 9, hy: 9.5, z: zc(29), h: 4, bevel: 1.4, ramp: C.gunmetal, group: 'cab' }),
    P.box({ x: 0.6 + tilt, y: 0, hx: 6.6, hy: 7.2, z: zc(33), h: 0.4, bevel: 0, ramp: C.void, bias: -1, group: 'glass' }),
    P.ell({ x: -1 + tilt, y: 0, z: zc(33.4), rx: 3.4, ry: 5.4, rz: 2, ramp: C.fabric, bias: 1, group: 'torso' }),
    P.ell({ x: 1.4 + tilt, y: 0.8, z: zc(34.6), rx: 2.6, ry: 2.5, rz: 2, ramp: C.bone, group: 'skull' }),
    ...[-1, 1].map((s) => P.box({ x: 0 + tilt, y: s * 9, hx: 9, hy: 1, z: zc(33), h: 2, bevel: 0.4, ramp: plate, group: 'bar' + s })),
  );
  // foco principal: un gran ojo
  prims.push(
    P.cap({ x0: 10 + tilt, y0: 0, z0: zc(22), x1: 24 + tilt, y1: 0, z1: zc(23), r0: 10, r1: 9, ramp: C.gunmetal, bias: 1, group: 'eyeh', spec: true }),
    P.ell({ x: 26 + tilt, y: 0, z: zc(27), rx: 6, ry: 7.4, rz: 5, ramp: plate, group: 'eyer' }),
    P.ell({ x: 27.5 + tilt, y: 0, z: zc(30), rx: 4.4 + charge * 0.5, ry: 5.6 + charge * 0.5, rz: 3, emit: eye, emitIdx: idx }),
  );
  // brazo derecho: ametralladora rotatoria · izquierdo: lanzamisiles
  prims.push(
    P.box({ x: 6 + tilt, y: 27, hx: 12, hy: 6.4, z: zc(18), h: 11 * zk, bevel: 2, ramp: hull, group: 'gun', spec: true }),
    ...Array.from({ length: 5 }, (_, k) => { const a = k * TAU / 5 + spin * 0.7; return P.cap({ x0: 16 + tilt, y0: 27 + cos(a) * 3.4, z0: zc(24) + sin(a) * 3, x1: 37 - recoil + tilt, y1: 27 + cos(a) * 3, z1: zc(23) + sin(a) * 3, r0: 1.7, r1: 1.5, ramp: C.steel, group: 'bar' + k }); }),
    P.cyl({ x: 29 - recoil + tilt, y: 27, r: 5, z: zc(21), h: 4, bevel: 1.4, ramp: C.gunmetal, group: 'band' }),
    P.box({ x: 4 + tilt, y: -28, hx: 13, hy: 8.4, z: zc(18), h: 13 * zk, bevel: 2, ramp: hull, group: 'pod', spec: true }),
    ...[-4, 4].flatMap((y) => [-6, 1, 8].map((x) => P.cyl({ x: x + 4 + tilt, y: -28 + y, r: 2.7, z: zc(31), h: 0.6, bevel: 0, emit: rage ? C.eRed : C.eOrange, emitIdx: idx ?? (charge ? 2 : 1) }))),
  );
  if (anim === 'attack') prims.push(P.ell({ x: 41 + tilt, y: 27, z: zc(24), rx: 5 - f * 2, ry: 3.6, emit: C.eYellow }));
  // en la fase furiosa la carne asoma entre las placas
  if (rage) for (const [x, y, r] of [[-14, 14, 6], [-14, -14, 6], [9, 14, 5], [9, -14, 5]]) prims.push(P.ell({ x: x + tilt, y, z: zc(25), rx: r, rz: 6 * zk, ramp: C.flesh, bias: 1, group: 'fl' + x + y }));
  return xform(prims, { dx: 2, s: 0.88 });
}

module.exports = {
  floors, walls, props,
  liquids: { static: ['#121216', '#26262c', '#44444c', '#707078', '#a4a4ae', '#f0f0f6'] },
  bosses: { sentinel: { fn: sentinel, file: 'sentinel', size: 112, anims: { idle: 4, move: 4, windup: 2, attack: 2, hurt: 1, death: 8 }, fps: { idle: 4, move: 7, windup: 6, attack: 12, hurt: 1, death: 8 } } },
};
