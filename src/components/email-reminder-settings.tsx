"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import {
  defaultBoardReminderHour,
  isTimeZone,
  reminderCategories,
  type EmailPreferences,
  type EmailPreferencesInput,
} from "@/lib/email-reminders";

const endpoint = "/api/email-reminders";
class EmailPreferencesChanged extends Error {}

export function useEmailReminders() {
  const [data, setData] = useState<{
    preferences: EmailPreferences;
    email: string | null;
  } | null>(null);
  const [loadError, setLoadError] = useState("");
  const sequence = useRef(0);

  const refresh = useCallback(async () => {
    const request = ++sequence.current;
    try {
      const response = await fetch(endpoint, { cache: "no-store" });
      if (!response.ok) throw new Error();
      const next = await response.json();
      if (request === sequence.current) {
        setData(next);
        setLoadError("");
      }
    } catch {
      if (request === sequence.current)
        setLoadError("Email settings could not be loaded.");
    }
  }, []);

  useEffect(() => {
    void refresh();
    window.addEventListener("focus", refresh);
    return () => {
      sequence.current += 1;
      window.removeEventListener("focus", refresh);
    };
  }, [refresh]);

  async function save(input: EmailPreferencesInput) {
    sequence.current += 1;
    const response = await fetch(endpoint, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    const result = await response.json();
    if (response.status === 409) {
      await refresh();
      throw new EmailPreferencesChanged(result.error);
    }
    if (!response.ok)
      throw new Error(result.error || "Email settings could not be saved.");
    sequence.current += 1;
    setLoadError("");
    setData(
      (previous) =>
        previous && { ...previous, preferences: result.preferences },
    );
    return Boolean(result.requestCreated);
  }

  return { data, loadError, refresh, save };
}

export type EmailReminders = ReturnType<typeof useEmailReminders>;

export function EmailReminderSettings({
  reminders,
  onRequestSent,
  onSaved,
}: {
  reminders: EmailReminders;
  onRequestSent: () => void;
  onSaved: () => void;
}) {
  return (
    <section className="content-card settings-card email-settings-card">
      <h2 id="email-reminders-heading" tabIndex={-1}>
        Email reminders
      </h2>
      {reminders.loadError && (
        <div className="email-settings-feedback" role="alert">
          <p>{reminders.loadError}</p>
          <button
            type="button"
            className="button"
            onClick={() => void reminders.refresh()}
          >
            Retry
          </button>
        </div>
      )}
      {reminders.data ? (
        <PreferencesForm
          preferences={reminders.data.preferences}
          email={reminders.data.email}
          save={reminders.save}
          onRequestSent={onRequestSent}
          onSaved={onSaved}
        />
      ) : (
        !reminders.loadError && (
          <p role="status" className="muted">
            Loading email settings…
          </p>
        )
      )}
    </section>
  );
}

const categoryDescriptions = {
  interviews: "Get an email at 9 AM the day before an interview.",
  boards: "Get an email when your saved job boards are due for a check.",
};

function PreferencesForm({
  preferences,
  email,
  save,
  onRequestSent,
  onSaved,
}: {
  preferences: EmailPreferences;
  email: string | null;
  save: EmailReminders["save"];
  onRequestSent: () => void;
  onSaved: () => void;
}) {
  const formId = useId();
  const [suggestedZone, setSuggestedZone] = useState("");
  const [draft, setDraft] = useState<EmailPreferencesInput | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setSuggestedZone(Intl.DateTimeFormat().resolvedOptions().timeZone);
  }, []);

  const savedValues = {
    interviews: preferences.interviews,
    boards: preferences.boards,
    timeZone: preferences.timeZone ?? suggestedZone,
    revision: preferences.revision,
  };
  const values = draft ?? savedValues;
  const changed =
    values.interviews !== savedValues.interviews ||
    values.boards !== savedValues.boards ||
    values.timeZone?.trim() !== savedValues.timeZone.trim();
  const wantsEmails = values.interviews || values.boards;
  const status = preferences.requestedAt
    ? "Awaiting approval"
    : preferences.access === "revoked"
      ? "Access revoked"
      : preferences.access === "approved"
        ? "Approved"
        : "Approval required";
  const zones = useState(() => Intl.supportedValuesOf("timeZone"))[0];

  async function submit(requestAgain = false) {
    setError("");
    const timeZone = values.timeZone?.trim() || null;
    if ((wantsEmails || timeZone) && !isTimeZone(timeZone)) {
      setError("Choose a valid time zone from the list.");
      return;
    }
    setSaving(true);
    try {
      const requested = await save({ ...values, timeZone, requestAgain });
      setDraft(null);
      if (requested) onRequestSent();
      else onSaved();
    } catch (error) {
      if (error instanceof EmailPreferencesChanged) setDraft(null);
      setError(
        error instanceof Error
          ? error.message
          : "Email settings could not be saved.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (changed && !saving) void submit();
      }}
    >
      <div className="email-settings-summary">
        {email ? (
          <p className="muted">
            Send to <strong>{email}</strong>
          </p>
        ) : (
          <p className="muted">
            Verify your primary email in your account before subscribing.
          </p>
        )}
        <span
          className="email-status"
          data-access={preferences.access}
          role="status"
        >
          {status}
        </span>
      </div>
      {(["interviews", "boards"] as const).map((category) => (
        <label className="settings-row email-option" key={category}>
          <span>
            <strong>{reminderCategories[category]}</strong>
            <span className="muted">{categoryDescriptions[category]}</span>
          </span>
          <input
            type="checkbox"
            checked={values[category]}
            disabled={saving || (!email && !values[category])}
            onChange={(event) =>
              setDraft({ ...values, [category]: event.target.checked })
            }
          />
        </label>
      ))}
      <div className="email-time-zone-row">
        <label className="email-time-zone">
          Time zone
          <input
            list={formId}
            value={values.timeZone ?? ""}
            onChange={(event) =>
              setDraft({ ...values, timeZone: event.target.value })
            }
            placeholder="Choose a time zone"
            autoComplete="off"
            disabled={saving}
          />
          <datalist id={formId}>
            <option value="UTC" />
            {suggestedZone &&
              !zones.includes(suggestedZone) &&
              suggestedZone !== "UTC" && <option value={suggestedZone} />}
            {zones.map((zone) => (
              <option key={zone} value={zone} />
            ))}
          </datalist>
        </label>
        {(changed || saving) && (
          <button
            className="button primary"
            type="submit"
            disabled={saving}
            aria-label={
              saving ? "Saving email preferences" : "Save email preferences"
            }
          >
            {saving ? (
              "Saving…"
            ) : (
              <>
                <span className="email-save-full">Save email preferences</span>
                <span className="email-save-short">Save</span>
              </>
            )}
          </button>
        )}
      </div>
      {error && (
        <p className="email-error" role="alert">
          {error}
        </p>
      )}
      {preferences.access === "revoked" && wantsEmails && email && (
        <button
          className="button email-request-again"
          type="button"
          disabled={saving}
          onClick={() => void submit(true)}
        >
          Request access again
        </button>
      )}
    </form>
  );
}

export function ReminderHourSelect({
  hour = defaultBoardReminderHour,
  label,
  onChange,
}: {
  hour?: number;
  label?: string;
  onChange?: (hour: number) => void;
}) {
  return (
    <select
      name="reminderHour"
      aria-label={label}
      value={onChange ? hour : undefined}
      defaultValue={onChange ? undefined : hour}
      onChange={onChange && ((event) => onChange(Number(event.target.value)))}
    >
      {Array.from({ length: 24 }, (_, index) => (
        <option key={index} value={index}>
          {index % 12 || 12} {index < 12 ? "AM" : "PM"}
        </option>
      ))}
    </select>
  );
}
