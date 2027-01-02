'use client';

import { useEffect, useRef, useState } from 'react';
import { Player } from '@/lib/core/supabaseClient';
import {
  AhorcadoPayload,
  AhorcadoRound,
  AhorcadoSettings,
  createRound,
  DEFAULT_AHORCADO_SETTINGS,
  drawEntry,
  drawPenance,
  guessLetter,
  guessSolution,
  passTurn,
  playableThemes,
  POINTS_FINISH,
  POINTS_PER_LETTER,
  POINTS_SETTER,
  startGuessing,
} from '@/lib/games/ahorcado/gameLogic';
import { BotLevel, botMove } from '@/lib/games/ahorcado/bot';
import { SOLO_PENANCES } from '@/lib/games/ahorcado/penances';
import { themeById } from '@/lib/games/ahorcado/themes';
import { useAhorcadoSound } from '@/lib/games/ahorcado/useAhorcadoSound';
import { ChooseText } from '@/components/juegos/ahorcado/ChooseText';
import { GameSettings } from '@/components/juegos/ahorcado/GameSettings';
import { Guessing } from '@/components/juegos/ahorcado/Guessing';
import { Penance } from '@/components/juegos/ahorcado/Penance';
import { RoundReview } from '@/components/juegos/ahorcado/RoundReview';
import { SoundToggle } from '@/components/juegos/ahorcado/SoundToggle';
import { Sheet } from '@/components/ui/Sheet';
import { Button } from '@/components/ui/Button';
import { Confetti } from '@/components/ui/Confetti';
import { OptionGroup } from '@/components/ui/OptionGroup';
import { Podium } from '@/components/ui/Podium';
import { Stamp } from '@/components/ui/Stamp';

// Partida contra el bot: todo ocurre en este dispositivo. No crea sala, no
// usa Supabase y no cuenta para el ranking.

const ME = 'yo';
const BOT = 'bot';
const BOT_NAME = 'Globi 🤖';
const BOT_DELAY_MS = 1700;
const STORAGE_KEY = 'ahorcado_bot_ajustes';

type SoloSettings = AhorcadoSettings & { level: BotLevel };

const DEFAULTS: SoloSettings = { ...DEFAULT_AHORCADO_SETTINGS, turn_seconds: 0, penances: SOLO_PENANCES, level: 'normal' };

const LEVEL_OPTIONS: { value: BotLevel; label: string }[] = [
  { value: 'facil', label: 'Fácil' },
  { value: 'normal', label: 'Normal' },
  { value: 'dificil', label: 'Difícil' },
];

function newPlayers(): Player[] {
  const base = { room_id: '', total_score: 0, connected: true };
  return [
    { ...base, id: ME, nickname: 'Tú', is_host: true },
    { ...base, id: BOT, nickname: BOT_NAME, is_host: false },
  ];
}

/** Con "una ronda cada uno" las rondas van a pares, para que sea justo. */
function evenRounds(settings: SoloSettings): SoloSettings {
  if (settings.chooser !== 'jugador' || settings.rounds_to_play % 2 === 0) return settings;
  return { ...settings, rounds_to_play: settings.rounds_to_play + 1 };
}

