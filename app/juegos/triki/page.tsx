import { DEFAULT_TRIKI_SETTINGS } from '@/lib/games/triki/gameLogic';
import { RoomEntry } from '@/components/juegos/RoomEntry';
import { Sheet } from '@/components/ui/Sheet';

export default function TrikiHome() {
  return (
    <Sheet brand="orpira.es">
      <h1 className="title">Triki</h1>
      <p className="subtitle">
        El clásico 3 en raya — dos jugadores, por turnos, sin reloj.
      </p>

      <RoomEntry gameType="triki" defaultSettings={DEFAULT_TRIKI_SETTINGS} />
    </Sheet>
  );
}
