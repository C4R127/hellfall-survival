'use strict';
/*
 * Genera todos los recursos gráficos de Hellfall: Survival en assets/ y su manifiesto.
 *   node tools/build-assets.js                 → todo (las secciones se generan en paralelo)
 *   node tools/build-assets.js world ui        → solo esas secciones (player, enemies, bosses, fx, world, ui)
 * Sin dependencias: solo Node (zlib) y los módulos de tools/lib y tools/art.
 */
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawn } = require('child_process');
const { Img } = require('./lib/image');
const { render, sheet } = require('./lib/model');
const PL = require('./art/player');
const { ENEMY_MODELS } = require('./art/enemies');
const { BOSS_MODELS } = require('./art/bosses');
const FX = require('./art/fx');
const TL = require('./art/tiles');
const SF = require('./art/surfaces');
const UIA = require('./art/ui');
const FONT = require('./art/font');
require('./art/sectors'); // suma suelos, muros, objetos y jefes de los sectores por módulos

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'assets');
const TAU = Math.PI * 2;

const newManifest = () => ({ version: 2, sheets: {}, images: {}, atlases: {}, font: null });
let manifest = newManifest();

function save(img, rel) {
  const file = path.join(OUT, rel);
  img.save(file);
  return 'assets/' + rel.replace(/\\/g, '/');
}

