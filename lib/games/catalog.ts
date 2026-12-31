// Catálogo de juegos de la suite: lo usan la portada /juegos, el ranking y
// "Unirme con un código". Para añadir un juego: sumarlo aquí, dejar su captura
// en public/juegos/capturas/ y su icono y miniatura en components/juegos/portada/.

export interface GameInfo {
  /** game_type en Supabase (rooms.game_type); null si el juego vive en otra app. */
  slug: string;
  href: string;
  title: string;
  /** Qué se hace en el juego, en una frase. */
  description: string;
  /** Con cuántas personas se puede jugar (1 = hay modo contra bots). */
  players: { min: number; max: number };
  /** Lo mismo, dicho para la portada. */
  playersLabel: string;
  /** Entrada directa para jugar una sola persona, si es distinta de href. */
  soloHref?: string;
  /** Captura de pantalla completa de móvil (390×844 a 2×), en public/. */
  screenshot: string;
  /** Color que toma la portada al elegirlo y color del texto encima. */
  color: string;
  onColor: string;
  emblem: string;
  emblemBg: string;
  emblemColor: string;
  /** Juego desplegado en otra app/dominio: se abre en una pestaña nueva. */
  external?: boolean;
}

const PAPER = '#fffdf8';
const INK = '#1f2a44';

export const GAMES: GameInfo[] = [
  {
    slug: 'domino-3d',
    href: 'https://domino-3d.orpira.es/',
    title: 'Dominó 3D',
    description: 'Encadena fichas en una mesa 3D y quédate sin ninguna antes que nadie.',
    players: { min: 1, max: 4 },
    playersLabel: 'De 1 a 4 jugadores, con bots',
    screenshot: '/juegos/capturas/domino-3d.webp',
    color: '#1f7a4d',
    onColor: PAPER,
    emblem: '6|6',
    emblemBg: 'var(--ink)',
    emblemColor: 'var(--paper)',
    external: true,
  },
  {
    slug: 'stop',
    href: '/juegos/stop',
    title: '¡Stop!',
    description: 'Sale una letra. Rellena siete categorías y canta ¡Stop! antes que el resto.',
    players: { min: 2, max: 30 },
    playersLabel: 'De 2 a 30 jugadores',
    screenshot: '/juegos/capturas/stop.webp',
    color: '#c93728',
    onColor: PAPER,
    emblem: 'A',
    emblemBg: 'var(--ink-blue)',
    emblemColor: 'var(--paper)',
  },
  {
    slug: 'categorias-rapidas',
    href: '/juegos/categorias-rapidas',
    title: 'Categorías rápidas',
    description: 'Una letra y categorías distintas en cada ronda. Nunca sale la misma partida.',
    players: { min: 2, max: 30 },
    playersLabel: 'De 2 a 30 jugadores',
    screenshot: '/juegos/capturas/categorias-rapidas.webp',
    color: '#f2b824',
    onColor: INK,
    emblem: '20',
    emblemBg: 'var(--highlight)',
    emblemColor: '#5c4508',
  },
  {
    slug: 'triki',
    href: '/juegos/triki',
    title: 'Triki',
    description: 'Tres en raya, cara a cara. Una partida dura un minuto.',
    players: { min: 2, max: 2 },
    playersLabel: '2 jugadores',
    screenshot: '/juegos/capturas/triki.webp',
    color: '#2560bd',
    onColor: PAPER,
    emblem: 'X·O',
    emblemBg: 'var(--stamp-red)',
    emblemColor: 'var(--paper)',
  },
  {
    slug: 'puntos-cajas',
    href: '/juegos/puntos-cajas',
    title: 'Puntos y Cajas',
    description: 'Une puntos por turnos. Si cierras una caja, es tuya y vuelves a tirar.',
    players: { min: 2, max: 4 },
    playersLabel: 'De 2 a 4 jugadores',
    screenshot: '/juegos/capturas/puntos-cajas.webp',
    color: '#7248c4',
    onColor: PAPER,
    emblem: '◯▢',
    emblemBg: 'var(--highlight)',
    emblemColor: '#2c3e50',
  },
  {
    slug: 'ahorcado',
    href: '/juegos/ahorcado',
    title: 'El Ahorcado',
    description: 'Adivina la palabra o la frase, letra a letra, antes de quedarte sin globos.',
    players: { min: 1, max: 8 },
    playersLabel: 'De 1 a 8 jugadores, o contra el bot',
    soloHref: '/juegos/ahorcado/solo',
    screenshot: '/juegos/capturas/ahorcado.webp',
    color: '#0b7a70',
    onColor: PAPER,
    emblem: 'A_A',
    emblemBg: '#2a9d8f',
    emblemColor: 'var(--paper)',
  },
];

/** Juegos de esta app a los que se puede entrar con un código de sala. */
export const ROOM_GAME_SLUGS = GAMES.filter((g) => !g.external).map((g) => g.slug);