export default function AhorcadoSoloPage() {
  const [settings, setSettings] = useState<SoloSettings>(DEFAULTS);
  const [players, setPlayers] = useState<Player[]>(newPlayers);
  const [round, setRound] = useState<AhorcadoRound | null>(null);
  const [finished, setFinished] = useState(false);
  const [penance, setPenance] = useState<string | null>(null);
  // se conservan entre revanchas para no repetir palabras ni penitencias
  const usedTexts = useRef<string[]>([]);
  const usedPenances = useRef<string[]>([]);
  const state = round?.payload;

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (saved) setSettings({ ...DEFAULTS, ...saved });
    } catch {
      /* sin ajustes guardados */
    }
  }, []);

  function changeSettings(patch: Partial<SoloSettings>) {
    const next = evenRounds({ ...settings, ...patch });
    setSettings(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      /* solo dura esta visita */
    }
  }

  function startRound(number: number) {
    // compitiendo empiezas tú; por turnos, la primera la pone el bot
    const order = settings.chooser === 'azar' ? [ME, BOT] : [BOT, ME];
    let payload = createRound(number, order, settings, usedTexts.current);
    if (payload.phase === 'choosing' && payload.setter_id === BOT) {
      const entry = drawEntry(settings, usedTexts.current);
      if (!entry) return;
      payload = startGuessing(payload, entry.theme_id, entry.text);
    }
    if (payload.text) usedTexts.current.push(payload.text);
    setRound({ id: `solo-${Date.now()}`, room_id: '', round_number: number, payload, started_at: new Date().toISOString(), ended_at: null });
  }

  function startGame() {
    setPlayers(newPlayers());
    setFinished(false);
    setPenance(null);
    startRound(1);
  }

  function newPenance() {
    const text = drawPenance(settings, usedPenances.current, penance ?? undefined);
    if (text) usedPenances.current.push(text);
    setPenance(text);
  }

  /** La penitencia sale solo aquí, y solo si pierdes: el bot se libra. */
  function finishGame() {
    if (totalOf(ME) < totalOf(BOT)) newPenance();
    setFinished(true);
  }

  function play(next: AhorcadoPayload | null) {
    if (!round || !next || next.rev <= round.payload.rev) return;
    const ended = next.phase === 'done' && round.payload.phase !== 'done';
    setRound({ ...round, payload: next });
    if (ended) setPlayers((prev) => prev.map((p) => ({ ...p, total_score: p.total_score + (next.points[p.id] || 0) })));
  }

  // turno del bot, con una pausa para que dé tiempo a seguirlo
  const playRef = useRef(play);
  playRef.current = play;
  useEffect(() => {
    if (!state || state.phase !== 'guessing' || state.turn !== BOT) return;
    const t = setTimeout(() => playRef.current(botMove(state, BOT, settings.level)), BOT_DELAY_MS);
    return () => clearTimeout(t);
  }, [state, settings.level]);

  const nameOf = (id: string | null) => (id === ME ? 'Tú' : BOT_NAME);
  const theme = themeById(state?.theme_id || '');
  const inGame = !!round && !finished;
  const totalOf = (id: string) => players.find((p) => p.id === id)?.total_score || 0;
  const { soundOn, toggleSound, countdownTick } = useAhorcadoSound({
    ready: true,
    round,
    finished,
    myId: ME,
    lost: totalOf(ME) < totalOf(BOT),
  });

  return (
    <Sheet brand="orpira.es" maxWidth={560} leaveWarning={inGame ? 'solo' : false}>
      <div className="ah-head">
        <h1 className="title">El Ahorcado</h1>
        <span className="ah-versus">Tú contra {BOT_NAME}</span>
        <SoundToggle on={soundOn} onToggle={toggleSound} />
      </div>

      {!round && (
        <>
          <p className="subtitle">Sin sala y sin esperar a nadie. No cuenta para el ranking.</p>
          <OptionGroup label="Nivel del bot" options={LEVEL_OPTIONS} value={settings.level} onChange={(level) => changeSettings({ level })} />
          <GameSettings settings={settings} onChange={changeSettings} againstBot />
          <Button variant="stop" style={{ width: '100%' }} disabled={playableThemes(settings).length === 0} onClick={startGame}>
            Empezar partida
          </Button>
          {playableThemes(settings).length === 0 && <p className="ah-hint">Elige al menos un tema para empezar.</p>}
          <p className="ah-hint">
            Cada letra acertada da {POINTS_PER_LETTER} puntos y repite turno. Quien la completa o la resuelve suma {POINTS_FINISH} más.
            {settings.chooser === 'jugador' && ` Una la pone el bot y la siguiente tú. Si no se adivina, ${POINTS_SETTER} para quien la puso.`}
          </p>
        </>
      )}

      {inGame && state && (
        <p className="ah-round">
          Ronda {round.round_number} de {settings.rounds_to_play}
          {theme && ` · ${theme.icon} ${theme.label}`}
        </p>
      )}

      {inGame && state?.phase === 'choosing' && (
        <ChooseText
          key={round.id}
          settings={settings}
          used={usedTexts.current}
          busy={false}
          intro={`Elige qué tiene que adivinar ${BOT_NAME}. No verá la respuesta.`}
          onChoose={(themeId, text) => {
            usedTexts.current.push(text);
            play(startGuessing(state, themeId, text));
          }}
        />
      )}

      {inGame && state?.phase === 'guessing' && (
        <Guessing
          key={round.id}
          round={round}
          players={players}
          myId={ME}
          turnSeconds={settings.turn_seconds}
          busy={false}
          nameOf={nameOf}
          onLetter={(letter) => play(guessLetter(state, ME, letter))}
          onSolve={(text) => play(guessSolution(state, ME, text))}
          onTimeout={() => play(passTurn(state))}
          onCountdown={countdownTick}
        />
      )}

      {inGame && state?.phase === 'done' && (
        <RoundReview
          key={round.id}
          round={round}
          players={players}
          myId={ME}
          isHost
          isLast={round.round_number >= settings.rounds_to_play}
          busy={false}
          nameOf={nameOf}
          onNext={() => startRound(round.round_number + 1)}
          onFinish={finishGame}
        />
      )}

      {finished && (
        <SoloResults
          players={players}
          penance={penance}
          onChangePenance={settings.penances.length > 1 ? newPenance : undefined}
          onRematch={startGame}
          onSettings={() => {
            setRound(null);
            setFinished(false);
          }}
        />
      )}
    </Sheet>
  );
}

function SoloResults({
  players,
  penance,
  onChangePenance,
  onRematch,
  onSettings,
}: {
  players: Player[];
  penance: string | null;
  onChangePenance?: () => void;
  onRematch: () => void;
  onSettings: () => void;
}) {
  const mine = players.find((p) => p.id === ME)?.total_score || 0;
  const bot = players.find((p) => p.id === BOT)?.total_score || 0;
  const sorted = [...players].sort((a, b) => b.total_score - a.total_score);
  return (
    <>
      {mine > bot && <Confetti />}
      <div style={{ margin: '14px 0 20px' }}>
        <Stamp>{mine === bot ? 'EMPATE' : mine > bot ? '¡HAS GANADO!' : 'GANA EL BOT'}</Stamp>
      </div>
      <Podium players={sorted} />
      {penance && <Penance text={penance} loserName="Tú" isMine isHost busy={false} onChange={onChangePenance} />}
      <div className="row">
        <Button variant="stop" onClick={onRematch}>Revancha</Button>
        <Button variant="ghost" onClick={onSettings}>Cambiar ajustes</Button>
      </div>
      <p style={{ marginTop: 16 }}>
        <a href="/juegos/ahorcado" style={{ color: 'var(--ink-blue)' }}>Jugar con amigos en una sala</a>
      </p>
    </>
  );
}
