/** Pieza de cada juego, dibujada, para las fichas de la portada. */
export function GameIcon({ slug }: { slug: string }) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true" focusable="false">
      {ICONS[slug] ?? <circle cx="20" cy="20" r="11" fill="currentColor" />}
    </svg>
  );
}

const line = { fill: 'none', stroke: 'currentColor', strokeWidth: 4, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };

const ICONS: Record<string, JSX.Element> = {
  'domino-3d': (
    <g transform="rotate(14 20 20)">
      <rect x="11" y="4" width="18" height="32" rx="4" fill="currentColor" />
      <g fill="var(--game)">
        <rect x="14" y="19" width="12" height="2" />
        <circle cx="16" cy="9" r="2" /><circle cx="24" cy="15" r="2" />
        <circle cx="16" cy="25" r="2" /><circle cx="20" cy="28" r="2" /><circle cx="24" cy="31" r="2" />
      </g>
    </g>
  ),
  stop: (
    <>
      <path d="M13 4h14l9 9v14l-9 9H13l-9-9V13z" fill="currentColor" />
      <path d="M13.5 28 20 12l6.5 16M16 23h8" {...line} stroke="var(--game)" strokeWidth={3.4} />
    </>
  ),
  'categorias-rapidas': (
    <>
      <rect x="6" y="9" width="18" height="25" rx="3.5" transform="rotate(-12 15 21)" fill="currentColor" opacity="0.45" />
      <rect x="15" y="6" width="18" height="25" rx="3.5" transform="rotate(8 24 18)" fill="currentColor" />
      <path d="m26 10-5 9h6l-4 8" {...line} stroke="var(--game)" strokeWidth={2.8} />
    </>
  ),
  triki: (
    <>
      <path d="m5 7 13 13M18 7 5 20" {...line} />
      <circle cx="28" cy="27" r="7" {...line} />
    </>
  ),
  'puntos-cajas': (
    <>
      <rect x="9" y="9" width="22" height="22" fill="currentColor" opacity="0.35" />
      <path d="M9 31V9h22v22" {...line} strokeWidth={3} />
      <g fill="currentColor">
        <circle cx="9" cy="9" r="4.5" /><circle cx="31" cy="9" r="4.5" /><circle cx="9" cy="31" r="4.5" /><circle cx="31" cy="31" r="4.5" />
      </g>
    </>
  ),
  ahorcado: (
    <>
      <path d="M12 21 19 33M28 21l-7 12" {...line} strokeWidth={1.8} />
      <ellipse cx="12" cy="13" rx="8" ry="9.5" fill="currentColor" />
      <ellipse cx="28" cy="13" rx="8" ry="9.5" fill="currentColor" opacity="0.6" />
      <rect x="14" y="31" width="12" height="7" rx="2" fill="currentColor" />
    </>
  ),
};
