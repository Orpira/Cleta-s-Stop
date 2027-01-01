import { readFileSync } from 'fs';
import path from 'path';
import { NextRequest, NextResponse } from 'next/server';
import nspell from 'nspell';
import { EXTRA_WORDS } from '@/lib/games/stop/extraWords';
import { normalizeWord } from '@/lib/games/shared/wordGameLogic';

// Diccionario español en el servidor (pesa demasiado para enviarlo al móvil).
// Responde, para cada palabra: "ok", "tilde" (solo falla la tilde o la
// diéresis) o "no" (no existe).

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export type Spelling = 'ok' | 'tilde' | 'no';

const MAX_WORDS = 400;
const MAX_LENGTH = 40;

let speller: ReturnType<typeof nspell> | null = null;
function dictionary() {
  if (!speller) {
    const dir = path.join(process.cwd(), 'node_modules', 'dictionary-es');
    speller = nspell(readFileSync(path.join(dir, 'index.aff')), readFileSync(path.join(dir, 'index.dic')));
  }
  return speller;
}

const extraExact = new Set(EXTRA_WORDS);
const extraPlain = new Set(EXTRA_WORDS.map(normalizeWord));

/** Formas a probar: la palabra y su singular (el diccionario ya trae los suyos). */
function forms(word: string): string[] {
  return [word, word.replace(/s$/, ''), word.replace(/es$/, '')];
}

function exact(word: string): boolean {
  const capital = word.charAt(0).toUpperCase() + word.slice(1);
  return dictionary().correct(word) || dictionary().correct(capital) || forms(word).some((f) => extraExact.has(f));
}

const ACCENTS: Record<string, string> = { a: 'á', e: 'é', i: 'í', o: 'ó', u: 'úü' };

function checkToken(raw: string): Spelling {
  const word = raw.toLowerCase();
  if (exact(word)) return 'ok';
  const plain = normalizeWord(word);
  if (forms(plain).some((f) => extraPlain.has(f)) || exact(plain)) return 'tilde';
  for (let i = 0; i < plain.length; i++) {
    for (const accented of Array.from(ACCENTS[plain[i]] || '')) {
      if (exact(plain.slice(0, i) + accented + plain.slice(i + 1))) return 'tilde';
    }
  }
  return 'no';
}

function check(text: string): Spelling {
  const results = text.normalize('NFC').split(/[\s-]+/).filter(Boolean).map(checkToken);
  if (results.includes('no')) return 'no';
  return results.includes('tilde') ? 'tilde' : 'ok';
}

/** Precarga: la primera lectura del diccionario tarda cerca de un segundo. */
export async function GET() {
  dictionary();
  return NextResponse.json({ ready: true });
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const words: unknown = body?.words;
  if (!Array.isArray(words) || words.length > MAX_WORDS || words.some((w) => typeof w !== 'string' || w.length > MAX_LENGTH)) {
    return NextResponse.json({ error: 'bad_request' }, { status: 400 });
  }
  return NextResponse.json({ results: Object.fromEntries((words as string[]).map((w) => [w, check(w)])) });
}
