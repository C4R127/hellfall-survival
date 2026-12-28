'use strict';
/*
 * Comprueba que cada sector está completo: node tools/check-sectors.js
 * Carga el código del juego sin navegador, genera cada mapa y revisa recursos, historia y jefe.
 */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

const el = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : el()), set: () => true, apply: () => el(), construct: () => el() });
const window = { HF: {}, addEventListener() {}, matchMedia: () => ({ matches: false, addEventListener() {} }) };
const ctx = vm.createContext({ window, document: el(), navigator: { userAgent: '', maxTouchPoints: 0 }, localStorage: { getItem: () => null, setItem() {} }, console, performance, Image: function () {}, setTimeout, requestAnimationFrame() {}, URL, Math });
ctx.self = window;
const html = read('index.html');
const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]).filter((f) => !/main\.js$|audio\/manifest/.test(f));
for (const f of scripts) {
  try { vm.runInContext(read(f), ctx, { filename: f }); } catch (e) { console.error(`✗ ${f}: ${e.message}`); process.exitCode = 1; }
}
const HF = window.HF, M = window.HF_ASSET_MANIFEST, errors = [], T = 32;
const listed = new Set(scripts);
for (const f of fs.readdirSync(path.join(ROOT, 'js/sectors'))) if (!listed.has('js/sectors/' + f)) errors.push(`js/sectors/${f} no está en index.html`);

