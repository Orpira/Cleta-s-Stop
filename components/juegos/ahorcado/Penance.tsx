'use client';

import { useEffect, useState } from 'react';

/** Si el anfitrión no está, pasado este tiempo puede cambiarla cualquiera. */
const HOST_WAIT_MS = 20000;

/** Penitencia de quien pierde la partida. Solo se muestra en el resultado final. */
export function Penance({
  text,
  loserName,
  isMine,
  isHost,
  busy,
  onChange,
}: {
  text: string;
  loserName: string;
  isMine: boolean;
  isHost: boolean;
  busy: boolean;
  onChange?: () => void;
}) {
  const [hostAway, setHostAway] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setHostAway(true), HOST_WAIT_MS);
    return () => clearTimeout(t);
  }, []);

  return (
    <section className={isMine ? 'ah-penance is-mine' : 'ah-penance'} aria-live="polite">
      <h2>{isMine ? 'Pierdes la partida. Tu penitencia:' : `${loserName} pierde la partida. Su penitencia:`}</h2>
      <p key={text}>{text}</p>
      {(isHost || hostAway) && onChange && (
        <button type="button" className="ah-link" onClick={onChange} disabled={busy}>
          Cambiar por otra
        </button>
      )}
    </section>
  );
}
