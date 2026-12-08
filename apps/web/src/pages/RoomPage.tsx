import { RoomCodeSchema, type RedactedScenario, type RoomSnapshot } from "@alibi/shared";
import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";

import { api, ApiRequestError, type Credentials } from "../api/client";
import { CastList, MyCharacterCard } from "../components/CharacterCard";
import { ClueBoard } from "../components/ClueBoard";
import { ErrorText } from "../components/ErrorText";
import { GenerationStatus } from "../components/GenerationStatus";
import { HostControls } from "../components/HostControls";
import { InviteCode } from "../components/InviteCode";
import { JoinForm } from "../components/JoinForm";
import { PhaseTrack } from "../components/PhaseTrack";
import { RevealPanel } from "../components/RevealPanel";
import { VotePanel } from "../components/VotePanel";
import { useRoomAction, useRoomEvents, useRoomSnapshot } from "../hooks/useRoom";
import { phaseGuides } from "../lib/labels";
import { clearSession, isSessionPersistent, loadSession } from "../lib/session";

const CaseFile = ({ scenario }: { scenario: RedactedScenario }) => (
  <section className="panel">
    <h2 className="panel-title">사건 개요</h2>
    <p>{scenario.intro}</p>
    <div className="victim">
      <p className="eyebrow">피해자</p>
      <strong>{scenario.victim.name}</strong>
      <p className="muted">{scenario.victim.description}</p>
      <p>{scenario.victim.deathDescription}</p>
    </div>
  </section>
);

const LobbyStatus = ({
  code,
  credentials,
  snapshot,
  myCharacterName,
}: {
  code: string;
  credentials: Credentials;
  snapshot: RoomSnapshot;
  myCharacterName?: string;
}) => {
  const remove = useRoomAction(code, credentials, (playerId: string) =>
    api.removePlayer(code, playerId, credentials),
  );
  const openSeats = snapshot.playerCount - snapshot.players.length;
  const confirmRemove = (playerId: string, nickname: string) => {
    if (window.confirm(`${nickname} 님을 방에서 내보낼까요? 이미 배정한 역할은 다시 배정해야 해요.`)) {
      remove.mutate(playerId);
    }
  };

  return (
    <section className="panel">
      <h2 className="panel-title">
        {snapshot.joinedPlayerCount}/{snapshot.playerCount}명 입장
      </h2>
      <ul className="roster">
        {snapshot.players.map((player) => (
          <li key={player.id} className="roster-seat taken">
            <span>
              {player.nickname}
              {player.id === snapshot.me?.id && <span className="muted"> (나)</span>}
            </span>
            {snapshot.isHost && (
              <button
                type="button"
                className="link-button"
                disabled={remove.isPending}
                onClick={() => confirmRemove(player.id, player.nickname)}
              >
                내보내기
              </button>
            )}
          </li>
        ))}
        {Array.from({ length: Math.max(openSeats, 0) }, (_, index) => (
          <li key={`open-${index}`} className="roster-seat">
            <span className="muted">빈 자리</span>
          </li>
        ))}
      </ul>
      <ErrorText error={remove.error} />
      {myCharacterName && (
        <p>
          배정된 역할: <strong>{myCharacterName}</strong>. 게임이 시작되면 대본이 열려요.
        </p>
      )}
    </section>
  );
};

type PhaseContentProps = {
  code: string;
  credentials: Credentials;
  snapshot: RoomSnapshot;
  scenario: RedactedScenario;
};

