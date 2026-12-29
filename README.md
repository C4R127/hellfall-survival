# Hellfall: Survival

Un survival shooter top-down 2D para el navegador, hecho con **HTML5 Canvas + JavaScript puro**.
No tiene dependencias, no necesita servidor de pago y no usa archivos de recursos externos:
los sprites pixel art se generan con `tools/build-assets.js` (incluidos en `assets/`) y el audio se sintetiza en tiempo real.

> Una instalación experimental sufrió un accidente. El Sector 7 está sellado y lleno de criaturas.
> Sobrevive a las oleadas, consigue armas, mejora tu equipo y derrota a los jefes.

## Cómo jugar

**Opción 1 — abrir directamente:** haz doble clic en `index.html`. Funciona con `file://`
(todos los scripts son clásicos, sin módulos ES).

**Opción 2 — servidor local** (recomendado para recargar sin caché):

```bash
python -m http.server 8765
```

y abre `http://localhost:8765`.

### Controles (reasignables en Configuración → Controles)

| Acción | Tecla |
| --- | --- |
| Moverse | W A S D / flechas |
| Correr (gasta stamina) | Shift |
| Apuntar / Disparar | Ratón / clic izquierdo |
| Granada (ataque alternativo) | Clic derecho / G |
| Dash (invulnerable durante el impulso) | Espacio |
| Habilidad activa | Q |
| Poder (se desbloquea en MEJORAS) | F |
| Recargar | R |
| Armas | 1–6, rueda del ratón, Z / X |
| Interactuar (terminal) | E |
| Iniciar / adelantar oleada | Enter |
| Pausa | Esc / P |

### Cooperativo en línea

De dos a cinco jugadores, cada uno en su ordenador y con la misma versión del juego:

1. Uno abre **COOPERATIVO → CREAR SALA** y pasa el código (por ejemplo, `K7-4QX`) a los demás.
2. Cada uno abre **COOPERATIVO**, escribe el código y pulsa **UNIRSE**. No hay otra forma de entrar. La sala muestra quién ha llegado.
3. Cuando estéis todos, quien creó la sala elige sector. Con la partida en marcha ya no se puede entrar.

- Te ves de azul y a los demás con armaduras de otros colores. Su vida aparece debajo de la tuya.
- Cuantos más seáis, más difícil: más enemigos y a mejor ritmo, y desde tres jugadores también más duros. Si alguien se va, la dificultad baja.

  | Respecto a jugar solo | 2 | 3 | 4 | 5 |
  | --- | --- | --- | --- | --- |
  | Enemigos, hasta la oleada 20 | ×1,35 | ×1,9 | ×2,45 | ×3 |
  | Enemigos, desde la oleada 41 | ×1,7 | ×2,35 | ×3 | ×3,7 |
  | Vida de los enemigos | ×1 | ×1,1 | ×1,2 | ×1,3 |
  | Daño de los enemigos | ×1 | ×1,08 | ×1,16 | ×1,24 |
  | Vida del jefe | ×1,5 | ×2,2 | ×2,9 | ×3,7 |

- Si uno cae, cualquiera tiene 20 s para reanimarlo quedándose 3 s a su lado; si no, vuelve en la siguiente oleada. La partida acaba si caéis todos.
- La experiencia, las monedas, las cajas de armas y los registros cuentan para todos. No hay fuego amigo.
- Las cartas (20 s) y la terminal (60 s) detienen el juego para todos. Cada uno usa su árbol, su poder y gana sus núcleos.
- Si se va un invitado, los demás siguen; si se va el anfitrión, la partida termina. Una partida cooperativa no se puede reanudar.
- No minimices ni ocultes la pestaña: el navegador detiene el juego y los demás tendrán que esperar.
- Todo pasa por el ordenador del anfitrión: conviene que cree la sala quien tenga mejor equipo y conexión.
- Los códigos usan el servidor público de PeerJS solo para poneros en contacto; después os conectáis directamente. Vuestra dirección IP queda
  visible para el anfitrión (y la suya para vosotros) y para ese servicio. Para usar un servidor propio (`npx peer --port 9000`), cambia
  `HF.Net.config` en `js/net.js` (desde la página pública tiene que ser `wss://`).

