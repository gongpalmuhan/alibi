import type { GenerationStep, Phase } from "@alibi/shared";

import { ApiRequestError } from "../api/client";

export const phases: readonly Phase[] = [
  "lobby",
  "reading",
  "investigation",
  "discussion",
  "voting",
  "reveal",
];

export const phaseLabels: Record<Phase, string> = {
  lobby: "대기실",
  reading: "대본 읽기",
  investigation: "조사",
  discussion: "토론",
  voting: "투표",
  reveal: "진실 공개",
};

export const phaseGuides: Record<Phase, string> = {
  lobby: "모두 모이면 진행자가 캐릭터를 배정해요.",
  reading: "내 대본을 혼자 읽어 주세요. 비밀은 다른 사람에게 보여 주지 마세요.",
  investigation: "공개된 단서를 살펴보고, 다른 사람에게 질문해 보세요.",
  discussion: "알게 된 사실을 나누고 서로의 알리바이를 따져 보세요.",
  voting: "범인이라고 생각하는 사람에게 투표하세요. 마감 전까지 바꿀 수 있어요.",
  reveal: "사건의 진실이 밝혀졌어요.",
};

export const nextPhaseOf = (phase: Phase): Phase | undefined =>
  phases[phases.indexOf(phase) + 1];

export const generationStepLabels: Record<NonNullable<GenerationStep>, string> = {
  truth: "사건의 진실을 짜는 중",
  characters: "등장인물을 만드는 중",
  timeline: "타임라인을 맞추는 중",
  scripts: "대본을 쓰는 중",
  clues: "단서를 숨기는 중",
  verification: "모순이 없는지 검토하는 중",
};

const errorMessages: Record<string, string> = {
  NETWORK_ERROR: "서버에 연결할 수 없어요. 잠시 후 다시 시도해 주세요.",
  NOT_FOUND: "방을 찾을 수 없어요. 코드를 다시 확인해 주세요.",
  ROOM_FULL: "방이 가득 찼어요.",
  SCENARIO_NOT_READY: "아직 시나리오가 준비되지 않았어요.",
  SCENARIO_UNAVAILABLE: "이 조건에 맞는 시나리오가 없어요.",
  ASSIGNMENT_INCOMPLETE: "모든 자리가 차고 캐릭터가 배정되어야 해요.",
  ALREADY_ASSIGNED: "이미 캐릭터가 배정됐어요.",
  INVALID_PHASE_TRANSITION: "지금은 할 수 없는 동작이에요. 화면을 새로 고쳐 주세요.",
  VOTING_INCOMPLETE: "아직 투표하지 않은 사람이 있어요.",
  INVALID_VOTE_TARGET: "투표할 수 없는 대상이에요.",
  UNAUTHORIZED: "이 방의 참가 정보가 유효하지 않아요.",
  GENERATION_NOT_FAILED: "생성이 실패한 방에서만 대체 시나리오를 고를 수 있어요.",
  SCENARIO_PLAYER_COUNT_MISMATCH: "인원 수가 맞지 않는 시나리오예요.",
  INVALID_INPUT: "입력을 확인해 주세요. 이미 시작된 방일 수도 있어요.",
};

export const messageFor = (error: unknown): string => {
  if (error instanceof ApiRequestError) {
    return errorMessages[error.code] ?? "문제가 생겼어요. 잠시 후 다시 시도해 주세요.";
  }
  return "문제가 생겼어요. 잠시 후 다시 시도해 주세요.";
};
