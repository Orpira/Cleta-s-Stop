'use client';

import { useEffect, useState } from 'react';

// ---------------------------------------------------------------
// Confeti del final: piezas de CSS que caen una vez (sin librerías). Se
// omite si el sistema pide reducir el movimiento.
// ---------------------------------------------------------------
const CONFETTI_COLORS = ['var(--stamp-red)', 'var(--highlight)', 'var(--ink-blue)', '#3fa36b', '#e57fb0'];

export function Confetti() {
  const [pieces, setPieces] = useState<
    { left: number; delay: number; duration: number; color: string; rotate: number; size: number }[]
  >([]);

  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    setPieces(
      Array.from({ length: 70 }, () => ({
        left: Math.random() * 100,
        delay: Math.random() * 0.8,
        duration: 2.2 + Math.random() * 1.6,
        color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
        rotate: Math.random() * 360,
        size: 6 + Math.random() * 6,
      }))
    );
    const t = setTimeout(() => setPieces([]), 4800);
    return () => clearTimeout(t);
  }, []);

  if (pieces.length === 0) return null;
  return (
    <div className="confetti" aria-hidden="true">
      {pieces.map((p, i) => (
        <span
          key={i}
          style={{
            left: `${p.left}%`,
            width: p.size,
            height: p.size * 0.45,
            background: p.color,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.duration}s`,
            transform: `rotate(${p.rotate}deg)`,
          }}
        />
      ))}
    </div>
  );
}
