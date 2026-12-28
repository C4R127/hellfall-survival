'use strict';
/*
 * Registro de sectores por módulos. Para añadir un nivel nuevo:
 *   1. js/sectors/<id>.js con HF.addSector({...}) (copia uno de los existentes)
 *   2. tools/art/sectors/<id>.js con sus suelos, muros, líquido, objetos y jefe
 *   3. <script src="js/sectors/<id>.js"> en index.html, en el orden en que se recorre
 *   4. node tools/build-assets.js world bosses && node tools/check-sectors.js
 * Menú, archivo, logros, radio, evacuación y niveles de dificultad se ajustan solos.
 */
(function (HF) {
  /** Texto corrompido de La Señal. */
  HF.glitch = (s) => [...s].map((c) => c + '\u0337').join('');

  /**
   * def = {
   *   id, act, code, name, desc            identificación y textos del menú
   *   hazard: { id, name, dps, slow, bubble, light, shine, tip?, pulse?: {on, off}, grip?, portal?, gas?, tide?, hurts?, jam?, well? }   charcos (mecánicas propias: ver pools.js)
   *   fauna: [tipos]                       criaturas frecuentes (ver EARLY en waveManager.js)
   *   layout(B), zone(tx, ty), wall(tx, ty), floors, nearWall, poolFloor, props, pipes?
   *   accent, lamp, darkness, seed
   *   boss: { id, name, hp, speed, r, dmg, …, patterns }     ver BOSSES en boss.js
   *   story: { arrive, waves, lowHp?, bossSpawn, bossFinal, bossScene, ending?, logs: [[título, texto] × 4] }
   * }
   */
  HF.addSector = function (def) {
    const { hazard, boss, story, ...sector } = def;
    const need = (ok, what) => { if (!ok) throw new Error(`Sector «${def.id}»: falta ${what}`); };
    need(def.id && !HF.SECTORS[def.id], 'un id único');
    need(hazard && hazard.id, 'hazard');
    need(boss && boss.id && typeof boss.patterns === 'function', 'boss con patterns()');
    need(story && story.bossScene && Array.isArray(story.logs), 'story con bossScene y logs');
    HF.POOL_KINDS[hazard.id] = hazard;
    HF.BOSSES[boss.id] = { sprite: boss.id, ...boss };
    HF.FX.FAMILY[boss.id] = boss.family || 'crimson';
    HF.SECTORS[def.id] = { ...sector, fauna: def.fauna || [], pool: hazard.id, boss: boss.id };
    HF.SECTOR_ORDER.push(def.id);
    HF.Story.register(def.id, boss.id, story);
  };
})(window.HF);
