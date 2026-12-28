'use strict';
/*
 * Props del Complejo Hellfall. Los suelos y muros están en surfaces.js.
 * Los sólidos con forma de caja se esculpen como los muros: tapa + cara frontal alta.
 */
const { Img, darken } = require('../lib/image');
const { Surface } = require('../lib/surface');
const { RAMPS: R, LAMP, idol } = require('./surfaces');
const { P, render } = require('../lib/model');
const C = require('./palette');
const { drawText, textWidth } = require('./font');


/* ---------------- props (modelados con volumen) ---------------- */
let seed = 5000;
/** Bloque macizo de w × h con una cara frontal de `face` px. top/front esculpen cada superficie. */
function solid(w, h, face, { ramp, base = 4, frontBase = base - 0.6, top, front }) {
  const im = new Img(w, h), W = w - 2, th = h - 2 - face;
  const t = new Surface(W, th, R[ramp], base, (seed += 31)), f = new Surface(W, face, R[ramp], frontBase, (seed += 31));
  t.grime(1.6, 4, 0.8); f.grime(1.6, 4, 0.8);
  t.block(0, 0, W, th, 2.6, 2); f.block(0, 0, W, face, 2, 1);
  top(t, W, th); front(f, W, face);
  f.tone(0, face - 4, W, 4, -1);
  im.blit(t.render({ relief: 0.6 }), 1, 1); im.blit(f.render({ relief: 0.6 }), 1, 1 + th);
  if (face) { im.rect(1, th, W, 1, R[ramp][7]); im.rect(1, 1 + th, W, 1, R[ramp][1]); }
  return im.outline(darken(R[ramp][0], 0.5));
}
const corners = (s, w, h, d = 3) => { for (const [x, y] of [[d, d], [w - d - 2, d], [d, h - d - 2], [w - d - 2, h - d - 2]]) s.bolt(x, y); };
/** Contenedor de chapa acanalada. */
function container(w, h, ramp, label) {
  return solid(w, h, 15, {
    ramp, base: 4,
    top: (s, W, H) => {
      if (w >= h) for (let x = 7; x < W - 6; x += 6) s.block(x, 3, 3, H - 6, 1.8, 1);
      else for (let y = 6; y < H - 5; y += 6) s.block(3, y, W - 6, 3, 1.8, 1);
      s.splash(W * 0.7, H * 0.4, 7, R.rust, 3).scratch(8, 6); corners(s, W, H, 2);
      if (label) { const tw = textWidth(label), x = Math.floor((W - tw) / 2), y = Math.floor(H / 2 - 5); s.block(x - 3, y - 2, tw + 6, 12, 1, 1, { ramp: R.hazard, base: 4.4 }); s.label = [x, y]; }
    },
    front: (s, W, H) => { for (let x = 4; x < W - 4; x += 6) s.block(x, 2, 3, H - 3, 1.8, 1); s.drips(W / 8, 1, 10, R.rust, 3); s.tone(0, 0, W, 2, 0.8); },
  });
}
const PROPS = {
  container_2x2: () => { const im = container(64, 64, 'green', 'HF-7'); drawText(im, 'HF-7', Math.floor((62 - textWidth('HF-7')) / 2) + 1, 19, '#1a1206'); return im; },
  container_2x1: () => container(64, 32, 'rust'),
  container_1x2: () => container(32, 64, 'tan'),
  crate: () => solid(32, 32, 12, {
    ramp: 'brown', base: 4.6,
    top: (t, W, H) => { t.block(3, 3, W - 6, H - 6, -2, 1); for (let k = 3; k < W - 4; k++) t.block(k, 3 + Math.floor((k - 3) * (H - 8) / (W - 7)), 3, 3, 0.9, 0); corners(t, W, H, 1); },
    front: (t, W, H) => { t.block(3, 2, W - 6, H - 4, -2, 1); t.block(13, 0, 4, H, 2, 1); },
  }),
  // columna de carga con el emblema astado
  pillar: () => solid(64, 64, 24, {
    ramp: 'stone', base: 4,
    top: (t, W, H) => { t.block(7, 6, W - 14, H - 12, -2, 2); t.block(13, 11, W - 26, H - 22, 2.4, 2, { ramp: R.metal, base: 4 }); corners(t, W, H, 2); t.crack(10, 6, 20, { angle: 0.7 }); },
    front: (t, W, H) => { t.block(0, 0, 10, H, 2.6, 2); t.block(W - 10, 0, 10, H, 2.6, 2); idol(t, 'stone', 5, LAMP.red, 31, 2); t.drips(8, 1, 14, R.blood, 3); },
  }),
  console_s: () => consoleProp(0), console_n: () => consoleProp(Math.PI), console_e: () => consoleProp(-Math.PI / 2), console_w: () => consoleProp(Math.PI / 2),
  generator_0: () => generator(2), generator_1: () => generator(3),
  terminal_0: () => terminal(1), terminal_1: () => terminal(3),
  spawn_vent: () => {
    const im = render([
      P.box({ x: 0, y: 0, hx: 19, hy: 19, z: 0, h: 2, bevel: 1, ramp: C.gunmetal, group: 'f' }),
      P.box({ x: 0, y: 0, hx: 15, hy: 15, z: 0, h: 2.2, bevel: 0, emit: C.eRed, emitIdx: 0, group: 'in' }),
      ...[-12, -6, 0, 6, 12].map((y, i) => P.box({ x: 0, y, hx: 15, hy: 1.2, z: 1, h: 2, bevel: 0.6, ramp: C.carbon, group: 'bar' + i })),
    ], { w: 40, h: 40 });
    return im;
  },
  pipe_h: () => render([
    P.cap({ x0: -17, y0: 0, x1: 17, y1: 0, z0: 4, r0: 4.6, ramp: C.steel, group: 'p', spec: true }),
    P.cap({ x0: -2, y0: 0, x1: 2, y1: 0, z0: 4, r0: 5.4, ramp: C.gunmetal, group: 'band' }),
  ], { w: 32, h: 14, outline: false }),
  pipe_v: () => render([
    P.cap({ x0: -17, y0: 0, x1: 17, y1: 0, z0: 4, r0: 4.6, ramp: C.steel, group: 'p', spec: true }),
    P.cap({ x0: -2, y0: 0, x1: 2, y1: 0, z0: 4, r0: 5.4, ramp: C.gunmetal, group: 'band' }),
  ], { w: 14, h: 32, angle: Math.PI / 2, outline: false }),
  valve: () => render([
    P.cyl({ x: 0, y: 0, r: 6, z: 4, h: 3, bevel: 1, ramp: C.gunmetal, group: 'f' }),
    P.cyl({ x: 0, y: 0, r: 4.6, z: 7, h: 1, bevel: 0.6, ramp: ['#3a0806', '#6a0e0a', '#a01a10', '#d03a1c', '#f0683a'], group: 'w' }),
    P.cyl({ x: 0, y: 0, r: 1.4, z: 8, h: 1, bevel: 0.4, ramp: C.steel, group: 'c' }),
  ], { w: 16, h: 16 }),
  door_face: () => solid(32, 32, 20, {
    ramp: 'metal', base: 4.6,
    top: (t, W, H) => { t.block(0, 0, W, 4, 0.6, 0, { ramp: R.hazard, base: 4 }); for (let x = 0; x < W; x += 6) t.block(x, 0, 3, 4, 0, 0, { ramp: R.metal, base: 1 }); },
    front: (t, W, H) => { t.block(5, 0, W - 10, H, 2, 2); t.block(9, 4, 12, 7, -2, 1, { base: 1 }); t.paint(11, 6, 8, 3, LAMP.green[1]); t.paint(12, 6, 6, 2, LAMP.green[2]); for (const x of [1, W - 3]) for (const y of [2, 9, 15]) t.bolt(x, y); },
  }),
  door_top: () => solid(32, 32, 0, {
    ramp: 'metal', base: 4.6, front: () => {},
    top: (t, W, H) => { t.block(5, 5, W - 10, H - 10, 1.4, 2); corners(t, W, H, 1); },
  }),
  debris_a: () => render([
    P.box({ x: -4, y: 2, hx: 5, hy: 2, z: 0, h: 1.5, yaw: 0.4, ramp: C.gunmetal, group: 'a' }),
    P.box({ x: 4, y: -3, hx: 3, hy: 2.4, z: 0, h: 1.2, yaw: -0.7, ramp: C.steel, group: 'b' }),
    P.cap({ x0: -6, y0: -5, x1: 2, y1: -1, z0: 1, r0: 0.8, ramp: C.rust, group: 'c' }),
    P.box({ x: 6, y: 5, hx: 2, hy: 1.4, z: 0, h: 1, yaw: 1.2, ramp: C.hazard, bias: -1, group: 'd' }),
  ], { w: 24, h: 20 }),
  debris_b: () => render([
    P.box({ x: 0, y: 0, hx: 7, hy: 3, z: 0, h: 1.5, yaw: -0.3, ramp: C.plates, group: 'a' }),
    P.cap({ x0: -8, y0: 4, x1: 7, y1: 6, z0: 1, r0: 0.9, ramp: C.carbon, group: 'b' }),
    P.cap({ x0: -5, y0: -6, x1: 4, y1: -4, z0: 0.8, r0: 0.6, ramp: ['#3a0e0a', '#6a1e14', '#8a2a1a'], group: 'c' }),
  ], { w: 24, h: 20 }),
  remains: () => render([
    P.ell({ x: 4, y: 1, z: 0, rx: 4, ry: 3.6, rz: 2.4, ramp: C.helmet, group: 'helm', spec: true }),
    P.box({ x: 6.6, y: 1, hx: 0.8, hy: 2.4, z: 1.6, h: 0.6, ramp: C.gunmetal, group: 'v' }),
    P.cap({ x0: -8, y0: -2, x1: -1, y1: -1, z0: 0.8, r0: 1, ramp: C.bone, group: 'b1' }),
    P.cap({ x0: -6, y0: 3, x1: 0, y1: 4.5, z0: 0.8, r0: 0.9, ramp: C.bone, group: 'b2' }),
    P.plate({ pts: [[-4, -6], [2, -6], [3, -3], [-3, -2]], z: 0, h: 1.2, bevel: 0.5, ramp: C.armor, bias: -1, group: 'p' }),
  ], { w: 24, h: 20 }),
  beacon_0: () => beacon(0), beacon_1: () => beacon(1), beacon_2: () => beacon(2), beacon_3: () => beacon(3),
  sign_warn: () => {
    const im = new Img(12, 11);
    for (let y = 0; y < 10; y++) for (let x = 0; x < 12; x++) if (Math.abs(x + 0.5 - 6) <= (y + 1) * 0.6) im.set(x, y, '#d8b02a');
    im.rect(5, 3, 2, 4, '#141416'); im.rect(5, 8, 2, 1, '#141416');
    return im.outline('#0a0806');
  },
  sign_bio: () => {
    const im = new Img(12, 12); im.rect(0, 0, 12, 12, '#1a2a12'); im.rect(1, 1, 10, 10, '#2e5a14');
    im.ring(6, 6, 4, 1.4, '#9ae02a'); im.disc(6, 6, 1.2, '#9ae02a');
    return im.outline('#06080a');
  },
  wall_screen: () => { const im = new Img(16, 10); im.rect(0, 0, 16, 10, '#2a2f38'); im.rect(1, 1, 14, 8, '#06120e'); im.rect(1, 1, 14, 1, '#3a414c'); return im; },
  stencil_s7: () => { const t = 'SECTOR 7'; const im = new Img(textWidth(t, 2) + 4, 18); drawText(im, t, 2, 2, '#a8821a', 2); return fade(im, 120); },
  stencil_lab: () => { const t = 'LAB-B'; const im = new Img(textWidth(t, 2) + 4, 18); drawText(im, t, 2, 2, '#6a8aa0', 2); return fade(im, 110); },
  stencil_ctrl: () => { const t = 'CONTROL'; const im = new Img(textWidth(t, 2) + 4, 18); drawText(im, t, 2, 2, '#3a9aa8', 2); return fade(im, 110); },
  stencil_bio: () => { const t = 'PELIGRO BIO'; const im = new Img(textWidth(t) + 4, 11); drawText(im, t, 2, 2, '#8ac02a'); return fade(im, 130); },
  stencil_pwr: () => { const t = 'ENERGIA'; const im = new Img(textWidth(t, 2) + 4, 18); drawText(im, t, 2, 2, '#c08a1a', 2); return fade(im, 120); },
  stencil_arrow: () => {
    const im = new Img(24, 14);
    im.rect(1, 5, 14, 4, '#a8821a');
    for (let i = 0; i < 7; i++) im.rect(14 + i, i, 1, 14 - i * 2, '#a8821a');
    return fade(im, 110);
  },
};
function fade(im, a) {
  // pintura desgastada: alfa reducido y huecos regulares
  for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) {
    const i = (y * im.w + x) * 4;
    if (!im.data[i + 3]) continue;
    im.data[i + 3] = ((x * 7 + y * 13) % 11 === 0) ? 0 : a;
  }
  return im;
}
function consoleProp(angle) {
  return render([
    P.box({ x: 0, y: 0, hx: 13, hy: 14, z: 0, h: 10, bevel: 1.4, ramp: C.gunmetal, group: 'desk' }),
    P.box({ x: -4, y: 0, hx: 4, hy: 12, z: 10, h: 6, bevel: 1, tilt: [0.5, 0], ramp: C.carbon, group: 'scr' }),
    P.box({ x: -3.6, y: 0, hx: 2.6, hy: 10.5, z: 12, h: 4.4, bevel: 0, emit: ['#05140e', '#0a2a1e', '#12503a', '#1aff9a'], emitIdx: 1 }),
    ...[-8, -3, 2, 7].map((y, i) => P.box({ x: 7, y, hx: 2.4, hy: 1.8, z: 10, h: 1, bevel: 0.4, ramp: C.steel, group: 'k' + i })),
    P.ell({ x: 7, y: 11, z: 10.6, rx: 0.8, emit: C.eRed, emitIdx: 2 }),
  ], { w: 32, h: 32, angle: angle + Math.PI });
}
function generator(k) {
  return render([
    P.box({ x: 0, y: 0, hx: 30, hy: 28, z: 0, h: 10, bevel: 2, ramp: C.military, group: 'b' }),
    P.box({ x: 0, y: -24, hx: 30, hy: 2, z: 10, h: 0.5, ramp: C.yellow, bevel: 0 }),
    P.box({ x: 0, y: 24, hx: 30, hy: 2, z: 10, h: 0.5, ramp: C.yellow, bevel: 0 }),
    P.cyl({ x: -14, y: 0, r: 9, z: 10, h: 10, bevel: 2, ramp: C.copper, group: 'c1' }),
    P.cyl({ x: 14, y: 0, r: 9, z: 10, h: 10, bevel: 2, ramp: C.copper, group: 'c2' }),
    P.cyl({ x: -14, y: 0, r: 3.4, z: 20, h: 1, bevel: 0, emit: C.eYellow, emitIdx: k }),
    P.cyl({ x: 14, y: 0, r: 3.4, z: 20, h: 1, bevel: 0, emit: C.eYellow, emitIdx: k }),
    P.box({ x: 0, y: 0, hx: 3, hy: 10, z: 10, h: 4, bevel: 0.8, ramp: C.gunmetal, group: 'bus' }),
    P.box({ x: 0, y: 0, hx: 1, hy: 8, z: 14, h: 0.6, emit: C.eYellow, emitIdx: k - 1 }),
  ], { w: 64, h: 64 });
}
function terminal(k) {
  return render([
    P.box({ x: 0, y: 0, hx: 28, hy: 28, z: 0, h: 6, bevel: 2, ramp: C.steel, group: 'base' }),
    P.box({ x: 0, y: 0, hx: 28.4, hy: 1.6, z: 6, h: 0.4, ramp: C.yellow, bevel: 0 }),
    P.box({ x: 0, y: 0, hx: 1.6, hy: 28.4, z: 6, h: 0.4, ramp: C.yellow, bevel: 0 }),
    P.cyl({ x: 0, y: 0, r: 12, z: 6, h: 12, bevel: 2, ramp: C.gunmetal, group: 'ped' }),
    P.box({ x: -2, y: 0, hx: 9, hy: 13, z: 18, h: 3, bevel: 1, tilt: [0.35, 0], ramp: C.carbon, group: 'frame' }),
    P.box({ x: -2, y: 0, hx: 7.4, hy: 11.4, z: 20, h: 1.6, bevel: 0, emit: ['#063a24', '#0c6a40', '#1ab070', '#7affc8'], emitIdx: k }),
    ...[[-22, -22], [22, -22], [-22, 22], [22, 22]].map(([x, y]) => P.ell({ x, y, z: 6, rx: 1.4, emit: C.eGreen, emitIdx: k })),
  ], { w: 64, h: 64 });
}
function beacon(f) {
  const im = render([
    P.cyl({ x: 0, y: 0, r: 5, z: 0, h: 3, bevel: 1, ramp: C.gunmetal, group: 'b' }),
    P.ell({ x: 0, y: 0, z: 3, rx: 3.6, rz: 3, emit: C.eRed, emitIdx: 1 }),
  ], { w: 14, h: 14 });
  const a = f * Math.PI / 2;
  for (let k = 1; k < 4; k++) im.set(7 + Math.round(Math.cos(a) * k), 7 + Math.round(Math.sin(a) * k), '#ffd0b0');
  return im;
}


