import { AhorcadoPayload, entriesFor, guessLetter, guessSolution, isLetter, lettersOf, normalizeText } from './gameLogic';
import { themeById } from './themes';

export type BotLevel = 'facil' | 'normal' | 'dificil';

/**
 * El bot no mira la respuesta: trabaja con lo mismo que ve cualquiera (tema,
 * huecos y letras dichas). `insight` es la probabilidad de que tire de su
 * memoria del banco de palabras en vez de probar una letra frecuente, y
 * `solveAt`, la parte destapada que necesita para atreverse a resolver.
 */
const LEVELS: Record<BotLevel, { insight: number; spread: number; solveAt: number }> = {
  facil: { insight: 0.2, spread: 6, solveAt: 2 }, // nunca resuelve
  normal: { insight: 0.17, spread: 4, solveAt: 0.8 },
  dificil: { insight: 0.28, spread: 3, solveAt: 0.65 },
};

/** Letras del español de más a menos frecuente. */
const FREQUENCY = 'EAOSRNIDLCTUMPBGVYQHFZJÑXWK';

/** Lo que ve un jugador: letras destapadas, huecos ('_') y espacios. */
export function visiblePattern(text: string, guessed: string[]): string {
  return Array.from(text)
    .map((c) => (!isLetter(c) ? c : guessed.includes(normalizeText(c)) ? normalizeText(c) : '_'))
    .join('');
}

/** Entradas del tema que encajan con el patrón y no contradicen los fallos. */
function candidates(pattern: string, guessed: string[], themeId: string | null): string[] {
  const theme = themeById(themeId || '');
  if (!theme) return [];
  return entriesFor(theme, 'mixto').filter((entry) => visiblePattern(entry, guessed) === pattern);
}

function pickLetter(pattern: string, guessed: string[], options: string[], level: BotLevel): string {
  const { insight, spread } = LEVELS[level];
  if (options.length > 0 && Math.random() < insight) {
    const counts = new Map<string, number>();
    for (const o of options) {
      for (const l of Array.from(new Set(lettersOf(o)))) if (!guessed.includes(l)) counts.set(l, (counts.get(l) || 0) + 1);
    }
    const best = Array.from(counts).sort((a, b) => b[1] - a[1])[0];
    if (best) return best[0];
  }
  const left = Array.from(FREQUENCY).filter((l) => !guessed.includes(l));
  return left[Math.floor(Math.random() * Math.min(spread, left.length))];
}

export function botMove(state: AhorcadoPayload, botId: string, level: BotLevel): AhorcadoPayload | null {
  const pattern = visiblePattern(state.text, state.guessed);
  const options = candidates(pattern, state.guessed, state.theme_id);
  const slots = Array.from(pattern).filter((c) => c === '_' || isLetter(c));
  const open = slots.filter((c) => c !== '_').length / slots.length;
  if (options.length === 1 && open >= LEVELS[level].solveAt) return guessSolution(state, botId, options[0]);
  return guessLetter(state, botId, pickLetter(pattern, state.guessed, options, level));
}
