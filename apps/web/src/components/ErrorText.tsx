import { messageFor } from "../lib/labels";

export const ErrorText = ({ error }: { error: unknown }) =>
  error ? (
    <p className="error" role="alert">
      {messageFor(error)}
    </p>
  ) : null;
