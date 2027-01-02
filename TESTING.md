# Checklist de pruebas manuales

Casos que no cubre `npm run build` (typecheck) ni ninguna suite automatizada
del repo: sincronización en tiempo real entre dos jugadores, políticas RLS de
Supabase, y comportamiento de juego de punta a punta. Cada juego nuevo debería
pasar por su bloque antes de mergear a `main`. Usar dos sesiones de navegador
separadas (o dos perfiles/contextos) para que cada una tenga su propio
`localStorage` — dos pestañas del mismo perfil comparten el jugador guardado.

Marcar cada caso con la fecha y rama en que se verificó. Si un caso deja de
verificarse por un tiempo largo, no asumir que sigue pasando — el código pudo
cambiar debajo.

## Núcleo compartido (rooms / players / leaderboard)

- [x] Un tercer jugador no puede unirse a una sala que ya llegó a
      `max_players` (`room_full`). — *Verificado 2026-08-10, `feature/juego-triki`, con Triki (max_players=2).*
- [x] El ranking (`/ranking?game=<tipo>`) es independiente por `game_type`:
      un jugador que solo jugó `categorias-rapidas` no aparece en el ranking
      de `stop`, y viceversa. — *Verificado 2026-08-10, `feature/juego-triki`.*

## Categorías rápidas

- [x] Las categorías sorteadas cambian de una ronda a la siguiente (no se
      repite el mismo set). — *Verificado 2026-08-10, `feature/juego-triki`.*
- [x] Realtime entre dos sesiones sin recargar: el segundo jugador aparece en
      el lobby del anfitrión al unirse; ambos pasan a "jugando" cuando el
      anfitrión inicia; ambos pasan a "revisión de ronda" al presionar
      "¡Stop!"; ambos ven "fin de partida" al resolver la última ronda. —
      *Verificado 2026-08-10, `feature/juego-triki`.*
- [x] Un jugador vota "Válida" sobre una palabra y después cambia el voto a
      "No válida" (o viceversa) sobre la misma palabra — la segunda escritura
      no debe fallar (401 u otro error) y el valor final persistido debe ser
      el del último voto emitido. — *Verificado 2026-08-10, `feature/juego-triki`:
      `POST validation_votes` → 201 (insert) seguido de `POST` → 200 (upsert),
      valor final `valid: false` confirmado por lectura directa. Sin errores.*

## Triki

- [x] Al iniciar partida con 2 jugadores, el primero en unirse (anfitrión)
      juega con X y el segundo con O.
- [x] Realtime entre dos sesiones sin recargar: unirse, empezar partida,
      cada jugada del tablero, la pantalla de resultado al ganar/empatar, y
      "fin de partida" al terminar. — *Verificado 2026-08-10, `feature/juego-triki`.*
- [x] Una partida ganada se detecta correctamente (línea horizontal probada)
      y resalta la línea ganadora.
- [x] "Revancha" reinicia el tablero a 9 celdas vacías y mantiene el conteo
      de victorias acumuladas.
- [x] Un empate (tablero lleno sin ganador) no suma victoria a ningún
      jugador.
- [x] "Terminar partida" pasa la sala a `finished` y escribe en
      `leaderboard` con `game_type='triki'`, usando victorias acumuladas en
      la sala como puntaje.
- [x] Quién empieza se alterna entre revanchas: ronda 1 arranca X (el
      anfitrión), ronda 2 arranca O, etc. — *Verificado 2026-08-10, `main`:
      tras la revancha el subtítulo muestra "tu turno" para O y "turno de la
      otra persona" para X, y O pudo mover primero sin error.*

## ¡Stop! (rama `fix/stop-mejoras`)

- [ ] Guardado: escribir en una categoría y, sin salir del campo, que el
      otro jugador pulse "¡Stop!" — la palabra aparece en la revisión.
- [ ] Recargar la página en mitad de una ronda: se recuperan las palabras
      escritas y el temporizador sigue donde iba (no vuelve al máximo).
