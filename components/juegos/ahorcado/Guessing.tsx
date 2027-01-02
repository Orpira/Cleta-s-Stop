'use client';

import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { Player } from '@/lib/core/supabaseClient';
import {
  AhorcadoPayload,
  AhorcadoRound,
  KEYBOARD_ROWS,
  lettersOf,
  MAX_ERRORS,
  normalizeText,
  TURN_GRACE_SECONDS,
} from '@/lib/games/ahorcado/gameLogic';
import { BalloonRide } from './BalloonRide';
import { SecretText } from './SecretText';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';

// ---------------------------------------------------------------
// Adivinar: globos, huecos, teclado y resolver
// ---------------------------------------------------------------
/**
 * Cuenta atrás del turno. Se mide desde que ESTE dispositivo recibe la jugada
 * (no con la hora del que la hizo), así da igual si los relojes no coinciden.
 */
function useTurnSeconds(turnKey: string, total: number, active: boolean): number {
  const startRef = useRef({ key: '', at: 0 });
  const [, tick] = useState(0);
  if (startRef.current.key !== turnKey) startRef.current = { key: turnKey, at: Date.now() };
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => tick((n) => n + 1), 500);
    return () => clearInterval(id);
  }, [active, turnKey]);
  return total - (Date.now() - startRef.current.at) / 1000;
}

export function Guessing({
  round,
  players,
  myId,
  turnSeconds,
  busy,
  nameOf,
  onLetter,
  onSolve,
  onTimeout,
  onCountdown,
}: {
  round: AhorcadoRound;
  players: Player[];
  myId: string;
  turnSeconds: number;
  busy: boolean;
  nameOf: (id: string | null) => string;
  onLetter: (letter: string) => void;
  onSolve: (text: string) => void;
  onTimeout: () => void;
  /** Últimos segundos de mi turno. */
  onCountdown?: (secondsLeft: number) => void;
}) {
  const state = round.payload;
  const myTurn = state.turn === myId;
  const isSetter = state.setter_id === myId;
  const waiting = !isSetter && !state.turn_order.includes(myId);
  const timed = state.turn_order.length > 1 && turnSeconds > 0;
  const alone = state.turn_order.length < 2;
  const [solving, setSolving] = useState(false);
  const [attempt, setAttempt] = useState('');

  const left = useTurnSeconds(`${round.id}-${state.rev}`, turnSeconds, timed);
  const shownSeconds = Math.max(0, Math.ceil(left));

  const countdown = timed && myTurn && shownSeconds >= 1 && shownSeconds <= 5 ? shownSeconds : null;
  useEffect(() => {
    if (countdown !== null) onCountdown?.(countdown);
  }, [countdown, onCountdown]);

  // Cada uno pasa su propio turno; si no responde, lo pasa cualquier otro
  // unos segundos después (commit solo deja entrar a uno).
  const expired = timed && left <= (myTurn ? 0 : -TURN_GRACE_SECONDS);
  const timeoutRef = useRef(onTimeout);
  timeoutRef.current = onTimeout;
  const attemptNo = expired ? Math.floor(-left / 3) : 0; // sin conexión, reintenta cada 3 s
  useEffect(() => {
    if (expired) timeoutRef.current();
  }, [expired, attemptNo, state.rev]);

  useEffect(() => {
    setSolving(false);
    setAttempt('');
  }, [state.turn]);

  // teclado físico
  const letterRef = useRef(onLetter);
  letterRef.current = onLetter;
  useEffect(() => {
    if (!myTurn || solving) return;
    function onKey(e: globalThis.KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1) return;
      const letter = normalizeText(e.key);
      if (/^[A-ZÑ]$/.test(letter)) letterRef.current(letter);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [myTurn, solving]);

  const inText = useMemo(() => new Set(lettersOf(state.text)), [state.text]);

  function submitSolution(e: FormEvent) {
    e.preventDefault();
    if (attempt.trim()) onSolve(attempt);
  }

  return (
    <>
      <div className="ah-stage">
        <BalloonRide errors={state.errors} result={null} />
        <ul className="ah-scores">
          {players.map((p) => (
            <li key={p.id} className={p.id === state.turn ? 'is-turn' : undefined}>
              <span>{p.nickname}</span>
              <strong>{p.total_score + (state.points[p.id] || 0)}</strong>
            </li>
          ))}
        </ul>
      </div>

      <SecretText text={state.text} guessed={state.guessed} revealAll={isSetter} />

      <p className="ah-status">
        <strong>
          {isSetter
            ? `La pusiste tú. Adivina ${nameOf(state.turn)}.`
            : waiting
              ? 'Entras en la próxima ronda.'
              : myTurn
                ? alone ? 'Di una letra.' : 'Tu turno: di una letra.'
                : `Turno de ${nameOf(state.turn)}.`}
        </strong>
        {timed && <span className={shownSeconds <= 5 ? 'ah-clock is-urgent' : 'ah-clock'}>{shownSeconds} s</span>}
      </p>
      <p className="ah-last" aria-live="polite">{describeMove(state, myId, nameOf)}</p>

      <div className="ah-keyboard" role="group" aria-label="Letras">
        {KEYBOARD_ROWS.map((row) => (
          <div key={row} className="ah-keys">
            {Array.from(row).map((letter) => {
              const used = state.guessed.includes(letter);
              const cls = !used ? 'ah-key' : inText.has(letter) ? 'ah-key is-hit' : 'ah-key is-miss';
              return (
                <button key={letter} type="button" className={cls} disabled={used || !myTurn || busy} onClick={() => onLetter(letter)}>
                  {letter}
                </button>
              );
            })}
          </div>
        ))}
      </div>

      {myTurn && !solving && (
        <Button variant="ghost" style={{ width: '100%' }} onClick={() => setSolving(true)}>
          ¡La sé! Resolver
        </Button>
      )}
      {myTurn && solving && (
        <form onSubmit={submitSolution} className="ah-solve">
          <label className="field-label" htmlFor="ah-solve">Escríbela entera. Si fallas, pierdes un globo.</label>
          <Input id="ah-solve" autoFocus autoComplete="off" maxLength={60} value={attempt} onChange={(e) => setAttempt(e.target.value)} />
          <div className="ah-solve-actions">
            <Button type="button" variant="ghost" onClick={() => setSolving(false)}>Volver</Button>
            <Button type="submit" variant="stop" disabled={busy || !attempt.trim()}>Resolver</Button>
          </div>
        </form>
      )}
    </>
  );
}

function describeMove(state: AhorcadoPayload, myId: string, nameOf: (id: string | null) => string): string {
  const m = state.last;
  if (!m) return `Quedan ${MAX_ERRORS} globos.`;
  const mine = m.player_id === myId;
  const who = mine ? 'Tú' : nameOf(m.player_id);
  const globos = MAX_ERRORS - state.errors;
  const remaining = globos === 1 ? 'Queda 1 globo.' : `Quedan ${globos} globos.`;
  switch (m.kind) {
    case 'hit':
      return `${who}: la ${m.letter} sale ${m.count === 1 ? 'una vez' : `${m.count} veces`}.`;
    case 'miss':
      return `${who}: la ${m.letter} no está. ${remaining}`;
    case 'wrong_solution':
      return `${who}: esa no es. ${remaining}`;
    case 'timeout':
      return `${who}: se acabó el tiempo.`;
    default:
      return '';
  }
}
