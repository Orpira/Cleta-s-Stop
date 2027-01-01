// Compartido entre los juegos de escritura con letra (Stop, Categorías
// rápidas). No es genérico a nivel de núcleo: sortea letras y valida/puntúa
// palabras, algo que no tiene sentido para juegos como Triki.

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.replace(/[ÑWKX]/g, ''); // letras jugables por defecto en es-ES

/**
 * excludeLetters: nunca se repiten mientras haya alternativa (p.ej. letras ya
 * usadas en rondas anteriores de esta misma partida).
 * softExcludeLetters: se evitan si es posible, pero ceden ante excludeLetters
 * (p.ej. letras usadas en partidas recientes en este dispositivo). Si no
 * queda ninguna letra que cumpla ambas restricciones, se ignora primero el
 * soft-exclude y, como último recurso, el exclude.
 */
export function drawRandomLetter(excludeLetters: string[] = [], softExcludeLetters: string[] = []): string {
  const hardPool = ALPHABET.split('').filter((l) => !excludeLetters.includes(l));
  const preferredPool = hardPool.filter((l) => !softExcludeLetters.includes(l));
  const source = preferredPool.length > 0 ? preferredPool : hardPool.length > 0 ? hardPool : ALPHABET.split('');
  return source[Math.floor(Math.random() * source.length)];
}

export type ValidationMode = 'vote' | 'host' | 'auto_nonempty';

export interface Answer {
  id: string;
  round_id: string;
  player_id: string;
  category: string;
  word: string;
  is_valid: boolean | null;
  points: number;
  /** Datos propios de cada juego (¡Stop! guarda aquí la revisión automática). */
  payload?: object | null;
}

/**
 * eligibleVoters = jugadores que SÍ pueden votar esta respuesta, es decir,
 * el total de jugadores de la sala MENOS el propio autor de la palabra
 * (nadie vota su propia respuesta). Con eligibleVoters = 1 (salas de 2
 * jugadores), basta 1 voto "válida" para que la palabra pase.
 */
export function tallyVotes(votes: { valid: boolean }[], eligibleVoters: number): boolean {
  if (eligibleVoters <= 0) return false;
  const validCount = votes.filter((v) => v.valid).length;
  return validCount * 2 > eligibleVoters;
}

/**
 * Cierre forzado de una votación (p. ej. alguien se fue de la sala y su voto
 * no va a llegar): decide sólo con los votos emitidos. Mismo criterio que
 * tallyVotes —hace falta mayoría estricta de "válida"— salvo que si nadie
 * votó la palabra, se da por válida (nadie la objetó).
 */
export function tallyCastVotes(votes: { valid: boolean }[]): boolean {
  if (votes.length === 0) return true;
  return tallyVotes(votes, votes.length);
}

export interface Vote {
  answer_id: string;
  voter_id: string;
  valid: boolean;
}

/**
 * Comprueba si YA se puede calcular puntuación, es decir, si toda respuesta
 * no vacía tiene una validez decidida:
 *  - "auto_nonempty": no requiere ninguna acción manual, siempre está lista
 *  - "host": el anfitrión debe haber marcado válida/no válida cada respuesta
 *  - "vote": cada respuesta necesita el voto de TODOS los jugadores con
 *    derecho a votarla (todos menos su autor), no solo mayoría
 */
export function isRoundFullyValidated(
  answers: Answer[],
  players: { id: string }[],
  votes: Vote[],
  validationMode: ValidationMode
): boolean {
  if (validationMode === 'auto_nonempty') return true;

  const pending = answers.filter((a) => a.word.trim().length > 0);

  if (validationMode === 'host') {
    return pending.every((a) => a.is_valid !== null && a.is_valid !== undefined);
  }

  // vote
  return pending.every((a) => {
    const eligibleVoters = players.filter((p) => p.id !== a.player_id).length;
    if (eligibleVoters <= 0) return true;
    const voteCount = votes.filter((v) => v.answer_id === a.id).length;
    return voteCount >= eligibleVoters;
  });
}

/**
 * Puntuación genérica por ronda, aplicada según el modo de validación elegido por
 * los propios participantes en la configuración de la sala:
 *  - "vote": la palabra necesita mayoría de votos válidos de los demás jugadores
 *  - "host": solo cuenta el voto del host (is_valid ya viene decidido)
 *  - "auto_nonempty": válida si no está vacía y empieza por la letra correcta
 *
 * Puntuación (una vez determinada la validez):
 *  - 0 puntos si está vacía o inválida
 *  - 50 puntos si es válida pero repetida con otro jugador en la misma categoría
 *  - 100 puntos si es válida y única
 */
export function scoreRound(
  answers: Answer[],
  letter: string,
  settings: { validation_mode: ValidationMode }
): Answer[] {
  const byCategory: Record<string, Answer[]> = {};
  for (const a of answers) {
    byCategory[a.category] = byCategory[a.category] || [];
    byCategory[a.category].push(a);
  }

  const scored: Answer[] = [];

  for (const category of Object.keys(byCategory)) {
    const group = byCategory[category];

    const withValidity = group.map((a) => {
      let valid = a.is_valid;
      if (valid === null || valid === undefined) {
        if (settings.validation_mode === 'auto_nonempty') {
          valid = startsWithLetter(a.word, letter);
        } else {
          valid = false; // pendiente de voto/host, se resuelve antes de puntuar
        }
      }
      return { ...a, is_valid: valid };
    });

    const normalizedCounts: Record<string, number> = {};
    for (const a of withValidity) {
      if (a.is_valid && a.word.trim()) {
        const key = normalize(a.word);
        normalizedCounts[key] = (normalizedCounts[key] || 0) + 1;
      }
    }

    for (const a of withValidity) {
      let points = 0;
      if (a.is_valid && a.word.trim()) {
        const key = normalize(a.word);
        points = normalizedCounts[key] > 1 ? 50 : 100;
      }
      scored.push({ ...a, points });
    }
  }

  return scored;
}

/**
 * Normaliza para comparar palabras: minúsculas, sin espacios extremos y sin
 * tildes ni diéresis ("Águila" = "aguila", "pingüino" = "pinguino"). La ñ se
 * conserva porque en español es una letra distinta de la n.
 */
export function normalizeWord(word: string): string {
  return word
    .trim()
    .toLowerCase()
    .replace(/ñ/g, '\u0001')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\u0001/g, 'ñ')
    .replace(/\s+/g, ' ');
}

function normalize(word: string): string {
  return normalizeWord(word);
}

function startsWithLetter(word: string, letter: string): boolean {
  const w = normalizeWord(word);
  return w.length > 0 && w.startsWith(normalizeWord(letter));
}
