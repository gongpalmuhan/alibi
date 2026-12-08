import type { Phase } from "@alibi/shared";

import { phaseLabels, phases } from "../lib/labels";

export const PhaseTrack = ({ phase }: { phase: Phase }) => {
  const currentIndex = phases.indexOf(phase);
  return (
    <ol className="phase-track" aria-label="게임 진행 단계">
      {phases.map((item, index) => (
        <li
          key={item}
          className={index < currentIndex ? "done" : index === currentIndex ? "current" : ""}
          aria-current={index === currentIndex ? "step" : undefined}
        >
          {phaseLabels[item]}
        </li>
      ))}
    </ol>
  );
};
