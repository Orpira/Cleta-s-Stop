import { useCallback, useEffect, useRef, useState } from 'react';
import { createSoundEffects, readSoundPreference, SoundEffects, storeSoundPreference } from '@/lib/games/shared/soundEffects';
import { AhorcadoRound } from './gameLogic';

/** El aviso de turno espera a que termine el sonido de la jugada anterior. */
const TURN_CUE_DELAY_S = 0.45;
// iOS no cuenta "pointerdown" como gesto válido para activar el audio
const GESTURES = ['pointerdown', 'pointerup', 'click', 'keydown'] as const;

interface Scene {
  round: AhorcadoRound | null;
  finished: boolean;
}

/** Compara lo que había en pantalla con lo que hay ahora y suena lo que cambió. */
function playChange(sfx: SoundEffects, before: Scene, now: Scene, myId: string, lost: boolean) {
  if (now.finished) {
    if (before.finished) return;
    if (lost) sfx.sadEnding();
    else sfx.fanfare();
    return;
  }
  const next = now.round?.payload;
  if (!now.round || !next) return;
  const sameRound = before.round?.id === now.round.id;
  const prev = sameRound ? before.round?.payload : undefined;
  if (prev && (prev.rev === next.rev || prev.phase === 'done')) return;

  if (next.phase === 'done') {
    if (!prev) return; // ronda ya terminada, p. ej. la de la partida anterior
    if (next.result === 'guessed') sfx.roundSolved();
    else {
      sfx.balloonPop();
      sfx.splash(0.2);
    }
    return;
  }
  if (next.phase === 'choosing') {
    if (next.setter_id === myId) sfx.turnCue();
    return;
  }

  const moved = prev?.phase === 'guessing';
  if (moved && next.last?.kind === 'hit') sfx.letterHit(next.last.count || 1);
  if (moved && next.errors > (prev?.errors ?? 0)) sfx.balloonPop();
  if (moved && next.last?.kind === 'timeout') sfx.timeUp();
  // a solas siempre es tu turno: no hace falta avisar
  if (next.turn === myId && next.turn_order.length > 1 && prev?.turn !== myId) {
    sfx.turnCue(moved ? TURN_CUE_DELAY_S : 0);
  }
}

/**
 * Sonidos del ahorcado, iguales en sala y contra el bot. No suena nada al
 * entrar o recargar, solo con lo que pasa después.
 */
export function useAhorcadoSound({
  ready,
  round,
  finished,
  myId,
  lost,
}: Scene & {
  /** La sala ya está cargada. */
  ready: boolean;
  myId: string | null;
  /** Me toca la penitencia o me ganó el bot. */
  lost: boolean;
}) {
  const sfxRef = useRef<SoundEffects>();
  if (!sfxRef.current) sfxRef.current = createSoundEffects();
  const [soundOn, setSoundOn] = useState(true);
  const before = useRef<Scene | null>(null);

  useEffect(() => {
    const sfx = sfxRef.current!;
    const on = readSoundPreference();
    setSoundOn(on);
    sfx.setEnabled(on);
    const unlock = () => sfx.unlock();
    GESTURES.forEach((g) => window.addEventListener(g, unlock, { capture: true }));
    return () => {
      GESTURES.forEach((g) => window.removeEventListener(g, unlock, { capture: true }));
      sfx.dispose();
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    const now = { round, finished };
    if (before.current) playChange(sfxRef.current!, before.current, now, myId || '', lost);
    before.current = now;
  }, [ready, round, finished, myId, lost]);

  const toggleSound = useCallback(() => {
    const next = !soundOn;
    setSoundOn(next);
    storeSoundPreference(next);
    sfxRef.current!.setEnabled(next);
    if (next) sfxRef.current!.turnCue();
  }, [soundOn]);

  const countdownTick = useCallback((secondsLeft: number) => sfxRef.current!.countdownTick(secondsLeft), []);

  return { soundOn, toggleSound, countdownTick };
}
