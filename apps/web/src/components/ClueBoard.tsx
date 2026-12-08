import type { RedactedClue } from "@alibi/shared";

import { phaseLabels } from "../lib/labels";

export const ClueBoard = ({ clues }: { clues: RedactedClue[] }) => (
  <section className="panel">
    <h2 className="panel-title">공개된 단서 {clues.length}개</h2>
    {clues.length === 0 ? (
      <p className="muted">아직 공개된 단서가 없어요.</p>
    ) : (
      <ul className="clues">
        {clues.map((clue) => (
          <li key={clue.id} className="clue">
            <span className="badge">{phaseLabels[clue.revealPhase]}</span>
            <strong>{clue.title}</strong>
            <p>{clue.content}</p>
          </li>
        ))}
      </ul>
    )}
  </section>
);
