import type { RedactedCharacter, RoomSnapshot } from "@alibi/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";

import { api, type Credentials } from "../api/client";
import { roomQueryKey } from "../hooks/useRoom";
import { loadSession, saveSession } from "../lib/session";
import { ErrorText } from "./ErrorText";

type VotePanelProps = {
  code: string;
  credentials: Credentials;
  snapshot: RoomSnapshot;
  characters: RedactedCharacter[];
};

export const VotePanel = ({ code, credentials, snapshot, characters }: VotePanelProps) => {
  const queryClient = useQueryClient();
  const queryKey = roomQueryKey(code, credentials);
  // The snapshot only says whether I voted, not for whom, so the choice is kept in this browser.
  const [votedFor, setVotedFor] = useState<string | undefined>(() =>
    snapshot.me?.hasVoted ? loadSession(code).votedFor : undefined,
  );
  // The last choice the server accepted; a refused vote rolls the screen back to it.
  const confirmedChoice = useRef(votedFor);

  // A vote can be changed until reveal and the server keeps the last one, so show the choice
  // at once and roll back only if the server refuses. Votes run one at a time (same scope),
  // so a quick change of mind is never overtaken by the earlier request.
  const vote = useMutation({
    scope: { id: `vote:${code}` },
    mutationFn: (targetCharacterId: string) =>
      api.castVote(code, targetCharacterId, credentials),
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey });
      const previousSnapshot = queryClient.getQueryData<RoomSnapshot>(queryKey);
      if (previousSnapshot?.me && !previousSnapshot.me.hasVoted) {
        queryClient.setQueryData<RoomSnapshot>(queryKey, {
          ...previousSnapshot,
          me: { ...previousSnapshot.me, hasVoted: true },
          ...(previousSnapshot.voteProgress
            ? {
                voteProgress: {
                  ...previousSnapshot.voteProgress,
                  submittedCount: previousSnapshot.voteProgress.submittedCount + 1,
                },
              }
            : {}),
        });
      }
      return { previousSnapshot };
    },
    onError: (_error, _target, context) => {
      setVotedFor(confirmedChoice.current);
      if (context?.previousSnapshot) {
        queryClient.setQueryData(queryKey, context.previousSnapshot);
      }
    },
    onSuccess: (result) => {
      confirmedChoice.current = result.targetCharacterId;
      saveSession(code, { votedFor: result.targetCharacterId });
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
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
              disabled={!canVote}
              aria-pressed={votedFor === character.id}
              onClick={() => {
                // Show the choice immediately; the request follows in order.
                setVotedFor(character.id);
                vote.mutate(character.id);
              }}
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
