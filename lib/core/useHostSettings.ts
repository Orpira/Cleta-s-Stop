import { useEffect, useRef, useState } from 'react';
import { supabase } from './supabaseClient';

/**
 * Ajustes de la sala que edita el anfitrión. Sus cambios mandan sobre lo que
 * llega por tiempo real y se guardan en orden: si toca varias opciones
 * seguidas, el eco de la primera no deshace las siguientes.
 */
export function useHostSettings<S extends object>(
  roomId: string | undefined,
  saved: S,
  isHost: boolean,
  onError?: () => void
): { settings: S; updateSettings: (patch: Partial<S>) => void } {
  const [draft, setDraft] = useState<S | null>(null);
  const draftRef = useRef<S | null>(null);
  const queueRef = useRef<Promise<void>>(Promise.resolve());

  function store(value: S | null) {
    draftRef.current = value;
    setDraft(value);
  }

  // si deja de ser anfitrión, vuelve a mandar lo guardado en la sala
  useEffect(() => {
    if (!isHost) store(null);
  }, [isHost]);

  function updateSettings(patch: Partial<S>) {
    if (!roomId) return;
    const next = { ...(draftRef.current ?? saved), ...patch };
    store(next);
    queueRef.current = queueRef.current.then(async () => {
      if (draftRef.current !== next) return; // ya hay una versión más nueva en cola
      try {
        const { error } = await supabase.from('rooms').update({ settings: next }).eq('id', roomId);
        if (error) throw error;
      } catch {
        if (draftRef.current === next) store(null);
        onError?.();
      }
    });
  }

  return { settings: isHost && draft ? draft : saved, updateSettings };
}
