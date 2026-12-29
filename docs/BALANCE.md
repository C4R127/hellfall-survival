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
- `tree: 'full'`: árbol de mejoras completo. `power`: `'flame'`, `'cryo'` o `'turret'`.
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

## Poderes y árbol de mejoras

Sin nada comprado, el juego es idéntico al anterior (misma partida del bot, fotograma a fotograma).

**Con todo comprado.** 5 partidas de 20 oleadas desde Laboratorios, `skill: 0.5`, todas las armas. Nadie muere en ningún caso:

| Mejoras | Coste total | Daño recibido por partida |
| --- | --- | --- |
| Lista antigua (7 mejoras) | 1857 núcleos | 569 |
| Árbol + Llamarada | 3265 | 254 |
| Árbol + Criopulso | 3265 | 349 |
| Árbol + Torreta | 3265 | 299 |

La primera versión de la Llamarada lo dejaba en 216 y el Criopulso en 513: se bajó la Llamarada (22 → 14 por golpe, quemadura 18 → 10 y recarga 14 → 18 s) y el daño de la
Torreta (12 → 10), y se acortó la recarga del Criopulso (18 → 15 s).

**Con el primer poder recién desbloqueado.** 10 partidas de 10 oleadas en la Fundición, el sector más duro del Acto I:

| Poder | Daño recibido por partida | Muertes |
| --- | --- | --- |
| Ninguno | 318 | 6 |
| Llamarada | 273 | 1 |
| Criopulso | 315 | 3 |
| Torreta | 245 | 3 |

## Escoria para todos y peligros del Acto II

Partidas de 10 oleadas (`skill: 0.5, fresh: true`) antes y después; 10 por versión, y 20 en Cuarentena:

| Sector | Daño recibido por partida | Duración media, oleadas 1–9 | Muertes |
| --- | --- | --- | --- |
| Fundición (la escoria quema a los enemigos) | 318 → 327 | 45 → 45 s | 6 → 4 |
| Cuarentena (cultivo) | 285 → 275 | 49 → 50 s | 6 → 6 |
| Atalaya (estática) | 291 → 304 | 51 → 51 s | 1 → 0 |
| Umbral (vacío) | 207 → 211 | 45 → 46 s | 0 → 1 |

La primera versión del vacío quitaba 143 de vida por partida: se bajó su daño (15 → 9 por segundo) y su tirón, y el bot aprendió a
contrarrestarlo. El bot no se esconde en la estática ni quema cultivos a propósito, así que no mide ese provecho.

## Partidas completas y Acto II

37 partidas desde la oleada 1, atravesando los sectores en orden (`maxWave: 80, maxMinutes: 150`). «Progreso» lleva todas las armas, unas
2–3 mejoras de cada en los primeros pasos del árbol y el Criopulso. «Veterano», el árbol completo y la Llamarada.

| Perfil | Partidas | Muere en Acto I | Llega al Acto II | Lo termina |
| --- | --- | --- | --- | --- |
| Novato, sin mejoras (`skill 0.5`) | 10 | 10 (7 en la Fundición) | 0 | 0 |
| Medio, sin mejoras (`skill 0.8`) | 9 | 9 (5 en la Fundición) | 0 | 0 |
| Progreso (`skill 0.5`) | 13 | 7 | 6 | 0 (5 mueren en Cuarentena) |
| Veterano (`skill 0.8`) | 5 | 0 | 5 | 2 (2 mueren; 1 se cortó en la oleada 68) |

No se cuentan 4 partidas que el límite de tiempo de la medición cortó a medias (3 de veterano y 1 de progreso).

**Daño recibido por oleada normal y pelea con el jefe**, perfil veterano:

| Sector | Oleadas | Daño por oleada | Jefe: duración | Jefe: daño |
| --- | --- | --- | --- | --- |
| Laboratorios | 1–9 | 2 | 41 s | 9 |
| Fundición | 11–19 | 31 | 43 s | 34 |
| Criogenia | 21–29 | 32 | 29 s | 15 |
| La Brecha | 31–39 | 57 | 29 s | 18 |
| Cuarentena | 41–49 | 107 | 43 s | 31 |
| Cisterna | 51–59 | 113 | 29 s | 37 |
| Atalaya | 61–69 | 182 | 48 s | 45 |
| Umbral | 71–79 | 227 | 41 s | 141 |

