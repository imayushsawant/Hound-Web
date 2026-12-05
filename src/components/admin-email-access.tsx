"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { EmailPreferences } from "@/lib/email-reminders";
import { workspacePath } from "@/lib/routes";

type Account = {
  id: string;
  name: string;
  email: string | null;
  available: boolean;
  preferences: EmailPreferences;
};

type AccountPage = { accounts: Account[]; total: number; pageSize: number };

const endpoint = "/api/admin/email-access";

export function AdminEmailAccess() {
  const [version, setVersion] = useState(0);
  const refresh = () => setVersion((current) => current + 1);
  return (
    <div className="email-admin-content">
      <Link href={workspacePath} className="email-back-link">
        Back to workspace
      </Link>
      <header className="email-admin-heading">
        <h1>Email access</h1>
        <span className="email-status">Beta</span>
      </header>
      <AccountList pending version={version} onSave={refresh} />
      <AccountList version={version} onSave={refresh} />
    </div>
  );
}

function AccountList({
  pending = false,
  version,
  onSave,
}: {
  pending?: boolean;
  version: number;
  onSave: () => void;
}) {
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [offset, setOffset] = useState(0);
  const [page, setPage] = useState<AccountPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ offset: String(offset) });
    if (pending) params.set("view", "pending");
    else if (query) params.set("q", query);
    setLoading(true);
    setError("");
    fetch(endpoint + "?" + params, { signal: controller.signal })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error);
        if (controller.signal.aborted) return;
        if (offset && !result.accounts.length) {
          setOffset(Math.max(0, offset - result.pageSize));
          return;
        }
        setPage(result);
        setLoading(false);
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        setError(
          error instanceof Error ? error.message : "Could not load accounts.",
        );
        setLoading(false);
      });
    return () => controller.abort();
  }, [pending, query, offset, version, retry]);

  return (
    <section className="email-admin-panel">
      <header>
        <h2>{pending ? "Pending requests" : "Accounts"}</h2>
        {pending && page && (
          <span
            className="email-count"
            aria-label={page.total + " pending requests"}
          >
            {page.total}
          </span>
        )}
      </header>
      {!pending && (
        <form
          className="email-admin-search"
          role="search"
          onSubmit={(event) => {
            event.preventDefault();
            setOffset(0);
            setQuery(search.trim());
          }}
        >
          <label>
            Search accounts
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Name or email"
              maxLength={200}
            />
          </label>
          <button className="button primary" type="submit">
            Search
          </button>
        </form>
      )}
      {error && (
        <div className="email-settings-feedback" role="alert">
          <p className="email-error">{error}</p>
          <button
            className="button"
            type="button"
            onClick={() => setRetry((value) => value + 1)}
          >
            Retry
          </button>
        </div>
      )}
      {loading && (
        <p className="muted" role="status">
          Loading accounts…
        </p>
      )}
      {!loading && !error && page?.accounts.length === 0 && (
        <p className="muted">
          {pending ? "No pending requests." : "No accounts match your search."}
        </p>
      )}
      {!loading && !error && Boolean(page?.accounts.length) && (
        <ul className="email-account-list">
          {page?.accounts.map((account) => (
            <AccountRow
              key={account.id}
              account={account}
              pending={pending}
              onSave={onSave}
            />
          ))}
        </ul>
      )}
      {!loading &&
        !error &&
        page &&
        (offset > 0 || offset + page.pageSize < page.total) && (
          <nav
            className="email-pagination"
            aria-label={pending ? "Request pages" : "Account pages"}
          >
            <button
              className="button"
              type="button"
              disabled={offset === 0}
              onClick={() => setOffset(Math.max(0, offset - page.pageSize))}
            >
              Previous
            </button>
            <span>
              {offset + 1}–{Math.min(offset + page.pageSize, page.total)} of{" "}
              {page.total}
            </span>
            <button
              className="button"
              type="button"
              disabled={offset + page.pageSize >= page.total}
              onClick={() => setOffset(offset + page.pageSize)}
            >
              Next
            </button>
          </nav>
        )}
    </section>
  );
}

function AccountRow({
  account,
  pending,
  onSave,
}: {
  account: Account;
  pending: boolean;
  onSave: () => void;
}) {
  const [optimistic, setOptimistic] = useState<boolean | null>(null);
  const [error, setError] = useState("");
  const { preferences } = account;
  const checked = optimistic ?? preferences.access === "approved";
  const name = account.name || account.email || account.id;
  const categories = [
    preferences.interviews && "Interviews",
    preferences.boards && "Job boards",
  ]
    .filter(Boolean)
    .join(", ");

  async function update(approved: boolean) {
    setOptimistic(approved);
    setError("");
    try {
      const response = await fetch(endpoint, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: account.id, approved }),
      });
      if (!response.ok) throw new Error((await response.json()).error);
      onSave();
    } catch (error) {
      setOptimistic(null);
      setError(
        error instanceof Error ? error.message : "Could not save access.",
      );
    }
  }

  return (
    <li className="email-account-row">
      <div>
        <strong>{name}</strong>
        <p>{account.email || "No verified primary email"}</p>
      </div>
      <div className="email-account-details">
        <span>{categories || "No subscriptions"}</span>
        {preferences.requestedAt && (
          <time dateTime={preferences.requestedAt}>
            {new Date(preferences.requestedAt).toLocaleDateString(undefined, {
              dateStyle: "medium",
            })}
          </time>
        )}
      </div>
      <label className="email-account-toggle">
        <input
          type="checkbox"
          checked={checked}
          disabled={optimistic !== null || !account.available}
          aria-label={"Email access for " + name}
          onChange={(event) => void update(event.target.checked)}
        />
        Email access
      </label>
      {error && (
        <p className="email-error" role="alert">
          {error}
        </p>
      )}
      {!account.available && pending && (
        <p className="muted">This account is no longer available in Clerk.</p>
      )}
    </li>
  );
}
