import { supabase, Room, Player } from './supabaseClient';

export function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sin caracteres ambiguos
  let code = '';
  for (let i = 0; i < 5; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

function playerStorageKey(gameType: string, code: string): string {
  return `${gameType}_player_${code}`;
}

export function getStoredPlayerId(gameType: string, code: string): string | null {
  return localStorage.getItem(playerStorageKey(gameType, code));
}

export async function createRoom(
  gameType: string,
  nickname: string,
  defaultSettings: Record<string, any>
): Promise<{ room: Room; player: Player }> {
  const hostId = crypto.randomUUID();
  const code = generateRoomCode();

  const { data: room, error: roomError } = await supabase
    .from('rooms')
    .insert({ code, host_id: hostId, game_type: gameType, settings: defaultSettings })
    .select()
    .single();
  if (roomError) throw roomError;

  const { data: player, error: playerError } = await supabase
    .from('players')
    .insert({ room_id: room.id, nickname, is_host: true })
    .select()
    .single();
  if (playerError) throw playerError;

  localStorage.setItem(playerStorageKey(gameType, room.code), player.id);
  return { room: room as Room, player: player as Player };
}

export async function joinRoom(
  gameType: string,
  code: string,
  nickname: string
): Promise<{ room: Room; player: Player }> {
  const { data: room, error: roomError } = await supabase
    .from('rooms')
    .select('*')
    .eq('code', code)
    .eq('game_type', gameType)
    .single();
  if (roomError || !room) throw new Error('room_not_found');

  const { count } = await supabase
    .from('players')
    .select('*', { count: 'exact', head: true })
    .eq('room_id', room.id);

  if ((count ?? 0) >= room.settings.max_players) {
    throw new Error('room_full');
  }

  const { data: player, error: playerError } = await supabase
    .from('players')
    .insert({ room_id: room.id, nickname, is_host: false })
    .select()
    .single();
  if (playerError) throw playerError;

  localStorage.setItem(playerStorageKey(gameType, room.code), player.id);
  return { room: room as Room, player: player as Player };
}

/**
 * Otra partida en la misma sala: marcador a cero y de vuelta a la espera. Las
 * rondas anteriores se conservan (la numeración vuelve a empezar, así que la
 * última ronda de una sala se busca por started_at, no por round_number).
 * Si lo pide alguien que no es el anfitrión porque este se fue, toma el relevo.
 */
export async function restartRoom(roomId: string, by: Player): Promise<void> {
  const { data: current, error: readError } = await supabase.from('rooms').select('*').eq('id', roomId).single();
  if (readError) throw readError;
  if (current.status !== 'finished') return; // otro se adelantó

  const { error: scoreError } = await supabase.from('players').update({ total_score: 0 }).eq('room_id', roomId);
  if (scoreError) throw scoreError;
  if (!by.is_host) {
    await supabase.from('players').update({ is_host: false }).eq('room_id', roomId).eq('is_host', true);
    await supabase.from('players').update({ is_host: true }).eq('id', by.id);
  }
  const { error: roomError } = await supabase
    .from('rooms')
    .update({ status: 'lobby', current_round: 0 })
    .eq('id', roomId)
    .eq('status', 'finished');
  if (roomError) throw roomError;
}