Conclusiones:

- **La dificultad la marca el número de oleada, no el sector.** Con las mismas 6 partidas guardadas en la oleada 40 (perfil progreso, dos veces
  cada una), el daño por oleada es 248 en Cuarentena, 246 en Laboratorios, 238 en la Cisterna y 241 en La Brecha.
- **Los jefes son un respiro.** Desde Criogenia su pelea quita menos que una oleada normal: el daño del jugador crece mucho más que su vida
  (+4 % por oleada). Prueba en una copia con +9 %: 45 → 54 s en Cuarentena, 31 → 51 s en Atalaya y 42 → 61 s en Umbral, sin más muertes.
- ~~Las monedas sobran.~~ Era un fallo del bot, que nunca compraba módulos de mejora. Ver «Núcleos y monedas».
- **Tus propias explosiones** son la primera fuente de daño en el Acto II, pero unos dos tercios son cohetes que el bot dispara demasiado
  cerca. Es un defecto del bot más que del juego.

Muestra pequeña, sobre todo en los dos últimos sectores (5 y 3 partidas): sirve para ver tendencias, no diferencias finas.

## Fundición más suave y jefes tardíos más resistentes

- **Oleadas 11–20:** 20 % menos enemigos (el salto era de 63 en la oleada 9 a 89 en la 11) y 25 % menos daño de Acechadores y Tejedores. Bajar solo
  el daño no cambiaba nada. Retomando las mismas partidas guardadas a la entrada de la Fundición, sin mejoras y solo con las tres armas iniciales,
  mueren 14 de 38 en vez de 20 de 34. (Una primera medición dio 11 de 46, pero con todas las armas desbloqueadas.)
- **Jefes:** su vida sube un 4 % por oleada hasta la 20 y un 10 % después. Con el perfil veterano duran 52 s en La Brecha, 57 en Cuarentena, 51 en
  Atalaya y 50 en Umbral (antes, entre 29 y 48), y no muere nadie en esas pruebas.

## Cooperativo para dos

Dos bots (`skill: 0.5`, sin mejoras) en dos navegadores conectados por la red, desde Laboratorios hasta la oleada 20:

| Enemigos · vida del jefe | Partidas completas | Superan la oleada 20 |
| --- | --- | --- |
| +50 % · +60 % | 5 | 2 |
| **+35 % · +50 %** (elegido) | 6 | 6 |

Entre las dos pruebas el bot también aprendió a despejar antes de reanimar, así que la mejora no se debe solo a los números.

**Sectores siguientes.** Las mismas partidas guardadas a la entrada de cada sector, con uno o dos bots. Con un +35 % fijo, dos lo superaban casi
todo, así que desde la oleada 21 los enemigos extra crecen hasta un +70 % en la 41 y el ritmo de aparición y el máximo simultáneo suben a la vez:

| Sector (mejoras) | Uno solo | Dos, +35 % | Dos, +35 → 70 % | Daño por oleada a cada uno: solo · +35 % · ahora |
| --- | --- | --- | --- | --- |
| Criogenia (parciales) | 7/12 | 6/6 | 6/6 | 125 · 65 · 67 |
| La Brecha (parciales) | 4/8 | 6/6 | 6/6 | 169 · 91 · 108 |
| Cuarentena (parciales) | 3/12 | 5/6 | 3/6 | 248 · 112 · 184 |
| Cuarentena (árbol completo) | 8/8 | 5/5 | 5/5 | 110 · 47 · 84 |
| Cisterna (árbol completo) | 8/8 | 5/5 | 5/5 | 129 · 54 · 94 |
| Atalaya (árbol completo) | 5/5 | 5/5 | 5/5 | 168 · 99 · 127 |
| Umbral (árbol completo) | 6/6 | 5/6 | 3/6 | 216 · 145 · 197 |

La duración de las oleadas no cambia (como mucho, 6 s más). Los bots esquivan mejor que una persona y no se pierden de vista.

## Cooperativo de tres a cinco

