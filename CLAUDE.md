# Hellfall: Survival

Shooter cenital de supervivencia en HTML5 Canvas y JavaScript, en español. Se trabaja en local (Windows) y en la nube (Linux) con GitHub como punto común.

## Normas

- Sin dependencias ni paso de compilación. Scripts clásicos bajo el global `HF`: debe funcionar abriendo `index.html` con doble clic (`file://`).
- Arte original: nada de recursos de DOOM ni de otros juegos. Todo el arte sale de `tools/art/`.
- No edites a mano `assets/manifest.*` ni los PNG: cambia `tools/art/` y regenera.
- Textos del juego, documentación y commits en español.
- Un `push` a `main` actualiza la página pública (https://c4r127.github.io/hellfall-survival/). Pide permiso antes.
- En la nube, los cambios van a la rama `nube`, nunca directos a `main`. Al empezar, parte de `nube` y trae lo último de `main`; al terminar, súbelos a `nube`. Si el entorno solo te deja subir a tu propia rama, propón unirla a `nube`. A `main` se pasan cuando el usuario lo pide.
- Al añadir un script del juego, inclúyelo en `index.html`.
- Cooperativo (2–5 jugadores): los demás están en `g.mates`, que puede tener de 0 a 4. Si `HF.Coop.client` es verdadero, enemigos, objetos y oleadas llegan del anfitrión y no se simulan (ver la cabecera de `js/coop.js`). Los enemigos usan `g.target(this)`, no `g.player`. Al cambiar los mensajes, sube `VERSION` en ese archivo.

## Comandos

- Jugar: `python -m http.server 8765` (en Linux, `python3`) y abrir `http://localhost:8765`.
- Comprobar los sectores (mapas, assets, historia, jefes): `node tools/check-sectors.js`
- Regenerar arte: `node tools/build-assets.js [player enemies bosses fx world ui]`. Indica solo lo que cambiaste; completo tarda unos 30 s.
- Vista previa de enemigos: `node tools/preview/p_enemies.js [ids]`
- Dificultad: `tools/sim/balance-bot.js` se inyecta en la página y juega solo (instrucciones al principio del archivo).

## Dónde está cada cosa

- `js/`: juego. `js/sectors/`: un módulo por sector del Acto II, con `registry.js` para añadir más; su arte va en `tools/art/sectors/`.
- `README.md`: contenido, estructura y cómo ampliar el juego. `docs/`: dirección de arte y equilibrado.
