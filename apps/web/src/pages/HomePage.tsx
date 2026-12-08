import type { PlayerCount } from "@alibi/shared";
import { RoomCodeSchema } from "@alibi/shared";
import { useMutation, useQuery } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";
import { useNavigate } from "react-router-dom";

import { api } from "../api/client";
import { ErrorText } from "../components/ErrorText";
import { NicknameField } from "../components/NicknameField";
import { saveSession } from "../lib/session";

const playerCountOptions: (PlayerCount | undefined)[] = [undefined, 4, 5, 6];

const CreateRoomPanel = () => {
  const navigate = useNavigate();
  const [playerCount, setPlayerCount] = useState<PlayerCount | undefined>();
  const [scenarioId, setScenarioId] = useState<string>();
  const [nickname, setNickname] = useState("");

  const scenarios = useQuery({
    queryKey: ["scenarios", playerCount ?? "all"],
    queryFn: () => api.listScenarios(playerCount),
  });

  const createRoom = useMutation({
    mutationFn: async () => {
      if (!scenarioId) {
        throw new Error("A scenario must be selected.");
      }
      const created = await api.createRoomFromScenario(scenarioId);
      const code = created.room.code;
      // Keep the host token even if joining fails, so the host can still run the room.
      saveSession(code, { hostToken: created.hostToken });
      const joined = await api.joinRoom(code, nickname.trim());
      saveSession(code, {
        playerToken: joined.playerToken,
        playerId: joined.playerId,
        nickname: nickname.trim(),
      });
      return code;
    },
    onSuccess: (code) => navigate(`/room/${code}`),
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    createRoom.mutate();
  };

  return (
    <form className="panel" onSubmit={submit}>
      <h2 className="panel-title">새 게임 열기</h2>
      <p className="muted">시나리오를 고르면 방이 만들어지고, 당신이 진행자가 돼요.</p>

      <div className="chips" role="radiogroup" aria-label="인원">
        {playerCountOptions.map((count) => (
          <button
            key={count ?? "all"}
            type="button"
            role="radio"
            aria-checked={playerCount === count}
            className={playerCount === count ? "chip active" : "chip"}
            onClick={() => {
              setPlayerCount(count);
              setScenarioId(undefined);
            }}
          >
            {count ? `${count}인` : "전체"}
          </button>
        ))}
      </div>

      {scenarios.isPending && <p className="muted">시나리오를 불러오는 중…</p>}
      <ErrorText error={scenarios.error} />
      {scenarios.data?.length === 0 && <p className="muted">아직 준비된 시나리오가 없어요.</p>}

      <ul className="scenario-list">
        {scenarios.data?.map((scenario) => (
          <li key={scenario.id}>
            <label
              className={scenarioId === scenario.id ? "scenario selected" : "scenario"}
            >
              <input
                type="radio"
                name="scenario"
                value={scenario.id}
                checked={scenarioId === scenario.id}
                onChange={() => setScenarioId(scenario.id)}
              />
              <span className="scenario-head">
                <strong>{scenario.title}</strong>
                <span className="badge">{scenario.playerCount}인</span>
              </span>
              <span className="scenario-theme">{scenario.theme}</span>
              <span className="scenario-intro">{scenario.intro}</span>
            </label>
          </li>
        ))}
      </ul>

      <NicknameField id="host-nickname" value={nickname} onChange={setNickname} />
      <ErrorText error={createRoom.error} />
      <button
        className="button primary"
        type="submit"
        disabled={!scenarioId || !nickname.trim() || createRoom.isPending}
      >
        {createRoom.isPending ? "방을 만드는 중…" : "방 만들기"}
      </button>
    </form>
  );
};

const JoinRoomPanel = () => {
  const navigate = useNavigate();
  const [code, setCode] = useState("");
  const normalized = code.trim().toUpperCase();
  const isValid = RoomCodeSchema.safeParse(normalized).success;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (isValid) {
      navigate(`/room/${normalized}`);
    }
  };

  return (
    <form className="panel" onSubmit={submit}>
      <h2 className="panel-title">초대받았나요?</h2>
      <label className="field" htmlFor="room-code">
        <span>방 코드</span>
        <input
          id="room-code"
          className="code-input"
          value={code}
          maxLength={6}
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          placeholder="ABC123"
          onChange={(event) => setCode(event.target.value)}
        />
      </label>
      <button className="button" type="submit" disabled={!isValid}>
        입장하기
      </button>
    </form>
  );
};

export const HomePage = () => (
  <main className="page">
    <header className="hero">
      <p className="eyebrow">머더 미스터리 파티 게임</p>
      <h1 className="logo">알리바이</h1>
      <p className="muted">한 명은 거짓말을 하고 있어요. 모두의 알리바이를 맞춰 보세요.</p>
    </header>
    <div className="home-grid">
      <CreateRoomPanel />
      <JoinRoomPanel />
    </div>
  </main>
);
