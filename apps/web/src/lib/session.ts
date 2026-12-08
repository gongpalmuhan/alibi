/**
 * Per-room credentials kept in this browser so a refresh or a closed tab
 * does not lose a player's seat. Tokens are opaque and scoped to one room.
 *
 * When localStorage is unavailable (private browsing, quota, disabled storage)
 * sessions fall back to memory for this tab, so creating or joining a room
 * still works; only a reload loses the seat. `isSessionPersistent()` lets the
 * UI warn about that.
 */
export type RoomSession = {
  hostToken?: string;
  playerToken?: string;
  playerId?: string;
  nickname?: string;
  votedFor?: string;
};

const keyFor = (code: string): string => `alibi:room:${code}`;
const memoryStore = new Map<string, string>();
let persistent = true;

const readRaw = (key: string): string | null => {
  try {
    return localStorage.getItem(key) ?? memoryStore.get(key) ?? null;
  } catch {
    persistent = false;
    return memoryStore.get(key) ?? null;
  }
};

const writeRaw = (key: string, value: string): void => {
  memoryStore.set(key, value);
  try {
    localStorage.setItem(key, value);
  } catch {
    persistent = false;
  }
};

export const isSessionPersistent = (): boolean => persistent;

export const loadSession = (code: string): RoomSession => {
  const raw = readRaw(keyFor(code));
  if (!raw) {
    return {};
  }
  try {
    return JSON.parse(raw) as RoomSession;
  } catch {
    return {};
  }
};

export const saveSession = (code: string, patch: RoomSession): RoomSession => {
  const next = { ...loadSession(code), ...patch };
  writeRaw(keyFor(code), JSON.stringify(next));
  return next;
};

export const clearSession = (code: string): void => {
  memoryStore.delete(keyFor(code));
  try {
    localStorage.removeItem(keyFor(code));
  } catch {
    persistent = false;
  }
};
