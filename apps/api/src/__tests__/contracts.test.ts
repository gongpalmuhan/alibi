import { describe, expect, it } from "vitest";

import {
  CastVoteInputSchema,
  ChangePhaseInputSchema,
  CreateRoomFromScenarioInputSchema,
  CreateRoomInputSchema,
  GenerateRoomInputSchema,
  JoinRoomInputSchema,
  RoomCodeSchema,
  ScenarioSchema,
  SelectRoomScenarioInputSchema,
} from "../../../../packages/shared/src";
import { fourPlayersScenario } from "../scenarios";

describe("request body contracts", () => {
  const validBodies = [
    [CreateRoomInputSchema, { theme: "저택", playerCount: 4 }],
    [CreateRoomFromScenarioInputSchema, { scenarioId: "scenario-1" }],
    [GenerateRoomInputSchema, { theme: "산장", playerCount: 5 }],
    [SelectRoomScenarioInputSchema, { scenarioId: "scenario-1" }],
    [JoinRoomInputSchema, { nickname: "해원" }],
    [ChangePhaseInputSchema, { phase: "reading" }],
    [CastVoteInputSchema, { targetCharacterId: "suspect-1" }],
  ] as const;

  it.each(validBodies)("rejects unknown fields (%#)", (schema, body) => {
    expect(schema.safeParse(body).success).toBe(true);
    expect(schema.safeParse({ ...body, extra: true }).success).toBe(false);
  });

  it("keeps room codes to six uppercase letters or digits without normalising", () => {
    expect(RoomCodeSchema.safeParse("AB12CD").success).toBe(true);
    for (const code of ["ab12cd", "AB12C", "AB12CDE", "AB-2CD"]) {
      expect(RoomCodeSchema.safeParse(code).success).toBe(false);
    }
  });

  it("trims nicknames to 1-40 characters", () => {
    expect(JoinRoomInputSchema.parse({ nickname: "  해원  " }).nickname).toBe("해원");
    expect(JoinRoomInputSchema.safeParse({ nickname: "   " }).success).toBe(false);
    expect(JoinRoomInputSchema.safeParse({ nickname: "가".repeat(41) }).success).toBe(false);
  });

  it("limits generated themes to 120 characters and player counts to 4-6", () => {
    expect(GenerateRoomInputSchema.safeParse({ theme: "가".repeat(121), playerCount: 4 }).success).toBe(false);
    for (const playerCount of [3, 7, "4"]) {
      expect(GenerateRoomInputSchema.safeParse({ theme: "산장", playerCount }).success).toBe(false);
    }
  });
});

describe("scenario contract", () => {
  it("requires exactly one culprit that matches the truth", () => {
    const noCulprit = {
      ...fourPlayersScenario,
      characters: fourPlayersScenario.characters.map((character) => ({ ...character, isCulprit: false })),
    };
    expect(ScenarioSchema.safeParse(noCulprit).success).toBe(false);
  });

  it("rejects clues and timeline entries that reference unknown characters", () => {
    const [firstClue, ...otherClues] = fourPlayersScenario.clues;
    const badClue = { ...fourPlayersScenario, clues: [{ ...firstClue!, pointsTo: ["nobody"] }, ...otherClues] };
    expect(ScenarioSchema.safeParse(badClue).success).toBe(false);

    const [firstEntry, ...otherEntries] = fourPlayersScenario.truth.timeline;
    const badTimeline = {
      ...fourPlayersScenario,
      truth: { ...fourPlayersScenario.truth, timeline: [{ ...firstEntry!, characterId: "nobody" }, ...otherEntries] },
    };
    expect(ScenarioSchema.safeParse(badTimeline).success).toBe(false);
  });
});