// --- torreta del jugador: trípode fijo y cabeza que gira
PROPS.turret_base = () => render([
  ...[0.5, 2.6, 4.7].map((a, k) => P.cap({ x0: 0, y0: 0, x1: Math.cos(a) * 12, y1: Math.sin(a) * 12, z0: 3, z1: 0.5, r0: 1.7, ramp: C.gunmetal, group: 'leg' + k })),
  P.cyl({ x: 0, y: 0, r: 6, z: 2, h: 4, bevel: 1.4, ramp: C.steel, group: 'hub' }),
], { w: 36, h: 36 });
const turretHead = (shot) => {
  const k = shot ? -2 : 0;
  return [
    ...[-3, 3].map((y) => P.cap({ x0: 4 + k, y0: y, x1: 15 + k, y1: y, z0: 5, r0: 1.4, ramp: C.gunmetal, group: 'gun' + y, spec: true })),
    P.box({ x: -1 + k * 0.5, y: 0, hx: 7, hy: 5.6, z: 1, h: 7, bevel: 1.6, ramp: C.yellow, group: 'body' }),
    P.box({ x: -7 + k * 0.5, y: 0, hx: 2, hy: 4, z: 1, h: 6, bevel: 1, ramp: C.gunmetal, group: 'ammo' }),
    P.ell({ x: 3 + k * 0.5, y: 0, z: 8, rx: 1.6, emit: C.eCyan, emitIdx: 2 }),
  ];
};

