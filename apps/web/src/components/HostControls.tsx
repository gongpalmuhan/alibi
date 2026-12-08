import type { Phase, RoomSnapshot } from "@alibi/shared";

import { api, type Credentials } from "../api/client";
import { useRoomAction } from "../hooks/useRoom";
import { nextPhaseOf, phaseLabels } from "../lib/labels";
import { ErrorText } from "./ErrorText";

type HostControlsProps = {
  code: string;
  credentials: Credentials;
  snapshot: RoomSnapshot;
};

export const HostControls = ({ code, credentials, snapshot }: HostControlsProps) => {
  const assign = useRoomAction(code, credentials, () =>
    api.assignCharacters(code, credentials),
  );
  const advance = useRoomAction(code, credentials, (phase: Phase) =>
    api.changePhase(code, phase, credentials),
  );

  const nextPhase = nextPhaseOf(snapshot.phase);
  if (!nextPhase || snapshot.generation.status !== "ready") {
    return null;
  }

  const isPending = assign.isPending || advance.isPending;
  const roomIsFull = snapshot.joinedPlayerCount >= snapshot.playerCount;
  const isAssigned = Boolean(snapshot.me?.characterId);
  const progress = snapshot.voteProgress;
  const votingComplete =
    progress !== undefined &&
    progress.totalCount > 0 &&
    progress.submittedCount === progress.totalCount;

  let action: { label: string; run: () => void; blockedReason?: string };
  if (snapshot.phase === "lobby" && !isAssigned) {
    action = {
      label: "캐릭터 배정하기",
      run: () => assign.mutate(undefined),
      blockedReason: roomIsFull
        ? undefined
        : `${snapshot.joinedPlayerCount}/${snapshot.playerCount}명이 모였어요. 모두 들어오면 배정할 수 있어요.`,
    };
  } else {
    action = {
      label: `다음 단계: ${phaseLabels[nextPhase]}`,
      run: () => advance.mutate(nextPhase),
      blockedReason:
        snapshot.phase === "voting" && !votingComplete
          ? "모두 투표해야 진실을 공개할 수 있어요."
          : undefined,
    };
  }

  return (
    <section className="host-bar" aria-label="진행자 도구">
      <div>
        <p className="eyebrow">진행자</p>
        {action.blockedReason && <p className="muted">{action.blockedReason}</p>}
        <ErrorText error={assign.error ?? advance.error} />
      </div>
      <button
        type="button"
        className="button primary"
        disabled={Boolean(action.blockedReason) || isPending}
        onClick={action.run}
      >
        {isPending ? "처리 중…" : action.label}
      </button>
    </section>
  );
};
