"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type SetStateAction,
} from "react";
import type { Store } from "@/lib/domain";
import type { WorkspaceTheme } from "@/lib/workspace-theme";
import { useEmailReminders } from "./email-reminder-settings";
import { Workspace } from "./workspace";

export function WorkspaceAccount({
  initialStore,
  initialRevision,
  initialTheme,
  initialPage,
  firstRunKey,
  account,
  resumesEnabled,
}: {
  initialStore: Store;
  initialRevision: number;
  initialTheme: WorkspaceTheme;
  initialPage: NonNullable<
    React.ComponentProps<typeof Workspace>["initialPage"]
  >;
  firstRunKey?: string;
  account: React.ReactNode;
  resumesEnabled: boolean;
}) {
  const [store, setStore] = useState(initialStore);
  const emailReminders = useEmailReminders();
  const [status, setStatus] = useState<{
    state: "saving" | "saved" | "error" | "conflict";
    message?: string;
  }>({ state: "saved" });
  const latest = useRef(initialStore);
  const saved = useRef(initialStore);
  const revision = useRef(initialRevision);
  const inFlight = useRef<Promise<boolean> | null>(null);
  const conflict = useRef(false);

  const flush = useCallback((): Promise<boolean> => {
    if (conflict.current) return Promise.resolve(false);
    if (inFlight.current) return inFlight.current;
    if (saved.current === latest.current) return Promise.resolve(true);
    inFlight.current = (async () => {
      setStatus({ state: "saving" });
      try {
        while (saved.current !== latest.current) {
          const snapshot = latest.current;
          const response = await fetch("/api/workspace", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              revision: revision.current,
              store: snapshot,
            }),
          });
          const data = await response.json().catch(() => ({}));
          if (!response.ok || typeof data.revision !== "number") {
            conflict.current = response.status === 409;
            setStatus({
              state: conflict.current ? "conflict" : "error",
              message: data.error || "Changes could not be saved.",
            });
            return false;
          }
          revision.current = data.revision;
          saved.current = snapshot;
        }
        setStatus({ state: "saved" });
        return true;
      } catch {
        setStatus({
          state: "error",
          message: "Changes could not be saved. Check your connection.",
        });
        return false;
      } finally {
        inFlight.current = null;
      }
    })();
    return inFlight.current;
  }, []);

  function change(update: SetStateAction<Store>) {
    const next = typeof update === "function" ? update(latest.current) : update;
    if (next === latest.current) return;
    latest.current = next;
    setStore(next);
    void flush();
  }

  useEffect(() => {
    function warn(event: BeforeUnloadEvent) {
      if (latest.current !== saved.current) event.preventDefault();
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  return (
    <>
      <Workspace
        account={account}
        initialTheme={initialTheme}
        initialPage={initialPage}
        emailReminders={emailReminders}
        controlledStore={store}
        onStoreChange={change}
        accountFirstRunKey={firstRunKey}
        cloud={{ resumesEnabled, flush, saved: status.state === "saved" }}
      />
      {status.state !== "saved" && (
        <div
          className="workspace-save-status"
          role={status.state === "saving" ? "status" : "alert"}
        >
          <span>{status.message || "Saving workspace…"}</span>
          {status.state === "error" && (
            <button
              className="button small"
              type="button"
              onClick={() => void flush()}
            >
              Retry
            </button>
          )}
        </div>
      )}
    </>
  );
}
