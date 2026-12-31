'use client';

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import { supabase, Player, Room } from '@/lib/core/supabaseClient';
import { getStoredPlayerId, joinRoom } from '@/lib/core/roomActions';
import { useHostSettings } from '@/lib/core/useHostSettings';
import { applyRoundScores, upsertLeaderboardResult } from '@/lib/core/scoring';
import {
  AhorcadoPayload,
  AhorcadoRound,
  AhorcadoSettings,
  ChooserMode,
  chooseForAbsentSetter,
  ContentMode,
  createRound,
  DEFAULT_AHORCADO_SETTINGS,
  entriesFor,
  guessLetter,
  guessSolution,
  KEYBOARD_ROWS,
  lettersOf,
  MAX_ERRORS,
  MAX_TEXT_LENGTH,
  normalizeText,
  passTurn,
  PenanceMode,
  playableThemes,
  POINTS_FINISH,
  POINTS_PER_LETTER,
  POINTS_SETTER,
  startGuessing,
  suggestionsFor,
  TURN_GRACE_SECONDS,
  validateCustomText,
  withPenance,
} from '@/lib/games/ahorcado/gameLogic';
import { DEFAULT_PENANCES, MAX_PENANCE_LENGTH, MAX_PENANCES } from '@/lib/games/ahorcado/penances';
import { ALL_THEME_IDS, themeById, THEMES } from '@/lib/games/ahorcado/themes';
import { BalloonRide } from '@/components/juegos/ahorcado/BalloonRide';
import { SecretText } from '@/components/juegos/ahorcado/SecretText';
import { Sheet } from '@/components/ui/Sheet';
import { Button } from '@/components/ui/Button';
import { Confetti } from '@/components/ui/Confetti';
import { Input } from '@/components/ui/Input';
import { OptionGroup } from '@/components/ui/OptionGroup';
import { PlayerChip } from '@/components/ui/PlayerChip';
import { Podium } from '@/components/ui/Podium';
import { ScoreTable } from '@/components/ui/ScoreTable';
import { Stamp } from '@/components/ui/Stamp';

const GAME_TYPE = 'ahorcado';
/** Si el anfitrión no continúa en este tiempo, puede hacerlo cualquiera. */
const HOST_WAIT_MS = 20000;

/** Se queda con la versión más nueva: los eventos pueden llegar desordenados. */
function newest(prev: AhorcadoRound | null, next: AhorcadoRound): AhorcadoRound {
  if (!prev || next.round_number > prev.round_number) return next;
  if (next.id === prev.id && next.payload.rev > prev.payload.rev) return next;
  return prev;
}

export default function AhorcadoRoomPage() {
  const params = useParams<{ codigo: string }>();
  const code = (params.codigo || '').toUpperCase();

  const [room, setRoom] = useState<Room | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [myPlayerId, setMyPlayerId] = useState<string | null>(null);
  const [round, setRound] = useState<AhorcadoRound | null>(null);
  const [usedTexts, setUsedTexts] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);

  const me = players.find((p) => p.id === myPlayerId) || null;
  const isHost = !!me?.is_host;
  const { settings, updateSettings } = useHostSettings<AhorcadoSettings>(
    room?.id,
    { ...DEFAULT_AHORCADO_SETTINGS, ...(room?.settings || {}) },
    isHost,
    () => setNotice('No se pudieron guardar los ajustes.')
  );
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
      supabase.from('rounds').select('*').eq('room_id', r.id).order('round_number', { ascending: false }),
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
    const next = justEnded && move.result === 'failed' ? withPenance(move, settings, await usedPenances()) : move;
    const { data, error: saveError } = await supabase
      .from('rounds')
      .update({ payload: next, ...(justEnded && { ended_at: new Date().toISOString() }) })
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
      const scored = Object.entries(next.points).map(([player_id, points]) => ({ player_id, points }));
      await applyRoundScores((fresh as Player[]) || players, scored);
      await supabase.from('rooms').update({ status: 'round_review' }).eq('id', room.id).neq('status', 'finished');
    }
  }

  async function usedPenances(): Promise<string[]> {
    if (!room) return [];
    const { data } = await supabase.from('rounds').select('*').eq('room_id', room.id);
    return ((data as AhorcadoRound[]) || []).map((r) => r.payload.penance?.text || '').filter(Boolean);
  }

  async function changePenance() {
    if (!round) return;
    const next = withPenance(round.payload, settings, await usedPenances());
    await commit({ ...next, rev: round.payload.rev + 1 });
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
        />
      )}

      {me && round && phase === 'done' && (
        <RoundReview
          key={round.id}
          round={round}
          players={players}
          isHost={isHost}
          isLast={round.round_number >= settings.rounds_to_play}
          busy={busy}
          nameOf={nameOf}
          onChangePenance={settings.penances.length > 1 ? () => exclusive(changePenance) : undefined}
          onNext={() => exclusive(startRound)}
          onFinish={() => exclusive(finishGame)}
        />
      )}

      {finished && <FinalResults players={players} me={me} />}
    </Sheet>
  );
}

