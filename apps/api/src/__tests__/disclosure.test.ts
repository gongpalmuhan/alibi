import { describe, expect, it } from "vitest";

import {
  type Phase,
  RedactedScenarioSchema,
  type Scenario,
  ScenarioSchema,
} from "../../../../packages/shared/src";
import { manualScenarios } from "../scenarios";
import { redactScenarioFor } from "../services/redact";

// Information-disclosure rules of the game, enforced on every manual scenario.
const phases: Phase[] = ["lobby", "reading", "investigation", "discussion", "voting", "reveal"];
const phaseIndex = (phase: Phase): number => phases.indexOf(phase);
const scenarios = manualScenarios.map((scenario) => ScenarioSchema.parse(scenario) as Scenario);

const privateFields = ["privateScript", "secret", "objectives"] as const;

const hasPrivateFields = (character: Record<string, unknown>): boolean =>
  privateFields.some((field) => field in character);

describe.each(scenarios.map((scenario) => [scenario.id, scenario] as const))(
  "disclosure rules for %s",
  (_id, scenario) => {
    const [own, other] = scenario.characters;
    if (!own || !other) throw new Error("Scenario needs at least two characters.");

    it.each(phases)("never exposes culprit flags or clue links in %s", (phase) => {
      for (const requester of [null, { characterId: own.id }]) {
        const redacted = redactScenarioFor(scenario, phase, requester);
        const serialized = JSON.stringify(redacted);

        expect(serialized).not.toContain("isCulprit");
        expect(serialized).not.toContain("pointsTo");
        expect(RedactedScenarioSchema.safeParse(redacted).success).toBe(true);
      }
    });

    it.each(phases)("shows private script, secret and objectives only to the owner in %s", (phase) => {
      const redacted = redactScenarioFor(scenario, phase, { characterId: own.id });
      const ownView = redacted.characters.find((character) => character.id === own.id)!;
      const otherView = redacted.characters.find((character) => character.id === other.id)!;

      expect(hasPrivateFields(ownView)).toBe(phase !== "lobby");
      expect(hasPrivateFields(otherView)).toBe(false);
    });

    it.each(phases)("shows no private fields without an assigned character in %s", (phase) => {
      // Covers anonymous viewers, host-only requests and players not yet assigned.
      for (const requester of [null, { characterId: null }]) {
        const redacted = redactScenarioFor(scenario, phase, requester);
        expect(redacted.characters.some((character) => hasPrivateFields(character))).toBe(false);
      }
    });

    it.each(phases)("reveals clues from their reveal phase onward in %s", (phase) => {
      const visible = redactScenarioFor(scenario, phase, null).clues.map((clue) => clue.id);
      const expected = scenario.clues
        .filter((clue) => phaseIndex(clue.revealPhase) <= phaseIndex(phase))
        .map((clue) => clue.id);

      expect(visible).toEqual(expected);
    });

    it.each(phases)("sends only allow-listed clue and character fields in %s", (phase) => {
      // New source fields must be added here on purpose, never leak by default.
      const clueKeys = new Set(["id", "title", "content", "revealPhase"]);
      const characterKeys = new Set([
        "id",
        "name",
        "occupation",
        "publicProfile",
        "privateScript",
        "secret",
        "objectives",
      ]);
      // Extra source fields simulate a future schema addition that redact.ts does not know about.
      const withExtraFields = {
        ...scenario,
        clues: scenario.clues.map((clue) => ({ ...clue, internalNote: "server only" })),
        characters: scenario.characters.map((character) => ({ ...character, internalNote: "server only" })),
      } as Scenario;
      const redacted = redactScenarioFor(withExtraFields, phase, { characterId: own.id });

      for (const clue of redacted.clues) {
        expect(Object.keys(clue).filter((key) => !clueKeys.has(key))).toEqual([]);
      }
      for (const character of redacted.characters) {
        expect(Object.keys(character).filter((key) => !characterKeys.has(key))).toEqual([]);
      }
    });

    it.each(phases)("includes the truth only at reveal in %s", (phase) => {
      const redacted = redactScenarioFor(scenario, phase, { characterId: own.id });
      expect("truth" in redacted).toBe(phase === "reveal");
    });
  },
);
