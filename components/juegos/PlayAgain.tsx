'use client';

import { useEffect, useState } from 'react';
import { Player } from '@/lib/core/supabaseClient';
import { restartRoom } from '@/lib/core/roomActions';
import { Button } from '@/components/ui/Button';

/** Si el anfitrión no está, pasado este tiempo puede continuar cualquiera. */
const HOST_WAIT_MS = 20000;

/** Final de partida: otra en la misma sala, con los mismos jugadores y código. */
export function PlayAgain({ roomId, me, gameType }: { roomId: string; me: Player | null; gameType: string }) {
  const [hostAway, setHostAway] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const t = setTimeout(() => setHostAway(true), HOST_WAIT_MS);
    return () => clearTimeout(t);
  }, []);

  async function restart() {
    if (!me) return;
    setBusy(true);
    setError('');
    try {
      await restartRoom(roomId, me);
      // la sala vuelve a la espera y esta pantalla se cierra sola
    } catch {
      setError('No se pudo preparar la partida. Inténtalo de nuevo.');
      setBusy(false);
    }
  }

  return (
    <div style={{ marginTop: 20 }}>
      {me && (me.is_host || hostAway) ? (
        <Button variant="stop" style={{ width: '100%' }} disabled={busy} onClick={restart}>
          {busy ? 'Preparando…' : 'Jugar otra partida en esta sala'}
        </Button>
      ) : (
        me && <p className="notice">Quédate aquí: cuando el anfitrión quiera, jugáis otra en esta misma sala.</p>
      )}
      {error && <p className="ah-error" role="alert">{error}</p>}
      <p style={{ marginTop: 14 }}>
        <a href={`/ranking?game=${gameType}`} style={{ color: 'var(--ink-blue)' }}>Ver el ranking</a>
      </p>
      <p style={{ marginTop: 8 }}>
        <a href={`/juegos/${gameType}`} style={{ color: 'var(--ink-blue)' }}>Salir y crear otra sala</a>
      </p>
    </div>
  );
}