### Móvil y tablet

Al tocar la pantalla aparecen los controles táctiles (se ocultan al usar ratón o teclado). Se juega en horizontal.

- **Joystick izquierdo**: aparece donde apoyas el pulgar; empújalo más allá del borde para correr.
- **Apuntado y disparo automáticos** al enemigo más cercano con línea de visión. En *Configuración → Controles* se puede
  activar un segundo joystick para elegir hacia dónde apuntar; el disparo sigue siendo automático.
- **Botones**: dash, granada, habilidad, poder, recargar y pausa. Las armas se cambian tocándolas en la barra inferior.
- Si el dispositivo no mantiene 40 FPS, el juego reduce partículas e iluminación por su cuenta.

## Contenido

- **Bucle de oleadas** con dificultad creciente: más enemigos, más vida, daño y velocidad, élites y 6 patrones de aparición (frontal, lateral, circular, rodear, grupos, combinado).
  Los enemigos aparecen con aviso visual, lejos del jugador y nunca dentro de obstáculos.
- **Oleadas al azar**: cada una sortea cuántos enemigos trae (entre un 30 % menos y un 35 % más), de qué tipos, quién predomina, en qué
  orden llegan y a qué ritmo. La dificultad media es la misma y nunca hay dos oleadas enormes seguidas. También se
  sortea tras qué oleadas llegan las cinco cajas de armas (la primera, entre la 1 y la 3).
- **6 armas**: Pistola PX-9 (inicial, munición infinita), Escopeta Rompecráneos, Rifle AR-77,
  Cañón de Plasma (perforante), Lanzacohetes (área) y Bobina Tesla (rayo encadenado que ralentiza).
  Cada una tiene daño, cadencia, alcance, precisión, cargador, munición máxima, recarga, retroceso,
  crítico y nivel de mejora (1–5). 5 tipos de munición.
- **8 sectores (niveles) en dos actos**, con mapa, tileset, iluminación, peligro ambiental, fauna y jefe propios. La partida empieza
  en el sector elegido y, al derrotar a su jefe (cada 10 oleadas), se evacúa al siguiente; los sectores se
  desbloquean al alcanzarlos:
  - *Acto I · El descenso*
  - **Sector 7 · Laboratorios de contención**: gas inflamable: un disparo o una explosión lo prende y quema a todos, tú incluido; después queda limpio unos segundos. Jefe: El Carcelero.
  - **Sector 9 · Fundición**: mareas de escoria que suben y bajan por turnos; un círculo encendido avisa de hasta dónde llegarán. También queman a los enemigos. Fauna: Artilleros. Jefe: La Forja Viviente.
  - **Sector 12 · Criogenia**: placas de hielo donde todos patinan, tú y los enemigos (no dañan; el dash devuelve el control). Fauna: Espectros. Jefe: Arconte del Vacío.
  - **Sector 0 · La Brecha**: tres parejas de grietas gemelas: entras por una y sales por la otra a cambio de 5 de vida. Los enemigos también cruzan, salvo el Coloso y los jefes. Fauna: Parásitos y Espectros. Jefe: Núcleo de Ruptura.
  - *Acto II · El ascenso*
  - **Sector 5 · Cuarentena**: salas de aislamiento con cultivo vivo, que cura a los enemigos; solo se quema con explosiones o con la Llamarada. Fauna: Incineradores y Baluartes. Jefe: El Pelotón.
  - **Sector 3 · Cisterna**: agua que se electrifica por pulsos (avisa antes). Fauna: Parásitos y Repetidores. Jefe: El Leviatán.
  - **Sector 1 · Atalaya**: búnker de superficie con zonas de estática: dentro no tienes minimapa, pero ni los Artilleros ni los misiles rastreadores te localizan. Fauna: Artilleros y Baluartes. Jefe: El Centinela.
  - **Umbral · El otro lado**: pozos de vacío que atraen a todos, curvan las balas y dañan en el centro. Fauna: Espectros y Repetidores. Jefe: La Señal.
