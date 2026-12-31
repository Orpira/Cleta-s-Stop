'use client';

import { KeyboardEvent, useEffect, useState } from 'react';
import { BalloonRide } from '@/components/juegos/ahorcado/BalloonRide';
import { MAX_ERRORS } from '@/lib/games/ahorcado/gameLogic';
import { CATEGORY_POOL } from '@/lib/games/categorias-rapidas/gameLogic';
import { useAutoplay } from './useAutoplay';

// Miniaturas de la portada: un trocito de cada juego que se puede tocar.
// Son de muestra: no crean sala ni guardan nada.

function sample<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

// ---------------------------------------------------------------- Dominó
type Slot = { x: number; y: number; vertical?: boolean; flip?: boolean };
/** Recorrido de la cadena sobre la mesa, en zigzag. */
const SLOTS: Slot[] = [
  { x: 8, y: 6 }, { x: 66, y: 6 }, { x: 124, y: 6 }, { x: 182, y: 6, vertical: true },
  { x: 154, y: 64, flip: true }, { x: 96, y: 64, flip: true }, { x: 38, y: 64, flip: true }, { x: 8, y: 64, vertical: true },
  { x: 8, y: 122 }, { x: 66, y: 122 }, { x: 124, y: 122 },
];
const CHAIN: [number, number][] = [[6, 6], [6, 3], [3, 5], [5, 1], [1, 4], [4, 4], [4, 2], [2, 0], [0, 6], [6, 5], [5, 5]];
const PIPS: Record<number, [number, number][]> = {
  0: [], 1: [[14, 14]], 2: [[7, 7], [21, 21]], 3: [[7, 7], [14, 14], [21, 21]],
  4: [[7, 7], [21, 7], [7, 21], [21, 21]], 5: [[7, 7], [21, 7], [14, 14], [7, 21], [21, 21]],
  6: [[7, 7], [21, 7], [7, 14], [21, 14], [7, 21], [21, 21]],
};

function DominoMini() {
  const [count, setCount] = useState(3);
  const next = () => setCount((c) => (c >= CHAIN.length ? 3 : c + 1));
  const take = useAutoplay(next, 1100);
  return (
    <>
      <svg viewBox="0 0 218 156" role="img" aria-label={`Cadena de ${count} fichas de dominó`}>
        {SLOTS.slice(0, count).map((s, i) => {
          const [a, b] = s.flip ? [CHAIN[i][1], CHAIN[i][0]] : CHAIN[i];
          return (
            <g key={i} transform={`translate(${s.x} ${s.y})`}>
              <g className="mini-drop">
                <rect width={s.vertical ? 28 : 56} height={s.vertical ? 56 : 28} rx="5" fill="#1f2a44" />
                <path d={s.vertical ? 'M5 28h18' : 'M28 5v18'} stroke="#fffdf8" strokeWidth="1.5" opacity="0.6" />
                {PIPS[a].map(([x, y]) => <circle key={`a${x}-${y}`} cx={x} cy={y} r="2.7" fill="#fffdf8" />)}
                {PIPS[b].map(([x, y]) => (
                  <circle key={`b${x}-${y}`} cx={x + (s.vertical ? 0 : 28)} cy={y + (s.vertical ? 28 : 0)} r="2.7" fill="#fffdf8" />
                ))}
              </g>
            </g>
          );
        })}
      </svg>
      <button type="button" className="mini-action" onClick={() => { take(); next(); }}>
        {count >= CHAIN.length ? 'Empezar otra' : 'Poner ficha'}
      </button>
    </>
  );
}

// ---------------------------------------------------------------- ¡Stop!
const ROUNDS: { letter: string; words: [string, string, string] }[] = [
  { letter: 'M', words: ['Mono', 'Mango', 'Málaga'] },
  { letter: 'P', words: ['Perro', 'Pera', 'París'] },
  { letter: 'C', words: ['Conejo', 'Cereza', 'Cali'] },
  { letter: 'L', words: ['León', 'Limón', 'Lima'] },
  { letter: 'G', words: ['Gato', 'Granada', 'Girona'] },
  { letter: 'S', words: ['Sapo', 'Sandía', 'Sevilla'] },
  { letter: 'B', words: ['Ballena', 'Banana', 'Bilbao'] },
];
const STOP_LABELS = ['Animal', 'Fruta', 'Ciudad'];

