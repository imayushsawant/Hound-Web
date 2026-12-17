"use client";

import { useActionState } from "react";

type DeletionStatus = { requested?: true; error?: string };

export function DeletionForm({
  action,
}: {
  action: (state: DeletionStatus, data: FormData) => Promise<DeletionStatus>;
}) {
  const [status, submit, pending] = useActionState(action, {});
  if (status.requested) {
    return (
      <p role="status">
        Deletion requested. Hound will remove your account and workspace during
        scheduled cleanup.
      </p>
    );
  }
  return (
    <form action={submit}>
      <label htmlFor="confirmation">Type DELETE to confirm</label>
      <input
        id="confirmation"
        name="confirmation"
        autoComplete="off"
        required
        maxLength={6}
        disabled={pending}
      />
      <button type="submit" className="button" disabled={pending}>
        {pending ? "Sending request…" : "Request account deletion"}
      </button>
      {status.error && <p role="alert">{status.error}</p>}
    </form>
  );
}