- **11 enemigos** con IA por estados (IDLE, CHASE, ATTACK, HURT, SEARCH, DEATH), navegación con flow field y variante
  élite: Errante, Acechador (salta), Coloso (golpe de área), Tejedor (a distancia), Incinerador (explota),
  Guardián (invoca y protege), **Espectro** (se teletransporta junto a ti), **Artillero** (bombardeo de área
  telegrafiado desde lejos), **Parásito** (se te engancha, te frena y te muerde hasta que haces un dash), **Baluarte** (su
  escudo para las balas de frente; hay que rodearlo, castigarlo cuando embiste o romperle la guardia) y **Repetidor**
  (levanta a los caídos cercanos).
- **8 jefes** con 4 fases, paleta enfurecida y un **ataque final propio**:
  - **El Carcelero**: ráfagas, embestida con aturdimiento al chocar y **cadenas** que te arrastran hacia él.
  - **La Forja Viviente**: anillos de fuego con hueco, lluvia de escoria, martillazo y **marea de escoria** (los charcos crecen).
  - **Arconte del Vacío**: rayos telegrafiados, orbes rastreadores, teletransporte y **espejismos** (copias que disparan).
  - **Núcleo de Ruptura**: crías, zonas de ruptura, grietas y **colapso dimensional** (pozo gravitatorio).
  - **El Pelotón**: ráfagas de fusil, granadas, **cerco** de proyectiles y fuego cruzado.
  - **El Leviatán**: se sumerge y emerge bajo ti, y lanza **mareas** con un hueco por el que pasar.
  - **El Centinela**: ametralladora, misiles, **reflector** que barre la sala y bombardeo total con una única zona segura.
  - **La Señal**: espirales, teletransporte, tres haces giratorios y **eco**: copias de ti que repiten tu recorrido y tus disparos.
  Su nivel sube en cada vuelta completa al complejo.
- **Historia**: introducción, transmisiones de radio durante el combate (Dra. Varga, Comandante Reyes y la Señal),
  32 registros de datos coleccionables que aparecen en el mapa, escenas al derrotar a cada jefe con su expediente
  y dos finales: el del Acto I, al vencer al Núcleo de Ruptura, y el definitivo, al silenciar a la Señal (después la partida
  continúa en modo infinito). Todo es saltable y
  se puede releer en **HISTORIA** (menú principal). Las transmisiones se pueden desactivar en Accesibilidad.
- **Punto de control por sector**: al evacuar a un sector nuevo la partida se guarda; **CONTINUAR** la reanuda
  en la zona segura de ese sector. Morir borra el punto de control.
- **Consejos contextuales**: la primera vez que ocurre cada situación (moverse, esquivar, recargar, granadas,
  habilidad, terminal, suelo peligroso, jefe, salud baja…) aparece un consejo que se cierra al hacer la acción.
  Se pueden desactivar o repetir en Accesibilidad.
- **Indicadores de peligro**: flechas hacia los enemigos fuera de pantalla (con forma propia para élites y jefes; si
  quedan 5 o menos se señalan todos), arco que indica de dónde vino el daño y micropausa en los golpes fuertes.
  Cada uno se puede desactivar en Accesibilidad.
- **Experiencia y niveles**: al subir de nivel eliges 1 de 3 mejoras (ofensivas, defensivas, movilidad,
  recursos y habilidades) con rarezas. Si no te convencen, cámbialas por monedas (R): 25 la primera vez y 15 más cada una.
- **Habilidades**: Dash, Shockwave, Escudo, Overdrive y Berserk, con tiempos de recarga.
- **Poderes** (tecla F): Llamarada, Criopulso y Torreta. Se desbloquean en el árbol de mejoras y se elige uno al seleccionar sector.
- **Árbol de mejoras permanente**: tres ramas (Asalto, Supervivencia y Técnica) de cinco pasos, que se pagan con núcleos. Un nivel en un
  paso abre el siguiente. Cada rama tiene atributos, un poder y una mejora final: rematar enemigos débiles, revivir una vez o dos usos del poder.
- **Drops**: vida, armadura, munición, monedas, energía, power-ups (daño x2, cadencia, invulnerabilidad,
  pulso nuclear) y cajas de armas.
- **Combo y puntuación**: multiplicador por eliminaciones seguidas (se pierde al recibir daño).
- **Terminal de preparación** cada 5 oleadas: curarte, armadura, munición, mejorar y comprar armas,
  módulos de mejora y cambiar de habilidad.