// --- props de los nuevos sectores
const MOLTEN = ['#5a1a04', '#a03a08', '#ff7a1e', '#ffe07a'];
const SPEC_BODY = ['#1a2a34', '#2a4250', '#3e5e70', '#5a8094'];
const GLASS = ['#16303e', '#24506a', '#3a7896', '#6aa8c8', '#a8d8f0', '#e8f8ff'];
const CRYSTAL = ['#1a0a30', '#36125a', '#5a1e8a', '#8a40c8', '#c080ff', '#f0d8ff'];
PROPS.piston = () => {
  const im = solid(64, 64, 20, {
    ramp: 'iron', base: 4,
    top: (t, W, H) => { t.disc(31, 21, 17, 3, { flat: true, ramp: R.metal, base: 3 }); t.disc(31, 21, 13, 6, { ramp: R.metal, base: 4 }); corners(t, W, H, 3); },
    front: (t, W, H) => { idol(t, 'rust', 5, LAMP.warm, 31); for (const x of [4, 46]) { t.block(x, 3, 12, 13, -3, 1, { base: 1 }); for (let y = 5; y < 14; y++) for (let k = 0; k < 9; k++) if (k % 3) t.px(x + 1 + k, y, ['#c8500c', '#ff8a1e', '#ffd060'][Math.min(2, Math.floor(y / 5 + t.r()))]); } },
  });
  return im;
};
PROPS.crucible = () => render([
  P.cyl({ x: 0, y: 0, r: 29, z: 0, h: 16, bevel: 3, ramp: C.char, group: 'pot' }),
  P.cyl({ x: 0, y: 0, r: 22, z: 16, h: 0.6, bevel: 0, emit: MOLTEN }),
  P.box({ x: 0, y: -29, hx: 6, hy: 3, z: 6, h: 8, bevel: 1, ramp: C.jailIron, group: 'lip' }),
], { w: 64, h: 64 });
PROPS.cryo_column = () => solid(64, 64, 24, {
  ramp: 'frost', base: 4.4,
  top: (t, W, H) => { t.block(9, 7, W - 18, H - 14, 2, 2); t.disc(31, 18, 8, -3, { ramp: R.ice, base: 5 }); t.splash(12, 8, 8, R.ice, 5); corners(t, W, H, 2); },
  front: (t, W, H) => {
    t.block(17, 2, 28, 20, -3, 2, { ramp: R.ice, base: 1.6 });
    t.disc(31, 9, 4, 3, { ramp: R.flesh, base: 3 }); t.block(25, 13, 12, 9, 2, 2, { ramp: R.flesh, base: 2.6 });
    for (let k = 0; k < 11; k++) t.block(1 + k * 6, 0, 2, 3 + Math.floor(t.r() * 8), 1.4, 0, { ramp: R.ice, base: 6 });
  },
});
PROPS.cryo_pod = () => {
  const im = render([
    P.box({ x: 0, y: 0, hx: 30, hy: 26, z: 0, h: 8, bevel: 2, ramp: C.steel, group: 'base' }),
    P.ell({ x: 0, y: 0, z: 6, rx: 25, ry: 19, rz: 10, ramp: GLASS, group: 'glass', spec: true }),
    P.ell({ x: -2, y: 0, z: 9, rx: 13, ry: 6, rz: 4, ramp: SPEC_BODY, group: 'body' }),
    P.ell({ x: 12, y: 0, z: 10, rx: 4, ry: 4, rz: 3, ramp: SPEC_BODY, group: 'head' }),
    ...[-26, 26].map((x, i) => P.box({ x, y: 0, hx: 2, hy: 20, z: 6, h: 8, bevel: 0.8, ramp: C.gunmetal, group: 'clamp' + i })),
    P.ell({ x: 24, y: 18, z: 9, rx: 1.2, emit: C.eCyan, emitIdx: 3 }),
  ], { w: 64, h: 64 });
  return im;
};
PROPS.crystal = () => render([
  P.ell({ x: 0, y: 0, z: 0, rx: 26, ry: 24, rz: 6, ramp: C.void, group: 'base' }),
  P.plate({ pts: [[-4, -20], [6, -14], [4, 4], [-8, 2]], z: 6, h: 26, bevel: 3, ramp: CRYSTAL, group: 'c1', spec: true }),
  P.plate({ pts: [[-22, -2], [-10, -8], [-6, 10], [-18, 14]], z: 4, h: 18, bevel: 3, ramp: CRYSTAL, group: 'c2', spec: true }),
  P.plate({ pts: [[8, 4], [22, -4], [24, 12], [12, 20]], z: 4, h: 20, bevel: 3, ramp: CRYSTAL, group: 'c3', spec: true }),
  P.ell({ x: 0, y: 2, z: 20, rx: 3, emit: C.eMagenta, emitIdx: 2 }),
], { w: 64, h: 64 });
const stencilText = (t, col, sc = 2) => () => { const im = new Img(textWidth(t, sc) + 4, sc * 7 + 4); drawText(im, t, 2, 2, col, sc); return fade(im, 115); };
PROPS.stencil_s9 = stencilText('SECTOR 9', '#c06a1a');
PROPS.stencil_hot = stencilText('CALOR EXTREMO', '#ff8a2a', 1);
PROPS.stencil_s12 = stencilText('SECTOR 12', '#6aa8c8');
PROPS.stencil_cold = stencilText('CRIOGENIA', '#8ad8f0', 1);
PROPS.stencil_s0 = stencilText('SECTOR 0', '#a050e0');

module.exports = { turretHead, PROPS, solid, corners, stencilText };