- [ ] Recargar la página en la revisión: se ven todas las respuestas y votos,
      y el anfitrión puede validar.
- [ ] Abrir el enlace de la sala en otra sesión sin haber entrado antes:
      aparece "Entrar a la sala", se entra con un nombre y se juega.
      Un nombre repetido en la sala se rechaza.
- [ ] "Invitar con un enlace": en móvil abre compartir; en escritorio copia.
- [ ] Ajustes: vaciar "Máx. de jugadores" y salir del campo deja el valor
      anterior; nunca queda por debajo de los jugadores ya conectados. Rondas y
      tiempo se eligen con botones y la partida los respeta.
- [ ] Modo votación con 1 jugador: "Empezar partida" desactivado con aviso.
- [ ] Cerrar la pestaña del anfitrión: los demás ven el aviso y, a los ~45 s,
      el jugador conectado más antiguo pasa a ser anfitrión. La ronda en
      curso termina igual al acabar el tiempo.
- [ ] "Cerrar la votación ya" con votos pendientes: decide por los votos
      emitidos; palabras sin votos cuentan como válidas.
- [ ] Tildes: "Águila" y "aguila" en la misma categoría puntúan 50 cada una;
      en modo automático "Ángel" vale para la A y "Ñu" no vale para la N.
- [ ] Selfie con una foto del móvil: se guarda y aparece en el podio.
- [ ] `/ranking?game=stop` y "Volver a jugar" llevan a ¡Stop!.

## ¡Stop! — experiencia (rama `feat/stop-experiencia`)

- [ ] Al empezar ronda, la letra gira y cae con sonido en todos los móviles
      (con "Sonidos" activado y tras haber tocado la página). Al recargar en
      mitad de la ronda no vuelve a girar.
- [ ] Últimos 10 s: reloj y barra en rojo; últimos 5 s: pitidos, y en
      Android vibración en 3, 2, 1.
- [ ] Al pulsar ¡Stop!: sello grande en pantalla, zumbido y vibración en
      todos; la revisión dice quién lo cantó, o "¡TIEMPO!" si se acabó.
- [ ] Durante la ronda se ve cuántas categorías lleva cada jugador y se
      actualiza al escribir los demás. "✓ Respuestas guardadas" al guardar.
- [ ] Al calcular puntos: sonido y "Tu ronda: +N pts".
- [ ] Marcador entre rondas: puntos de la ronda, flechas al cambiar de
      puesto, quién va en cabeza y "Última ronda" antes de la última.
- [ ] Final: confeti, fanfarria y "Has ganado" / puesto.
- [ ] "Sonidos" desactivado se recuerda al volver a entrar y silencia todo.
- [ ] Con "reducir movimiento" del sistema activado no hay animaciones.

## Otra partida, entrada y penitencias (rama `feat/stop-reglas`)

- [ ] En los cinco juegos: al acabar, "Jugar otra partida en esta sala" lleva a
      todos a la espera con el mismo código, los mismos jugadores y 0 puntos. Se
      juega la segunda partida completa y el ranking suma dos partidas.
- [ ] Recargar durante la segunda partida recupera la ronda correcta.
- [ ] Sin el anfitrión, a los 20 s otro jugador puede continuar y toma el relevo.
- [ ] "Crear sala" y "Unirme" funcionan a la primera en los cinco juegos.
- [ ] El nombre escrito en un juego ya sale puesto en los demás y al recargar; al
      cerrar la pestaña se olvida.
- [ ] La penitencia sale para una sola persona, también con varios jugadores.

## Condiciones de ¡Stop! (rama `feat/stop-reglas`)

- [ ] Antes de empezar, el anfitrión pasa por "Condiciones de la partida"; los
      demás ven las mismas condiciones en su pantalla, al momento.
