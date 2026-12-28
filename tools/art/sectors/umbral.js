'use strict';
/* UMBRAL · El otro lado: ceniza pálida, obsidiana y máscaras. Jefe: La Señal. */
const { P, render, xform } = require('../../lib/model');
const C = require('../palette');
const { RAMPS: R, LAMP, rock, idol } = require('../surfaces');
const { solid, corners, stencilText } = require('../tiles');

const TAU = Math.PI * 2, { sin, cos } = Math;
R.ash = ['#0e1016', '#1a1d26', '#282c38', '#393e4c', '#4e5464', '#686f80', '#8990a0', '#b8bfca'];
R.obsidian = ['#050509', '#0a0a12', '#11121d', '#1a1c2b', '#272a3e', '#383d56', '#525974', '#7a84a0'];
const MASK = ['#3c3a40', '#66636a', '#96929a', '#c2bec2', '#e4e0de', '#ffffff'];

const floors = {
  umbral_a: () => rock('ash', 2.5, 3).render(),
  umbral_b: () => { // ondas concéntricas grabadas
    const s = rock('ash', 2.5, 2.4), cx = 16, cy = 16;
    s.each(0, 0, 32, 32, (i, x, y) => { const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy); if (d < 16 && Math.floor(d) % 5 === 3) { s.H[i] -= 2.4; s.B[i] -= 1; } });
    return s.render();
  },
  umbral_c: () => { const s = rock('ash', 2.1, 3.4), g = ['#2a5a80', '#5a9ac0', '#a8dcf8', '#e8faff']; s.crack(1, 9 + s.r() * 12, 34, { angle: 0.3, glow: g }); return s.crack(12, 2, 14, { angle: 1.3, glow: g }).render(); },
};

const walls = {
  umbral: { top: ['obsidian', 1.7], rim: 'ash', face(s, v) {
    for (let x = 0; x < 32; x += 8) s.block(x, 0, 8, 21, 3, 2, { tone: (s.r() - 0.5) * 1.4 });
    s.rough(3, [4, 8]);
    if (v === 1) for (let y = 1; y < 21; y += 4) s.block(9, y, 14, 3, 2, 1, { ramp: R.ash, base: 4.4 });
    if (v === 2) { // rostro atrapado en la piedra
      s.disc(16, 10, 7, 4, { ramp: R.ash, base: 4.6 });
      for (const x of [13, 19]) s.disc(x + 0.2, 8.5, 1.8, -4, { base: 0.4 });
      s.disc(16, 14.5, 2.4, -4, { base: 0.4 });
    }
    if (v === 3) idol(s, 'ash', 5, LAMP.cold);
  }, mat: ['obsidian', 4.4] },
};

const face = (x, y, z, k, g, yaw = 0, ramp = MASK) => {
  const at = (u, v) => [x + (u * cos(yaw) - v * sin(yaw)) * k, y + (u * sin(yaw) + v * cos(yaw)) * k];
  const hole = (u, v, rx, ry, n) => { const [px, py] = at(u, v); return P.ell({ x: px, y: py, z: z + 5.2 * k, rx: rx * k, ry: ry * k, rz: 1.4, yaw, ramp: C.void, bias: -4, group: g + n }); };
  return [P.ell({ x, y, z, rx: 8 * k, ry: 6 * k, rz: 5 * k, yaw, ramp, group: g }), hole(-1.6, 2.5, 1.7, 1.3, 'a'), hole(-1.6, -2.5, 1.7, 1.3, 'b'), hole(3.6, 0, 2, 1.5, 'c')];
};
const props = {
  monolith: () => solid(64, 64, 28, {
    ramp: 'obsidian', base: 4.2,
    top: (t, W, H) => { t.block(6, 5, W - 12, H - 10, 2, 2); for (const r of [13, 9, 5]) t.disc(31, 16, r, r % 2 ? 1.6 : -1.6, { flat: true }); corners(t, W, H, 2); },
    front: (t, W, H) => {
      t.block(4, 0, W - 8, H, 2, 2);
      // ondas luminosas que salen de un punto
      for (let y = 3; y < H - 2; y++) for (let x = 8; x < W - 8; x++) { const d = Math.hypot(x - 30.5, (y - H + 5) * 1.1), k = Math.floor(d) % 7; if (d < 24 && d > 2 && k === 5) t.px(x, y, d < 10 ? '#d8f8ff' : d < 18 ? '#7ab8d8' : '#34607e'); }
      t.disc(30.5, H - 5, 2, 1, { ramp: R.ash, base: 7 });
    },
  }),
  masks: () => render([
    P.ell({ x: 0, y: 2, z: 0, rx: 30, ry: 27, rz: 7, ramp: C.void, bias: 1, group: 'base' }),
    ...[[-17, -12, 0.95, 0.6], [15, -14, 1, 2.2], [-18, 13, 1, -0.5], [17, 12, 1.05, 3.6], [0, 18, 0.95, 1.4], [0, -18, 0.9, -1.2], [-1, 0, 1.35, 1.57]].flatMap(([x, y, k, a], i) => face(x, y, i === 6 ? 14 : 6, k * 1.35, 'f' + i, a, i % 3 === 1 ? C.bone : MASK)),
  ], { w: 64, h: 64 }),
  // el recuerdo del Sector 7, escrito al revés
  stencil_echo: () => { const im = stencilText('SECTOR 7', '#9ab0c8')(); const out = im.clone ? im.clone() : im; const { w, h } = im, d = Buffer.from(im.data); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 4; c++) out.data[(y * w + x) * 4 + c] = d[(y * w + w - 1 - x) * 4 + c]; return out; },
};

