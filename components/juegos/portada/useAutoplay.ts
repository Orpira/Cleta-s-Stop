import { useCallback, useEffect, useRef, useState } from 'react';

const MAX_STEPS = 16;

/**
 * Demostración de las miniaturas: avanza sola unas cuantas jugadas y para. En
 * cuanto alguien toca, manda la persona. No arranca con "reducir movimiento".
 */
export function useAutoplay(step: () => void, everyMs: number): () => void {
  const stepRef = useRef(step);
  stepRef.current = step;
  const [running, setRunning] = useState(true);

  useEffect(() => {
    if (!running || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    let done = 0;
    const id = setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      stepRef.current();
      if (++done >= MAX_STEPS) clearInterval(id);
    }, everyMs);
    return () => clearInterval(id);
  }, [running, everyMs]);

  return useCallback(() => setRunning(false), []);
}