- **Progresión permanente** (LocalStorage): récords, núcleos, armas desbloqueadas, árbol de
  mejoras, estadísticas, bestiario, 19 logros y configuración.
- **Mapa** industrial con salas, pasillos, coberturas, pilares, consolas, generadores, peligros en el suelo
  (dañan), barriles explosivos (reaparecen cada oleada) e iluminación dinámica con luces de emergencia.
- **Efectos**: fogonazos, casquillos, partículas, explosiones, rayos, manchas persistentes, números de
  daño, vibración de pantalla, linterna y luces de colores.
- **Audio** sintetizado con Web Audio: efectos para todo y música procedural (menú, combate, jefe).
- **Configuración**: volúmenes, música/efectos on/off, iluminación, escalado de píxel (automático/entero/ajustado), pantalla
  completa, FPS, números de daño, captura del ratón con sensibilidad, reasignación de teclas y **accesibilidad**
  (intensidad de efectos, vibración, anticipación de cámara, reducir destellos y tamaño de la interfaz).

## Gráficos

Todo el arte es **pixel art original** generado por código para este proyecto (sin imágenes externas ni servicios
de pago). El generador `tools/build-assets.js` modela cada sprite con primitivas 3D simples, los sombrea con una
luz fija del mundo, cuantiza a la paleta del juego y exporta **PNG transparentes** a `assets/` junto con
`assets/manifest.json` (y `assets/manifest.js`, una copia que permite abrir el juego con `file://`).

```bash
node tools/build-assets.js            # todo
node tools/build-assets.js world ui   # solo algunas secciones: player, enemies, bosses, fx, world, ui
```

- El protagonista tiene piernas en 8 direcciones y torso con arma en 32 direcciones (una hoja por arma).
- 11 enemigos con variante élite y 8 jefes con paleta normal/enfurecida, en 8 direcciones.
- Proyectiles, fogonazos (16 direcciones), explosiones por capas, objetos, tilesets por zona, props, iconos, paneles 9-slice, fuente bitmap y logotipo.
- Ambiente de infierno industrial inspirado en los shooters de los 90, con arte propio: muros con cara frontal, demonios con cuernos, cadáveres que quedan en el suelo y rostro reactivo del K-7 en el HUD.
- El mundo se dibuja en un canvas lógico (1 unidad = 1 píxel) escalado con vecino más cercano.

La dirección artística y la auditoría están en [docs/ART_DIRECTION.md](docs/ART_DIRECTION.md) y el informe de la renovación visual en [docs/VISUAL_REPORT.md](docs/VISUAL_REPORT.md).
El equilibrado y el bot que lo mide se explican en [docs/BALANCE.md](docs/BALANCE.md).

## Estructura

