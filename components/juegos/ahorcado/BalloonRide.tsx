import { MAX_ERRORS } from '@/lib/games/ahorcado/gameLogic';

const BALLOONS = [
  { x: 120, y: 34, color: '#c43c3c' },
  { x: 84, y: 44, color: '#e8b93b' },
  { x: 156, y: 44, color: '#2b4c7e' },
  { x: 58, y: 68, color: '#3fa36b' },
  { x: 182, y: 68, color: '#7b5cc4' },
  { x: 120, y: 72, color: '#e07a3f' },
];

/**
 * Los intentos que quedan: seis globos sostienen la cesta sobre el lago y cada
 * fallo pincha uno. Sin globos, la cesta cae al lago y flota; si se adivina, sube.
 */
export function BalloonRide({ errors, result }: { errors: number; result: 'guessed' | 'failed' | null }) {
  const left = Math.max(0, MAX_ERRORS - errors);
  const drop = result === 'failed' ? 34 : result === 'guessed' ? -8 : errors * 5;
  const face = result === 'failed' ? 'splash' : result === 'guessed' || left > 2 ? 'happy' : 'worried';

  return (
    <svg className="ah-ride" viewBox="0 0 240 212" role="img" aria-label={`Quedan ${left} de ${MAX_ERRORS} globos`}>
      <g className="ah-ride-move" style={{ transform: `translateY(${drop}px)` }}>
        <g className={result === 'failed' ? undefined : 'ah-ride-sway'}>
          {BALLOONS.map((b, i) => {
            // se pinchan de fuera hacia dentro: el último es el del centro
            const popped = i >= left;
            return (
              <g key={i} className={popped ? 'ah-balloon is-popped' : 'ah-balloon'}>
                <path d={`M${b.x} ${b.y + 22} Q ${(b.x + 120) / 2} ${b.y + 58} 120 124`} fill="none" stroke="#6b7590" strokeWidth="1.2" />
                <path d={`M${b.x - 4} ${b.y + 26} L${b.x} ${b.y + 20} L${b.x + 4} ${b.y + 26} Z`} fill={b.color} />
                <ellipse cx={b.x} cy={b.y} rx="18" ry="22" fill={b.color} />
                <ellipse cx={b.x - 6} cy={b.y - 8} rx="4" ry="6" fill="#fff" opacity="0.4" />
              </g>
            );
          })}
          {/* pasajero */}
          <circle cx="120" cy="134" r="14" fill="#f4c99b" />
          <path d="M106 131 Q 120 112 134 131 Q 120 124 106 131 Z" fill="#1f2a44" />
          <circle cx="115" cy="135" r="1.8" fill="#1f2a44" />
          <circle cx="125" cy="135" r="1.8" fill="#1f2a44" />
          {face === 'happy' && <path d="M114 140 Q 120 146 126 140" fill="none" stroke="#1f2a44" strokeWidth="1.8" strokeLinecap="round" />}
          {face === 'worried' && <circle cx="120" cy="142" r="2.4" fill="#1f2a44" />}
          {face === 'splash' && <path d="M114 142 Q 117 139 120 142 T 126 142" fill="none" stroke="#1f2a44" strokeWidth="1.8" strokeLinecap="round" />}
          {/* cesta */}
          <path d="M98 146 H142 L137 170 Q136 174 132 174 H108 Q104 174 103 170 Z" fill="#b5781a" />
          <path d="M100 154 H140 M102 162 H138" stroke="#8a5810" strokeWidth="1.6" />
          <rect x="95" y="143" width="50" height="6" rx="3" fill="#8a5810" />
        </g>
      </g>
      {/* lago */}
      <path d="M0 196 Q 15 190 30 196 T 60 196 T 90 196 T 120 196 T 150 196 T 180 196 T 210 196 T 240 196 V212 H0 Z" fill="#4a8fc0" opacity="0.9" />
      {result === 'failed' && (
        <g className="ah-splash" fill="#4a8fc0">
          <circle cx="82" cy="182" r="4" />
          <circle cx="72" cy="172" r="2.6" />
          <circle cx="158" cy="184" r="4" />
          <circle cx="169" cy="170" r="2.6" />
          <circle cx="92" cy="172" r="2" />
          <circle cx="150" cy="174" r="2" />
        </g>
      )}
    </svg>
  );
}
