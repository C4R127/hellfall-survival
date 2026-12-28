'use strict';
/* Interfaz: paneles 9-slice, botones, barras, iconos 16×16, arte de armas y logotipo. */
const { Img, lighten, darken, rng } = require('../lib/image');
const { P, render, xform } = require('../lib/model');
const C = require('./palette');
const { drawText, textWidth, G } = require('./font');
const PL = require('./player');

const OUT = '#05040a';

/* ---------------- 9-slice ---------------- */
/** Marco macizo de hierro: arista iluminada, cuerpo, arista interior hundida y relleno. */
function frame(size, { fill, metal, thick = 4, bolts, cut = 0 }) {
  const im = new Img(size, size), [dk, lo, mid, hi] = metal, n = size - 1;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const a = x + y - cut, b = (n - x) + (n - y) - cut;
    if (cut && (a < 0 || b < 0)) continue;
    const tl = Math.min(x, y, cut ? a : 99), br = Math.min(n - x, n - y, cut ? b : 99);
    const e = Math.min(tl, br), lit = tl <= br;
    im.set(x, y, e === 0 ? OUT : e === 1 ? (lit ? hi : lo) : e < thick ? mid : e === thick ? (lit ? OUT : lo) : e === thick + 1 && lit ? dk : fill);
  }
  if (bolts) for (const [x, y] of [[3, 3], [size - 6, 3], [3, size - 6], [size - 6, size - 6]]) { im.rect(x, y, 3, 3, lo); im.rect(x, y, 2, 2, hi); im.set(x + 1, y + 1, mid); im.set(x + 2, y + 2, OUT); }
  return im;
}
const IRON = ['#0c0907', '#2c221a', '#54443a', '#94806a'], RED = ['#120302', '#4a0c08', '#861a10', '#e0502c'];
const STONE = ['#0c0907', '#241b14', '#3e3027', '#6e5a48'], BLUE = ['#060c12', '#143048', '#28608c', '#62aee0'], PURPLE = ['#0c0612', '#381a5a', '#6a34a0', '#b880f0'];
const UI = {
  panel: () => frame(48, { fill: '#17110c', metal: IRON, thick: 6, bolts: true }),
  panel_red: () => frame(48, { fill: '#1a0806', metal: RED, thick: 6, bolts: true }),
  panel_inset: () => frame(24, { fill: '#17110c', metal: IRON, thick: 4 }),
  inset_rare: () => frame(24, { fill: '#0e1822', metal: BLUE, thick: 4 }),
  btn: () => frame(24, { fill: '#2a2019', metal: STONE, thick: 3, cut: 3 }),
  btn_hover: () => frame(24, { fill: '#4a1c0a', metal: ['#1a0804', '#7a3410', '#c8641a', '#ffb050'], thick: 3, cut: 3 }),
  btn_primary: () => frame(24, { fill: '#5a100a', metal: RED, thick: 3, cut: 3 }),
  btn_primary_hover: () => frame(24, { fill: '#8a1c0e', metal: ['#2a0604', '#8a2410', '#e0501c', '#ffc060'], thick: 3, cut: 3 }),
  btn_disabled: () => frame(24, { fill: '#17120e', metal: ['#0a0806', '#17120e', '#241c16', '#34291f'], thick: 3, cut: 3 }),
  bar: () => frame(12, { fill: '#0a0605', metal: STONE, thick: 2 }),
  card: () => frame(48, { fill: '#1c150f', metal: STONE, thick: 6, bolts: true }),
  card_rare: () => frame(48, { fill: '#0e1822', metal: BLUE, thick: 6, bolts: true }),
  card_epic: () => frame(48, { fill: '#180e22', metal: PURPLE, thick: 6, bolts: true }),
};
/** Rellenos de barra en franjas pixeladas (4 × 8, repetibles en horizontal). */
function fill(c) {
  const im = new Img(4, 8);
  im.rect(0, 0, 4, 1, lighten(c, 0.45)); im.rect(0, 1, 4, 3, c); im.rect(0, 4, 4, 3, darken(c, 0.25)); im.rect(0, 7, 4, 1, darken(c, 0.5));
  im.rect(3, 1, 1, 6, darken(c, 0.15));
  return im;
}
const FILLS = { hp: '#c8180e', armor: '#2a78c8', xp: '#d89a1c', stamina: '#a89878', boss: '#c01a2a', lag: '#f0e8e0', combo: '#ffc23a', exhausted: '#e86a3a' };

