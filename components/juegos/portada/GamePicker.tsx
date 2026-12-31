'use client';

import { CSSProperties, ReactNode, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { GameInfo, GAMES } from '@/lib/games/catalog';
import { GameLink } from '@/components/juegos/GameLink';
import { Phone } from '@/components/juegos/Phone';
import { GameIcon } from './GameIcon';
import { hasMini, Mini } from './Minis';

const STORAGE_KEY = 'juegos_ultimo';

/** `n` es con cuántas personas se comprueba cada opción. */
const GROUPS = [
  { n: 1, label: 'Solo yo', result: 'para una persona' },
  { n: 2, label: '2', result: 'para dos' },
  { n: 4, label: '3 o 4', result: 'para tres o cuatro' },
  { n: 5, label: '5 o más', result: 'para cinco o más' },
];

function fits(game: GameInfo, n: number | null): boolean {
  return n === null || (game.players.min <= n && game.players.max >= n);
}

/**
 * Portada: al elegir un juego, toda la página toma su color y aparece una
 * miniatura que se puede tocar. Se puede filtrar por número de jugadores o
 * dejar que la app elija.
 */
export function GamePicker({ children }: { children: ReactNode }) {
  const [slug, setSlug] = useState(GAMES[0].slug);
  const [group, setGroup] = useState<number | null>(null);
  const [rolling, setRolling] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const game = GAMES.find((g) => g.slug === slug) ?? GAMES[0];
  const eligible = GAMES.filter((g) => fits(g, group));
  const solo = group === 1 && !!game.soloHref;

  // al volver de un juego, la portada sigue donde estaba
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(STORAGE_KEY);
      if (saved && GAMES.some((g) => g.slug === saved)) setSlug(saved);
    } catch {
      /* sin almacenamiento, empieza por el primero */
    }
    return () => timers.current.forEach(clearTimeout);
  }, []);

  // la barra del navegador acompaña al color de la página
  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) return;
    const before = meta.getAttribute('content') || '';
    meta.setAttribute('content', game.color);
    return () => meta.setAttribute('content', before);
  }, [game.color]);

  function select(next: string) {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setRolling(null);
    setSlug(next);
    try {
      sessionStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* no pasa nada */
    }
  }

  function chooseGroup(n: number) {
    const next = group === n ? null : n;
    setGroup(next);
    const options = GAMES.filter((g) => fits(g, next));
    if (!options.some((g) => g.slug === slug) && options[0]) select(options[0].slug);
    const found = GROUPS.find((g) => g.n === next);
    setAnnouncement(found ? `${options.length} juegos ${found.result}` : `${options.length} juegos`);
  }

  /** Recorre las fichas cada vez más despacio; el color solo cambia al final. */
  function surprise() {
    if (rolling) return;
    const pool = eligible.length > 1 ? eligible.filter((g) => g.slug !== slug) : eligible;
    const winner = pool[Math.floor(Math.random() * pool.length)];
    const finish = () => {
      select(winner.slug);
      setAnnouncement(`Os ha tocado ${winner.title}`);
    };
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || eligible.length < 2) return finish();

    const end = eligible.findIndex((g) => g.slug === winner.slug);
    const steps = eligible.length + end;
    let at = 0;
    for (let i = 0; i <= steps; i++) {
      const s = eligible[i % eligible.length].slug;
      timers.current.push(setTimeout(() => setRolling(s), at));
      at += 90 + (i / steps) ** 2 * 170;
    }
    timers.current.push(setTimeout(finish, at + 160));
  }

  const vars = { '--game': game.color, '--on-game': game.onColor } as CSSProperties;

  return (
    <main className="pk" style={vars}>
      <div className="pk-inner">
        <header className="pk-top">
          <span className="pk-logo">orpira juegos</span>
          <nav aria-label="Secciones">
            <a href="#codigo">Tengo un código</a>
            <Link href="/ranking">Ranking</Link>
          </nav>
        </header>

        <section className="pk-choose" aria-labelledby="pk-title">
          <h1 id="pk-title">¿A qué jugamos?</h1>

          <div className="pk-group" role="group" aria-labelledby="pk-group-label">
            <div className="pk-group-head">
              <span id="pk-group-label">¿Cuántos sois?</span>
              <button type="button" className="pk-dice" onClick={surprise} disabled={!!rolling}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <rect x="2" y="2" width="20" height="20" rx="5" fill="currentColor" />
                  <g fill="var(--game)"><circle cx="7.5" cy="7.5" r="2" /><circle cx="16.5" cy="7.5" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="7.5" cy="16.5" r="2" /><circle cx="16.5" cy="16.5" r="2" /></g>
                </svg>
                {rolling ? 'Eligiendo…' : 'Elige por mí'}
              </button>
            </div>
            <div className="pk-group-options">
              {GROUPS.map((g) => (
                <button key={g.n} type="button" aria-pressed={group === g.n} onClick={() => chooseGroup(g.n)}>
                  {g.label}
                </button>
              ))}
            </div>
          </div>

          <div className="pk-tiles" role="group" aria-label="Juegos">
            {GAMES.map((g) => {
              const marked = rolling ? rolling === g.slug : g.slug === slug;
              return (
                <button
                  key={g.slug}
                  type="button"
                  className={`pk-tile${marked ? ' is-on' : ''}${fits(g, group) ? '' : ' is-out'}`}
                  style={{ '--game': g.color, '--on-game': g.onColor } as CSSProperties}
                  aria-pressed={g.slug === slug}
                  aria-label={fits(g, group) ? g.title : `${g.title}, no es para ese número de jugadores`}
                  onClick={() => select(g.slug)}
                >
                  <span className="pk-tile-icon"><GameIcon slug={g.slug} /></span>
                  <span className="pk-tile-name">{g.title}</span>
                </button>
              );
            })}
          </div>

          <p className="sr-only" aria-live="polite">{announcement}</p>
        </section>

        <section className="pk-stage" aria-label={game.title}>
          <div className="pk-info">
            <h2>{game.title}</h2>
            <p>{game.description}</p>
            <p className="pk-players">{game.playersLabel}</p>
            <div className="pk-actions">
              {solo ? (
                <Link href={game.soloHref!} className="pk-play">Jugar contra el bot</Link>
              ) : (
                <GameLink game={game} className="pk-play">Jugar a {game.title}</GameLink>
              )}
              {!solo && game.soloHref && <Link href={game.soloHref} className="pk-alt">Contra el bot</Link>}
              {game.external && <span className="pk-ext" aria-hidden="true">Se abre en otra pestaña</span>}
            </div>
          </div>
          <div className="pk-table" key={game.slug}>
            {hasMini(game.slug) && (
              <div className={`pk-mini is-${game.slug}`}>
                <Mini slug={game.slug} />
              </div>
            )}
            <div className="pk-phone" role="img" aria-label={`Pantalla de ${game.title}`}>
              <Phone src={game.screenshot} sizes="(max-width: 900px) 120px, 240px" priority />
            </div>
          </div>
        </section>

        {children}
      </div>
    </main>
  );
}
