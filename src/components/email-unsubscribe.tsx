"use client";

import { useActionState } from "react";

export function UnsubscribeForm({
  token,
  action,
}: {
  token: string;
  action: (state: string, data: FormData) => Promise<string>;
}) {
  const [error, submit, pending] = useActionState(action, "");
  return (
    <form action={submit}>
      <input type="hidden" name="token" value={token} />
      <button className="button primary" type="submit" disabled={pending}>
        {pending ? "Unsubscribing…" : "Unsubscribe"}
      </button>
      {error && (
        <p role="alert" className="email-error">
          {error}
        </p>
      )}
    </form>
  );
}