/* ---------------- iconos 16 × 16 ---------------- */
function icon(fn) { const im = new Img(16, 16); fn(im); return im.outline(OUT); }
const Y = C.yellow, R = ['#4a0808', '#901a14', '#d8281c', '#ff6a4a'], B = ['#0e2a4a', '#1a5aa0', '#2a8ae0', '#8ac8ff'];
const ICONS = {
  hp: icon((i) => { i.rect(6, 2, 4, 12, R[2]); i.rect(2, 6, 12, 4, R[2]); i.rect(6, 2, 1, 12, R[3]); i.rect(2, 6, 12, 1, R[3]); i.rect(9, 3, 1, 11, R[1]); i.rect(3, 9, 11, 1, R[1]); }),
  armor: icon((i) => { for (let y = 1; y < 15; y++) { const w = y < 9 ? 6 : 6 - (y - 8); i.rect(8 - w, y, w * 2, 1, B[2]); } i.rect(7, 2, 2, 11, B[3]); i.rect(3, 2, 10, 1, B[3]); for (let y = 9; y < 15; y++) i.set(8 + (6 - (y - 8)) - 1, y, B[1]); }),
  ammo_light: icon((i) => { for (const x of [3, 7, 11]) { i.rect(x, 5, 3, 9, Y[3]); i.rect(x, 2, 3, 3, Y[4]); i.set(x + 1, 1, Y[4]); i.rect(x + 2, 5, 1, 9, Y[2]); } }),
  ammo_shells: icon((i) => { for (const x of [2, 6, 10]) { i.rect(x, 2, 4, 9, R[2]); i.rect(x, 2, 1, 9, R[3]); i.rect(x, 11, 4, 3, Y[3]); i.rect(x + 3, 2, 1, 9, R[1]); } }),
  ammo_heavy: icon((i) => { i.rect(5, 6, 6, 8, C.military[3]); i.rect(5, 6, 1, 8, C.military[4]); i.disc(8, 5, 3.5, R[2]); i.rect(7, 3, 1, 2, R[3]); i.rect(3, 12, 10, 2, C.military[2]); }),
  ammo_energy: icon((i) => { i.rect(4, 3, 8, 11, C.steel[3]); i.rect(6, 1, 4, 2, C.steel[4]); i.rect(5, 5, 6, 7, C.eCyan[1]); i.rect(6, 6, 2, 5, C.eCyan[3]); }),
  ammo_special: icon((i) => { i.rect(4, 3, 8, 11, C.obsidian[3]); for (let y = 4; y < 13; y += 2) i.rect(4, y, 8, 1, C.copper[3]); i.disc(8, 8, 2, C.eViolet[2]); }),
  ammo_inf: icon((i) => { i.ring(5, 8, 3.5, 1.6, Y[4]); i.ring(11, 8, 3.5, 1.6, Y[4]); }),
  coin: icon((i) => { i.rect(2, 4, 12, 9, C.sick[3]); i.rect(2, 4, 12, 1, C.sick[4]); i.rect(5, 6, 5, 5, C.carbon[2]); for (const y of [5, 8, 11]) i.rect(13, y, 2, 1, Y[4]); i.set(11, 6, C.eGold[3]); }),
  core: icon((i) => { for (let y = 1; y < 15; y++) { const w = y < 8 ? y * 0.7 : (15 - y) * 0.7; i.rect(8 - w, y, w * 2, 1, C.eViolet[1]); } i.rect(7, 3, 2, 10, C.eViolet[2]); i.rect(7, 5, 1, 4, C.eViolet[3]); }),
  wave: icon((i) => { i.disc(8, 7, 6, C.bone[4]); i.rect(4, 11, 8, 4, C.bone[4]); i.rect(4, 6, 3, 3, OUT); i.rect(9, 6, 3, 3, OUT); i.rect(7, 10, 2, 2, OUT); for (const x of [5, 8, 10]) i.set(x, 14, OUT); i.rect(5, 6, 1, 1, R[2]); i.rect(10, 6, 1, 1, R[2]); }),
  enemy: icon((i) => { for (const o of [0, 4, 8]) i.line(3 + o, 2, 6 + o, 14, R[2]); for (const o of [0, 4, 8]) i.line(4 + o, 2, 7 + o, 14, R[3]); }),
  score: icon((i) => { const pts = []; for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? 3 : 7; pts.push([8 + Math.cos(a) * r, 8.5 + Math.sin(a) * r]); } for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { let ins = false; for (let a = 0, b = pts.length - 1; a < pts.length; b = a++) { const [xa, ya] = pts[a], [xb, yb] = pts[b]; if ((ya > y + 0.5) !== (yb > y + 0.5) && x + 0.5 < ((xb - xa) * (y + 0.5 - ya)) / (yb - ya) + xa) ins = !ins; } if (ins) i.set(x, y, y < 8 ? Y[4] : Y[3]); } }),
  combo: icon((i) => { i.disc(8, 10, 5, '#e8641a'); i.disc(8, 11, 3, '#ffc84a'); for (let y = 2; y < 8; y++) i.rect(8 - (y - 2) * 0.6, y, (y - 2) * 1.2 + 1, 1, '#e8641a'); i.rect(5, 4, 1, 3, '#ff9a2a'); i.set(8, 12, '#fff4c0'); }),
  level: icon((i) => { for (const o of [0, 5]) for (let k = 0; k < 6; k++) { i.rect(2 + k, 7 - k + o, 2, 2, C.eGreen[2]); i.rect(12 - k, 7 - k + o, 2, 2, C.eGreen[2]); } }),
  dash: icon((i) => { for (const o of [0, 5]) for (let k = 0; k < 5; k++) { i.rect(3 + k + o, 3 + k, 2, 1, C.eCyan[2]); i.rect(3 + k + o, 12 - k, 2, 1, C.eCyan[2]); } }),
  grenade: icon((i) => { i.disc(8, 9, 5.5, C.military[3]); i.disc(7, 8, 2, C.military[4]); i.rect(7, 2, 3, 2, C.gunmetal[4]); i.rect(10, 2, 3, 1, Y[4]); i.rect(3, 9, 10, 1, C.military[1]); }),
  shockwave: icon((i) => { i.ring(8, 8, 7, 1.5, C.eCyan[2]); i.ring(8, 8, 4.4, 1.4, C.eCyan[3]); i.disc(8, 8, 1.6, '#ffffff'); }),
  shield: icon((i) => { const pts = []; for (let k = 0; k < 6; k++) pts.push([8 + Math.cos(k * Math.PI / 3) * 7, 8 + Math.sin(k * Math.PI / 3) * 7]); for (let k = 0; k < 6; k++) i.line(...pts[k], ...pts[(k + 1) % 6], C.eCyan[3]); i.disc(8, 8, 3, C.eCyan[1]); }),
  overdrive: icon((i) => { const pl = [[9, 1], [3, 9], [7, 9], [5, 15], [13, 6], [9, 6], [11, 1]]; for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { let ins = false; for (let a = 0, b = pl.length - 1; a < pl.length; b = a++) { const [xa, ya] = pl[a], [xb, yb] = pl[b]; if ((ya > y + 0.5) !== (yb > y + 0.5) && x + 0.5 < ((xb - xa) * (y + 0.5 - ya)) / (yb - ya) + xa) ins = !ins; } if (ins) i.set(x, y, x < 8 ? Y[5] : Y[4]); } }),
  berserk: icon((i) => { for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; i.line(8, 8, 8 + Math.cos(a) * 7, 8 + Math.sin(a) * 7, R[2]); } i.disc(8, 8, 3.5, R[3]); i.disc(8, 8, 1.5, '#ffffff'); }),
  flame: icon((i) => { for (const [w, c, y0] of [[6, '#c8380a', 1], [4.4, '#ff8a1e', 5], [2.4, '#ffe27a', 9]]) for (let y = y0; y < 15; y++) { const t = (y - y0) / (15 - y0), r = w * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.62) * (y > 13 ? 0.8 : 1); i.rect(Math.round(8 - r + Math.sin(y * 0.9) * (1 - t) * 1.6), y, Math.max(1, Math.round(r * 2)), 1, c); } }),
  cryo: icon((i) => { for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + Math.PI / 6, x = 8 + Math.cos(a) * 6.6, y = 8 + Math.sin(a) * 6.6; i.line(8, 8, x, y, '#8adcff'); for (const d of [-0.6, 0.6]) i.line(8 + Math.cos(a) * 3.6, 8 + Math.sin(a) * 3.6, 8 + Math.cos(a) * 3.6 + Math.cos(a + d) * 2.4, 8 + Math.sin(a) * 3.6 + Math.sin(a + d) * 2.4, '#3aa8e0'); } i.disc(8, 8, 1.6, '#ffffff'); }),
  turret: icon((i) => { i.rect(3, 5, 7, 5, Y[3]); i.rect(3, 5, 7, 1, Y[4]); i.rect(10, 6, 5, 1, C.gunmetal[5]); i.rect(10, 8, 5, 1, C.gunmetal[5]); i.rect(5, 7, 2, 2, C.eCyan[2]); i.rect(6, 10, 2, 2, C.gunmetal[4]); i.line(6, 12, 2, 14, C.gunmetal[5]); i.line(7, 12, 11, 14, C.gunmetal[5]); }),
  revive: icon((i) => { i.disc(5, 6, 3.2, R[2]); i.disc(11, 6, 3.2, R[2]); for (let y = 7; y < 14; y++) { const w = 6.4 - (y - 7); i.rect(8 - w, y, w * 2, 1, R[2]); } i.rect(3, 4, 2, 1, R[3]); for (let k = 0; k < 4; k++) i.rect(8 - k, 5 + k, k * 2 + 1, 1, '#ffffff'); i.rect(7, 9, 3, 3, '#ffffff'); }),
  twin: icon((i) => { for (const [x, y, c] of [[5, 6, C.eViolet[1]], [11, 10, C.eCyan[2]]]) { i.disc(x, y, 4.2, c); i.disc(x - 1, y - 1, 1.4, '#ffffff'); } i.rect(12, 1, 1, 5, Y[4]); i.rect(10, 3, 5, 1, Y[4]); }),
  settings: icon((i) => { for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; i.rect(8 + Math.cos(a) * 6 - 1, 8 + Math.sin(a) * 6 - 1, 3, 3, C.steel[4]); } i.disc(8, 8, 5, C.steel[4]); i.disc(8, 8, 2, OUT); }),
  pause: icon((i) => { i.rect(3, 2, 4, 12, C.white[4]); i.rect(9, 2, 4, 12, C.white[4]); }),
  play: icon((i) => { for (let x = 0; x < 10; x++) i.rect(4 + x, 2 + x * 0.6, 1, 12 - x * 1.2, C.white[4]); }),
  restart: icon((i) => { i.ring(8, 8, 6, 2, C.white[4]); for (let y = 2; y < 9; y++) for (let x = 9; x < 16; x++) i.clear(x, y); i.rect(9, 2, 5, 2, C.white[4]); i.rect(12, 2, 2, 5, C.white[4]); }),
  back: icon((i) => { i.rect(5, 7, 9, 3, C.white[4]); for (let k = 0; k < 5; k++) i.rect(1 + k, 8 - k, 1, 1 + k * 2, C.white[4]); }),
  trophy: icon((i) => { i.rect(4, 2, 8, 6, Y[4]); i.disc(8, 7, 4, Y[4]); i.rect(7, 10, 2, 3, Y[3]); i.rect(4, 13, 8, 2, Y[2]); i.rect(1, 3, 3, 1, Y[3]); i.rect(12, 3, 3, 1, Y[3]); i.rect(1, 3, 1, 3, Y[3]); i.rect(14, 3, 1, 3, Y[3]); i.rect(6, 3, 1, 5, Y[5]); }),
  lock: icon((i) => { i.ring(8, 6, 4.5, 1.6, C.steel[4]); for (let y = 6; y < 9; y++) for (let x = 3; x < 13; x++) i.clear(x, y); i.rect(3, 7, 10, 8, Y[3]); i.rect(7, 9, 2, 4, OUT); }),
  check: icon((i) => { for (let k = 0; k < 4; k++) i.rect(2 + k, 8 + k, 2, 2, C.eGreen[2]); for (let k = 0; k < 8; k++) i.rect(6 + k, 11 - k, 2, 2, C.eGreen[2]); }),
  danger: icon((i) => { for (let y = 1; y < 15; y++) { const w = y * 0.5; i.rect(8 - w, y, w * 2, 1, Y[4]); } i.rect(7, 5, 2, 5, OUT); i.rect(7, 12, 2, 2, OUT); }),
  boss: icon((i) => { i.disc(8, 9, 5.5, C.bone[4]); i.rect(5, 12, 6, 3, C.bone[4]); i.line(3, 6, 1, 1, C.bone[3]); i.line(13, 6, 15, 1, C.bone[3]); i.line(4, 6, 2, 1, C.bone[3]); i.line(12, 6, 14, 1, C.bone[3]); i.rect(5, 8, 2, 2, R[2]); i.rect(9, 8, 2, 2, R[2]); }),
  clock: icon((i) => { i.disc(8, 8, 7, C.white[4]); i.disc(8, 8, 5.5, C.carbon[1]); i.rect(8, 4, 1, 5, C.white[4]); i.rect(8, 8, 3, 1, C.white[4]); }),
  kills: icon((i) => { i.ring(8, 8, 6, 1.4, R[3]); i.rect(7, 0, 2, 6, R[3]); i.rect(7, 10, 2, 6, R[3]); i.rect(0, 7, 6, 2, R[3]); i.rect(10, 7, 6, 2, R[3]); }),
  stats: icon((i) => { i.rect(2, 9, 3, 6, C.eCyan[2]); i.rect(6, 5, 3, 10, C.eCyan[2]); i.rect(10, 2, 3, 13, C.eCyan[2]); }),
  arsenal: icon((i) => { i.rect(1, 6, 11, 3, C.gunmetal[4]); i.rect(11, 7, 4, 1, C.gunmetal[4]); i.rect(3, 9, 3, 5, C.gunmetal[3]); i.rect(8, 9, 2, 3, C.gunmetal[3]); i.rect(2, 6, 9, 1, C.gunmetal[5]); }),
  // mejoras
  up_dmg: icon((i) => { i.rect(3, 6, 8, 4, Y[3]); i.rect(11, 7, 2, 2, Y[4]); i.rect(3, 6, 8, 1, Y[4]); i.rect(12, 1, 1, 5, R[2]); i.rect(10, 3, 5, 1, R[2]); }),
  up_rate: icon((i) => { for (const y of [3, 9]) { i.rect(2, y, 8, 3, Y[3]); i.rect(10, y + 1, 3, 1, Y[4]); } for (let k = 0; k < 3; k++) i.rect(12 + k, 6 - k, 1, 1 + k * 2, '#ffffff'); }),
  up_crit: icon((i) => { i.ring(8, 8, 6, 1.4, R[3]); i.disc(8, 8, 2, Y[4]); i.rect(7, 1, 2, 3, R[3]); i.rect(7, 12, 2, 3, R[3]); }),
  up_critdmg: icon((i) => { i.disc(8, 7, 6, C.bone[4]); i.rect(5, 11, 6, 4, C.bone[4]); i.rect(5, 6, 2, 2, OUT); i.rect(9, 6, 2, 2, OUT); i.line(8, 1, 11, 6, R[2]); i.line(11, 6, 9, 10, R[2]); }),
  up_pierce: icon((i) => { i.rect(1, 7, 14, 2, Y[4]); for (let k = 0; k < 3; k++) i.rect(12 - k, 7 - k, 1, 2 + k * 2, Y[4]); i.rect(6, 3, 3, 10, R[1]); i.rect(6, 7, 3, 2, Y[4]); }),
  up_range: icon((i) => { i.ring(8, 8, 6.5, 1.3, C.eCyan[2]); i.ring(8, 8, 3.5, 1, C.eCyan[1]); i.rect(7, 7, 2, 2, R[3]); i.rect(8, 0, 1, 4, C.eCyan[3]); }),
  up_multishot: icon((i) => { for (const y of [2, 7, 12]) { i.rect(2, y, 9, 2, Y[3]); i.rect(11, y, 2, 2, Y[4]); } }),
  up_explosive: icon((i) => { i.disc(7, 10, 5, C.carbon[3]); i.disc(6, 9, 1.5, C.carbon[4]); i.line(10, 6, 13, 2, Y[3]); i.rect(13, 1, 2, 2, '#ff9a2a'); }),
  up_maxhp: icon((i) => { i.rect(5, 3, 4, 10, R[2]); i.rect(2, 6, 10, 4, R[2]); i.rect(12, 1, 1, 5, C.eGreen[2]); i.rect(10, 3, 5, 1, C.eGreen[2]); }),
  up_armor: icon((i) => { for (let y = 2; y < 15; y++) { const w = y < 9 ? 5 : 5 - (y - 8); i.rect(7 - w, y, w * 2, 1, B[2]); } i.rect(12, 1, 1, 5, C.eGreen[2]); i.rect(10, 3, 5, 1, C.eGreen[2]); }),
  up_stamina: icon((i) => { i.rect(3, 4, 4, 10, C.white[3]); i.rect(9, 4, 4, 10, C.white[3]); i.rect(7, 1, 2, 6, C.white[4]); i.rect(3, 4, 1, 10, C.white[4]); }),
  up_reduction: icon((i) => { for (let y = 1; y < 15; y++) { const w = y < 9 ? 6 : 6 - (y - 8); i.rect(8 - w, y, w * 2, 1, C.steel[4]); } i.rect(4, 7, 8, 2, R[2]); }),
  up_regen: icon((i) => { i.rect(6, 2, 4, 12, C.eGreen[2]); i.rect(2, 6, 12, 4, C.eGreen[2]); i.rect(6, 2, 1, 12, C.eGreen[3]); i.ring(8, 8, 7, 1, C.eGreen[1]); }),
  up_speed: icon((i) => { i.rect(5, 2, 4, 9, C.rubber[4]); i.rect(5, 10, 9, 4, C.rubber[4]); i.rect(5, 13, 9, 1, C.gunmetal[5]); for (const y of [4, 7]) i.rect(0, y, 4, 1, C.eCyan[2]); }),
  up_dashcd: icon((i) => { for (let k = 0; k < 5; k++) { i.rect(2 + k, 2 + k, 2, 1, C.eCyan[2]); i.rect(2 + k, 11 - k, 2, 1, C.eCyan[2]); } i.disc(11, 11, 4, C.white[4]); i.rect(11, 9, 1, 3, OUT); i.rect(11, 11, 2, 1, OUT); }),
  up_dashcharge: icon((i) => { for (const o of [0, 4, 8]) for (let k = 0; k < 4; k++) { i.rect(2 + k + o, 3 + k, 1, 1, C.eCyan[3]); i.rect(2 + k + o, 12 - k, 1, 1, C.eCyan[3]); } }),
  up_evasion: icon((i) => { i.disc(6, 6, 3, C.white[4]); i.rect(3, 9, 6, 6, C.white[4]); i.disc(11, 6, 3, C.white[2]); i.rect(8, 9, 6, 6, C.white[2]); }),
  up_mag: icon((i) => { for (let y = 1; y < 15; y++) i.rect(5 + Math.floor(y * 0.25), y, 6, 1, C.gunmetal[4]); for (let y = 2; y < 14; y += 3) i.rect(6 + Math.floor(y * 0.25), y, 4, 1, Y[4]); }),
  up_reload: icon((i) => { i.ring(8, 8, 6.5, 2, Y[4]); for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) i.clear(x, y); for (let k = 0; k < 4; k++) i.rect(0 + k, 4 + k, 7 - k * 2, 1, Y[4]); }),
  up_ammo: icon((i) => { i.rect(1, 5, 14, 10, C.military[3]); i.rect(1, 5, 14, 1, C.military[4]); i.rect(5, 2, 2, 4, Y[4]); i.rect(9, 2, 2, 4, Y[4]); i.rect(1, 9, 14, 1, C.military[1]); }),
  up_drops: icon((i) => { i.disc(8, 10, 5.5, C.brown[3]); i.rect(6, 2, 4, 4, C.brown[3]); i.rect(5, 5, 6, 1, C.brown[1]); i.disc(7, 9, 1.5, C.brown[4]); }),
  up_coins: icon((i) => { for (const [x, y] of [[2, 8], [6, 4], [9, 9]]) { i.rect(x, y, 6, 5, C.sick[3]); i.rect(x + 1, y + 1, 3, 3, C.carbon[2]); i.rect(x + 5, y + 1, 1, 1, Y[4]); } }),
  up_magnet: icon((i) => { i.ring(8, 9, 6, 3, R[2]); for (let y = 9; y < 16; y++) for (let x = 0; x < 16; x++) i.clear(x, y); i.rect(2, 9, 3, 5, R[2]); i.rect(11, 9, 3, 5, R[2]); i.rect(2, 12, 3, 2, C.white[4]); i.rect(11, 12, 3, 2, C.white[4]); }),
  up_abilitycd: icon((i) => { i.disc(8, 8, 7, C.eCyan[1]); i.disc(8, 8, 5.4, C.carbon[1]); i.rect(8, 4, 1, 5, C.eCyan[3]); i.rect(8, 8, 3, 1, C.eCyan[3]); }),
  up_grenadecd: icon((i) => { i.disc(7, 9, 5, C.military[3]); i.rect(6, 3, 3, 2, C.gunmetal[4]); i.disc(12, 12, 3.4, C.white[4]); i.rect(12, 10, 1, 2, OUT); }),
};

