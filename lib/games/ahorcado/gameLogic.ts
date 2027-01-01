import { DEFAULT_PENANCES } from './penances';
import { ALL_THEME_IDS, THEMES, Theme, themeById } from './themes';

/** Qué se adivina. */
export type ContentMode = 'palabras' | 'frases' | 'mixto';
/** Quién pone la palabra: la app al azar o un jugador distinto cada ronda. */
export type ChooserMode = 'azar' | 'jugador';

/**
 * Cuándo hay penitencia. Siempre es para una sola persona: quien pierde la ronda.
 * - fallo: solo si nadie adivina. - siempre: en todas las rondas.
 */
export type PenanceMode = 'no' | 'fallo' | 'siempre';

export interface AhorcadoSettings {
  max_players: number;
  rounds_to_play: number;
  turn_seconds: number;
  content: ContentMode;
  chooser: ChooserMode;
  themes: string[];
  penance_mode: PenanceMode;
  /** Lista de esta sala (la editable por el anfitrión). */
  penances: string[];
}

export const DEFAULT_AHORCADO_SETTINGS: AhorcadoSettings = {
  max_players: 8,
  rounds_to_play: 5,
  turn_seconds: 30,
  content: 'mixto',
  chooser: 'azar',
  themes: ALL_THEME_IDS,
  penance_mode: 'fallo',
  penances: DEFAULT_PENANCES,
};

export const MAX_ERRORS = 6;
/** Margen antes de que otro móvil pase el turno de un jugador que no responde. */
export const TURN_GRACE_SECONDS = 4;

export const POINTS_PER_LETTER = 10;
export const POINTS_FINISH = 30;
export const POINTS_SETTER = 50;

export type AhorcadoPhase = 'choosing' | 'guessing' | 'done';

export interface LastMove {
  player_id: string;
  kind: 'hit' | 'miss' | 'solved' | 'wrong_solution' | 'timeout';
  letter?: string;
  count?: number;
}

export interface AhorcadoPayload {
  /** Sube en cada jugada: sirve para descartar escrituras simultáneas. */
  rev: number;
  phase: AhorcadoPhase;
  /** Quien puso la palabra (no adivina); null si la puso la app. */
  setter_id: string | null;
  theme_id: string | null;
  text: string;
  guessed: string[];
  errors: number;
  turn_order: string[];
  turn: string | null;
  turn_started_at: string;
  /** Puntos de esta ronda por jugador. */
  points: Record<string, number>;
  /** Fallos de esta ronda por jugador. */
  misses?: Record<string, number>;
  last: LastMove | null;
  result: 'guessed' | 'failed' | null;
  /** Penitencia sorteada al quedarse sin globos, y quién la hace. */
  penance?: { text: string; player_ids: string[] } | null;
}

export interface AhorcadoRound {
  id: string;
  room_id: string;
  round_number: number;
  started_at: string;
  payload: AhorcadoPayload;
  ended_at: string | null;
}

export const KEYBOARD_ROWS = ['QWERTYUIOP', 'ASDFGHJKLÑ', 'ZXCVBNM'];

// ---------------------------------------------------------------
// Texto: sin tildes ni diéresis, pero la Ñ es una letra propia
// ---------------------------------------------------------------
export function normalizeText(text: string): string {
  return text
    .normalize('NFC')
    .toUpperCase()
    .replace(/Ñ/g, '\u0001')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\u0001/g, 'Ñ');
}

export function isLetter(char: string): boolean {
  return /^[A-ZÑ]$/.test(normalizeText(char));
}

export function lettersOf(text: string): string[] {
  return Array.from(normalizeText(text)).filter((c) => /[A-ZÑ]/.test(c));
}

export function isComplete(text: string, guessed: string[]): boolean {
  return lettersOf(text).every((l) => guessed.includes(l));
}

export const MAX_TEXT_LENGTH = 45;
const MAX_WORD_LENGTH = 16;

