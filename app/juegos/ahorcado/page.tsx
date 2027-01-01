import Link from 'next/link';
import { DEFAULT_AHORCADO_SETTINGS } from '@/lib/games/ahorcado/gameLogic';
import { RoomEntry } from '@/components/juegos/RoomEntry';
import { Sheet } from '@/components/ui/Sheet';

export default function AhorcadoHome() {
  return (
    <Sheet brand="orpira.es">
      <h1 className="title">El Ahorcado</h1>
      <p className="subtitle">
        Elige los temas y adivina la palabra o la frase, letra a letra, antes de quedarte sin globos. En grupo o contra el bot.
      </p>

      <Link href="/juegos/ahorcado/solo" className="btn btn-primary ah-solo-link">
        🤖 Jugar contra el bot, sin sala
      </Link>
      <p className="ah-or">o con amigos</p>

      <RoomEntry gameType="ahorcado" defaultSettings={DEFAULT_AHORCADO_SETTINGS} />
    </Sheet>
  );
}