/* ---------------- arte de armas (vista superior a escala 3) ---------------- */
function weaponArt(id) {
  const w = PL.WEAPONS[id]();
  const xs = [];
  for (const p of w.prims) xs.push(p.x ?? p.x0, p.x1 ?? p.x);
  const prims = xform(w.prims, { dx: -8, dy: -1.8 });
  return render(prims, { w: 84, h: 30, scale: 3, cx: 42, cy: 15 });
}

/* ---------------- logotipo ---------------- */
function logo() {
  const word = 'HELLFALL', sc = 4;
  const tw = word.length * 6 * sc - sc;
  const W = tw + 60, H = 76;
  const im = new Img(W, H);
  // símbolo: anillo de contención hexagonal con grieta dimensional
  const cx = 26, cy = 30;
  const hexPts = Array.from({ length: 6 }, (_, k) => { const a = (k * Math.PI) / 3 + Math.PI / 6; return [cx + Math.cos(a) * 22, cy + Math.sin(a) * 22]; });
  for (let k = 0; k < 6; k++) {
    const [x0, y0] = hexPts[k], [x1, y1] = hexPts[(k + 1) % 6];
    for (let t = 0; t <= 1; t += 0.02) {
      const x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
      im.disc(x, y, 2.6, '#3a2c22');
    }
  }
  for (let k = 0; k < 6; k++) {
    const [x0, y0] = hexPts[k], [x1, y1] = hexPts[(k + 1) % 6];
    for (let t = 0; t <= 1; t += 0.02) im.set((x0 + (x1 - x0) * t) - 1, (y0 + (y1 - y0) * t) - 1, k < 3 ? '#6a5442' : '#a08468');
  }
  for (const [x, y] of hexPts) { im.disc(x, y, 2.2, '#c8301c'); im.set(x - 1, y - 1, '#ff8a5a'); }
  // grieta
  const crackPts = [[26, 8], [23, 16], [28, 22], [24, 30], [29, 37], [25, 44], [27, 52]];
  for (let k = 0; k < crackPts.length - 1; k++) {
    for (let t = 0; t <= 1; t += 0.05) {
      const x = crackPts[k][0] + (crackPts[k + 1][0] - crackPts[k][0]) * t, y = crackPts[k][1] + (crackPts[k + 1][1] - crackPts[k][1]) * t;
      im.rect(Math.round(x) - 2, Math.round(y), 5, 1, '#ff3a1a');
      im.rect(Math.round(x) - 1, Math.round(y), 3, 1, '#ffb050');
      im.set(Math.round(x), Math.round(y), '#fff4d0');
    }
  }
  // cornamenta del emblema
  for (const d of [-1, 1]) for (let t = 0; t <= 1; t += 0.03) {
    const x = cx + d * (17 + Math.sin(t * 2.4) * 9), y = cy - 12 - t * 17;
    im.disc(x, y, 3.4 * (1 - t) + 0.6, '#8b7654'); im.set(x - 1, y - 1, '#e6d8b2');
  }
  // letras biseladas
  const lx = 58, ly = 6;
  [...word].forEach((ch, n) => {
    G[ch].forEach((row, yy) => [...row].forEach((p, xx) => {
      if (p !== '#') return;
      const X = lx + (n * 6 + xx) * sc, Yy = ly + yy * sc;
      im.rect(X, Yy, sc, sc, ['#ffe6a0', '#ffc458', '#f8942a', '#e0601a', '#b43412', '#841a0c', '#560e08'][yy]);
      if (G[ch][yy - 1]?.[xx] !== '#') im.rect(X, Yy, sc, 1, yy < 4 ? '#fff6d0' : '#ff9a4a');
      if (row[xx + 1] !== '#') im.rect(X + sc - 1, Yy, 1, sc, yy < 4 ? '#b8501a' : '#340804');
    }));
  });
  // daño en las letras
  for (const [x, y] of [[lx + 30, ly + 4], [lx + 110, ly + 18], [lx + 160, ly + 8]]) { im.clear(x, y); im.clear(x + 1, y); im.clear(x + 1, y + 1); }
  // SURVIVAL en rojo
  const sub = 'SURVIVAL', ss = 2;
  const sw = sub.length * 6 * ss * 1.6;
  let sx = lx + Math.floor((tw - sw) / 2);
  [...sub].forEach((ch) => {
    G[ch].forEach((row, yy) => [...row].forEach((p, xx) => { if (p === '#') im.rect(sx + xx * ss, 42 + yy * ss, ss, ss, yy < 3 ? '#e8d8b4' : '#a08a64'); }));
    sx += 6 * ss * 1.6;
  });
  im.rect(lx, 62, tw, 2, '#c8281a');
  for (let x = lx; x < lx + tw; x += 8) im.rect(x, 66, 4, 2, '#7a6416');
  return im.outline(OUT);
}

