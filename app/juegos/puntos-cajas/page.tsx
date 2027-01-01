'use client';

import { useState } from 'react';
import { RoomEntry } from '@/components/juegos/RoomEntry';
import { OptionGroup } from '@/components/ui/OptionGroup';
import { Sheet } from '@/components/ui/Sheet';

const PLAYER_OPTIONS = [2, 3, 4].map((n) => ({ value: n, label: String(n) }));
const SIZE_OPTIONS = [
  { value: 4, label: 'Pequeño (3×3 cajas)' },
  { value: 5, label: 'Normal (4×4)' },
  { value: 7, label: 'Grande (6×6)' },
];

export default function PuntosCajasHome() {
  const [maxPlayers, setMaxPlayers] = useState(2);
  const [gridDots, setGridDots] = useState(5);

  return (
    <Sheet brand="orpira.es">
      <h1 className="title">Puntos y Cajas</h1>
      <p className="subtitle">
        El clásico juego de papel de conectar puntos y formar cajas.
      </p>

      <RoomEntry gameType="puntos-cajas" defaultSettings={{ max_players: maxPlayers, grid_dots: gridDots }}>
        <OptionGroup label="Máximo de jugadores" options={PLAYER_OPTIONS} value={maxPlayers} onChange={setMaxPlayers} />
        <OptionGroup label="Tablero" options={SIZE_OPTIONS} value={gridDots} onChange={setGridDots} />
      </RoomEntry>
    </Sheet>
  );
}
