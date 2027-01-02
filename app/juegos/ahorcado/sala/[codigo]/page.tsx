'use client';

import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import { supabase, Player, Room } from '@/lib/core/supabaseClient';
import { getStoredPlayerId, joinRoom } from '@/lib/core/roomActions';
import { useNickname } from '@/lib/core/useNickname';
import { useHostSettings } from '@/lib/core/useHostSettings';
import { applyRoundScores, upsertLeaderboardResult } from '@/lib/core/scoring';
import {
  AhorcadoPayload,
  AhorcadoRound,
  AhorcadoSettings,
  chooseForAbsentSetter,
  createRound,
  drawPenance,
  gameLoser,
  DEFAULT_AHORCADO_SETTINGS,
  guessLetter,
  guessSolution,
  passTurn,
  penanceModeOf,
  playableThemes,
  POINTS_FINISH,
  POINTS_PER_LETTER,
  POINTS_SETTER,
  startGuessing,
} from '@/lib/games/ahorcado/gameLogic';
import { themeById } from '@/lib/games/ahorcado/themes';
import { useAhorcadoSound } from '@/lib/games/ahorcado/useAhorcadoSound';
import { ChooseText } from '@/components/juegos/ahorcado/ChooseText';
import { GameSettings } from '@/components/juegos/ahorcado/GameSettings';
import { Guessing } from '@/components/juegos/ahorcado/Guessing';
import { RoundReview } from '@/components/juegos/ahorcado/RoundReview';
import { SoundToggle } from '@/components/juegos/ahorcado/SoundToggle';
import { Penance } from '@/components/juegos/ahorcado/Penance';
import { PlayAgain } from '@/components/juegos/PlayAgain';
import { Sheet } from '@/components/ui/Sheet';
import { Button } from '@/components/ui/Button';
import { Confetti } from '@/components/ui/Confetti';
import { Input } from '@/components/ui/Input';
import { PlayerChip } from '@/components/ui/PlayerChip';
import { Podium } from '@/components/ui/Podium';
import { ScoreTable } from '@/components/ui/ScoreTable';
import { Stamp } from '@/components/ui/Stamp';

const GAME_TYPE = 'ahorcado';

/** Se queda con la versión más nueva: los eventos pueden llegar desordenados. */
function newest(prev: AhorcadoRound | null, next: AhorcadoRound): AhorcadoRound {
  if (!prev) return next;
  if (next.id === prev.id) return next.payload.rev > prev.payload.rev ? next : prev;
  // por hora y no por número: al jugar otra partida la numeración se reinicia
  return next.started_at > prev.started_at ? next : prev;
}