/* ---------------- retratos de radio (32 × 32, vista frontal) ---------------- */
function portraitFrame(im, bg) {
  im.rect(0, 0, 32, 32, bg);
  for (let y = 0; y < 32; y += 2) im.rect(0, y, 32, 1, darken(bg, 0.25));
  return im;
}
const PORTRAITS = {
  // Dra. Elena Varga: directora científica, gafas y bata
  varga: () => {
    const im = portraitFrame(new Img(32, 32), '#0e2a2e');
    im.ellipse(16, 30, 13, 8, '#d8dee4'); im.rect(14, 23, 4, 9, '#8a95a0'); im.rect(15, 24, 2, 8, '#3a8ab0');
    im.ellipse(16, 14, 7, 8.5, '#c8906a'); im.ellipse(17, 15, 5, 7, '#d8a07a');
    im.ellipse(16, 8, 8, 5, '#3a2418'); im.rect(8, 8, 3, 12, '#3a2418'); im.rect(21, 8, 3, 9, '#3a2418');
    im.rect(10, 13, 5, 3, '#1a1a20'); im.rect(17, 13, 5, 3, '#1a1a20'); im.rect(15, 14, 2, 1, '#1a1a20');
    im.rect(11, 14, 3, 1, '#7fe0f0'); im.rect(18, 14, 3, 1, '#7fe0f0');
    im.rect(14, 20, 4, 1, '#8a4a3a');
    return im.outline(OUT);
  },
  // Comandante Reyes («Atalaya»): casco con auricular
  reyes: () => {
    const im = portraitFrame(new Img(32, 32), '#1a1e14');
    im.ellipse(16, 30, 14, 8, '#3e4a2e'); im.rect(6, 26, 20, 2, '#55653c');
    im.ellipse(16, 16, 7, 8, '#9a6a4a'); im.ellipse(17, 17, 5, 6.5, '#aa7a58');
    im.ellipse(16, 10, 9.5, 6, '#4a5a38'); im.rect(6, 10, 20, 3, '#3a4a2a'); im.rect(6, 12, 20, 1, '#71844e');
    im.rect(11, 15, 3, 1, '#1a1410'); im.rect(18, 15, 3, 1, '#1a1410');
    im.rect(13, 21, 6, 1, '#5a3a28'); im.rect(12, 19, 8, 1, '#7a5038');
    im.rect(5, 14, 3, 6, '#2a2a30'); im.line(7, 19, 12, 22, '#2a2a30'); im.rect(12, 21, 2, 2, '#e0402a');
    return im.outline(OUT);
  },
  // Operador K-7 (el jugador)
  k7: () => {
    const im = portraitFrame(new Img(32, 32), '#121a24');
    im.ellipse(16, 30, 14, 8, '#2e4058'); im.rect(5, 26, 6, 4, '#e88a1c');
    im.ellipse(16, 15, 10, 11, '#3a4b63'); im.ellipse(15, 13, 8, 8, '#557090');
    im.rect(9, 14, 14, 5, '#0e5a6a'); im.rect(10, 15, 12, 3, '#4ae0f0'); im.rect(11, 15, 4, 1, '#b8fcff');
    im.rect(14, 5, 4, 3, '#283447');
    return im.outline(OUT);
  },
  // La Señal: la voz de la anomalía
  signal: () => {
    const im = portraitFrame(new Img(32, 32), '#0a0614');
    for (let i = 0; i < 40; i++) im.set((i * 37) % 32, (i * 17) % 32, i % 3 ? '#2a1048' : '#5a1e8a');
    im.ellipse(16, 16, 12, 7, '#36125a'); im.ellipse(16, 16, 9, 5, '#a01a8a'); im.disc(16, 16, 4, '#ff4af0'); im.disc(16, 16, 2, '#1a0a2a');
    im.set(15, 15, '#ffc8f8');
    for (let y = 4; y < 30; y += 5) im.rect(0, y, 32, 1, '#ff4af0', 60);
    return im.outline(OUT);
  },
  // Archivo de datos del complejo
  archive: () => {
    const im = portraitFrame(new Img(32, 32), '#06120e');
    im.rect(6, 6, 20, 20, '#1a2a24'); im.rect(8, 8, 16, 16, '#062a1e');
    for (let y = 10; y < 22; y += 3) im.rect(10, y, 4 + ((y * 7) % 9), 1, '#3affaa');
    im.rect(4, 26, 24, 2, '#2c3440');
    return im.outline(OUT);
  },
};