```text
hellfall-survival/
├── index.html
├── css/        fonts.css · style.css · menu.css · hud.css · animations.css · touch.css
├── js/
│   ├── utils.js        matemáticas, Object Pool, Spatial Hash, Input reasignable
│   ├── saveManager.js  guardado en LocalStorage
│   ├── audio.js        efectos y música sintetizados (sustituibles por archivos)
│   ├── assets.js       carga de assets con progreso, errores visibles y dibujo de hojas
│   ├── animation.js    Animator (estado visual separado de la lógica)
│   ├── pixelfont.js    fuente bitmap para el canvas
│   ├── sectors.js      sectores: distribución, peligros, fauna y jefe de cada nivel
│   ├── sectors/        registry.js (alta de sectores) y un módulo por sector del Acto II
│   ├── map.js          construcción del mapa de un sector, tilesets, flow field y línea de visión
│   ├── collision.js    colisiones círculo/tile y círculo/círculo
│   ├── pools.js        peligros del suelo con mecánica propia: gas y cultivo, mareas, hielo, grietas, estática y vacío
│   ├── particle.js     partículas pixeladas, animaciones de hoja, textos y rayos
│   ├── fx.js           efectos de alto nivel (fogonazos, impactos, explosiones…)
│   ├── projectile.js   proyectiles
│   ├── weapon.js       armas y munición
│   ├── powers.js       poderes de la tecla F y estados que dejan en los enemigos (arder, congelado)
│   ├── player.js       jugador, habilidades y animación
│   ├── enemy.js        enemigos, IA y animación
│   ├── boss.js         jefes por fases
│   ├── waveManager.js  oleadas, dificultad y aparición
│   ├── item.js         objetos recogibles
│   ├── upgrade.js      mejoras de partida, tienda, árbol de mejoras permanentes y logros
│   ├── story.js        historia: escenas, radio, registros y final
│   ├── tips.js         consejos contextuales de primera vez
│   ├── danger.js       flechas de enemigos, dirección del daño y micropausa
│   ├── touch.js        joysticks, apuntado automático y botones táctiles
│   ├── net.js          salas en línea: código, servidor de contacto y conexión directa (WebRTC)
│   ├── coop.js         cooperativo: compañeros, dificultad por número de jugadores, réplicas del mundo y mensajes
│   ├── ui.js           HUD, menús y pantallas
│   ├── game.js         bucle, combate, render pixel-perfect e iluminación
│   └── main.js         arranque
├── assets/     sprites/, tilesets/, ui/, audio/, fonts/ (licencia OFL), manifest.json, manifest.js (generados)
├── tools/      build-assets.js + check-sectors.js + lib/ (PNG, rasterizador) + art/ (modelos) + preview/ + sim/
└── docs/       ART_DIRECTION.md, VISUAL_REPORT.md, BALANCE.md
```

### Ampliar el juego

- **Nueva arma**: añade una entrada en `WEAPONS` (`js/weapon.js`), su id en `WEAPON_ORDER` y su modelo en `tools/art/player.js` (`WEAPONS`); ejecuta `node tools/build-assets.js`.
- **Nuevo enemigo**: añade una entrada en `ENEMIES` (`js/enemy.js`) con un `behavior` existente, su modelo en `tools/art/enemies.js` y su peso en `WaveManager.config`; regenera los assets.
- **Nuevo sector**: un módulo reúne mapa, peligro, jefe e historia; los menús, el archivo, los logros y la evacuación lo recogen solos.
  1. Copia `js/sectors/cistern.js` como `js/sectors/<id>.js` y cambia la definición que recibe `HF.addSector`.
  2. Añade su `<script>` en `index.html` detrás de los otros sectores: ese orden es el de la partida.
  3. Dibuja sus suelos, muros, peligro, objetos y jefe en `tools/art/sectors/<id>.js`, regístralo en `tools/art/sectors/index.js` y ejecuta `node tools/build-assets.js world bosses`.
  4. Ejecuta `node tools/check-sectors.js`: avisa de imágenes, textos o ataques que falten, de zonas inaccesibles y de pasos demasiado estrechos.
- **Sonidos o música reales**: coloca los archivos en `assets/audio/` y regístralos en `assets/audio/manifest.js`.
- **Retocar el arte**: los scripts de `tools/preview/` generan hojas de contacto ampliadas para revisar sprites.

## Trabajar en local y en la nube

GitHub es el punto común: `main` es la versión buena y cada `push` a `main` actualiza la página pública.

- **Al empezar en el ordenador:** `git pull`.
- **Al terminar:** commit y `git push`. Lo que no se sube no existe para la nube.
- **En la nube:** los cambios hechos con Claude Code (web o app) se suben a la rama `nube`; se revisan y después se unen a `main`.
- **Para no chocar:** no edites los mismos archivos en los dos sitios a la vez, sobre todo los de `assets/`, que se generan.

No hay que instalar dependencias: basta con Node para las herramientas. `CLAUDE.md` reúne las normas del proyecto para ambos entornos.

## Rendimiento

Object pooling para enemigos, proyectiles, objetos y partículas; rejilla espacial para colisiones; el mapa
se pre-renderiza una vez (las manchas se pintan sobre esa misma capa); las hojas de sprites se precargan
una sola vez; la iluminación se calcula a media resolución lógica; el destello de impacto usa un único canvas
auxiliar; se descartan las entidades fuera de cámara. La opción "Iluminación: desactivada" y la intensidad
de efectos baja reducen el coste en equipos modestos.
