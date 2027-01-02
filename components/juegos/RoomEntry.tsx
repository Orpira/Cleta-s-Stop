'use client';

import { ReactNode, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createRoom, joinRoom } from '@/lib/core/roomActions';
import { useNickname } from '@/lib/core/useNickname';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';

/**
 * Entrada a las salas, igual en todos los juegos: un nombre y dos acciones a la
 * vista, crear sala o entrar con un código. Cada botón hace lo que dice.
 */
export function RoomEntry({
  gameType,
  defaultSettings,
  children,
}: {
  /** Coincide con la ruta: /juegos/<gameType>. */
  gameType: string;
  defaultSettings: Record<string, any>;
  /** Ajustes previos a crear la sala, si el juego los tiene. */
  children?: ReactNode;
}) {
  const router = useRouter();
  const [nickname, setNickname] = useNickname();
  const [joinCode, setJoinCode] = useState('');
  const [invited, setInvited] = useState(false);
  const [loading, setLoading] = useState<'create' | 'join' | null>(null);
  const [error, setError] = useState('');

  // "Unirme con un código" de la portada llega con ?codigo=XXXXX
  useEffect(() => {
    const codigo = new URLSearchParams(window.location.search).get('codigo');
    if (codigo) {
      setInvited(true);
      setJoinCode(codigo.toUpperCase().slice(0, 8));
    }
  }, []);

  function readName(): string | null {
    const name = nickname.trim();
    if (name) return name;
    setError('Escribe tu nombre para continuar.');
    document.getElementById('entry-name')?.focus();
    return null;
  }

  async function handleCreate() {
    const name = readName();
    if (!name) return;
    setLoading('create');
    setError('');
    try {
      const { room } = await createRoom(gameType, name, defaultSettings);
      router.push(`/juegos/${gameType}/sala/${room.code}`);
    } catch {
      setError('No se pudo crear la sala. Inténtalo de nuevo.');
      setLoading(null);
    }
  }

  async function handleJoin() {
    const name = readName();
    if (!name) return;
    const code = joinCode.trim().toUpperCase();
    if (!code) {
      setError('Escribe el código de la sala.');
      document.getElementById('entry-code')?.focus();
      return;
    }
    setLoading('join');
    setError('');
    try {
      const { room } = await joinRoom(gameType, code, name);
      router.push(`/juegos/${gameType}/sala/${room.code}`);
    } catch (e: any) {
      setError(e?.message === 'room_full' ? 'Esa sala ya está completa.' : 'No se encontró esa sala. Revisa el código.');
      setLoading(null);
    }
  }

  const create = (
    <div key="create">
      {children}
      <Button variant={invited ? 'ghost' : 'stop'} style={{ width: '100%' }} disabled={!!loading} onClick={handleCreate}>
        {loading === 'create' ? 'Creando la sala…' : 'Crear sala'}
      </Button>
    </div>
  );

  const join = (
    <div key="join">
      <label className="field-label" htmlFor="entry-code">Código de la sala</label>
      <div className="entry-join">
        <Input
          id="entry-code"
          placeholder="Ej. AB3X9"
          autoComplete="off"
          autoCapitalize="characters"
          maxLength={8}
          value={joinCode}
          onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
          onKeyDown={(e) => e.key === 'Enter' && handleJoin()}
        />
        <Button variant={invited ? 'stop' : 'primary'} disabled={!!loading} onClick={handleJoin}>
          {loading === 'join' ? 'Entrando…' : 'Unirme'}
        </Button>
      </div>
    </div>
  );

  return (
    <>
      <label className="field-label" htmlFor="entry-name">Tu nombre</label>
      <Input
        id="entry-name"
        placeholder="¿Cómo te llamas?"
        autoComplete="nickname"
        maxLength={24}
        value={nickname}
        onChange={(e) => setNickname(e.target.value)}
        style={{ marginBottom: 20 }}
      />
      {error && <p className="ah-error" role="alert">{error}</p>}

      {invited ? join : create}
      <p className="ah-or">{invited ? 'o crea una sala nueva' : 'o entra en una sala que ya existe'}</p>
      {invited ? create : join}
    </>
  );
}
