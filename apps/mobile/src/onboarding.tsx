import { useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { COUNTRIES } from "@hound/core/countries";
import {
  roleFamilies,
  type OnboardingPreferences,
} from "@hound/core/onboarding";
import { WorkspaceError } from "./api";
import { font, useTheme } from "./theme";
import { Button, Panel, Type } from "./ui";

export function Onboarding({
  submit,
  exit,
  exitError,
  onDemo,
  privacy,
}: {
  submit: (preferences: OnboardingPreferences) => Promise<void>;
  exit: () => void;
  exitError: boolean;
  onDemo: () => void;
  privacy: React.ReactNode;
}) {
  const theme = useTheme();
  const [input, setInput] = useState("");
  const [country, setCountry] = useState("");
  const [roles, setRoles] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const search = input.trim().toLowerCase();
  const suggestions = country
    ? []
    : COUNTRIES.filter((name) => name.toLowerCase().includes(search)).slice(
        0,
        6,
      );

  async function complete() {
    if (!country || busy) return;
    setBusy(true);
    setError("");
    try {
      await submit({ country, roles });
    } catch (caught) {
      setError(
        caught instanceof WorkspaceError &&
          (caught.status === 404 || caught.status === 405)
          ? "Workspace setup is temporarily unavailable. Try again later."
          : caught instanceof Error
            ? caught.message
            : "Couldn’t set up your workspace. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.content}
    >
      <View>
        <Type variant="title" accessibilityRole="header">
          Set up your workspace
        </Type>
        <Type tone="muted">
          Your preferences follow your account across devices.
        </Type>
      </View>
      <Panel>
        <Type variant="label">Preferred country</Type>
        <TextInput
          accessibilityLabel="Preferred country"
          value={input}
          editable={!busy}
          placeholder="Search countries"
          placeholderTextColor={theme.muted}
          autoComplete="country"
          onChangeText={(text) => {
            setInput(text);
            setCountry(
              COUNTRIES.find(
                (name) => name.toLowerCase() === text.trim().toLowerCase(),
              ) ?? "",
            );
          }}
          style={[
            styles.input,
            {
              color: theme.text,
              backgroundColor: theme.canvas,
              borderColor: theme.border,
            },
          ]}
        />
        {suggestions.map((name) => (
          <Pressable
            key={name}
            accessibilityRole="button"
            disabled={busy}
            style={styles.option}
            onPress={() => {
              setCountry(name);
              setInput(name);
            }}
          >
            <Type>{name}</Type>
          </Pressable>
        ))}
        {!country && !suggestions.length && (
          <Type tone="muted">No matching countries.</Type>
        )}
      </Panel>
      <Panel>
        <Type variant="label">What kind of work are you looking for?</Type>
        <Type tone="muted">Optional</Type>
        <View style={styles.choices}>
          {roleFamilies.map(({ value, label }) => {
            const checked = roles.includes(value);
            return (
              <Pressable
                key={value}
                accessibilityRole="checkbox"
                accessibilityState={{ checked, disabled: busy }}
                disabled={busy}
                onPress={() =>
                  setRoles((current) =>
                    checked
                      ? current.filter((role) => role !== value)
                      : [...current, value],
                  )
                }
                style={[
                  styles.choice,
                  {
                    backgroundColor: checked ? theme.accentSoft : theme.surface,
                    borderColor: theme.border,
                  },
                ]}
              >
                <Type variant="meta" tone={checked ? "accentInk" : "text"}>
                  {label}
                </Type>
              </Pressable>
            );
          })}
        </View>
      </Panel>
      {error && (
        <Type tone="negative" accessibilityLiveRegion="polite">
          {error}
        </Type>
      )}
      <Button
        label="Open workspace"
        disabled={!country}
        busy={busy}
        onPress={() => void complete()}
      />
      <Button
        secondary
        label="Explore sample workspace"
        disabled={busy}
        onPress={onDemo}
      />
      <Button secondary label="Sign out" disabled={busy} onPress={exit} />
      {exitError && <Type tone="negative">Couldn’t sign out. Try again.</Type>}
      {privacy}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: 14,
    padding: 20,
    width: "100%",
    maxWidth: 480,
    alignSelf: "center",
  },
  input: {
    minHeight: 46,
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 12,
    fontFamily: font.body,
    fontSize: 16,
  },
  option: { minHeight: 44, justifyContent: "center", paddingHorizontal: 8 },
  choices: { flexDirection: "row", gap: 6, flexWrap: "wrap" },
  choice: {
    minHeight: 42,
    paddingHorizontal: 10,
    justifyContent: "center",
    borderWidth: 1,
    borderRadius: 7,
  },
});