/* ---------------- rostro del Operador K-7 para el HUD ---------------- */
// columnas: frente, izquierda, derecha, dolor, furia · filas: de ileso a moribundo
const FACE = 38;
function face(look, dmg) {
  const dx = look === 1 ? -2.4 : look === 2 ? 2.4 : 0, pain = look === 3, rage = look === 4;
  const SKIN = ['#2e140a', '#5a2c18', '#8a4a2c', '#b87048', '#dc9a6c', '#f4c89a'], HAIR = ['#0a0706', '#1a120e', '#2c2019', '#443227'];
  const jaw = pain ? 2.4 : rage ? 1.6 : 0;
  const prims = [
    // cuello blindado y casco abierto
    P.box({ x: 0, y: 17, hx: 18, hy: 5, z: 0, h: 6, bevel: 2.4, ramp: C.armor, group: 'collar', spec: true }),
    P.box({ x: -12, y: 17, hx: 3, hy: 4, z: 4, h: 3, bevel: 1, ramp: C.hazard, group: 'tag' }),
    P.cap({ x0: 0, y0: 10, x1: 0, y1: 17, z0: 2, r0: 7, ramp: SKIN, bias: -1, group: 'neck' }),
    P.ell({ x: 0, y: -3, z: 2, rx: 14, ry: 13.5, rz: 12, ramp: C.armor, group: 'helm', spec: true, grain: 0.5 }),
    P.box({ x: 0, y: -12, hx: 2.4, hy: 5, z: 12, h: 3, bevel: 1.2, ramp: C.hazard, group: 'crest', grain: 0.6 }),
    ...[1, -1].map((s) => P.box({ x: s * 12.6, y: 3, hx: 2.4, hy: 6, z: 6, h: 6, bevel: 1.6, ramp: C.gunmetal, group: 'ear' + s })),
    P.ell({ x: dx * 0.6, y: 3, z: 4, rx: 10.4, ry: 11.8, rz: 12, ramp: SKIN, group: 'head' }),
    // visera levantada, con cristal cian
    P.plate({ pts: [[-11.6, -9.5], [11.6, -9.5], [12.4, -5.6], [0, -4.6], [-12.4, -5.6]], z: 14, h: 4, bevel: 1.4, ramp: C.gunmetal, group: 'visor', spec: true, grain: 0.4 }),
    P.box({ x: 0, y: -7.6, hx: 8.6, hy: 0.8, z: 18, h: 0.6, emit: C.eCyan, emitIdx: 1 }),
    // mandíbula con barba
    P.ell({ x: dx * 0.8, y: 9 + jaw * 0.6, z: 7, rx: 7.8, ry: 5.2, rz: 8, ramp: HAIR, bias: 1, group: 'beard' }),
    // cejas, nariz y pómulos
    ...[1, -1].flatMap((s) => [
      P.cap({ x0: dx + s * 1.8, y0: -2.4 + (rage || pain ? 1 : 0), z0: 16, x1: dx + s * 7, y1: -3.4 + (pain ? 1 : 0), z1: 13, r0: 1, r1: 0.7, ramp: HAIR, group: 'brow' + s }),
      P.ell({ x: dx + s * 5.6, y: 3.2, z: 11, rx: 3, ry: 2.4, rz: 3, ramp: SKIN, bias: 1, group: 'cheek' + s }),
    ]),
    P.cap({ x0: dx, y0: -1.5, z0: 14.6, x1: dx * 1.4, y1: 4.4, z1: 16.4, r0: 1.4, r1: 2.3, ramp: SKIN, bias: 1, group: 'nose' }),
  ];
  const im = render(prims, { w: FACE, h: FACE, cy: 17, amb: 0.1 }), r = rng(50 + dmg * 9 + look), X = FACE / 2, Y0 = 17;
  // ojos: el derecho es un implante de fósforo cian
  for (const s of [1, -1]) {
    const ex = Math.round(X + dx + s * 4.4 - 2), ey = Y0, shut = pain || (dmg >= 3 && s < 0);
    im.rect(ex, ey - 1, 4, 3, '#160805');
    if (shut) { im.rect(ex, ey, 4, 1, '#5a2c18'); continue; }
    im.rect(ex, ey, 4, 1 + (rage ? 1 : 0), s > 0 ? '#1aa0b8' : '#f0e4d0');
    const p = ex + (look === 1 ? 0 : look === 2 ? 2 : 1);
    im.rect(p, ey, 2, 1 + (rage ? 1 : 0), s > 0 ? '#b8fcff' : '#2a1408');
  }
  // boca
  const mx = Math.round(X + dx - 3), my = Y0 + 8;
  if (pain || rage) { im.rect(mx - 1, my, 8, 3 + Math.round(jaw / 2), '#1a0605'); im.rect(mx, my, 6, 1, '#f0e4d0'); if (rage) im.rect(mx, my + 2, 6, 1, '#d8c8a8'); }
  else im.rect(mx, my + 1, 6, 1, dmg > 2 ? '#1a0605' : '#4a1c12');
  // cicatriz y heridas progresivas
  im.line(X + dx - 8, Y0 - 5, X + dx - 5, Y0 + 5, '#f0b890');
  const B0 = ['#6a0c08', '#a01a10', '#d83420'];
  for (let k = 0; k < dmg * 4; k++) {
    const x = Math.floor(X + dx + (r() - 0.5) * 18), y = Math.floor(Y0 - 8 + r() * 14), len = 2 + r() * dmg * 2.2;
    for (let q = 0; q < len; q++) if (im.alpha(x, y + q)) im.set(x, y + q, B0[Math.floor(r() * 3)]);
    if (r() < 0.4 && im.alpha(x + 1, y)) im.set(x + 1, y, B0[1]);
  }
  if (dmg >= 2) { im.rect(X + dx - 1, Y0 + 5, 1, 4, B0[1]); im.rect(X + dx + 1, Y0 + 5, 1, 2 + dmg, B0[2]); }
  if (dmg >= 4) for (let y = 0; y < FACE; y++) for (let x = 0; x < FACE; x++) { const q = im.get(x, y); if (q && (x + y) % 2) im.set(x, y, [q[0] * 0.75, q[1] * 0.6, q[2] * 0.6, 255]); }
  return im;
}
function faceSheet() {
  const im = new Img(FACE * 5, FACE * 5);
  for (let d = 0; d < 5; d++) for (let l = 0; l < 5; l++) im.blit(face(l, d), l * FACE, d * FACE);
  return im;
}

module.exports = { FACE, faceSheet, UI, FILLS, fill, ICONS, weaponArt, logo, PORTRAITS };
