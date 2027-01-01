import { Answer, normalizeWord } from '../shared/wordGameLogic';

/** Condiciones que se acuerdan antes de empezar y valen para toda la partida. */
export interface StopRules {
  /** Palabras que no están en el diccionario. */
  spelling: 'tachar' | 'votar';
  /** Si una tilde mal puesta o ausente cuenta como falta. */
  accents: 'igual' | 'cuentan';
  /** Letras sueltas, abreviaturas y palabras a medias. */
  incomplete: 'tachar' | 'votar';
  /** Respuestas dobles, con aclaraciones o que hay que "interpretar". */
  interpretations: 'tachar' | 'votar';
  /** La misma palabra del mismo jugador en dos categorías. */
  repeat_own: 'vale' | 'tachar';
  /** Empate en la votación. */
  ties: 'no_vale' | 'vale';
  /** Si el anfitrión puede recuperar una palabra que el diccionario no conoce. */
  host_restore: 'si' | 'no';
}

export const DEFAULT_STOP_RULES: StopRules = {
  spelling: 'tachar',
  accents: 'igual',
  incomplete: 'tachar',
  interpretations: 'tachar',
  repeat_own: 'vale',
  ties: 'no_vale',
  host_restore: 'si',
};

export type CancelReason = 'letra' | 'incompleta' | 'interpretacion' | 'simbolos' | 'articulo' | 'repetida' | 'ortografia' | 'tilde';

export const REASON_TEXT: Record<CancelReason, string> = {
  letra: 'No empieza por la letra de la ronda',
  incompleta: 'Está incompleta',
  interpretacion: 'Son varias respuestas o lleva aclaraciones',
  simbolos: 'Lleva números o símbolos',
  articulo: 'El artículo no cuenta como primera letra',
  repetida: 'Ya la usó en otra categoría',
  ortografia: 'No está en el diccionario',
  tilde: 'La tilde no está bien',
};

/** Lo que se guarda en answers.payload de cada respuesta de ¡Stop!. */
export interface AnswerCheck {
  /** Palabra que se revisó: si cambia (guardado tardío), se revisa otra vez. */
  checked?: string;
  reason?: CancelReason | null;
  restored?: boolean;
  scored?: boolean;
}

export function checkOf(answer: Answer): AnswerCheck {
  return (answer.payload as AnswerCheck | null | undefined) || {};
}

export function isCancelled(answer: Answer): boolean {
  const c = checkOf(answer);
  return c.checked === answer.word && !!c.reason && !c.restored;
}

export function isChecked(answer: Answer): boolean {
  return !answer.word.trim() || checkOf(answer).checked === answer.word;
}

export function canRestore(answer: Answer, rules: StopRules): boolean {
  const { reason } = checkOf(answer);
  return rules.host_restore === 'si' && isCancelled(answer) && (reason === 'ortografia' || reason === 'tilde');
}

/** Categorías con palabras corrientes: las únicas que juzga el diccionario. */
const DICTIONARY_CATEGORIES = ['Animal', 'Fruta', 'Color', 'Cosa'];

export function usesDictionary(category: string): boolean {
  return DICTIONARY_CATEGORIES.includes(category);
}

export type SpellingResults = Record<string, 'ok' | 'tilde' | 'no'>;

const ARTICLE = /^(el|la|los|las|un|una|unos|unas) (?=\S)/;

function reasonFor(answer: Answer, letter: string, rules: StopRules, spelling: SpellingResults): CancelReason | null {
  const word = answer.word.trim();
  const plain = normalizeWord(word);

  if (!plain.startsWith(normalizeWord(letter))) return 'letra';

  if (rules.interpretations === 'tachar') {
    if (/[/\\,;()[\]=+&]|\s(o|u|ó|y\/o)\s/i.test(word)) return 'interpretacion';
    if (/[^\p{L}\s.'’…-]/u.test(word)) return 'simbolos';
    if (usesDictionary(answer.category) && ARTICLE.test(plain) && !plain.replace(ARTICLE, '').startsWith(normalizeWord(letter))) {
      return 'articulo';
    }
  }

  if (rules.incomplete === 'tachar') {
    const letters = plain.replace(/[^\p{L}]/gu, '');
    const cut = /[.…-]$/.test(word) || /(^|\s)\p{L}\.(\s|$)/u.test(word);
    if (letters.length < 2 || cut || !/[aeiouy]/.test(letters) || /(\p{L})\1\1/u.test(letters)) return 'incompleta';
  }

  if (rules.spelling === 'tachar' && usesDictionary(answer.category)) {
    const result = spelling[word];
    if (result === 'no') return 'ortografia';
    if (result === 'tilde' && rules.accents === 'cuentan') return 'tilde';
  }
  return null;
}

/** Aplica las condiciones a todas las respuestas escritas de la ronda. */
export function judgeAnswers(
  answers: Answer[],
  categories: string[],
  letter: string,
  rules: StopRules,
  spelling: SpellingResults
): Map<string, CancelReason | null> {
  const verdicts = new Map<string, CancelReason | null>();
  const used = new Set<string>();
  const ordered = [...answers].sort((a, b) => categories.indexOf(a.category) - categories.indexOf(b.category));
  for (const a of ordered) {
    if (!a.word.trim()) continue;
    let reason = reasonFor(a, letter, rules, spelling);
    const key = `${a.player_id}|${normalizeWord(a.word)}`;
    if (!reason && rules.repeat_own === 'tachar' && used.has(key)) reason = 'repetida';
    if (!reason) used.add(key);
    verdicts.set(a.id, reason);
  }
  return verdicts;
}

/** Las condiciones en frases, para que todos lean lo mismo antes y durante. */
export function describeRules(rules: StopRules): string[] {
  const lines = ['Cada palabra tiene que empezar por la letra de la ronda.'];
  if (rules.interpretations === 'tachar') {
    lines.push('Cuenta lo que está escrito, no lo que se quiso decir: se tachan las respuestas dobles o con aclaraciones.');
  }
  if (rules.incomplete === 'tachar') lines.push('Se tachan las palabras incompletas y las abreviaturas.');
  if (rules.spelling === 'tachar') {
    lines.push(
      `En animal, fruta, color y cosa se tacha lo que no está en el diccionario. Las tildes ${rules.accents === 'cuentan' ? 'sí cuentan' : 'dan igual'}.`
    );
    if (rules.host_restore === 'si') lines.push('El anfitrión puede recuperar una palabra si el diccionario se equivoca.');
  }
  lines.push(
    rules.repeat_own === 'tachar'
      ? 'Usar la misma palabra en dos categorías no vale: se tacha la segunda.'
      : 'Se puede usar la misma palabra en dos categorías.'
  );
  lines.push('Palabra válida y única, 100 puntos. Si otro jugador puso la misma, 50.');
  return lines;
}