- [ ] Al acabar la ronda salen tachadas, con su motivo y en todos los móviles:
      "gato o perro", "P.", "perrro", "La vaca" con V no; no se votan y dan 0.
- [ ] "lulo", "uchuva" y "murcielago" (sin tilde) no se tachan por defecto.
- [ ] El anfitrión recupera una palabra del diccionario y pasa a votarse.
- [ ] En modo "El anfitrión", con todas las casillas llenas, se suman puntos.

Las palabras que falten en el diccionario se añaden en
`lib/games/stop/extraWords.ts`.

## Portada y ajustes en ronda (rama `feat/portada-juegos`)

- [ ] Al tocar cada ficha cambian el color, la miniatura, la captura y el botón.
- [ ] "¿Cuántos sois?" atenúa los juegos que no encajan; "Solo yo" lleva El
      Ahorcado directo al bot. "Elige por mí" solo saca juegos que encajan.
- [ ] ¡Stop!: el anfitrión abre "Ajustes de la partida" durante la ronda y
      cambia el tiempo; la cuenta atrás cambia en todos y no se borra lo escrito.
- [ ] No se puede elegir un tiempo ya consumido ni menos rondas que la actual.

## El Ahorcado (rama `feat/ahorcado`)

Probado el 2026-12-31 con Playwright y tres sesiones contra un Supabase
simulado en memoria. Falta repetirlo contra el Supabase real:

- [ ] Entrar por enlace y por código; los ajustes del anfitrión se ven en los
      demás. Sin temas elegidos no se puede empezar.
- [ ] Solo salen palabras o frases de los temas y del tipo elegidos.
- [ ] Acertar repite turno; fallar pincha un globo y pasa el turno. Solo
      responde el teclado de quien tiene el turno.
- [ ] Cerrar la pestaña de quien tiene el turno: pasa solo unos 4 s después de
      agotarse el tiempo, y una única vez.
- [ ] "Un jugador, por turnos": elige de la lista o escribe la suya (la Ñ
      cuenta como letra, las tildes no); si no responde, el anfitrión puede
      dejar que elija la app.
- [ ] Sin globos: 50 puntos para quien la puso. Los totales cuadran.
- [ ] Entre rondas no sale ninguna penitencia, se adivine o no. En el resultado
      final sale la misma en todos los móviles, para quien menos puntos suma;
      "Cambiar por otra" la cambia en todos y no vuelve a sumar puntos.
- [ ] El anfitrión añade y quita penitencias, y con "Sin penitencias" no salen.
- [ ] Terminar partida suma una sola partida por jugador en
      `/ranking?game=ahorcado`.
- [ ] En solitario no hay reloj.
- [ ] Sonidos, con la página ya tocada: acierto, globo, aviso de turno, últimos
      5 s, palabra adivinada, caída al lago y final de partida, en todos los
      móviles. "Sonidos" los silencia y se recuerda. Al recargar no suena nada.
- [ ] Contra el bot (`/juegos/ahorcado/solo`): se juega sin conexión a Supabase,
      el bot responde solo en su turno, las rondas alternan quién pone la
      palabra y no aparece nada en el ranking.

## Cómo se corrió la última vez

Verificado con scripts de Playwright ad-hoc (headless, usando el Chrome ya
instalado en el sistema vía `executablePath`, dos `BrowserContext`
independientes por sesión) contra el proyecto de Supabase real apuntado por
`.env`. Los scripts no quedaron en el repo — si hace falta repetir la
verificación, hay que rehacerlos siguiendo esta misma checklist a mano o
pedirlos de nuevo.

**Nota:** estas pruebas escriben datos reales en Supabase (salas, jugadores,
respuestas, filas de `leaderboard`). No hay política `delete` en ninguna
tabla, así que los datos de prueba no se pueden limpiar por API — quedan
hasta que se borren a mano desde el dashboard de Supabase. Usar nombres de
jugador reconocibles como prueba (`TestAna`, `TestBeto`, etc.) para poder
identificarlos después.