const PhaseContent = ({ code, credentials, snapshot, scenario }: PhaseContentProps) => {
  const myCharacterId = snapshot.me?.characterId;
  const myCharacter = scenario.characters.find((character) => character.id === myCharacterId);
  const myCard = myCharacter && <MyCharacterCard character={myCharacter} />;
  const cast = (
    <section className="panel">
      <h2 className="panel-title">등장인물</h2>
      <CastList characters={scenario.characters} myCharacterId={myCharacterId} />
    </section>
  );

  switch (snapshot.phase) {
    case "lobby":
      return (
        <>
          <LobbyStatus
            code={code}
            credentials={credentials}
            snapshot={snapshot}
            myCharacterName={myCharacter?.name}
          />
          <CaseFile scenario={scenario} />
          {cast}
        </>
      );
    case "reading":
      return (
        <>
          {myCard}
          <CaseFile scenario={scenario} />
          {cast}
        </>
      );
    case "investigation":
    case "discussion":
      return (
        <>
          <ClueBoard clues={scenario.clues} phase={snapshot.phase} />
          {myCard}
          {cast}
          <CaseFile scenario={scenario} />
        </>
      );
    case "voting":
      return (
        <>
          <VotePanel
            code={code}
            credentials={credentials}
            snapshot={snapshot}
            characters={scenario.characters}
          />
          <ClueBoard clues={scenario.clues} phase={snapshot.phase} />
          {myCard}
        </>
      );
    case "reveal":
      return (
        <>
          <RevealPanel snapshot={snapshot} scenario={scenario} />
          <ClueBoard clues={scenario.clues} phase={snapshot.phase} />
        </>
      );
  }
};

export const RoomPage = () => {
  const { code: rawCode = "" } = useParams();
  const code = rawCode.trim().toUpperCase();
  const [session, setSession] = useState(() => loadSession(code));
  const credentials = useMemo<Credentials>(
    () => ({ hostToken: session.hostToken, playerToken: session.playerToken }),
    [session.hostToken, session.playerToken],
  );
  const codeIsValid = RoomCodeSchema.safeParse(code).success;
  // Phase is unknown until the first snapshot; once revealed, nothing changes anymore.
  const [isRevealed, setIsRevealed] = useState(false);
  const live = useRoomEvents(code, codeIsValid && !isRevealed);
  const room = useRoomSnapshot(code, credentials, { enabled: codeIsValid, live });
  if (room.data?.phase === "reveal" && !isRevealed) {
    setIsRevealed(true);
  }

  if (!codeIsValid) {
    return (
      <main className="page narrow">
        <section className="panel center">
          <h1 className="title">잘못된 방 코드예요</h1>
          <Link className="button" to="/">
            처음으로
          </Link>
        </section>
      </main>
    );
  }

  const snapshot = room.data;
  const sessionIsStale =
    room.error instanceof ApiRequestError && room.error.code === "UNAUTHORIZED";
  const resetSession = () => {
    clearSession(code);
    setSession({});
  };

  return (
    <main className="page">
      <header className="room-header">
        <Link to="/" className="logo small">
          알리바이
        </Link>
        <InviteCode code={code} />
      </header>

      {(session.playerToken || session.hostToken) && !isSessionPersistent() && (
        <p className="notice" role="status">
          이 브라우저는 참가 정보를 저장하지 못해요. 새로 고치거나 탭을 닫으면 자리를 잃으니 이 탭을 유지해 주세요.
        </p>
      )}

      {room.isPending && <p className="muted center">방 정보를 불러오는 중…</p>}

      {room.error && (
        <section className="panel center">
          <ErrorText error={room.error} />
          {sessionIsStale ? (
            <button type="button" className="button" onClick={resetSession}>
              참가 정보 지우고 다시 입장하기
            </button>
          ) : (
            <button type="button" className="button" onClick={() => void room.refetch()}>
              다시 시도
            </button>
          )}
        </section>
      )}

      {snapshot && (
        <>
          <div className="room-title">
            <p className="eyebrow">{snapshot.scenario?.theme ?? snapshot.theme}</p>
            <h1 className="title">{snapshot.scenario?.title ?? "새 사건"}</h1>
          </div>
          <PhaseTrack phase={snapshot.phase} />
          <p className="guide">{phaseGuides[snapshot.phase]}</p>

          {!session.playerToken &&
            (snapshot.phase === "lobby" ? (
              <JoinForm code={code} onJoined={setSession} />
            ) : (
              !snapshot.isHost && (
                <p className="panel muted">이미 시작된 게임이에요. 관전만 할 수 있어요.</p>
              )
            ))}

          {snapshot.generation.status !== "ready" || !snapshot.scenario ? (
            <GenerationStatus code={code} credentials={credentials} snapshot={snapshot} />
          ) : (
            <PhaseContent
              code={code}
              credentials={credentials}
              snapshot={snapshot}
              scenario={snapshot.scenario}
            />
          )}

          {snapshot.isHost && (
            <HostControls code={code} credentials={credentials} snapshot={snapshot} />
          )}
        </>
      )}
    </main>
  );
};
