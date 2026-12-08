import type { RedactedCharacter } from "@alibi/shared";

export const MyCharacterCard = ({ character }: { character: RedactedCharacter }) => (
  <article className="panel dossier">
    <p className="eyebrow">당신의 역할 · 다른 사람에게 보여 주지 마세요</p>
    <h2 className="title">{character.name}</h2>
    <p className="muted">{character.occupation}</p>
    <p>{character.publicProfile}</p>

    {character.privateScript ? (
      <>
        <h3 className="section-title">대본</h3>
        <p className="script">{character.privateScript}</p>
      </>
    ) : (
      <p className="muted">게임이 시작되면 대본이 열려요.</p>
    )}

    {character.secret && (
      <details className="secret">
        <summary>비밀 보기</summary>
        <p>{character.secret}</p>
      </details>
    )}

    {character.objectives && (
      <>
        <h3 className="section-title">목표</h3>
        <ul className="objectives">
          {character.objectives.map((objective) => (
            <li key={objective}>{objective}</li>
          ))}
        </ul>
      </>
    )}
  </article>
);

export const CastList = ({
  characters,
  myCharacterId,
}: {
  characters: RedactedCharacter[];
  myCharacterId: string | null | undefined;
}) => (
  <ul className="cast">
    {characters.map((character) => (
      <li key={character.id} className={character.id === myCharacterId ? "mine" : ""}>
        <strong>
          {character.name}
          {character.id === myCharacterId && <span className="badge">나</span>}
        </strong>
        <span className="muted">{character.occupation}</span>
        <span>{character.publicProfile}</span>
      </li>
    ))}
  </ul>
);
