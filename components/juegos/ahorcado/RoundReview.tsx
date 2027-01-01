'use client';

import { useEffect, useState } from 'react';
import { Player } from '@/lib/core/supabaseClient';
import { AhorcadoRound, POINTS_SETTER } from '@/lib/games/ahorcado/gameLogic';
import { BalloonRide } from './BalloonRide';
import { SecretText } from './SecretText';
import { Button } from '@/components/ui/Button';
import { ScoreTable } from '@/components/ui/ScoreTable';
import { Stamp } from '@/components/ui/Stamp';

// ---------------------------------------------------------------
// Fin de ronda
// ---------------------------------------------------------------
/** Si el anfitrión no continúa en este tiempo, puede hacerlo cualquiera. */
const HOST_WAIT_MS = 20000;

export function RoundReview({
  round,
  players,
  myId,
  isHost,
  isLast,
  busy,
  nameOf,
  onChangePenance,
  onNext,
  onFinish,
}: {
  round: AhorcadoRound;
  players: Player[];
  myId: string;
  isHost: boolean;
  isLast: boolean;
  busy: boolean;
  nameOf: (id: string | null) => string;
  onChangePenance?: () => void;
  onNext: () => void;
  onFinish: () => void;
}) {
  const state = round.payload;
  const winnerId = state.last?.player_id ?? null;
  const loserId = state.penance?.player_ids[0] ?? null;
  const iPay = loserId === myId;
  const guessed = state.result === 'guessed';
  const [hostAway, setHostAway] = useState(false);
  const sorted = [...players].sort((a, b) => b.total_score - a.total_score);
  const canContinue = isHost || hostAway;

  useEffect(() => {
    const t = setTimeout(() => setHostAway(true), HOST_WAIT_MS);
    return () => clearTimeout(t);
  }, []);

  return (
    <>
      <div className="ah-stage is-center">
        <BalloonRide errors={state.errors} result={state.result} />
      </div>
      <SecretText text={state.text} guessed={state.guessed} revealAll />
      <div style={{ margin: '4px 0 18px', textAlign: 'center' }}>
        <Stamp>{!guessed ? '¡AL AGUA!' : winnerId === myId ? '¡LA HAS ADIVINADO!' : `¡${nameOf(winnerId).toUpperCase()} LA ADIVINÓ!`}</Stamp>
      </div>
      {!guessed && state.setter_id && (
        <p className="ah-hint" style={{ textAlign: 'center' }}>
          Nadie la adivinó: {POINTS_SETTER} puntos para {state.setter_id === myId ? 'ti' : nameOf(state.setter_id)}.
        </p>
      )}

      {state.penance && (
        <section className={iPay ? 'ah-penance is-mine' : 'ah-penance'} aria-live="polite">
          <h2>
            {iPay ? 'Pierdes la ronda. Tu penitencia:' : `${nameOf(loserId)} pierde la ronda. Su penitencia:`}
          </h2>
          <p key={state.penance.text}>{state.penance.text}</p>
          {canContinue && onChangePenance && (
            <button type="button" className="ah-link" onClick={onChangePenance} disabled={busy}>
              Cambiar por otra
            </button>
          )}
        </section>
      )}

      <ScoreTable
        headers={['Jugador', 'Ronda', 'Total']}
        rows={sorted.map((p) => ({ key: p.id, cells: [p.nickname, `+${state.points[p.id] || 0}`, p.total_score] }))}
      />

      {canContinue ? (
        <div className="row" style={{ marginTop: 20 }}>
          {!isLast && (
            <Button variant="stop" onClick={onNext} disabled={busy}>
              Siguiente ronda
            </Button>
          )}
          <Button variant={isLast ? 'stop' : 'ghost'} onClick={onFinish} disabled={busy}>
            {isLast ? 'Ver resultado final' : 'Terminar partida'}
          </Button>
        </div>
      ) : (
        <p style={{ marginTop: 16 }}>Esperando al anfitrión…</p>
      )}
    </>
  );
}
