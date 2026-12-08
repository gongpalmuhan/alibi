import type { RedactedScenario, RoomSnapshot } from "@alibi/shared";

export const RevealPanel = ({
  snapshot,
  scenario,
}: {
  snapshot: RoomSnapshot;
  scenario: RedactedScenario;
}) => {
  const truth = scenario.truth;
  if (!truth) {
    return null;
  }

  const nameOf = (characterId: string): string =>
    scenario.characters.find((character) => character.id === characterId)?.name ??
    characterId;

  const results = [...(snapshot.voteResults ?? [])].sort((a, b) => b.voteCount - a.voteCount);
  const topCount = results[0]?.voteCount ?? 0;
  const accused = results.filter((result) => topCount > 0 && result.voteCount === topCount);
  const caught = accused.length === 1 && accused[0]?.characterId === truth.culpritId;
  const maxVotes = Math.max(topCount, 1);

  return (
    <>
      {/* Staged in CSS: a held beat on "범인은…", an impact frame on the name, then the story. */}
      <section className="panel verdict staged">
        <div className="impact-flash" aria-hidden="true" />
        <p className="eyebrow">범인은…</p>
        <h2 className="title culprit-name">{nameOf(truth.culpritId)}</h2>
        <div className="after-impact">
          <p className={caught ? "outcome win" : "outcome lose"}>
            {caught ? "탐정들이 범인을 잡았어요!" : "범인이 빠져나갔어요."}
          </p>
          <h3 className="section-title">동기</h3>
          <p>{truth.motive}</p>
          <h3 className="section-title">수법</h3>
          <p>{truth.method}</p>
        </div>
      </section>

      {results.length > 0 && (
        <section className="panel after-impact">
          <h2 className="panel-title">투표 결과</h2>
          <ul className="vote-results">
            {results.map((result) => (
              <li
                key={result.characterId}
                className={result.characterId === truth.culpritId ? "culprit" : ""}
              >
                <span>{nameOf(result.characterId)}</span>
                <span className="bar" aria-hidden="true">
                  <span style={{ width: `${(result.voteCount / maxVotes) * 100}%` }} />
                </span>
                <span>{result.voteCount}표</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="panel after-impact">
        <h2 className="panel-title">그날 밤의 타임라인</h2>
        <ol className="timeline">
          {truth.timeline.map((entry, index) => (
            <li key={`${entry.time}-${entry.characterId}-${index}`}>
              <time>{entry.time}</time>
              <div>
                <strong>{nameOf(entry.characterId)}</strong>
                <span className="muted"> · {entry.location}</span>
                <p>{entry.action}</p>
                {entry.witnessedBy.length > 0 && (
                  <p className="muted">목격: {entry.witnessedBy.map(nameOf).join(", ")}</p>
                )}
              </div>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
};
