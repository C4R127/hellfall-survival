# Cooperativo en línea para dos

**Para qué:** jugar con un amigo, cada uno en su casa y en su ordenador.

## Diseño aprobado

- Quien crea la sala recibe un código corto; el otro entra escribiéndolo. No hay otra forma de unirse.
- Dos jugadores, mismo mapa, enemigos y jefe. Sin daño entre ellos.
- Al caer, el compañero tiene 20 s para reanimarte estando 3 s a tu lado. Si no llega, vuelves en la siguiente oleada. La partida acaba si caen los dos.
- Experiencia, monedas, cajas de armas y registros cuentan para ambos.
- Cartas y terminal detienen el juego para los dos, con límite de tiempo.
- Cada uno usa su árbol, su poder y gana sus núcleos.
- Más enemigos y jefes con más vida.
- Si se va el invitado, el anfitrión sigue solo. Si se va el anfitrión, la partida termina.
- Solo ordenadores por ahora. La partida para uno no cambia.

## Cómo funciona

- **Conexión:** el servidor público de PeerJS solo pone en contacto (códigos). Después los dos navegadores hablan directamente por WebRTC. `HF.Net.config` permite usar otro servidor.
- **Reparto:** cada uno simula su propio personaje, sus disparos y el daño que recibe. El anfitrión simula enemigos, jefe, oleadas, objetos y peligros, y envía una instantánea 20 veces por segundo.
- **Mensajes:** un canal ordenado para sucesos (golpes, bajas, objetos) y otro sin reintentos para posiciones.
- Lo que llega del otro jugador se trata como dato no fiable: se valida y nunca se inserta como HTML.

## Enfoques

- **Reparto por dueño (elegido):** respuesta inmediata y poco tráfico; confía en el otro jugador, que es un amigo.
- **Todo en el anfitrión:** más difícil hacer trampas, pero el invitado notaría el retraso en cada movimiento.
- **Las dos simulaciones a la par:** el juego usa azar en más de 200 sitios; cualquier diferencia las separaría.
