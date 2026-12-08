/**
 * Per-room credentials kept in this browser so a refresh or a closed tab
 * does not lose a player's seat. Tokens are opaque and scoped to one room.
 */
export type RoomSession = {
  hostToken?: string;
  playerToken?: string;
  playerId?: string;
  nickname?: string;
};

const keyFor = (code: string): string => `alibi:room:${code}`;

export const loadSession = (code: string): RoomSession => {
  try {
    const raw = localStorage.getItem(keyFor(code));
    return raw ? (JSON.parse(raw) as RoomSession) : {};
  } catch {
    return {};
  }
};

export const saveSession = (code: string, patch: RoomSession): RoomSession => {
  const next = { ...loadSession(code), ...patch };
  localStorage.setItem(keyFor(code), JSON.stringify(next));
  return next;
};

export const clearSession = (code: string): void => {
  localStorage.removeItem(keyFor(code));
};
