"use client";

import { useClerk } from "@clerk/nextjs";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type SetStateAction,
} from "react";
import type { Store } from "@/lib/domain";
import type { WorkspaceSnapshot } from "@hound/core/workspace-api";
import type { WorkspaceTheme } from "@/lib/workspace-theme";
import { useEmailReminders } from "./email-reminder-settings";
import { Workspace } from "./workspace";
import { WorkspaceAccountMenu } from "./workspace-account-menu";

export function WorkspaceAccount({
  initialStore,
  initialRevision,
  initialTheme,
  initialPage,
  firstRunKey,
  profile,
  resumesEnabled,
}: {
  initialStore: Store;
  initialRevision: number;
  initialTheme: WorkspaceTheme;
  initialPage: NonNullable<
    React.ComponentProps<typeof Workspace>["initialPage"]
  >;
  firstRunKey?: string;
  profile: { name: string; email?: string; canManageEmailAccess: boolean };
  resumesEnabled: boolean;
}) {
  const [store, setStore] = useState(initialStore);
  const { signOut } = useClerk();
  const emailReminders = useEmailReminders();
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const [status, setStatus] = useState<{
    state: "saving" | "saved" | "error" | "conflict";
    message?: string;
  }>({ state: "saved" });
  const latest = useRef(initialStore);
  const saved = useRef(initialStore);
  const revision = useRef(initialRevision);
  const inFlight = useRef<Promise<boolean> | null>(null);
  const conflict = useRef(false);
  const leaving = useRef(false);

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
            } satisfies WorkspaceSnapshot),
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
      if (!leaving.current && latest.current !== saved.current)
        event.preventDefault();
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  async function logOut() {
    setLoggingOut(true);
    setLogoutError("");
    try {
      if (
        !(await flush()) &&
        !window.confirm(
          "Some workspace changes could not be saved. Log out anyway?",
        )
      )
        return;
      leaving.current = true;
      await signOut({ redirectUrl: "/" });
    } catch {
      leaving.current = false;
      setLogoutError("Could not log out. Please try again.");
    } finally {
      setLoggingOut(false);
    }
  }

  const displayName = store.settings.name.trim() || profile.name;
  return (
    <>
      <Workspace
        account={{
          name: displayName,
          email: profile.email,
          menu: (
            <WorkspaceAccountMenu
              displayName={displayName}
              showEmailAccess={profile.canManageEmailAccess}
            />
          ),
          settings: (
            <section className="content-card settings-card">
              <div className="account-settings-row">
                <h2>Account</h2>
                <button
                  className="button"
                  type="button"
                  disabled={loggingOut}
                  onClick={() => void logOut()}
                >
                  {loggingOut ? "Logging out…" : "Log out"}
                </button>
              </div>
              {logoutError && (
                <p className="email-error" role="alert">
                  {logoutError}
                </p>
              )}
            </section>
          ),
        }}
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