Los valores para dos no cambian. Con más jugadores suben la cantidad, la vida y el daño de los enemigos (`SCALE` en `js/coop.js`; tabla en el
README). El máximo simultáneo también crece, hasta 175. La experiencia y las monedas de cada baja se reparten según el número de jugadores, así
que se sube de nivel al mismo ritmo, y caen más munición y botiquines para que toque lo mismo a cada uno.

Daño por oleada a cada jugador, con bots (`skill: 0.5`) en navegadores conectados entre sí:

| Tramo | 2 | 3 | 4 | 5 |
| --- | --- | --- | --- | --- |
| Fundición, desde la 14 (sin árbol) | 18–21 | 29 | — | 51 |
| Umbral, desde la 43 (árbol completo) | 185–225 | 288 | 366 | 313 y una derrota |

Son pocas oleadas por caso (entre 4 y 12), así que sirven para ver la tendencia, no el valor exacto. Con una primera curva más suave (de +70 % a
+130 % de enemigos en la Fundición) el daño era el mismo con dos que con cinco: 21, 21 y 17. Las oleadas duran lo mismo con cualquier número de
jugadores: unos 40 s en la Fundición y entre 80 y 95 en Umbral.

En las primeras oleadas (4–7) apenas hay diferencias: los bots casi no reciben daño, sean cuantos sean.

## Núcleos y monedas

**Núcleos.** La puntuación crece muy deprisa con el combo, y a razón de 1 núcleo por cada 1.500 puntos bastaban unas pocas partidas largas para
completar el árbol (3265). Ahora cuenta su raíz cuadrada: `√puntos / 12 + 2 por oleada + 10 por jefe`, más las monedas sobrantes (máximo 30).
Media por partida, con el bot comprando módulos:

| Perfil | Oleada media | Núcleos antes | Núcleos ahora |
| --- | --- | --- | --- |
| Novato | 23 | 382 | 123 |
| Medio | 21 | 334 | 115 |
| Progreso | 47 | 2093 | 270 |
| Veterano | 81 | 5312 | 478 |

El primer poder (85–95) sigue llegando en una o dos partidas. El árbol completo pide unas 27 partidas hasta la oleada 20, o unas 12 hasta la 47.

**Monedas.** El bot ahora compra módulos (cartas extra) y cambia de cartas cuando ninguna le sirve, y ya no le sobran. Con el precio
anterior (+30 por módulo) entraba en Umbral con 24 módulos y el Acto II se volvía fácil; ahora cada uno cuesta un 25 % más que el anterior (los
siete primeros salen igual o más baratos) y entra con unos 18. No se añaden más mejoras de daño o vida porque harían el juego demasiado fácil; el uso nuevo es cambiar las tres
cartas al subir de nivel. Que el bot las cambie no altera cuánto sobrevive en la Fundición (12 muertes de 34 frente a 12 de 38).

> Las mediciones anteriores a este apartado son sin módulos: una persona que los compre lo tendrá algo más fácil, sobre todo en el Acto II.
> Con el precio anterior, el perfil «progreso» terminaba el juego en 2 de 7 partidas; con el actual, en ninguna de 3 (sin módulos, ninguna de 13).
> En cooperativo y con módulos, dos bots superan Cuarentena (6 de 6) y Umbral (4 de 4); su jefe dura entre 20 y 51 s.

## Oleadas al azar

Antes, las oleadas 1–9 eran idénticas en todas las partidas, el tipo dominante se repetía cada cuatro y los duros llegaban siempre al final.
Ahora todo eso se sortea (`shuffleCounts` en `js/waveManager.js`). En 400 partidas simuladas:

| Oleada | Enemigos antes | Enemigos ahora (mínimo · normal · máximo) |
| --- | --- | --- |
| 1 | 10 | 8 · 10 · 12 |
| 5 | 24 | 14 · 25 · 38 |
| 9 | 63 | 35 · 65 · 113 |
| 19 | 103 | 65 · 104 · 175 |
| 45 | 257 | 143 · 263 · 504 |

Los máximos son oleadas de Parásitos: muchos, pero débiles. La amenaza media (cantidad × peso de cada tipo) no cambia, y en la Fundición
mueren 18 de 47 partidas frente a 17 de 46.

## Pendiente

Conviene validar estas cifras jugando de verdad: el bot esquiva mejor que una persona.
