import type { RoomSnapshot } from "@alibi/shared";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { api, type Credentials } from "../api/client";
import { useRoomAction } from "../hooks/useRoom";
import { generationStepLabels } from "../lib/labels";
import { ErrorText } from "./ErrorText";

type GenerationStatusProps = {
  code: string;
  credentials: Credentials;
  snapshot: RoomSnapshot;
};

const FallbackPicker = ({ code, credentials, snapshot }: GenerationStatusProps) => {
  const [scenarioId, setScenarioId] = useState<string>();
  const scenarios = useQuery({
    queryKey: ["scenarios", snapshot.playerCount],
    queryFn: () => api.listScenarios(snapshot.playerCount),
  });
  const select = useRoomAction(code, credentials, (id: string) =>
    api.selectFallbackScenario(code, id, credentials),
  );

  return (
    <div className="fallback">
      <h3 className="section-title">준비된 시나리오로 진행하기</h3>
      <ErrorText error={scenarios.error} />
      <select
        value={scenarioId ?? ""}
        onChange={(event) => setScenarioId(event.target.value || undefined)}
      >
        <option value="">시나리오 선택</option>
        {scenarios.data?.map((scenario) => (
          <option key={scenario.id} value={scenario.id}>
            {scenario.title}
          </option>
        ))}
      </select>
      <ErrorText error={select.error} />
      <button
        type="button"
        className="button primary"
        disabled={!scenarioId || select.isPending}
        onClick={() => scenarioId && select.mutate(scenarioId)}
      >
        이 시나리오로 진행
      </button>
    </div>
  );
};

export const GenerationStatus = (props: GenerationStatusProps) => {
  const { generation, isHost } = props.snapshot;

  if (generation.status === "failed") {
    return (
      <section className="panel">
        <h2 className="panel-title">시나리오를 만들지 못했어요</h2>
        {isHost ? (
          <FallbackPicker {...props} />
        ) : (
          <p className="muted">진행자가 다른 시나리오를 고를 때까지 기다려 주세요.</p>
        )}
      </section>
    );
  }

  return (
    <section className="panel center" aria-live="polite">
      <div className="spinner" aria-hidden="true" />
      <h2 className="panel-title">사건을 꾸미는 중이에요</h2>
      <p className="muted">
        {generation.step ? generationStepLabels[generation.step] : "대기열에서 차례를 기다리는 중"}
      </p>
    </section>
  );
};
