# Equilibrado de Hellfall: Survival

## Herramienta

`tools/sim/balance-bot.js` es un bot que juega partidas completas sin renderizar: se mueve, esquiva balas y áreas
telegrafiadas, usa el dash, cambia de arma, compra en la terminal y elige mejoras. Mide por oleada la duración, el
daño recibido, la economía y las peleas contra jefes, y desglosa el daño recibido por fuente. No escribe en el
guardado.

Uso (en la consola del navegador, con el juego abierto):

```js
const src = await fetch('tools/sim/balance-bot.js').then((r) => r.text()); (0, eval)(src);
HF.BalanceBot.batch([{ skill: 0.5, fresh: true }, { skill: 0.8, meta: true }]);
// cuando HF.BalanceBot.done sea true:
HF.BalanceBot.results
```

- `skill` (0–1): reflejos (esquiva, puntería, uso del dash).
- `fresh`: sin armas extra ni mejoras permanentes. `meta`: todas las armas y mejoras permanentes a medio nivel.

> El bot ve todas las balas a la vez y esquiva mejor que una persona: los resultados son una cota optimista.

## Problemas detectados y cambios

| Problema | Dato | Cambio |
| --- | --- | --- |
| Oleadas 1–4 lentas y sin riesgo | 0 de daño, hasta 40 s | Más enemigos (10/16), aparición más rápida y grupos de 3 |
| Oleadas que no terminaban | Oleada 9: 151 bajas frente a 63 previstas, 171 s | El Guardián invoca como máximo 3 veces |
| El Tejedor era la mayor fuente de daño | 130–270 por partida | Daño 11 → 9, cadencia y velocidad de la bola menores |
| Tus explosiones te mataban | Hasta 571 de autodaño por partida (escalaba con tus mejoras) | Máximo 10 de autodaño por explosión; cohetes y granadas al 20 % |
| Muro en la Fundición | Todos los perfiles morían entre las oleadas 13 y 16 | Artillero: daño 20 → 15, más lento y con más aviso; escoria 16 → 12 de daño/s |
| La Forja como muro | 140–230 de daño en menos de 1 min | Lluvia de escoria con un impacto menos, más aviso y charcos más débiles |
| Jefes demasiado fáciles | El Núcleo caía en 29 s | Vida de los jefes +30 %, Carcelero con más daño |
| Escalado tardío brusco | — | Vida y daño enemigos crecen más despacio; máx. 80 enemigos a la vez |
| Monedas sin uso | Hasta 4.700 sobrantes | Las monedas restantes dan núcleos al final (máx. 30) |
| **Fallo:** jefes atascados en esquinas | El Carcelero quedó 30+ min inmóvil | Detección de atasco: si no avanza ni ve al jugador, salta cerca de él |
| **Fallo:** enemigos dentro de muros | Un Parásito empujado dentro del borde bloqueaba la oleada | Recolisión tras los empujones y reubicación si queda atrapado 3 s |

## Resultado (tras los cambios)

> Medido con los 4 sectores del Acto I, antes de que existieran el Acto II, el Baluarte y el Repetidor.

| Perfil | Llega a | Duración |
| --- | --- | --- |
| Novato, sin progresión | Oleada ~19 (Fundición) | 12–16 min |
| Medio, sin progresión | Oleadas 24–33 | 24 min o más |
| Experto con progresión | Completa los 4 sectores del Acto I (45 oleadas) | ~60 min |

## Hielo y grietas gemelas

Partidas de 10 oleadas (jefe incluido) antes y después de cambiar los peligros de Criogenia y La Brecha. 10 por sector y versión, con las
mismas semillas y el perfil medio (`skill: 0.5, fresh: true`):

| Sector | Daño recibido por partida | Duración media, oleadas 1–9 | Muertes |
| --- | --- | --- | --- |
| Criogenia | 202 → 190 | 42 → 39 s | 0 → 0 |
| La Brecha | 251 → 221 | 47 → 46 s | 1 → 1 |

La dificultad se mantiene y ninguna oleada se atasca. En La Brecha los enemigos cruzan unas 34 veces por partida; el bot, solo una: las usa
como salida de emergencia, así que no mide lo que puede aprovecharlas una persona.

## Gas inflamable, mareas de escoria y más hielo

Mismo método y perfil. Laboratorios y Criogenia con 10 partidas por versión; Fundición con 20, porque ya era el sector más duro del Acto I:

| Sector | Daño recibido por partida | Duración media, oleadas 1–9 | Muertes |
| --- | --- | --- | --- |
| Laboratorios | 215 → 202 | 38 → 41 s | 1 → 0 |
| Fundición | 305 → 325 | 44 → 45 s | 10 → 10 |
| Criogenia (dos placas más) | 190 → 201 | 39 → 42 s | 0 → 0 |

En la Fundición los charcos quitan lo mismo que antes (unos 9 de vida por partida).

## Pendiente

Falta medir el Acto II con los mismos perfiles. Hasta ahora el bot solo ha comprobado que sus sectores y jefes funcionan, no que su
dificultad sea la adecuada.

La economía final sigue dejando monedas de sobra en partidas muy largas. Además, conviene validar estas cifras jugando
de verdad: el bot es mejor esquivando que una persona.