// ---------------------------------------------------------------
// Quien abre el enlace de la sala sin haber entrado antes
// ---------------------------------------------------------------
function JoinForm({ code, onJoined }: { code: string; onJoined: (playerId: string) => void }) {
  const [nickname, setNickname] = useState('');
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
        maxLength={20}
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
const CONTENT_OPTIONS: { value: ContentMode; label: string }[] = [
  { value: 'mixto', label: 'Las dos' },
  { value: 'palabras', label: 'Palabras' },
  { value: 'frases', label: 'Frases' },
];
const CHOOSER_OPTIONS: { value: ChooserMode; label: string }[] = [
  { value: 'azar', label: '🎲 La app, al azar' },
  { value: 'jugador', label: '✍️ Un jugador, por turnos' },
];
const ROUND_OPTIONS = [3, 5, 8, 12].map((n) => ({ value: n, label: String(n) }));
const SECONDS_OPTIONS = [15, 30, 45, 60].map((n) => ({ value: n, label: `${n} s` }));

const PENANCE_OPTIONS: { value: PenanceMode; label: string }[] = [
  { value: 'ultimo', label: 'Quien pincha el último globo' },
  { value: 'todos', label: 'Todos los que adivinaban' },
  { value: 'no', label: 'Sin penitencias' },
];

/** Lista de penitencias de la sala: quitar, añadir propias o volver a la original. */
function PenanceList({ penances, onChange }: { penances: string[]; onChange: (penances: string[]) => void }) {
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const edited = penances.length !== DEFAULT_PENANCES.length || penances.some((p, i) => p !== DEFAULT_PENANCES[i]);

  function add(e: FormEvent) {
    e.preventDefault();
    const value = text.trim().replace(/\s+/g, ' ');
    if (!value) return;
    if (penances.some((p) => p.toLowerCase() === value.toLowerCase())) return setError('Esa ya está en la lista.');
    if (penances.length >= MAX_PENANCES) return setError(`La lista admite ${MAX_PENANCES} como máximo.`);
    onChange([value, ...penances]);
    setText('');
    setError('');
  }

  return (
    <details className="ah-penances">
      <summary>Ver y editar la lista ({penances.length})</summary>
      <form onSubmit={add} className="ah-penance-add">
        <Input
          aria-label="Nueva penitencia"
          placeholder="Escribe una penitencia"
          maxLength={MAX_PENANCE_LENGTH}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setError('');
          }}
        />
        <Button type="submit" disabled={!text.trim()}>Añadir</Button>
      </form>
      {error && <p className="ah-error" role="alert">{error}</p>}
      {penances.length === 0 && <p className="ah-hint">La lista está vacía: no saldrá ninguna penitencia.</p>}
      <ul>
        {penances.map((p) => (
          <li key={p}>
            <span>{p}</span>
            <button type="button" aria-label={`Quitar: ${p}`} onClick={() => onChange(penances.filter((x) => x !== p))}>
              ×
            </button>
          </li>
        ))}
      </ul>
      {edited && (
        <button type="button" className="ah-link" style={{ paddingLeft: 0 }} onClick={() => onChange(DEFAULT_PENANCES)}>
          Volver a la lista original
        </button>
      )}
    </details>
  );
}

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
  const allOn = ALL_THEME_IDS.every((id) => settings.themes.includes(id));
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

  function toggleTheme(id: string) {
    const themes = settings.themes.includes(id) ? settings.themes.filter((t) => t !== id) : [...settings.themes, id];
    onChange({ themes });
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
          <div className="ah-setting" role="group" aria-label="Temas">
            <div className="ah-setting-head">
              <span className="field-label">Temas ({playable.length})</span>
              <button type="button" className="ah-link" onClick={() => onChange({ themes: allOn ? [] : ALL_THEME_IDS })}>
                {allOn ? 'Quitar todos' : 'Elegir todos'}
              </button>
            </div>
            <div className="ah-options">
              {THEMES.map((t) => {
                const empty = entriesFor(t, settings.content).length === 0;
                const on = settings.themes.includes(t.id) && !empty;
                return (
                  <button
                    key={t.id}
                    type="button"
                    className={on ? 'ah-option is-on' : 'ah-option'}
                    aria-pressed={on}
                    disabled={empty}
                    title={empty ? 'Este tema solo tiene frases' : undefined}
                    onClick={() => toggleTheme(t.id)}
                  >
                    {t.icon} {t.label}
                  </button>
                );
              })}
            </div>
          </div>
          <OptionGroup label="Qué se adivina" options={CONTENT_OPTIONS} value={settings.content} onChange={(content) => onChange({ content })} />
          <OptionGroup label="Quién la elige" options={CHOOSER_OPTIONS} value={settings.chooser} onChange={(chooser) => onChange({ chooser })} />
          <OptionGroup label="Rondas" options={ROUND_OPTIONS} value={settings.rounds_to_play} onChange={(rounds_to_play) => onChange({ rounds_to_play })} />
          <OptionGroup label="Tiempo por turno" options={SECONDS_OPTIONS} value={settings.turn_seconds} onChange={(turn_seconds) => onChange({ turn_seconds })} />
          <OptionGroup label="Penitencia si no se adivina" options={PENANCE_OPTIONS} value={settings.penance_mode} onChange={(penance_mode) => onChange({ penance_mode })} />
          {settings.penance_mode !== 'no' && (
            <PenanceList penances={settings.penances} onChange={(penances) => onChange({ penances })} />
          )}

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
            {CONTENT_OPTIONS.find((o) => o.value === settings.content)?.value === 'mixto' ? 'Palabras y frases' : CONTENT_OPTIONS.find((o) => o.value === settings.content)?.label}
            , {settings.rounds_to_play} rondas, {settings.turn_seconds} s por turno{settings.penance_mode !== 'no' && settings.penances.length > 0 ? ', con penitencias' : ''}.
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
// Quien pone la palabra: tema → sugerencias del banco o una propia
// ---------------------------------------------------------------
function ChooseText({
  settings,
  used,
  busy,
  onChoose,
}: {
  settings: AhorcadoSettings;
  used: string[];
  busy: boolean;
  onChoose: (themeId: string, text: string) => void;
}) {
  const themes = playableThemes(settings);
  const [themeId, setThemeId] = useState(themes[0]?.id || '');
  const [shuffle, setShuffle] = useState(0);
  const [selected, setSelected] = useState('');
  const [custom, setCustom] = useState('');
  const [error, setError] = useState('');
  const suggestions = useMemo(
    () => suggestionsFor(themeId, settings.content, used, 6),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [themeId, settings.content, shuffle]
  );

  function submit(e: FormEvent) {
    e.preventDefault();
    if (custom.trim()) {
      const checked = validateCustomText(custom);
      if ('error' in checked) return setError(checked.error);
      const isPhrase = checked.text.includes(' ');
      if (settings.content === 'palabras' && isPhrase) return setError('En esta partida se juega con una sola palabra.');
      if (settings.content === 'frases' && !isPhrase) return setError('En esta partida se juega con frases: escribe al menos dos palabras.');
      return onChoose(themeId, checked.text);
    }
    if (selected) onChoose(themeId, selected);
  }

  return (
    <form onSubmit={submit}>
      <p className="subtitle">Te toca elegir. Que no te vean la pantalla.</p>

      <div className="ah-setting" role="group" aria-label="Tema">
        <span className="field-label">Tema</span>
        <div className="ah-options">
          {themes.map((t) => (
            <button
              key={t.id}
              type="button"
              className={t.id === themeId ? 'ah-option is-on' : 'ah-option'}
              aria-pressed={t.id === themeId}
              onClick={() => {
                setThemeId(t.id);
                setSelected('');
              }}
            >
              {t.icon} {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="ah-setting" role="group" aria-label="Sugerencias">
        <div className="ah-setting-head">
          <span className="field-label">Elige una</span>
          <button
            type="button"
            className="ah-link"
            onClick={() => {
              setShuffle((n) => n + 1);
              setSelected('');
            }}
          >
            Ver otras
          </button>
        </div>
        <div className="ah-suggestions">
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              className={s === selected && !custom.trim() ? 'ah-suggestion is-on' : 'ah-suggestion'}
              aria-pressed={s === selected && !custom.trim()}
              onClick={() => {
                setSelected(s);
                setCustom('');
                setError('');
              }}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      <div className="ah-setting">
        <label className="field-label" htmlFor="ah-custom">O escribe la tuya sobre ese tema</label>
        <Input
          id="ah-custom"
          value={custom}
          maxLength={MAX_TEXT_LENGTH}
          autoComplete="off"
          onChange={(e) => {
            setCustom(e.target.value);
            setError('');
          }}
        />
        {error && <p className="ah-error" role="alert">{error}</p>}
      </div>

      <Button type="submit" variant="stop" style={{ width: '100%' }} disabled={busy || (!selected && !custom.trim())}>
        Que empiecen a adivinar
      </Button>
    </form>
  );
}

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

function Guessing({
  round,
  players,
  myId,
  turnSeconds,
  busy,
  nameOf,
  onLetter,
  onSolve,
  onTimeout,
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
}) {
  const state = round.payload;
  const myTurn = state.turn === myId;
  const isSetter = state.setter_id === myId;
  const waiting = !isSetter && !state.turn_order.includes(myId);
  const timed = state.turn_order.length > 1;
  const [solving, setSolving] = useState(false);
  const [attempt, setAttempt] = useState('');

  const left = useTurnSeconds(`${round.id}-${state.rev}`, turnSeconds, timed);
  const shownSeconds = Math.max(0, Math.ceil(left));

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
                ? timed ? 'Tu turno: di una letra.' : 'Di una letra.'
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

// ---------------------------------------------------------------
// Fin de ronda
// ---------------------------------------------------------------
function RoundReview({
  round,
  players,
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
  isHost: boolean;
  isLast: boolean;
  busy: boolean;
  nameOf: (id: string | null) => string;
  onChangePenance?: () => void;
  onNext: () => void;
  onFinish: () => void;
}) {
  const state = round.payload;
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
        <Stamp>{guessed ? `¡${nameOf(state.last?.player_id ?? null).toUpperCase()} LA ADIVINÓ!` : '¡AL AGUA!'}</Stamp>
      </div>
      {!guessed && state.setter_id && (
        <p className="ah-hint" style={{ textAlign: 'center' }}>
          Nadie la adivinó: {POINTS_SETTER} puntos para {nameOf(state.setter_id)}.
        </p>
      )}

      {state.penance && (
        <section className="ah-penance" aria-live="polite">
          <h2>
            Penitencia para {state.penance.player_ids.map((id) => nameOf(id)).join(', ')}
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

// ---------------------------------------------------------------
// Resultado final
// ---------------------------------------------------------------
function FinalResults({ players, me }: { players: Player[]; me: Player | null }) {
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
      <p style={{ marginTop: 16 }}>
        <a href="/ranking?game=ahorcado" style={{ color: 'var(--ink-blue)' }}>Ver el ranking de El Ahorcado →</a>
      </p>
      <p style={{ marginTop: 8 }}>
        <a href="/juegos/ahorcado" style={{ color: 'var(--ink-blue)' }}>Jugar otra partida</a>
      </p>
    </>
  );
}