function StopMini() {
  const [round, setRound] = useState(0);
  const [spinning, setSpinning] = useState(false);

  useEffect(() => {
    if (!spinning) return;
    const id = setInterval(() => setRound((r) => (r + 1) % ROUNDS.length), 160);
    return () => clearInterval(id);
  }, [spinning]);

  const toggle = () => setSpinning((s) => !s);
  const take = useAutoplay(toggle, 1900);
  const { letter, words } = ROUNDS[round];
  return (
    <>
      <div className="mini-stop">
        <span className="mini-letter">{letter}</span>
        <dl>
          {STOP_LABELS.map((label, i) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{spinning ? '' : words[i]}</dd>
            </div>
          ))}
        </dl>
      </div>
      <button type="button" className="mini-action" onClick={() => { take(); toggle(); }}>
        {spinning ? '¡Stop!' : 'Sacar otra letra'}
      </button>
    </>
  );
}

// ---------------------------------------------------- Categorías rápidas
const CARD_SETS = CATEGORY_POOL.filter((c) => c.length <= 12);

function CategoriasMini() {
  const [start, setStart] = useState(6);
  const next = () => setStart((s) => (s + 4) % CARD_SETS.length);
  const take = useAutoplay(next, 2200);
  const cards = [0, 1, 2, 3].map((i) => CARD_SETS[(start + i) % CARD_SETS.length]);
  return (
    <>
      <ul className="mini-cards">
        {cards.map((c, i) => (
          <li key={`${start}-${i}`} style={{ animationDelay: `${i * 70}ms` }}>{c}</li>
        ))}
      </ul>
      <button type="button" className="mini-action" onClick={() => { take(); next(); }}>
        Sortear otras
      </button>
    </>
  );
}

// ---------------------------------------------------------------- Triki
type Mark = 'X' | 'O' | null;
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const EMPTY: Mark[] = Array(9).fill(null);

function winningLine(b: Mark[]): number[] | null {
  return LINES.find(([x, y, z]) => b[x] && b[x] === b[y] && b[x] === b[z]) ?? null;
}

/** Gana si puede, tapa si hace falta y, si no, al azar. */
function reply(b: Mark[], mark: 'X' | 'O'): number {
  const free = b.flatMap((v, i) => (v ? [] : [i]));
  const wins = (m: Mark) => free.find((i) => winningLine(b.map((v, j) => (j === i ? m : v))));
  return wins(mark) ?? wins(mark === 'X' ? 'O' : 'X') ?? sample(free);
}

function TrikiMini() {
  const [board, setBoard] = useState<Mark[]>(EMPTY);
  const [mine, setMine] = useState(false);
  const line = winningLine(board);
  const over = !!line || board.every(Boolean);
  const turn: 'X' | 'O' = board.filter(Boolean).length % 2 === 0 ? 'X' : 'O';
  const put = (b: Mark[], i: number, m: Mark) => b.map((v, j) => (j === i ? m : v));

  const take = useAutoplay(() => {
    if (over) return setBoard(EMPTY);
    const free = board.flatMap((v, i) => (v ? [] : [i]));
    setBoard(put(board, board.filter(Boolean).length < 3 ? sample(free) : reply(board, turn), turn));
  }, 900);

  useEffect(() => {
    if (!mine || over || turn !== 'O') return;
    const t = setTimeout(() => setBoard((b) => put(b, reply(b, 'O'), 'O')), 450);
    return () => clearTimeout(t);
  }, [mine, over, turn, board]);

  function play(i: number) {
    take();
    if (!mine) {
      setMine(true);
      return setBoard(put(EMPTY, i, 'X'));
    }
    if (over || turn !== 'X' || board[i]) return;
    setBoard(put(board, i, 'X'));
  }

  const result = !over ? '' : !line ? 'Empate' : !mine ? `Gana ${board[line[0]]}` : board[line[0]] === 'X' ? '¡Has ganado!' : 'Esta vez no';
  return (
    <>
      <div className="mini-triki" role="group" aria-label="Tablero de tres en raya">
        {board.map((v, i) => (
          <button
            key={i}
            type="button"
            className={line?.includes(i) ? 'is-line' : undefined}
            aria-label={`Casilla ${i + 1}${v ? `: ${v}` : ''}`}
            onClick={() => play(i)}
          >
            {v && (
              <svg viewBox="0 0 24 24" aria-hidden="true" className="mini-drop">
                {v === 'X' ? <path d="M5 5l14 14M19 5 5 19" /> : <circle cx="12" cy="12" r="7.5" />}
              </svg>
            )}
          </button>
        ))}
      </div>
      {over && mine ? (
        <button type="button" className="mini-action" onClick={() => setBoard(EMPTY)}>{result}: jugar otra</button>
      ) : (
        <p className="mini-note" aria-live="polite">{result || (mine ? 'Tú eres la X' : 'Toca una casilla')}</p>
      )}
    </>
  );
}