export default function AhorcadoRoomPage() {
  const params = useParams<{ codigo: string }>();
  const code = (params.codigo || '').toUpperCase();

  const [room, setRoom] = useState<Room | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [myPlayerId, setMyPlayerId] = useState<string | null>(null);
  const [latestRound, setRound] = useState<AhorcadoRound | null>(null);
  const [usedTexts, setUsedTexts] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);

  const me = players.find((p) => p.id === myPlayerId) || null;
  const isHost = !!me?.is_host;
  // en la sala de espera no hay ronda, aunque quede la última de otra partida
  const round = room && room.current_round > 0 ? latestRound : null;
  const { settings, updateSettings } = useHostSettings<AhorcadoSettings>(
    room?.id,
    { ...DEFAULT_AHORCADO_SETTINGS, ...(room?.settings || {}) },
    isHost,
    () => setNotice('No se pudieron guardar los ajustes.')
  );
  const { soundOn, toggleSound, countdownTick } = useAhorcadoSound({
    ready: !!room && !!me,
    round,
    finished: room?.status === 'finished',
    myId: myPlayerId,
    lost: !!myPlayerId && round?.payload.penance?.player_ids[0] === myPlayerId,
  });
  const nameOf = (id: string | null) => players.find((p) => p.id === id)?.nickname || 'Alguien';

  // --- carga inicial (y al volver a la pestaña) + tiempo real ---
  const load = useCallback(async () => {
    const { data: r } = await supabase.from('rooms').select('*').eq('code', code).eq('game_type', GAME_TYPE).maybeSingle();
    if (!r) {
      setError('Esta sala no existe o ya terminó.');
      return;
    }
    const [{ data: pls }, { data: rounds }] = await Promise.all([
      supabase.from('players').select('*').eq('room_id', r.id).order('joined_at'),
      supabase.from('rounds').select('*').eq('room_id', r.id).order('started_at', { ascending: false }),
    ]);
    setRoom(r as Room);
    setPlayers((pls as Player[]) || []);
    const list = (rounds as AhorcadoRound[]) || [];
    if (list[0]) setRound((prev) => newest(prev, list[0]));
    setUsedTexts(list.map((x) => x.payload.text).filter(Boolean));
  }, [code]);

  useEffect(() => {
    if (!code) return;
    setMyPlayerId(getStoredPlayerId(GAME_TYPE, code));
    load();
    // un móvil bloqueado pierde eventos: al volver se recarga el estado
    const onVisible = () => document.visibilityState === 'visible' && load();
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [code, load]);

  useEffect(() => {
    if (!room?.id) return;
    const channel = supabase
      .channel(`room-${room.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'rooms', filter: `id=eq.${room.id}` }, (payload) => {
        if (payload.eventType !== 'DELETE') setRoom(payload.new as Room);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'players', filter: `room_id=eq.${room.id}` }, async () => {
        const { data: pls } = await supabase.from('players').select('*').eq('room_id', room.id).order('joined_at');
        if (pls) setPlayers(pls as Player[]);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'rounds', filter: `room_id=eq.${room.id}` }, (payload) => {
        if (payload.eventType === 'DELETE' || !(payload.new as AhorcadoRound).payload) return;
        const next = payload.new as AhorcadoRound;
        setRound((prev) => newest(prev, next));
        if (next.payload.text) {
          setUsedTexts((prev) => (prev.includes(next.payload.text) ? prev : [...prev, next.payload.text]));
        }
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [room?.id]);

  /** Evita dobles toques: solo una acción en curso a la vez. */
  async function exclusive(action: () => Promise<void>) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setNotice('');
    try {
      await action();
    } catch {
      setNotice('No se pudo guardar. Revisa la conexión e inténtalo de nuevo.');
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  /**
   * Guarda la jugada solo si nadie ha movido desde que la calculamos (rev).
   * Si otro se adelantó, su versión llega por tiempo real y esta se descarta.
   */
  async function commit(move: AhorcadoPayload | null) {
    if (!round || !move || !room) return;
    const justEnded = move.phase === 'done' && round.payload.phase !== 'done';
    const { data, error: saveError } = await supabase
      .from('rounds')
      .update({ payload: move, ...(justEnded && { ended_at: new Date().toISOString() }) })
      .eq('id', round.id)
      .eq('payload->>rev', String(round.payload.rev))
      .select();
    if (saveError) throw saveError;
    if (!data || data.length === 0) {
      await load();
      return;
    }
    setRound((prev) => newest(prev, data[0] as AhorcadoRound));

    if (justEnded) {
      const { data: fresh } = await supabase.from('players').select('*').eq('room_id', room.id).order('joined_at');
      const scored = Object.entries(move.points).map(([player_id, points]) => ({ player_id, points }));
      await applyRoundScores((fresh as Player[]) || players, scored);
      await supabase.from('rooms').update({ status: 'round_review' }).eq('id', room.id).neq('status', 'finished');
    }
  }

  /** Todas las rondas de la sala, de la más nueva a la más antigua. */
  async function roomRounds(): Promise<AhorcadoRound[]> {
    if (!room) return [];
    const { data, error: loadError } = await supabase
      .from('rounds')
      .select('*')
      .eq('room_id', room.id)
      .order('started_at', { ascending: false });
    if (loadError) throw loadError;
    return (data as AhorcadoRound[]) || [];
  }

  const penancesIn = (rounds: AhorcadoRound[]) => rounds.map((r) => r.payload.penance?.text || '').filter(Boolean);

  /**
   * Sortea la penitencia al terminar la partida y la guarda en la última ronda,
   * antes de cerrar la sala, para que todos vean la misma. Si otro se adelantó
   * (rev), vale la suya.
   */
  async function assignPenance() {
    if (!room || penanceModeOf(settings) === 'no') return;
    const all = await roomRounds();
    // la sala conserva las rondas de partidas anteriores: solo cuentan las de esta
    const game = all.slice(0, room.current_round);
    const last = game[0];
    if (!last || last.payload.phase !== 'done' || last.payload.penance) return;
    const loser = gameLoser(game.map((r) => r.payload), players.map((p) => p.id));
    const text = loser && drawPenance(settings, penancesIn(all));
    if (!loser || !text) return;
    const payload: AhorcadoPayload = { ...last.payload, rev: last.payload.rev + 1, penance: { text, player_ids: [loser] } };
    const { data, error: saveError } = await supabase
      .from('rounds')
      .update({ payload })
      .eq('id', last.id)
      .eq('payload->>rev', String(last.payload.rev))
      .select();
    if (saveError) throw saveError;
    if (data && data[0]) setRound((prev) => newest(prev, data[0] as AhorcadoRound));
    else await load();
  }

  async function changePenance() {
    const penance = round?.payload.penance;
    if (!round || !penance) return;
    const text = drawPenance(settings, penancesIn(await roomRounds()), penance.text);
    if (text) await commit({ ...round.payload, rev: round.payload.rev + 1, penance: { ...penance, text } });
  }

  // --- partida ---
  async function startRound() {
    if (!room) return;
    const current = room.current_round;
    const number = current + 1;
    const payload = createRound(number, players.map((p) => p.id), settings, usedTexts);

    // reserva el número de ronda: si dos lo pulsan a la vez, solo entra uno
    const { data: claimed, error: claimError } = await supabase
      .from('rooms')
      .update({ status: 'playing', current_round: number })
      .eq('id', room.id)
      .eq('current_round', current)
      .select();
    if (claimError) throw claimError;
    if (!claimed || claimed.length === 0) return load();

    const { data: created, error: insertError } = await supabase
      .from('rounds')
      .insert({ room_id: room.id, round_number: number, payload })
      .select()
      .single();
    if (insertError) {
      await supabase.from('rooms').update({ status: room.status, current_round: current }).eq('id', room.id);
      throw insertError;
    }
    setRound((prev) => newest(prev, created as AhorcadoRound));
  }

  async function finishGame() {
    if (!room) return;
    await assignPenance();
    const { data } = await supabase
      .from('rooms')
      .update({ status: 'finished' })
      .eq('id', room.id)
      .neq('status', 'finished')
      .select();
    if (!data || data.length === 0) return load();
    setRoom(data[0] as Room);
    const { data: fresh } = await supabase.from('players').select('*').eq('room_id', room.id);
    for (const p of (fresh as Player[]) || players) {
      await upsertLeaderboardResult(GAME_TYPE, p.nickname, p.total_score);
    }
  }

  if (error) {
    return (
      <Sheet brand="orpira.es · sala">
        <p>{error}</p>
      </Sheet>
    );
  }

  if (!room) {
    return (
      <Sheet brand="orpira.es · sala">
        <p>Cargando sala…</p>
      </Sheet>
    );
  }

  const finished = room.status === 'finished';
  const phase = finished ? null : round?.payload.phase;

  return (
    <Sheet brand="orpira.es · sala" maxWidth={560} leaveWarning={phase === 'choosing' || phase === 'guessing'}>
      <div className="ah-head">
        <h1 className="title">El Ahorcado</h1>
        <span className="code-display">{room.code}</span>
        <SoundToggle on={soundOn} onToggle={toggleSound} />
      </div>

      {notice && <p className="notice" role="alert">{notice}</p>}

      {!me && !finished && (
        <JoinForm
          code={code}
          onJoined={(id) => {
            setMyPlayerId(id);
            load();
          }}
        />
      )}

      {me && !finished && !round && (
        <Lobby
          code={code}
          players={players}
          settings={settings}
          isHost={isHost}
          busy={busy}
          onChange={updateSettings}
          onStart={() => exclusive(startRound)}
        />
      )}

      {me && round && phase && (
        <p className="ah-round">
          Ronda {round.round_number} de {settings.rounds_to_play}
          {phase !== 'choosing' && ` · ${themeById(round.payload.theme_id || '')?.icon || ''} ${themeById(round.payload.theme_id || '')?.label || ''}`}
          {phase === 'guessing' && round.payload.setter_id && ` · la puso ${nameOf(round.payload.setter_id)}`}
        </p>
      )}

      {me && round && phase === 'choosing' && (
        round.payload.setter_id === me.id ? (
          <ChooseText
            key={round.id}
            settings={settings}
            used={usedTexts}
            busy={busy}
            onChoose={(themeId, text) => exclusive(() => commit(startGuessing(round.payload, themeId, text)))}
          />
        ) : (
          <>
            <p className="subtitle">
              <strong>{nameOf(round.payload.setter_id)}</strong> está eligiendo qué tenéis que adivinar…
            </p>
            {isHost && (
              <Button
                variant="ghost"
                style={{ width: '100%' }}
                disabled={busy}
                onClick={() => exclusive(() => commit(chooseForAbsentSetter(round.payload, settings, usedTexts)))}
              >
                No responde: que elija la app
              </Button>
            )}
          </>
        )
      )}

      {me && round && phase === 'guessing' && (
        <Guessing
          key={round.id}
          round={round}
          players={players}
          myId={me.id}
          turnSeconds={settings.turn_seconds}
          busy={busy}
          nameOf={nameOf}
          onLetter={(letter) => exclusive(() => commit(guessLetter(round.payload, me.id, letter)))}
          onSolve={(text) => exclusive(() => commit(guessSolution(round.payload, me.id, text)))}
          onTimeout={() => exclusive(() => commit(passTurn(round.payload)))}
          onCountdown={countdownTick}
        />
      )}

      {me && round && phase === 'done' && (
        <RoundReview
          key={round.id}
          round={round}
          players={players}
          myId={me.id}
          isHost={isHost}
          isLast={round.round_number >= settings.rounds_to_play}
          busy={busy}
          nameOf={nameOf}
          onNext={() => exclusive(startRound)}
          onFinish={() => exclusive(finishGame)}
        />
      )}

      {finished && (
        <FinalResults
          roomId={room.id}
          players={players}
          me={me}
          penance={round?.payload.penance}
          busy={busy}
          onChangePenance={settings.penances.length > 1 ? () => exclusive(changePenance) : undefined}
        />
      )}
    </Sheet>
  );
}

// ---------------------------------------------------------------
// Quien abre el enlace de la sala sin haber entrado antes
// ---------------------------------------------------------------
function JoinForm({ code, onJoined }: { code: string; onJoined: (playerId: string) => void }) {
  const [nickname, setNickname] = useNickname();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!nickname.trim()) return setError('Escribe tu nombre para continuar.');
    setLoading(true);
    setError('');
    try {
      const { player } = await joinRoom(GAME_TYPE, code, nickname.trim());
      onJoined(player.id);
    } catch (err: any) {
      setError(err?.message === 'room_full' ? 'Esa sala ya está completa.' : 'No se pudo entrar. Inténtalo de nuevo.');
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit}>
      <p className="subtitle">Te han invitado a esta sala. Si la ronda ya empezó, entras en la siguiente.</p>
      <label className="field-label" htmlFor="ah-nick">Tu nombre</label>
      <Input
        id="ah-nick"
        placeholder="¿Cómo te llamas?"
        maxLength={24}
        value={nickname}
        onChange={(e) => setNickname(e.target.value)}
        style={{ marginBottom: 16 }}
      />
      {error && <p className="ah-error" role="alert">{error}</p>}
      <Button type="submit" variant="stop" style={{ width: '100%' }} disabled={loading}>
        {loading ? 'Un momento…' : 'Entrar a la sala'}
      </Button>
    </form>
  );
}

// ---------------------------------------------------------------
// Sala de espera: temas, tipo de texto y quién lo pone
// ---------------------------------------------------------------
function Lobby({
  code,
  players,
  settings,
  isHost,
  busy,
  onChange,
  onStart,
}: {
  code: string;
  players: Player[];
  settings: AhorcadoSettings;
  isHost: boolean;
  busy: boolean;
  onChange: (patch: Partial<AhorcadoSettings>) => void;
  onStart: () => void;
}) {
  const [shareMsg, setShareMsg] = useState('');
  const playable = playableThemes(settings);
  const needsPlayers = settings.chooser === 'jugador' && players.length < 2;

  async function shareLink() {
    const url = `${window.location.origin}/juegos/ahorcado/sala/${code}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'El Ahorcado', text: `Únete a mi partida de El Ahorcado (sala ${code})`, url });
        return;
      } catch (e: any) {
        if (e?.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setShareMsg('Enlace copiado.');
    } catch {
      setShareMsg(url);
    }
  }

  return (
    <>
      <Button variant="ghost" style={{ width: '100%' }} onClick={shareLink}>
        🔗 Invitar con un enlace
      </Button>
      {shareMsg && <p className="ah-hint" style={{ wordBreak: 'break-all' }}>{shareMsg}</p>}

      <div style={{ margin: '20px 0' }}>
        <span className="field-label">Jugadores ({players.length}/{settings.max_players})</span>
        {players.map((p) => (
          <PlayerChip key={p.id}>
            {p.nickname}
            {p.is_host ? ' · anfitrión' : ''}
          </PlayerChip>
        ))}
      </div>

      {isHost ? (
        <>
          <GameSettings settings={settings} onChange={onChange} />

          <Button variant="stop" style={{ width: '100%' }} disabled={busy || needsPlayers || playable.length === 0} onClick={onStart}>
            {players.length === 1 && !needsPlayers ? 'Jugar en solitario' : 'Empezar partida'}
          </Button>
          {playable.length === 0 && <p className="ah-hint">Elige al menos un tema para empezar.</p>}
          {needsPlayers && <p className="ah-hint">Para que la elija un jugador hacen falta al menos 2. Invita a alguien o deja que la ponga la app.</p>}
        </>
      ) : (
        <>
          <p className="ah-hint">
            Temas: {playable.map((t) => t.label).join(', ') || 'por elegir'}.{' '}
            {{ mixto: 'Palabras y frases', palabras: 'Palabras', frases: 'Frases' }[settings.content]}
            , {settings.rounds_to_play} rondas, {settings.turn_seconds} s por turno{penanceModeOf(settings) !== 'no' && settings.penances.length > 0 ? ', con penitencias' : ''}.
          </p>
          <p>Esperando a que el anfitrión empiece la partida…</p>
        </>
      )}

      <p className="ah-hint">
        Cada letra acertada da {POINTS_PER_LETTER} puntos y repites turno. Quien la completa o la resuelve suma {POINTS_FINISH} más.
        {settings.chooser === 'jugador' && ` Si nadie la adivina, ${POINTS_SETTER} para quien la puso.`}
      </p>
    </>
  );
}