/** Hoja animada: anims = { nombre: { frames, fps, loop } }, fn(dirIndex, anim, frame) → Img */
function buildSheet(id, rel, dirs, fw, fh, anims, fn, meta) {
  const order = Object.keys(anims);
  const rows = [];
  const am = {};
  for (const a of order) {
    am[a] = { row: rows.length, frames: anims[a].frames, fps: anims[a].fps, loop: anims[a].loop };
    for (let f = 0; f < anims[a].frames; f++) rows.push([a, f]);
  }
  const img = sheet(dirs, rows.length, fw, fh, (c, r) => fn(c, rows[r][0], rows[r][1]));
  manifest.sheets[id] = { path: save(img, rel), fw, fh, dirs, anims: am, ...(meta ? { meta } : {}) };
}
function image(id, img, rel, meta) {
  manifest.images[id] = { path: save(img, rel), w: img.w, h: img.h, ...(meta ? { meta } : {}) };
}
const dirAngle = (c, dirs) => (c / dirs) * TAU;
const t0 = Date.now();
const log = (s) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}s] ${s}`);

// carpetas que regenera cada sección (se vacían antes de escribir)
const DIRS = {
  player: ['sprites/player'], enemies: ['sprites/enemies'], bosses: ['sprites/bosses'],
  fx: ['sprites/projectiles', 'sprites/effects', 'sprites/pickups'],
  world: ['tilesets', 'sprites/props'], ui: ['ui'],
};
// las secciones pesadas se reparten entre varios procesos: cada uno genera una de cada N criaturas
const SHARDS = { bosses: 8, enemies: 3 };
let shard = 0, shards = 1;
const mine = (models) => Object.keys(models).filter((_, i) => i % shards === shard);
const SECTIONS = {
/* ======================= PROTAGONISTA ======================= */
player() {
// el compañero del cooperativo usa las mismas hojas con otro uniforme
for (const [id, dir, dress] of [['player', 'sprites/player/', (p) => p], ['mate', 'sprites/player/mate/', PL.mateSuit]]) {
buildSheet(id + '_legs', dir + 'legs.png', 8, 32, 32,
  { idle: { frames: 1, fps: 1, loop: true }, walk: { frames: 6, fps: 11, loop: true }, run: { frames: 6, fps: 15, loop: true } },
  (c, a, f) => render(dress(PL.legs(a, f)), { w: 32, h: 32, angle: dirAngle(c, 8) }));
for (const w of Object.keys(PL.WEAPONS)) {
  const W = PL.WEAPONS[w]();
  buildSheet(id + '_' + w, `${dir}torso_${w}.png`, 32, 48, 48,
    { idle: { frames: 2, fps: 1.6, loop: true }, shoot: { frames: 2, fps: 22, loop: false }, reload: { frames: 4, fps: 6, loop: false }, hurt: { frames: 1, fps: 1, loop: false } },
    (c, a, f) => render(dress(PL.torso(w, a, f)), { w: 48, h: 48, angle: dirAngle(c, 32) }),
    { muzzle: W.muzzle });
}
buildSheet(id + '_death', dir + 'death.png', 8, 48, 48, { death: { frames: PL.DEATH_FRAMES, fps: 10, loop: false } },
  (c, a, f) => render(dress(PL.death(f)), { w: 48, h: 48, angle: dirAngle(c, 8) }));
}
},

/* ======================= ENEMIGOS ======================= */
enemies() {
const ENEMY_NAMES = { crawler: 'wanderer', stalker: 'stalker', brute: 'colossus', spitter: 'weaver', bloater: 'incinerator', warlock: 'guardian', phantom: 'phantom', mortar: 'mortar', swarm: 'parasite', riot: 'bulwark', relay: 'repeater' };
for (const id of mine(ENEMY_MODELS)) {
  const m = ENEMY_MODELS[id];
  const anims = {};
  for (const a in m.anims) anims[a] = { frames: m.anims[a], fps: m.fps[a], loop: a === 'idle' || a === 'move' };
  for (const elite of [false, true]) {
    const k = elite ? 1.25 : 1;
    const size = Math.ceil((m.size * k) / 2) * 2;
    buildSheet('enemy_' + id + (elite ? '_elite' : ''), `sprites/enemies/${ENEMY_NAMES[id]}/${ENEMY_NAMES[id]}${elite ? '_elite' : ''}.png`, 8, size, size, anims,
      (c, a, f) => render(m.fn(a, f, elite), { w: size, h: size, angle: dirAngle(c, 8), scale: (m.scale || 1) * k }));
  }
}
},

/* ======================= JEFES ======================= */
bosses() {
const BOSS_NAMES = { herald: 'jailer', matriarch: 'rupture_core', forge: 'living_forge', archon: 'void_archon' };
for (const id of mine(BOSS_MODELS)) {
  const m = BOSS_MODELS[id];
  const anims = {};
  for (const a in m.anims) anims[a] = { frames: m.anims[a], fps: m.fps[a], loop: a === 'idle' || a === 'move' };
  for (const rage of [false, true]) {
    buildSheet('boss_' + id + (rage ? '_rage' : ''), `sprites/bosses/${m.file || BOSS_NAMES[id]}${rage ? '_rage' : ''}.png`, 8, m.size, m.size, anims,
      (c, a, f) => render(m.fn(a, f, rage), { w: m.size, h: m.size, angle: dirAngle(c, 8) }));
  }
}
},

/* ======================= PROYECTILES Y EFECTOS ======================= */
fx() {
for (const id in FX.PROJ) {
  const d = FX.PROJ[id];
  buildSheet('proj_' + id, `sprites/projectiles/${id}.png`, d.dirs, d.size, d.size, { fly: { frames: d.frames, fps: 12, loop: true } },
    (c, a, f) => d.fn(dirAngle(c, d.dirs), f));
}
for (const style in FX.MUZZLE) {
  buildSheet('muzzle_' + style, `sprites/effects/muzzle_${style}.png`, 16, 28, 28, { play: { frames: 2, fps: 30, loop: false } },
    (c, a, f) => FX.directional(28, dirAngle(c, 16), f, FX.MUZZLE[style]));
}
for (const id in FX.EFFECTS) {
  const d = FX.EFFECTS[id];
  buildSheet('fx_' + id, `sprites/effects/${id}.png`, 1, d.size, d.size, { play: { frames: d.frames, fps: d.fps, loop: false } }, (c, a, f) => d.fn(f));
}
for (const col in FX.BLOOD) {
  const im = new Img(FX.SPLAT * 6, FX.SPLAT);
  for (let v = 0; v < 6; v++) im.blit(FX.splat(FX.BLOOD[col], 100 + v * 7 + col.length), v * FX.SPLAT, 0);
  image('decal_' + col, im, `sprites/effects/decals/blood_${col}.png`, { variants: 6, w: FX.SPLAT });
}
{ const im = new Img(128, 64); im.blit(FX.scorch(5), 0, 0); im.blit(FX.scorch(9), 64, 0); image('decal_scorch', im, 'sprites/effects/decals/scorch.png', { variants: 2, w: 64 }); }
for (const [id, w, h] of [['s', 22, 10], ['m', 30, 14], ['l', 56, 22], ['xl', 96, 36]]) image('shadow_' + id, FX.shadow(w, h), `sprites/effects/shadow_${id}.png`);

/* ======================= OBJETOS RECOGIBLES ======================= */
for (const id in FX.PICKUPS) {
  const d = FX.PICKUPS[id];
  const frames = d.frames || 4;
  buildSheet('pickup_' + id, `sprites/pickups/${id}.png`, 1, d.size, d.size, { idle: { frames, fps: id === 'barrel' ? 6 : 5, loop: true } },
    (c, a, f) => render(d.fn(f), { w: d.size, h: d.size }));
}
},

/* ======================= ESCENARIO ======================= */
world() {
{
  // cada suelo tiene varias versiones con distinta suciedad para que no se note la repetición
  const names = Object.keys(SF.FLOORS), variants = 4;
  const atlas = new Img(variants * 32, names.length * 32);
  names.forEach((n, i) => { for (let v = 0; v < variants; v++) atlas.blit(SF.FLOORS[n](), v * 32, i * 32); });
  manifest.atlases.floors = { path: save(atlas, 'tilesets/floors/floors.png'), tile: 32, variants, names };
}
for (const style in SF.STYLES) {
  const atlas = new Img(16 * 32, SF.WALL_VARIANTS * 32);
  for (let v = 0; v < SF.WALL_VARIANTS; v++) for (let m = 0; m < 16; m++) atlas.blit(SF.wallTile(style, m, v), m * 32, v * 32);
  manifest.atlases['walls_' + style] = { path: save(atlas, `tilesets/walls/walls_${style}.png`), tile: 32, masks: 16, variants: SF.WALL_VARIANTS };
}
for (const id in SF.LIQUIDS) manifest.atlases['liquid_' + id] = { path: save(SF.liquid(id), `tilesets/liquids/${id}.png`), tile: SF.LIQUID_SIZE, frames: SF.LIQUID_FRAMES };
for (const id in TL.PROPS) {
  const folder = id.startsWith('stencil') || id.startsWith('sign') || id === 'wall_screen' ? 'tilesets/industrial' : id.startsWith('door') ? 'tilesets/doors' : 'sprites/props';
  image('prop_' + id, TL.PROPS[id](), `${folder}/${id}.png`);
}
buildSheet('turret', 'sprites/props/turret_head.png', 32, 40, 40, { idle: { frames: 1, fps: 1, loop: true }, shoot: { frames: 1, fps: 1, loop: false } },
  (c, a) => render(TL.turretHead(a === 'shoot'), { w: 40, h: 40, angle: dirAngle(c, 32) }));
},

/* ======================= INTERFAZ ======================= */
ui() {
for (const id in UIA.UI) image('ui_' + id, UIA.UI[id](), `ui/panels/${id}.png`);
for (const id in UIA.FILLS) image('fill_' + id, UIA.fill(UIA.FILLS[id]), `ui/bars/fill_${id}.png`);
for (const id in UIA.ICONS) image('icon_' + id, UIA.ICONS[id], `ui/icons/${id}.png`);
for (const id in UIA.PORTRAITS) image('portrait_' + id, UIA.PORTRAITS[id](), `ui/portraits/${id}.png`);
for (const w of Object.keys(PL.WEAPONS)) image('weapon_' + w, UIA.weaponArt(w), `ui/weapons/${w}.png`);
image('k7_face', UIA.faceSheet(), 'ui/hud/k7_face.png', { w: UIA.FACE });
image('logo', UIA.logo(), 'ui/logo/logo.png');
{
  const f = FONT.fontSheets();
  manifest.font = {
    fill: save(f.fill, 'ui/font/font_fill.png'), shadow: save(f.shadow, 'ui/font/font_shadow.png'),
    chars: FONT.CHARS, cw: f.cw, ch: f.ch, advance: FONT.GW + 1,
  };
}
},
};

/* ======================= EJECUCIÓN ======================= */
const NAMES = Object.keys(SECTIONS);
const PART = '--part=';
const partArg = process.argv.find((a) => a.startsWith(PART));

if (partArg) {
  // proceso hijo: genera una sección y devuelve su trozo de manifiesto al padre
  const [name, k, n] = partArg.slice(PART.length).split(':');
  shard = Number(k); shards = Number(n);
  SECTIONS[name]();
  process.send(manifest);
} else {
  const wanted = process.argv.slice(2);
  const bad = wanted.filter((n) => !SECTIONS[n]);
  if (bad.length) { console.error(`Sección desconocida: ${bad.join(', ')}. Disponibles: ${NAMES.join(', ')}`); process.exit(1); }
  build(wanted.length ? wanted : NAMES).catch((e) => { console.error(e.message); process.exit(1); });
}

function runPart(job) {
  return new Promise((ok, fail) => {
    let part = null;
    const p = spawn(process.execPath, [__filename, PART + job.join(':')], { stdio: ['ignore', 'inherit', 'inherit', 'ipc'] });
    p.on('message', (m) => { part = m; });
    p.on('error', fail);
    p.on('close', (code) => {
      if (code || !part) { fail(new Error(`La sección "${job[0]}" ha fallado`)); return; }
      log(job[2] > 1 ? `${job[0]} (${job[1] + 1}/${job[2]})` : job[0]);
      ok(part);
    });
  });
}

async function build(names) {
  for (const n of names) for (const d of DIRS[n]) fs.rmSync(path.join(OUT, d), { recursive: true, force: true });
  // los trabajos más lentos primero; se usa como mucho la mitad de los núcleos
  const queue = ['bosses', 'enemies', 'player', 'ui', 'world', 'fx'].filter((n) => names.includes(n))
    .flatMap((n) => Array.from({ length: SHARDS[n] || 1 }, (_, k) => [n, k, SHARDS[n] || 1]));
  const parts = [];
  const worker = async () => { while (queue.length) { const job = queue.shift(); parts.push([job, await runPart(job)]); } };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(8, os.cpus().length >> 1)) }, worker));
  // orden estable del manifiesto, sin depender de qué proceso termina antes
  parts.sort(([a], [b]) => NAMES.indexOf(a[0]) - NAMES.indexOf(b[0]) || a[1] - b[1]);

  // en una generación parcial se conserva del manifiesto anterior lo que no se ha tocado
  const file = path.join(OUT, 'manifest.json');
  const out = newManifest();
  if (names.length < NAMES.length) {
    const old = JSON.parse(fs.readFileSync(file, 'utf8'));
    const touched = (p) => names.some((n) => DIRS[n].some((d) => p.startsWith(`assets/${d}/`)));
    for (const k of ['sheets', 'images', 'atlases']) for (const id in old[k]) if (!touched(old[k][id].path)) out[k][id] = old[k][id];
    if (!names.includes('ui')) out.font = old.font;
  }
  for (const [, part] of parts) {
    for (const k of ['sheets', 'images', 'atlases']) Object.assign(out[k], part[k]);
    if (part.font) out.font = part.font;
  }
  // siempre en orden alfabético: una generación parcial y una completa dejan el mismo archivo
  for (const k of ['sheets', 'images', 'atlases']) out[k] = Object.fromEntries(Object.keys(out[k]).sort().map((id) => [id, out[k][id]]));

  // comprobación: todas las rutas registradas existen
  const paths = [...Object.values(out.sheets), ...Object.values(out.images), ...Object.values(out.atlases)].map((x) => x.path).concat(out.font.fill, out.font.shadow);
  const missing = paths.filter((p) => !fs.existsSync(path.join(ROOT, p)));
  if (missing.length) throw new Error('Faltan archivos: ' + missing.join(', '));

  fs.writeFileSync(file, JSON.stringify(out, null, 1));
  fs.writeFileSync(path.join(OUT, 'manifest.js'),
    '/* Generado por tools/build-assets.js — no editar a mano. Copia de manifest.json para poder abrir el juego con file:// */\n' +
    'window.HF_ASSET_MANIFEST = ' + JSON.stringify(out) + ';\n');
  const kb = paths.reduce((t, p) => t + fs.statSync(path.join(ROOT, p)).size, 0) / 1024;
  log(`${paths.length} archivos PNG · ${kb.toFixed(0)} KB · ${Object.keys(out.sheets).length} hojas animadas · ${Object.keys(out.images).length} imágenes`);
}
