import { useCallback, useEffect, useState } from 'react';

const STORAGE_KEY = 'suite_nickname';

/**
 * Nombre del jugador, común a todos los juegos. Vive en sessionStorage: se
 * mantiene al cambiar de juego o recargar y se olvida al cerrar la pestaña.
 */
export function useNickname(): [string, (name: string) => void] {
  const [nickname, setNickname] = useState('');

  useEffect(() => {
    try {
      setNickname(sessionStorage.getItem(STORAGE_KEY) || '');
    } catch {
      /* sin almacenamiento: se pide en cada juego */
    }
  }, []);

  const change = useCallback((name: string) => {
    setNickname(name);
    try {
      sessionStorage.setItem(STORAGE_KEY, name);
    } catch {
      /* solo dura esta pantalla */
    }
  }, []);

  return [nickname, change];
}