/** Limpia una palabra o frase propia; devuelve el motivo si no sirve. */
export function validateCustomText(raw: string): { text: string } | { error: string } {
  const text = raw.normalize('NFC').trim().replace(/\s+/g, ' ');
  if (!/^[\p{L} ,.;:¡!¿?'’-]*$/u.test(text) || Array.from(text).some((c) => /\p{L}/u.test(c) && !isLetter(c))) {
    return { error: 'Usa solo letras del español y signos de puntuación, sin números.' };
  }
  if (lettersOf(text).length < 3) return { error: 'Escribe al menos 3 letras.' };
  if (text.length > MAX_TEXT_LENGTH) return { error: `Demasiado larga: máximo ${MAX_TEXT_LENGTH} caracteres.` };
  if (text.split(' ').some((w) => w.length > MAX_WORD_LENGTH)) {
    return { error: `Cada palabra puede tener ${MAX_WORD_LENGTH} letras como máximo.` };
  }
  return { text };
}

// ---------------------------------------------------------------
// Temas
// ---------------------------------------------------------------
export function entriesFor(theme: Theme, content: ContentMode): string[] {
  if (content === 'palabras') return theme.words;
  if (content === 'frases') return theme.phrases;
  return [...theme.words, ...theme.phrases];
}

/** Temas elegidos que tienen algo que ofrecer con el tipo de contenido actual. */
export function playableThemes(settings: Pick<AhorcadoSettings, 'themes' | 'content'>): Theme[] {
  return THEMES.filter((t) => settings.themes.includes(t.id) && entriesFor(t, settings.content).length > 0);
}

function pick<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

/** Sortea primero el tema y luego la palabra, evitando las ya jugadas en la sala. */
export function drawEntry(
  settings: Pick<AhorcadoSettings, 'themes' | 'content'>,
  used: string[]
): { theme_id: string; text: string } | null {
  const themes = playableThemes(settings);
  if (themes.length === 0) return null;
  const fresh = themes
    .map((t) => ({ id: t.id, items: entriesFor(t, settings.content).filter((e) => !used.includes(e)) }))
    .filter((t) => t.items.length > 0);
  const pool = fresh.length > 0 ? fresh : themes.map((t) => ({ id: t.id, items: entriesFor(t, settings.content) }));
  const theme = pick(pool);
  return { theme_id: theme.id, text: pick(theme.items) };
}

/** Sugerencias al azar de un tema para quien pone la palabra. */
export function suggestionsFor(themeId: string, content: ContentMode, used: string[], amount: number): string[] {
  const theme = themeById(themeId);
  if (!theme) return [];
  const items = entriesFor(theme, content).filter((e) => !used.includes(e));
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items.slice(0, amount);
}

// ---------------------------------------------------------------
// Ronda
// ---------------------------------------------------------------
function rotate(ids: string[], by: number): string[] {
  const k = ids.length ? by % ids.length : 0;
  return [...ids.slice(k), ...ids.slice(0, k)];
}

export function createRound(roundNumber: number, playerIds: string[], settings: AhorcadoSettings, used: string[]): AhorcadoPayload {
  const base: AhorcadoPayload = {
    rev: 0,
    phase: 'choosing',
    setter_id: null,
    theme_id: null,
    text: '',
    guessed: [],
    errors: 0,
    turn_order: rotate(playerIds, roundNumber - 1),
    turn: null,
    turn_started_at: new Date().toISOString(),
    points: {},
    last: null,
    result: null,
  };
  if (settings.chooser === 'jugador' && playerIds.length > 1) {
    // pone la palabra uno distinto cada ronda; empieza a adivinar el siguiente
    const [setter, ...guessers] = base.turn_order;
    return { ...base, setter_id: setter, turn_order: guessers };
  }
  const entry = drawEntry(settings, used);
  if (!entry) throw new Error('no_entries');
  return startGuessing(base, entry.theme_id, entry.text);
}

export function startGuessing(state: AhorcadoPayload, themeId: string, text: string): AhorcadoPayload {
  return {
    ...state,
    rev: state.rev + 1,
    phase: 'guessing',
    theme_id: themeId,
    text,
    turn: state.turn_order[0] ?? null,
    turn_started_at: new Date().toISOString(),
  };
}

/** Si quien debía elegir no está, la app pone la palabra y todos adivinan. */
export function chooseForAbsentSetter(state: AhorcadoPayload, settings: AhorcadoSettings, used: string[]): AhorcadoPayload {
  const entry = drawEntry(settings, used);
  if (!entry) throw new Error('no_entries');
  const order = state.setter_id ? [...state.turn_order, state.setter_id] : state.turn_order;
  return startGuessing({ ...state, setter_id: null, turn_order: order }, entry.theme_id, entry.text);
}

function nextTurn(state: AhorcadoPayload): string | null {
  const i = state.turn_order.indexOf(state.turn || '');
  return state.turn_order[(i + 1) % state.turn_order.length] ?? null;
}

function addPoints(points: Record<string, number>, id: string, gained: number): Record<string, number> {
  return { ...points, [id]: (points[id] || 0) + gained };
}

function advance(state: AhorcadoPayload, patch: Partial<AhorcadoPayload>): AhorcadoPayload {
  return { ...state, ...patch, rev: state.rev + 1, turn_started_at: new Date().toISOString() };
}

function win(state: AhorcadoPayload, playerId: string, gained: number, last: LastMove): AhorcadoPayload {
  return advance(state, {
    phase: 'done',
    result: 'guessed',
    turn: null,
    guessed: Array.from(new Set([...state.guessed, ...lettersOf(state.text)])),
    points: addPoints(state.points, playerId, gained + POINTS_FINISH),
    last,
  });
}

function fail(state: AhorcadoPayload, last: LastMove, guessed: string[]): AhorcadoPayload {
  const errors = state.errors + 1;
  const misses = addPoints(state.misses || {}, last.player_id, 1);
  if (errors >= MAX_ERRORS) {
    return advance(state, {
      phase: 'done',
      result: 'failed',
      turn: null,
      errors,
      misses,
      guessed,
      last,
      points: state.setter_id ? addPoints(state.points, state.setter_id, POINTS_SETTER) : state.points,
    });
  }
  return advance(state, { errors, misses, guessed, last, turn: nextTurn(state) });
}

/** Acertar da puntos y se repite turno; fallar pincha un globo y pasa el turno. */
export function guessLetter(state: AhorcadoPayload, playerId: string, rawLetter: string): AhorcadoPayload | null {
  const letter = normalizeText(rawLetter);
  if (state.phase !== 'guessing' || state.turn !== playerId) return null;
  if (!isLetter(letter) || state.guessed.includes(letter)) return null;

  const guessed = [...state.guessed, letter];
  const count = lettersOf(state.text).filter((l) => l === letter).length;
  if (count === 0) return fail(state, { player_id: playerId, kind: 'miss', letter }, guessed);

  const gained = count * POINTS_PER_LETTER;
  const last: LastMove = { player_id: playerId, kind: 'hit', letter, count };
  if (isComplete(state.text, guessed)) return win({ ...state, guessed }, playerId, gained, last);
  return advance(state, { guessed, points: addPoints(state.points, playerId, gained), last });
}

/** Resolver entera: suma también las letras que faltaban por destapar. */
export function guessSolution(state: AhorcadoPayload, playerId: string, attempt: string): AhorcadoPayload | null {
  if (state.phase !== 'guessing' || state.turn !== playerId) return null;
  const tried = lettersOf(attempt).join('');
  if (!tried) return null;
  if (tried !== lettersOf(state.text).join('')) {
    return fail(state, { player_id: playerId, kind: 'wrong_solution' }, state.guessed);
  }
  const hidden = lettersOf(state.text).filter((l) => !state.guessed.includes(l)).length;
  return win(state, playerId, hidden * POINTS_PER_LETTER, { player_id: playerId, kind: 'solved' });
}

export function passTurn(state: AhorcadoPayload): AhorcadoPayload | null {
  if (state.phase !== 'guessing' || !state.turn) return null;
  return advance(state, { turn: nextTurn(state), last: { player_id: state.turn, kind: 'timeout' } });
}

/** Modo de penitencia; las salas antiguas guardaban 'ultimo' o 'todos'. */
export function penanceModeOf(settings: Pick<AhorcadoSettings, 'penance_mode'>): PenanceMode {
  const mode: string = settings.penance_mode;
  return mode === 'no' || mode === 'siempre' ? mode : 'fallo';
}

/**
 * Quién pierde la ronda, siempre una sola persona:
 * - si nadie adivina, quien pinchó el último globo;
 * - si se adivina, quien menos puntos hizo (a igualdad, quien más falló y, si
 *   siguen empatados, a suertes). Con un solo jugador adivinando, quien puso la palabra.
 */
export function roundLoser(state: AhorcadoPayload): string | null {
  if (state.result === 'failed') return state.last?.player_id ?? null;
  if (state.result !== 'guessed') return null;
  const others = state.turn_order.filter((id) => id !== state.last?.player_id);
  if (others.length === 0) return state.setter_id;
  const points = (id: string) => state.points[id] || 0;
  const misses = (id: string) => state.misses?.[id] || 0;
  const fewest = Math.min(...others.map(points));
  const last = others.filter((id) => points(id) === fewest);
  const most = Math.max(...last.map(misses));
  return pick(last.filter((id) => misses(id) === most));
}

/** Sortea la penitencia de quien pierde, evitando las ya salidas en la sala. */
export function withPenance(
  state: AhorcadoPayload,
  settings: Pick<AhorcadoSettings, 'penance_mode' | 'penances'>,
  used: string[]
): AhorcadoPayload {
  const mode = penanceModeOf(settings);
  if (mode === 'no' || settings.penances.length === 0) return state;
  if (mode === 'fallo' && state.result !== 'failed') return state;
  const loser = state.penance?.player_ids[0] ?? roundLoser(state);
  if (!loser) return state;

  const current = state.penance?.text;
  const fresh = settings.penances.filter((p) => !used.includes(p) && p !== current);
  const others = settings.penances.filter((p) => p !== current);
  const text = pick(fresh.length > 0 ? fresh : others.length > 0 ? others : settings.penances);
  return { ...state, penance: { text, player_ids: [loser] } };
}
