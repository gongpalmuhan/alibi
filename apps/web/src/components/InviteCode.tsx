import { useState } from "react";

export const InviteCode = ({ code }: { code: string }) => {
  const [copied, setCopied] = useState(false);
  const inviteUrl = `${window.location.origin}/room/${code}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <button type="button" className="invite" onClick={copy} title={inviteUrl}>
      <span className="muted">방 코드</span>
      <strong className="code">{code}</strong>
      <span className="muted">{copied ? "링크 복사됨" : "초대 링크 복사"}</span>
    </button>
  );
};
