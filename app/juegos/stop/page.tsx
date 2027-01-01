import { DEFAULT_STOP_SETTINGS } from '@/lib/games/stop/gameLogic';
import { RoomEntry } from '@/components/juegos/RoomEntry';
import { Sheet } from '@/components/ui/Sheet';

export default function StopHome() {
  return (
    <Sheet brand="orpira.es">
      <h1 className="title">¡Stop!</h1>
      <p className="subtitle">
        El clásico juego de papel — ahora en línea, con puntuaciones y ranking en vivo.
      </p>

      <RoomEntry gameType="stop" defaultSettings={DEFAULT_STOP_SETTINGS} />
    </Sheet>
  );
}
