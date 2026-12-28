'use strict';
/*
 * Arte de los sectores definidos por módulos. Cada archivo de esta carpeta exporta
 *   { ramps?, floors, walls, liquids, props, bosses }
 * con los mismos formatos que surfaces.js, tiles.js y bosses.js, y aquí se suman a esas tablas.
 * Las texturas de cada sector llevan su propia semilla: añadir uno no altera las de los demás.
 */
const SF = require('../surfaces');
const { PROPS } = require('../tiles');
const { BOSS_MODELS } = require('../bosses');

const SECTORS = ['quarantine', 'cistern', 'watchtower', 'umbral'];

SECTORS.forEach((id, i) => {
  const art = require('./' + id);
  const add = (table, extra, wrap = (x) => x) => {
    for (const k in extra || {}) {
      if (table[k]) throw new Error(`Arte de «${id}»: «${k}» ya existe`);
      table[k] = wrap(extra[k]);
    }
  };
  add(SF.FLOORS, art.floors, SF.ownSeed(100000 * (i + 1)));
  add(SF.STYLES, art.walls);
  add(SF.LIQUIDS, art.liquids);
  add(PROPS, art.props);
  add(BOSS_MODELS, art.bosses);
});

module.exports = { SECTORS };
