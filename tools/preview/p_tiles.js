/* Muestra de suelos (2×2 cada uno), muros con cara frontal y líquidos: node tools/preview/p_tiles.js */
const { Img } = require('../lib/image');
const S = require('../art/surfaces');
require('../art/sectors');
const names = Object.keys(S.FLOORS), cols = 9, cell = 70;
const rows = Math.ceil(names.length / cols), styles = Object.keys(S.STYLES);
const im = new Img(Math.max(cols * cell, Object.keys(S.LIQUIDS).length * 134), rows * cell + styles.length * 72 + 70);
names.forEach((n, i) => { for (let k = 0; k < 4; k++) im.blit(S.FLOORS[n](), (i % cols) * cell + (k % 2) * 32, Math.floor(i / cols) * cell + (k >> 1) * 32); });
styles.forEach((st, j) => {
  const y = rows * cell + j * 72;
  for (let x = 0; x < 18; x++) { im.blit(S.wallTile(st, 1, x % 4), x * 32, y); im.blit(S.wallTile(st, x === 0 ? 12 : x === 17 ? 6 : 4, x % 5 === 2 ? 3 : x % 3), x * 32, y + 32); }
});
Object.keys(S.LIQUIDS).forEach((l, i) => { const q = S.liquid(l); for (let y = 0; y < 64; y++) for (let x = 0; x < 128; x++) im.set(i * 134 + x, rows * cell + styles.length * 72 + 2 + y, q.get(x, y)); });
im.scaled(2).save('tools/preview/out_tiles.png');
