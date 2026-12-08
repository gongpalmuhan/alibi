import type {
  CastVoteResponse,
  Phase,
  PlayerCount,
  RoomSnapshot,
  ScenarioLibraryItem,
} from "@alibi/shared";

/** Error returned by the API (`{ error: { code, message } }`) or by the network layer. */
export class ApiRequestError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "ApiRequestError";
  }
}

export type Credentials = {
  hostToken?: string;
  playerToken?: string;
};

type RequestOptions = {
  body?: unknown;
  credentials?: Credentials;
};

const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/$/, "");

/** Absolute or same-origin URL for an API path such as `/rooms/ABC123/events`. */
export const apiUrl = (path: string): string => `${apiBaseUrl}/api${path}`;

const headersFor = (credentials: Credentials | undefined, hasBody: boolean): Headers => {
  const headers = new Headers();
  if (hasBody) {
    headers.set("Content-Type", "application/json");
  }
  if (credentials?.hostToken) {
    headers.set("X-Host-Token", credentials.hostToken);
  }
  if (credentials?.playerToken) {
    headers.set("Authorization", `Bearer ${credentials.playerToken}`);
  }
  return headers;
};

const request = async <T>(
  method: "GET" | "POST" | "PUT" | "PATCH",
  path: string,
  { body, credentials }: RequestOptions = {},
): Promise<T> => {
  let response: Response;
  try {
    response = await fetch(apiUrl(path), {
      method,
      headers: headersFor(credentials, body !== undefined),
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiRequestError(0, "NETWORK_ERROR", "The API could not be reached.");
  }

  const payload: unknown = await response.json().catch(() => undefined);
  if (!response.ok) {
    const error = (payload as { error?: { code?: string; message?: string } } | undefined)
      ?.error;
    throw new ApiRequestError(
      response.status,
      error?.code ?? "UNKNOWN_ERROR",
      error?.message ?? response.statusText,
    );
  }

  return payload as T;
};

export const roomPath = (code: string): string => `/rooms/${encodeURIComponent(code)}`;

export type CreatedRoom = { room: RoomSnapshot; hostToken: string };
export type JoinedRoom = { playerId: string; playerToken: string; room: RoomSnapshot };

export const api = {
  listScenarios: (playerCount?: PlayerCount) =>
    request<ScenarioLibraryItem[]>(
      "GET",
      playerCount ? `/scenarios?playerCount=${playerCount}` : "/scenarios",
    ),

  createRoomFromScenario: (scenarioId: string) =>
    request<CreatedRoom>("POST", "/rooms", { body: { scenarioId } }),

  joinRoom: (code: string, nickname: string) =>
    request<JoinedRoom>("POST", `${roomPath(code)}/players`, { body: { nickname } }),

  getRoom: (code: string, credentials: Credentials) =>
    request<RoomSnapshot>("GET", roomPath(code), { credentials }),

  assignCharacters: (code: string, credentials: Credentials) =>
    request<RoomSnapshot>("POST", `${roomPath(code)}/assignments`, { credentials }),

  changePhase: (code: string, phase: Phase, credentials: Credentials) =>
    request<RoomSnapshot>("PATCH", `${roomPath(code)}/phase`, {
      body: { phase },
      credentials,
    }),

  castVote: (code: string, targetCharacterId: string, credentials: Credentials) =>
    request<CastVoteResponse>("PUT", `${roomPath(code)}/vote`, {
      body: { targetCharacterId },
      credentials,
    }),

  selectFallbackScenario: (code: string, scenarioId: string, credentials: Credentials) =>
    request<RoomSnapshot>("POST", `${roomPath(code)}/scenario`, {
      body: { scenarioId },
      credentials,
    }),
};