// ---------------------------------------------------------------
// Resultado final
// ---------------------------------------------------------------
function FinalResults({
  players,
  me,
  roomId,
  penance,
  busy,
  onChangePenance,
}: {
  roomId: string;
  players: Player[];
  me: Player | null;
  penance: AhorcadoPayload['penance'];
  busy: boolean;
  onChangePenance?: () => void;
}) {
  const loser = players.find((p) => p.id === penance?.player_ids[0]);
  const sorted = [...players].sort((a, b) => b.total_score - a.total_score);
  const rest = sorted.slice(3);
  return (
    <>
      <Confetti />
      <div style={{ margin: '14px 0 20px' }}>
        <Stamp>FIN DE LA PARTIDA</Stamp>
      </div>
      {me && sorted.length > 1 && (
        <p className="subtitle">
          Has quedado en el puesto {sorted.findIndex((p) => p.total_score === me.total_score) + 1} de {sorted.length}.
        </p>
      )}
      <Podium players={sorted} />
      {rest.length > 0 && (
        <ScoreTable
          headers={['#', 'Jugador', 'Puntos']}
          rows={rest.map((p, i) => ({ key: p.id, cells: [i + 4, p.nickname, p.total_score] }))}
        />
      )}
      {penance && loser && (
        <Penance
          text={penance.text}
          loserName={loser.nickname}
          isMine={loser.id === me?.id}
          isHost={!!me?.is_host}
          busy={busy}
          onChange={me ? onChangePenance : undefined}
        />
      )}
      <PlayAgain roomId={roomId} me={me} gameType="ahorcado" />
    </>
  );
}