for (const id of HF.SECTOR_ORDER) {
  const S = HF.SECTORS[id], bad = (m) => errors.push(`${id}: ${m}`);
  const image = (n) => { if (!M.images[n]) bad(`falta la imagen ${n}`); };
  const atlas = (n) => { if (!M.atlases[n]) bad(`falta el atlas ${n}`); };

  // mapa
  const g = Object.create(HF.GameMap.prototype);
  Object.assign(g, { sector: S, T, W: 76, H: 56, pw: 76 * T, ph: 56 * T, grid: new Uint8Array(76 * 56) });
  g.generate();
  const free = g.grid.filter((t) => t === 0).length;
  if (free < 1500) bad(`solo ${free} casillas de suelo accesibles`);
  if (g.spawnVents.length < 8) bad(`solo ${g.spawnVents.length} rejillas útiles`);
  if (g.barrelSpots.length < 6) bad(`solo ${g.barrelSpots.length} barriles libres`);
  if (!g.isFreeCircle(g.playerStart.x, g.playerStart.y, 40)) bad('la salida del jugador está bloqueada');
  if (g.inToxic(g.playerStart.x, g.playerStart.y)) bad('hay un charco en la salida del jugador');
  if (!g.stencils.length) bad('sin rótulo en el suelo');

  // las mareas, en su punto más alto, no deben invadir muros ni objetos
  const tide = HF.POOL_KINDS[S.pool] && HF.POOL_KINDS[S.pool].tide;
  if (tide) for (const t of g.toxic) {
    const R = t.r * tide.high;
    for (let a = 0; a < 64; a++) if (g.solidAt(t.x + Math.cos(a / 64 * Math.PI * 2) * R, t.y + Math.sin(a / 64 * Math.PI * 2) * R)) { bad(`la marea del charco ${t.x / T},${t.y / T} llega a un muro u objeto`); break; }
  }

  // pasos de una sola casilla en los muros: las criaturas grandes no caben
  const wall = (x, y) => g.tileAt(x, y) === 1, tight = [];
  for (let y = 2; y < 54; y++) for (let x = 2; x < 74; x++) {
    if (g.tileAt(x, y) !== 0) continue;
    if ((wall(x - 1, y) && wall(x + 1, y)) || (wall(x, y - 1) && wall(x, y + 1))) tight.push(`${x},${y}`);
  }
  if (tight.length) bad(`pasos demasiado estrechos entre muros en ${tight.slice(0, 6).join(' · ')}`);

  // recursos
  const zones = new Set(), walls = new Set();
  for (let y = 0; y < 56; y++) for (let x = 0; x < 76; x++) { zones.add(S.zone(x, y)); walls.add(S.wall(x, y)); }
  const floors = new Set(M.atlases.floors.names);
  for (const z of zones) { if (!S.floors[z]) bad(`la zona «${z}» no tiene suelos`); else for (const [n] of S.floors[z]) if (!floors.has(n)) bad(`falta el suelo ${n}`); }
  for (const n of [...S.nearWall, S.poolFloor]) if (!floors.has(n)) bad(`falta el suelo ${n}`);
  for (const w of walls) atlas('walls_' + w);
  for (const t of g.toxic) atlas('liquid_' + t.liquid);
  const K = HF.POOL_KINDS[S.pool] || {};
  if (K.gas) { atlas('liquid_toxic_burn'); for (const t of g.toxic) atlas(`liquid_${t.liquid}_spent`); }
  if (K.well) for (const [n, p] of [['la salida', g.playerStart], ['la terminal', g.terminal]]) if (HF.Pools.wellAt(g, p.x, p.y)) bad(`un vacío alcanza ${n}`);
  if (!HF.POOL_KINDS[S.pool]) bad(`peligro «${S.pool}» sin definir`);
  else if (HF.POOL_KINDS[S.pool].portal) { // cada grieta con una única gemela y salida libre en todas direcciones
    Object.assign(g, { flow: new Uint16Array(76 * 56), queue: new Int32Array(76 * 56) });
    g.updateFlow(g.playerStart.x, g.playerStart.y);
    for (const t of g.toxic) {
      const at = `la grieta ${t.x / T},${t.y / T}`;
      if (g.toxic.filter((o) => o.pair === t.pair).length !== 2) bad(`${at} no tiene una única pareja`);
      for (let a = 0; a < 8; a++) if (!HF.Pools.exit(g, t, 30, a * Math.PI / 4)) bad(`${at} no tiene salida libre`);
    }
  }
  for (const k in S.props) image(S.props[k]);
  for (const [n] of g.stencils) image('prop_' + n);
  for (const t of S.fauna) if (!HF.ENEMIES[t]) bad(`fauna desconocida: ${t}`);
  if (!HF.ACTS[S.act]) bad(`acto ${S.act} sin nombre`);

  // criaturas: hojas, familia de sangre y aviso por radio
  for (const t of S.fauna) {
    for (const e of ['', '_elite']) if (!M.sheets['enemy_' + t + e]) bad(`falta la hoja enemy_${t}${e}`);
    if (!HF.FX.BLOOD[HF.FX.FAMILY[t]]) bad(`${t} no tiene familia de sangre`);
  }

  // jefe
  const b = HF.BOSSES[S.boss];
  if (!b) bad(`jefe «${S.boss}» sin definir`);
  else {
    for (const k of ['name', 'hp', 'speed', 'r', 'dmg', 'keep', 'color', 'summon', 'patterns']) if (b[k] === undefined) bad(`al jefe le falta ${k}`);
    if (!HF.ENEMIES[b.summon[0]]) bad(`el jefe invoca un tipo desconocido: ${b.summon[0]}`);
    for (const s of ['', '_rage']) if (!M.sheets['boss_' + S.boss + s]) bad(`falta la hoja boss_${S.boss}${s}`);
    if (!HF.FX.BLOOD[HF.FX.FAMILY[S.boss]]) bad('el jefe no tiene familia de sangre');
  }

  // historia
  const St = HF.Story, R = St.SECTOR_RADIO[id], BR = St.BOSS_RADIO[S.boss], E = St.ENDINGS[S.boss];
  if (!R || !R.arrive.length) bad('sin mensaje de llegada');
  if (!BR || !BR.spawn || !BR.final) bad('sin radio del jefe');
  const lines = [...(R ? [...R.arrive, ...Object.values(R.waves).flat()] : []), ...(BR ? [...BR.spawn, ...BR.final] : [])];
  for (const [sp] of lines) if (!St.SPEAKERS[sp]) bad(`voz desconocida: ${sp}`);
  for (const s of [...(St.BOSS_SCENES[S.boss] || []), ...(E ? E.slides : [])]) {
    if (s.art.startsWith('portrait_')) image(s.art); else if (s.art.startsWith('boss_') && !M.sheets[s.art]) bad(`escena sin imagen: ${s.art}`);
    if (s.speaker && !St.SPEAKERS[s.speaker]) bad(`voz desconocida: ${s.speaker}`);
  }
  if (!(St.BOSS_SCENES[S.boss] || []).length) bad('sin escena tras el jefe');
  if (E && !HF.UpgradeSystem.ACHIEVEMENTS.some((a) => a.id === E.achievement)) bad(`el logro «${E.achievement}» no existe`);
  const logs = St.LOGS.filter((l) => l.sector === id).length;
  if (logs !== 4) bad(`tiene ${logs} registros (deben ser 4)`);
  console.log(`${id.padEnd(12)} ${S.code.padEnd(10)} ${String(free).padStart(4)} casillas · ${g.spawnVents.length} rejillas · ${g.barrelSpots.length} barriles · ${b ? b.name : '?'}`);
}
if (errors.length) { console.error('\n' + errors.map((e) => '✗ ' + e).join('\n')); process.exitCode = 1; } else console.log(`\n✓ ${HF.SECTOR_ORDER.length} sectores completos`);