// ------------------------------------------------------- Puntos y Cajas
const STEP = 66;
const PAD = 14;
/** 12 líneas: primero las 6 horizontales, luego las 6 verticales. */
const EDGES = [
  ...[0, 1, 2].flatMap((r) => [0, 1].map((c) => ({ x1: c, y1: r, x2: c + 1, y2: r }))),
  ...[0, 1].flatMap((r) => [0, 1, 2].map((c) => ({ x1: c, y1: r, x2: c, y2: r + 1 }))),
];
const BOXES = [0, 1].flatMap((r) => [0, 1].map((c) => ({ r, c, edges: [r * 2 + c, (r + 1) * 2 + c, 6 + r * 3 + c, 7 + r * 3 + c] })));
type PuntosState = { edges: number[]; boxes: (number | null)[]; turn: number };
const PUNTOS_START: PuntosState = { edges: [], boxes: [null, null, null, null], turn: 0 };
const TEAM = ['#7248c4', '#e07a1f'];

function draw(s: PuntosState, edge: number): PuntosState {
  if (s.edges.includes(edge)) return s;
  const edges = [...s.edges, edge];
  let closed = false;
  const boxes = BOXES.map((b, i) => {
    if (s.boxes[i] !== null || !b.edges.every((e) => edges.includes(e))) return s.boxes[i];
    closed = true;
    return s.turn;
  });
  return { edges, boxes, turn: closed ? s.turn : 1 - s.turn };
}

function PuntosMini() {
  const [state, setState] = useState(PUNTOS_START);
  const full = state.edges.length === EDGES.length;
  const take = useAutoplay(() => {
    if (full) return setState(PUNTOS_START);
    const free = EDGES.flatMap((_, i) => (state.edges.includes(i) ? [] : [i]));
    const closes = free.find((e) => draw(state, e).turn === state.turn);
    setState(draw(state, closes ?? sample(free)));
  }, 800);
  const at = (n: number) => PAD + n * STEP;

  function tap(edge: number) {
    take();
    setState((s) => draw(s, edge));
  }

  return (
    <>
      <svg viewBox={`0 0 ${PAD * 2 + STEP * 2} ${PAD * 2 + STEP * 2}`} role="group" aria-label="Tablero de puntos y cajas">
        {BOXES.map((b, i) =>
          state.boxes[i] === null ? null : (
            <rect key={i} className="mini-drop" x={at(b.c)} y={at(b.r)} width={STEP} height={STEP} fill={TEAM[state.boxes[i] as number]} opacity="0.3" />
          )
        )}
        {EDGES.map((e, i) => {
          const on = state.edges.includes(i);
          const pos = { x1: at(e.x1), y1: at(e.y1), x2: at(e.x2), y2: at(e.y2) };
          return (
            <g
              key={i}
              className="mini-edge"
              role="button"
              tabIndex={on ? -1 : 0}
              aria-label={`Línea ${i + 1}`}
              aria-disabled={on}
              onClick={() => tap(i)}
              onKeyDown={(ev: KeyboardEvent) => {
                if (ev.key !== 'Enter' && ev.key !== ' ') return;
                ev.preventDefault();
                tap(i);
              }}
            >
              <line {...pos} stroke="transparent" strokeWidth="30" />
              <line {...pos} stroke={on ? '#1f2a44' : '#cfd3dd'} strokeWidth={on ? 6 : 3} strokeLinecap="round" strokeDasharray={on ? undefined : '2 8'} />
            </g>
          );
        })}
        {[0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => <circle key={`${r}${c}`} cx={at(c)} cy={at(r)} r="7" fill="#1f2a44" pointerEvents="none" />))}
      </svg>
      {full ? (
        <button type="button" className="mini-action" onClick={() => { take(); setState(PUNTOS_START); }}>Empezar otra</button>
      ) : (
        <p className="mini-note">Toca entre dos puntos</p>
      )}
    </>
  );
}

// ---------------------------------------------------------- El Ahorcado
function AhorcadoMini() {
  const [errors, setErrors] = useState(0);
  const lost = errors >= MAX_ERRORS;
  const next = () => setErrors((e) => (e >= MAX_ERRORS ? 0 : e + 1));
  const take = useAutoplay(next, 1300);
  return (
    <>
      <BalloonRide errors={errors} result={lost ? 'failed' : null} />
      <button type="button" className="mini-action" onClick={() => { take(); next(); }}>
        {lost ? 'Volver a inflar' : 'Pinchar un globo'}
      </button>
    </>
  );
}

const MINIS: Record<string, () => JSX.Element> = {
  'domino-3d': DominoMini,
  stop: StopMini,
  'categorias-rapidas': CategoriasMini,
  triki: TrikiMini,
  'puntos-cajas': PuntosMini,
  ahorcado: AhorcadoMini,
};

export function hasMini(slug: string): boolean {
  return slug in MINIS;
}

export function Mini({ slug }: { slug: string }) {
  const Game = MINIS[slug];
  return Game ? <Game /> : null;
}
