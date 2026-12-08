import type { RedactedCharacter, RoomSnapshot } from "@alibi/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { api, type Credentials } from "../api/client";
import { roomQueryKey } from "../hooks/useRoom";
import { ErrorText } from "./ErrorText";

type VotePanelProps = {
  code: string;
  credentials: Credentials;
  snapshot: RoomSnapshot;
  characters: RedactedCharacter[];
};

export const VotePanel = ({ code, credentials, snapshot, characters }: VotePanelProps) => {
  const queryClient = useQueryClient();
  // The snapshot only says whether I voted, not for whom, so remember my last choice here.
  const [votedFor, setVotedFor] = useState<string>();

  const vote = useMutation({
    mutationFn: (targetCharacterId: string) =>
      api.castVote(code, targetCharacterId, credentials),
    onSuccess: (result) => {
      setVotedFor(result.targetCharacterId);
      void queryClient.invalidateQueries({ queryKey: roomQueryKey(code, credentials) });
    },
  });

  const canVote = Boolean(credentials.playerToken && snapshot.me?.characterId);
  const progress = snapshot.voteProgress;

  return (
    <section className="panel">
      <h2 className="panel-title">누가 범인일까요?</h2>
      {progress && (
        <p className="muted">
          {progress.submittedCount}/{progress.totalCount}명 투표 완료
          {snapshot.me?.hasVoted && " · 내 표는 제출됐어요"}
        </p>
      )}
      {!canVote && <p className="muted">캐릭터를 받은 참가자만 투표할 수 있어요.</p>}
      <ul className="vote-grid">
        {characters.map((character) => (
          <li key={character.id}>
            <button
              type="button"
              className={votedFor === character.id ? "vote-option chosen" : "vote-option"}
              disabled={!canVote || vote.isPending}
              aria-pressed={votedFor === character.id}
              onClick={() => vote.mutate(character.id)}
            >
              <strong>{character.name}</strong>
              <span className="muted">
                {character.id === snapshot.me?.characterId ? "나" : character.occupation}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <ErrorText error={vote.error} />
    </section>
  );
};
