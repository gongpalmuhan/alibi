import { beforeEach, describe, expect, it, vi } from "vitest";

import { manualScenarios } from "../scenarios";
import { hashToken } from "../lib/token";

/**
 * Liveness: one absent player must never stall a room forever. The host can
 * reveal without missing votes and can free a lobby seat. These run against
 * an in-memory stand-in for the Prisma transaction client.
 */

type FakePlayer = { id: string; nickname: string; characterId: string | null; joinedAt: number };

const state = {
  room: {
    id: "room-1",
    code: "ABC234",
    theme: "theme",
    playerCount: 4,
    phase: "voting" as string,
    generationStatus: "ready",
    generationStep: null,
    generationError: null,
    hostTokenHash: hashToken("host-token"),
    scenario: { data: manualScenarios[0] },
  },
  players: [] as FakePlayer[],
  votes: [] as { voterId: string; targetCharacterId: string }[],
};

const transaction = {
  room: {
    findUnique: async () => state.room,
    update: async ({ data }: { data: { phase: string } }) => {
      state.room.phase = data.phase;
      return state.room;
    },
  },
  player: {
    count: async () => state.players.length,
    findMany: async () =>
      [...state.players]
        .sort((a, b) => a.joinedAt - b.joinedAt)
        .map(({ id, nickname, characterId }) => ({ id, nickname, characterId })),
    findFirst: async () => null,
    deleteMany: async ({ where }: { where: { id: string } }) => {
      const before = state.players.length;
      state.players = state.players.filter((player) => player.id !== where.id);
      return { count: before - state.players.length };
    },
    updateMany: async () => {
      state.players.forEach((player) => {
        player.characterId = null;
      });
      return { count: state.players.length };
    },
  },
  vote: {
    count: async () => state.votes.length,
    findMany: async () => state.votes,
  },
};

vi.mock("../lib/prisma", () => ({
  getPrisma: () => ({
    $transaction: (operation: (client: typeof transaction) => Promise<unknown>) =>
      operation(transaction),
  }),
}));

const { changeRoomPhase, removePlayer } = await import("../services/room");

const seatFourPlayers = (assigned: boolean) => {
  const characterIds = manualScenarios[0].characters.map((character) => character.id);
  state.players = ["a", "b", "c", "d"].map((id, index) => ({
    id,
    nickname: `player-${id}`,
    characterId: assigned ? characterIds[index] : null,
    joinedAt: index,
  }));
};

const rejectionCode = (promise: Promise<unknown>) =>
  promise.then(
    () => "resolved",
    (error: { code?: string }) => error.code,
  );

beforeEach(() => {
  state.room.phase = "voting";
  state.votes = [];
  seatFourPlayers(true);
});

describe("reveal with missing votes", () => {
  it("still requires every vote unless the host skips missing ones", async () => {
    state.votes = [{ voterId: "a", targetCharacterId: state.players[1].characterId! }];

    expect(await rejectionCode(changeRoomPhase("ABC234", { phase: "reveal" }, "host-token"))).toBe(
      "VOTING_INCOMPLETE",
    );
    expect(state.room.phase).toBe("voting");
  });

  it("reveals with the submitted votes when the host skips missing ones", async () => {
    state.votes = [{ voterId: "a", targetCharacterId: state.players[1].characterId! }];

    const snapshot = await changeRoomPhase(
      "ABC234",
      { phase: "reveal", skipMissingVotes: true },
      "host-token",
    );

    expect(snapshot.phase).toBe("reveal");
    expect(snapshot.voteResults?.reduce((sum, result) => sum + result.voteCount, 0)).toBe(1);
  });

  it("refuses to reveal with zero votes even when skipping", async () => {
    expect(
      await rejectionCode(
        changeRoomPhase("ABC234", { phase: "reveal", skipMissingVotes: true }, "host-token"),
      ),
    ).toBe("VOTING_INCOMPLETE");
  });
});

describe("removing a player from the lobby", () => {
  beforeEach(() => {
    state.room.phase = "lobby";
  });

  it("frees the seat, clears every assignment and returns the roster", async () => {
    const snapshot = await removePlayer("ABC234", "b", "host-token");

    expect(snapshot.players.map((player) => player.id)).toEqual(["a", "c", "d"]);
    expect(snapshot.joinedPlayerCount).toBe(3);
    expect(state.players.every((player) => player.characterId === null)).toBe(true);
  });

  it("is host-only and lobby-only", async () => {
    expect(await rejectionCode(removePlayer("ABC234", "b", "wrong-token"))).toBe("UNAUTHORIZED");

    state.room.phase = "reading";
    expect(await rejectionCode(removePlayer("ABC234", "b", "host-token"))).toBe(
      "INVALID_PHASE_TRANSITION",
    );
    expect(state.players).toHaveLength(4);
  });

  it("reports an unknown player", async () => {
    expect(await rejectionCode(removePlayer("ABC234", "zzz", "host-token"))).toBe("NOT_FOUND");
  });
});

describe("roster disclosure", () => {
  it("lists nicknames only, never characters", async () => {
    state.room.phase = "lobby";
    const snapshot = await removePlayer("ABC234", "d", "host-token");

    for (const entry of snapshot.players) {
      expect(Object.keys(entry).sort()).toEqual(["id", "nickname"]);
    }
  });
});
