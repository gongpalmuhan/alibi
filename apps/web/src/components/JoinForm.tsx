import { useMutation, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";

import { api } from "../api/client";
import { type RoomSession, saveSession } from "../lib/session";
import { ErrorText } from "./ErrorText";
import { NicknameField } from "./NicknameField";

type JoinFormProps = {
  code: string;
  onJoined: (session: RoomSession) => void;
};

export const JoinForm = ({ code, onJoined }: JoinFormProps) => {
  const queryClient = useQueryClient();
  const [nickname, setNickname] = useState("");
  const join = useMutation({
    mutationFn: () => api.joinRoom(code, nickname.trim()),
    onSuccess: (joined) => {
      const session = saveSession(code, {
        playerToken: joined.playerToken,
        playerId: joined.playerId,
        nickname: nickname.trim(),
      });
      void queryClient.invalidateQueries({ queryKey: ["room", code] });
      onJoined(session);
    },
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    join.mutate();
  };

  return (
    <form className="panel" onSubmit={submit}>
      <h2 className="panel-title">이 방에 참가하기</h2>
      <NicknameField value={nickname} onChange={setNickname} />
      <ErrorText error={join.error} />
      <button
        className="button primary"
        type="submit"
        disabled={!nickname.trim() || join.isPending}
      >
        {join.isPending ? "참가하는 중…" : "참가하기"}
      </button>
    </form>
  );
};
