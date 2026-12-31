import type { Metadata } from 'next';
import { GamePicker } from '@/components/juegos/portada/GamePicker';
import { JoinByCode } from '@/components/juegos/JoinByCode';
import './portada.css';

export const metadata: Metadata = {
  title: 'Juegos — orpira.es',
  description:
    'Juega con tus amigos sin instalar nada: Dominó 3D, ¡Stop!, Categorías rápidas, Triki, Puntos y Cajas y El Ahorcado. Crea una sala y comparte el enlace.',
};

export default function JuegosPage() {
  return (
    <GamePicker>
      <section id="codigo" className="pk-join" aria-label="Unirse a una partida">
        <JoinByCode />
        <p>Sin registro ni descargas: cada uno juega desde su móvil.</p>
      </section>
      <footer className="pk-footer">
        Hecho con cariño por <a href="https://orpira.es">orpira.es</a>
      </footer>
    </GamePicker>
  );
}
