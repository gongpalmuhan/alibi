import type { Phase, RedactedClue } from "@alibi/shared";

import { phaseLabels, phases } from "../lib/labels";

const phaseOrder = (phase: Phase): number => phases.indexOf(phase);

/**
 * Clues opened in the current phase come first and are marked "새 단서",
 * so players can see at a glance what changed since the last phase.
 */
export const ClueBoard = ({ clues, phase }: { clues: RedactedClue[]; phase: Phase }) => {
  const ordered = [...clues].sort(
    (a, b) => phaseOrder(b.revealPhase) - phaseOrder(a.revealPhase),
  );
  const newCount = clues.filter((clue) => clue.revealPhase === phase).length;

  return (
    <section className="panel">
      <h2 className="panel-title">
        공개된 단서 {clues.length}개
        {newCount > 0 && <span className="new-count"> · 새 단서 {newCount}개</span>}
      </h2>
      {clues.length === 0 ? (
        <p className="muted">아직 공개된 단서가 없어요.</p>
      ) : (
        <ul className="clues">
          {ordered.map((clue) => {
            const isNew = clue.revealPhase === phase;
            return (
              <li key={clue.id} className={isNew ? "clue new" : "clue"}>
                <span className="badges">
                  {isNew && <span className="badge new">새 단서</span>}
                  <span className="badge">{phaseLabels[clue.revealPhase]}</span>
                </span>
                <strong>{clue.title}</strong>
                <p>{clue.content}</p>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};
