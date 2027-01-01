import { DEFAULT_CATEGORIAS_SETTINGS } from '@/lib/games/categorias-rapidas/gameLogic';
import { RoomEntry } from '@/components/juegos/RoomEntry';
import { Sheet } from '@/components/ui/Sheet';

export default function CategoriasHome() {
  return (
    <Sheet brand="orpira.es">
      <h1 className="title">Categorías rápidas</h1>
      <p className="subtitle">
        Como el Stop de siempre, pero con un banco de categorías mucho más grande —
        cada ronda sortea cuáles te tocan.
      </p>

      <RoomEntry gameType="categorias-rapidas" defaultSettings={DEFAULT_CATEGORIAS_SETTINGS} />
    </Sheet>
  );
}
