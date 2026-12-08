import { useState } from "react";

type CopyState = "idle" | "copied" | "failed";

const copyLabels: Record<CopyState, string> = {
  idle: "초대 링크 복사",
  copied: "링크 복사됨",
  failed: "복사 못 함 · 코드를 알려 주세요",
};

export const InviteCode = ({ code }: { code: string }) => {
  const [copyState, setCopyState] = useState<CopyState>("idle");
  const inviteUrl = `${window.location.origin}/room/${code}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopyState("copied");
    } catch {
      // Clipboard access can be blocked (insecure origin, permissions); the code stays readable.
      setCopyState("failed");
    }
    window.setTimeout(() => setCopyState("idle"), 2500);
  };

  return (
    <button type="button" className="invite" onClick={copy} title={inviteUrl}>
      <span className="muted">방 코드</span>
      <strong className="code">{code}</strong>
      <span className={copyState === "failed" ? "error" : "muted"} aria-live="polite">
        {copyLabels[copyState]}
      </span>
    </button>
  );
};
