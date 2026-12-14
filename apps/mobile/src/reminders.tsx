import {
  isTimeZone,
  reminderCategories,
  type EmailPreferences,
  type EmailPreferencesInput,
} from "@hound/core/email-reminders";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { AppState, StyleSheet, Switch, TextInput, View } from "react-native";
import { houndRequest, WorkspaceError, type GetToken } from "./api";
import { font, useTheme } from "./theme";
import { Button, Panel, Type } from "./ui";

type ReminderData = { preferences: EmailPreferences; email: string | null };

export function useReminderSettings(getToken?: GetToken) {
  const [data, setData] = useState<ReminderData>();
  const [loadError, setLoadError] = useState("");
  const sequence = useRef(0);
  const connected = Boolean(getToken);

  async function load() {
    if (!getToken) return;
    const request = ++sequence.current;
    try {
      const next: ReminderData = await (
        await houndRequest(getToken, "/api/email-reminders")
      ).json();
      if (request === sequence.current) {
        setData(next);
        setLoadError("");
      }
      return next;
    } catch (error) {
      if (request === sequence.current)
        setLoadError(
          error instanceof Error
            ? error.message
            : "Couldn’t load email settings.",
        );
    }
  }

  const loadInForeground = useEffectEvent(() => {
    void load();
  });
  useEffect(() => {
    if (!connected) return;
    loadInForeground();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") loadInForeground();
    });
    return () => {
      sequence.current++;
      subscription.remove();
    };
  }, [connected]);

  async function save(values: EmailPreferencesInput) {
    if (!getToken) return;
    sequence.current++;
    const result: { preferences: EmailPreferences; requestCreated?: boolean } =
      await (
        await houndRequest(getToken, "/api/email-reminders", "PUT", values)
      ).json();
    sequence.current++;
    setLoadError("");
    setData(
      (current) => current && { ...current, preferences: result.preferences },
    );
    return result.requestCreated;
  }

  return { data, loadError, load, save };
}

export function ReminderSettings({
  settings,
}: {
  settings: ReturnType<typeof useReminderSettings>;
}) {
  const theme = useTheme();
  const [draft, setDraft] = useState<EmailPreferencesInput>();
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");
  const data = settings.data;
  const values =
    draft ??
    (data && {
      interviews: data.preferences.interviews,
      boards: data.preferences.boards,
      timeZone:
        data.preferences.timeZone ??
        Intl.DateTimeFormat().resolvedOptions().timeZone,
      revision: data.preferences.revision,
    });

  async function save(requestAgain: boolean) {
    if (!values) return;
    setError("");
    setFeedback("");
    const timezone = values.timeZone?.trim() || null;
    if (
      (timezone || values.boards || values.interviews) &&
      !isTimeZone(timezone)
    ) {
      setError("Enter a valid time zone, for example Asia/Kolkata.");
      return;
    }
    setBusy(true);
    try {
      const requested = await settings.save({
        ...values,
        timeZone: timezone,
        requestAgain,
      });
      setDraft(undefined);
      setFeedback(
        requested ? "Email access requested." : "Reminder settings saved.",
      );
    } catch (caught) {
      if (caught instanceof WorkspaceError && caught.status === 409) {
        const latest = await settings.load();
        if (latest)
          setDraft({ ...values, revision: latest.preferences.revision });
      }
      setError(
        caught instanceof Error
          ? caught.message
          : "Couldn’t save reminder settings.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel>
      <Type variant="heading">Email reminders</Type>
      {settings.loadError && (
        <>
          <Type tone="negative">{settings.loadError}</Type>
          <Button
            secondary
            label="Reload email settings"
            onPress={() => void settings.load()}
          />
        </>
      )}
      {data && values ? (
        <>
          <Type tone="muted">
            {data.email
              ? "Send to " + data.email
              : "Verify your primary email in your Hound account."}
          </Type>
          <Type tone="muted">
            {data.preferences.requestedAt
              ? "Awaiting approval"
              : data.preferences.access === "revoked"
                ? "Access revoked"
                : data.preferences.access === "approved"
                  ? "Approved"
                  : "Approval required"}
          </Type>
          {(["interviews", "boards"] as const).map((category) => (
            <View key={category} style={styles.row}>
              <Type variant="label">{reminderCategories[category]}</Type>
              <Switch
                accessibilityLabel={reminderCategories[category]}
                value={values[category]}
                disabled={busy || (!data.email && !values[category])}
                onValueChange={(enabled) =>
                  setDraft({ ...values, [category]: enabled })
                }
              />
            </View>
          ))}
          <Type variant="label">Time zone</Type>
          <TextInput
            accessibilityLabel="Time zone"
            editable={!busy}
            value={values.timeZone ?? ""}
            placeholder="Asia/Kolkata"
            placeholderTextColor={theme.muted}
            autoCapitalize="none"
            autoCorrect={false}
            style={[
              styles.input,
              {
                borderColor: theme.border,
                color: theme.text,
                backgroundColor: theme.canvas,
              },
            ]}
            onChangeText={(timeZone) => setDraft({ ...values, timeZone })}
          />
          <Button
            label="Save email preferences"
            busy={busy}
            disabled={!draft}
            onPress={() => void save(false)}
          />
          {data.email &&
            data.preferences.access === "revoked" &&
            !data.preferences.requestedAt && (
              <Button
                secondary
                label="Request access again"
                disabled={busy}
                onPress={() => void save(true)}
              />
            )}
        </>
      ) : (
        !settings.loadError && <Type tone="muted">Loading email settings…</Type>
      )}
      {feedback && (
        <Type tone="positive" accessibilityLiveRegion="polite">
          {feedback}
        </Type>
      )}
      {error && (
        <Type tone="negative" accessibilityLiveRegion="polite">
          {error}
        </Type>
      )}
    </Panel>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  input: {
    minHeight: 46,
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 12,
    fontFamily: font.body,
    fontSize: 16,
  },
});