/* ================= LA SEÑAL: máscara que emite, rodeada de las caras que respondieron ================= */
function signal(anim, f, rage) {
  const em = rage ? C.eRed : C.eMagenta, wave = rage ? C.eRed : C.eCyan, mask = rage ? C.bone : MASK;
  let rot = 0, pulse = 0, open = 0, flare = 0, col = 0, sc = 1;
  if (anim === 'idle') { rot = f * (TAU / 24); pulse = f; }
  if (anim === 'move') { rot = f * (TAU / 16); pulse = f; }
  if (anim === 'windup') { rot = f * 0.2; open = 1.5 + f; flare = -3 - f; pulse = 3; }
  if (anim === 'attack') { rot = f * 0.3; open = [4, 3][f]; flare = [6, 4][f]; pulse = f * 2; }
  if (anim === 'hurt') { flare = -2; open = 2; }
  if (anim === 'death') { col = f / 7; rot = f * 0.35; open = 4; }
  if (anim === 'phase') { sc = 1 - f * 0.22; rot = f * 0.5; pulse = f; }
  const dim = col > 0.6 ? 0 : undefined, prims = [];
  // cables que arrastra
  for (let i = 0; i < 9; i++) {
    const a = Math.PI + (i - 4) * 0.27; let x = -4 + cos(a) * 10, y = sin(a) * 16, z = 12 - col * 8;
    for (let k = 0; k < 4; k++) {
      const b = a + sin(rot * 6 + i * 1.7 + k) * 0.3, l = 10 - k * 1.4, nx = x + cos(b) * l, ny = y + sin(b) * l;
      prims.push(P.cap({ x0: x, y0: y, z0: z, x1: nx, y1: ny, z1: z - 2, r0: 2.9 - k * 0.55, r1: 2.4 - k * 0.55, ramp: C.carbon, bias: 1, group: 'cb' + i + k }));
      x = nx; y = ny; z -= 2;
    }
    if (i % 2 === 0) prims.push(P.ell({ x, y, z: z + 2, rx: 1.4, emit: em, emitIdx: dim ?? 2 }));
  }
  // manto de vacío
  prims.push(
    P.ell({ x: -5, y: 0, z: 8 * (1 - col * 0.6), rx: 23, ry: 25, rz: 15 * (1 - col * 0.7), ramp: C.obsidian, bias: -1, group: 'robe' }),
    ...[1, -1].map((s) => P.plate({ pts: [[-18, s * 8], [-8, s * 25], [6, s * 25], [12, s * 13], [2, s * 8]], z: 18 * (1 - col * 0.7), h: 3.4, bevel: 2, ramp: C.void, bias: 1, group: 'cape' + s, spec: true })),
  );
  // ondas: arcos concéntricos que se abren hacia delante
  for (let k = 0; k < 3; k++) {
    const r = 29 + k * 9 + flare * (0.4 + k * 0.3) + col * 10, on = Math.floor(pulse) % 3 === k, half = 0.74 - k * 0.12;
    for (const dir of [0, Math.PI]) {
      if (dir && k > 1) continue;
      const n = 9, pts = [];
      for (let j = 0; j <= n; j++) { const a = dir - half + (j / n) * half * 2; pts.push([cos(a) * (r + 1.7), sin(a) * (r + 1.7)]); }
      for (let j = n; j >= 0; j--) { const a = dir - half + (j / n) * half * 2; pts.push([cos(a) * (r - 1.7), sin(a) * (r - 1.7)]); }
      prims.push(P.plate({ pts, z: 11 - k * 2 - col * 8, h: 2.6, bevel: 1, ...(on && col < 0.6 ? { emit: wave, emitIdx: 2 } : { ramp: C.steel }), group: 'arc' + k + dir, spec: true }));
    }
  }
  // máscaras en órbita: quienes contestaron
  for (let i = 0; i < 4; i++) {
    const a = rot + i * TAU / 4 + 0.78, r = 31 + flare * 0.5 + col * 9;
    prims.push(...face(cos(a) * r * 0.92 - 2, sin(a) * r, 17 - col * 13, 1.02, 'or' + i, a, i % 2 ? C.bone : mask));
  }
  // corona de antenas
  for (let i = 0; i < 7; i++) {
    const a = Math.PI + (i - 3) * 0.42, l = 20 + (i % 2 ? 0 : 7);
    prims.push(P.cap({ x0: 4 + cos(a) * 9, y0: sin(a) * 13, z0: 24 * (1 - col * 0.6), x1: 4 + cos(a) * l, y1: sin(a) * (l + 3), z1: 32 * (1 - col * 0.7), r0: 2.2, r1: 0.7, ramp: C.gunmetal, bias: 1, group: 'an' + i }), P.ell({ x: 4 + cos(a) * l, y: sin(a) * (l + 3), z: 33 * (1 - col * 0.7), rx: 1.5, emit: em, emitIdx: dim ?? 3 }));
  }
  // gran máscara central con seis ojos y una boca que emite
  const mz = 21 * (1 - col * 0.62), hole = (x, y, rx, ry, g, yaw = 0) => P.ell({ x, y, z: mz + 9.6, rx, ry, rz: 2, yaw, ramp: C.void, bias: -4, group: g });
  prims.push(P.ell({ x: 9, y: 0, z: mz, rx: 19, ry: 14.5, rz: 11 * (1 - col * 0.4), ramp: mask, group: 'mask', spec: true }), P.cap({ x0: -6, y0: 0, z0: mz + 8, x1: 15, y1: 0, z1: mz + 9, r0: 2, r1: 1.4, ramp: mask, bias: 1, group: 'ridge' }));
  for (const s of [1, -1]) [[9, 6.2, 3.4, 2.6], [2.4, 7.4, 2.4, 1.9], [-3, 6.4, 1.7, 1.4]].forEach(([x, y, rx, ry], k) => prims.push(hole(x, s * y, rx, ry, 'ey' + s + k, s * 0.4), P.ell({ x: x + 0.6, y: s * y, z: mz + 11.8, rx: 1.3 - k * 0.25, emit: em, emitIdx: dim ?? 3 })));
  prims.push(hole(20, 0, 3 + open * 0.55, 6 + open * 0.5, 'mo'), P.ell({ x: 20.4, y: 0, z: mz + 11.8, rx: 1 + open * 0.42, ry: 3.6 + open * 0.5, rz: 1.2, emit: em, emitIdx: dim }));
  // grietas de la máscara enfurecida
  if (rage || col > 0.3) for (const [x0, y0, x1, y1] of [[-8, -5, 1, -1], [1, -1, 6, 2], [14, 9, 9, 11], [15, -7, 20, -9]]) prims.push(P.cap({ x0, y0, z0: mz + 9.4, x1, y1, z1: mz + 10, r0: 1, r1: 0.7, emit: em, emitIdx: dim ?? 2 }));
  return xform(prims, { dx: -3, s: sc * 0.95 });
}

module.exports = {
  floors, walls, props,
  liquids: { void: ['#020206', '#05060e', '#0a0e1c', '#142a44', '#3a789c', '#d0f6ff'] },
  bosses: { signal: { fn: signal, file: 'signal', size: 112, anims: { idle: 4, move: 4, windup: 2, attack: 2, hurt: 1, death: 8, phase: 4 }, fps: { idle: 6, move: 8, windup: 6, attack: 10, hurt: 1, death: 8, phase: 10 } } },
};
