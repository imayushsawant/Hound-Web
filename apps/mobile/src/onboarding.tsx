import { useEffect, useState } from "react";
import {
  AccessibilityInfo,
  Keyboard,
  LayoutAnimation,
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
import { Button, Mark, Panel, Type } from "./ui";

export function Onboarding({
  submit,
  exit,
  exitError,
  onDemo,
  preview = false,
}: {
  submit: (preferences: OnboardingPreferences) => Promise<void>;
  exit: () => void;
  exitError?: boolean;
  onDemo?: () => void;
  preview?: boolean;
}) {
  const theme = useTheme();
  const [input, setInput] = useState("");
  const [reduceMotion, setReduceMotion] = useState(true);
  const [roles, setRoles] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const search = input.trim().toLowerCase();
  const country = COUNTRIES.find((name) => name.toLowerCase() === search);
  const searching = Boolean(search && !country);
  const suggestions = searching
    ? COUNTRIES.filter((name) => name.toLowerCase().includes(search))
        .sort(
          (a, b) =>
            Number(b.toLowerCase().startsWith(search)) -
            Number(a.toLowerCase().startsWith(search)),
        )
        .slice(0, 4)
    : [];

  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled().then(
      (enabled) => {
        if (active) setReduceMotion(enabled);
      },
      () => {},
    );
    const subscription = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setReduceMotion,
    );
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  function changeCountry(text: string) {
    if (text === input) return;
    if (!reduceMotion) {
      LayoutAnimation.configureNext(
        LayoutAnimation.create(220, "easeInEaseOut", "opacity"),
      );
    }
    setInput(text);
  }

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
      <View style={styles.wordmark}>
        <Mark size={28} />
        <Type variant="heading" tone="accentInk" style={styles.brand}>
          Hound
        </Type>
      </View>
      <View>
        <Type variant="title" accessibilityRole="header">
          Set up your workspace
        </Type>
        <Type tone="muted">
          {preview
            ? "Onboarding preview. Your entries are discarded when you close it."
            : "Your preferences follow your account across devices."}
        </Type>
      </View>
      <View
        style={[
          styles.countryField,
          { backgroundColor: theme.surface, borderColor: theme.border },
        ]}
      >
        <TextInput
          accessibilityLabel="Your country"
          value={input}
          editable={!busy}
          placeholder="Your country"
          placeholderTextColor={theme.muted}
          autoComplete="off"
          autoCorrect={false}
          onChangeText={changeCountry}
          style={[styles.input, { color: theme.text }]}
        />
        {suggestions.map((name) => (
          <Pressable
            key={name}
            accessibilityRole="button"
            disabled={busy}
            style={({ pressed }) => [
              styles.option,
              {
                borderColor: theme.divider,
                backgroundColor: pressed ? theme.accentSoft : theme.surface,
              },
            ]}
            onPress={() => {
              changeCountry(name);
              Keyboard.dismiss();
            }}
          >
            <Type>{name}</Type>
          </Pressable>
        ))}
        {searching && !suggestions.length && (
          <Type
            tone="muted"
            accessibilityLiveRegion="polite"
            style={[
              styles.option,
              styles.empty,
              { borderColor: theme.divider },
            ]}
          >
            No matching countries.
          </Type>
        )}
      </View>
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
      {onDemo && (
        <Button
          secondary
          label="Explore sample workspace"
          disabled={busy}
          onPress={onDemo}
        />
      )}
      <Button
        secondary
        label={preview ? "Close preview" : "Sign out"}
        disabled={busy}
        onPress={exit}
      />
      {exitError && <Type tone="negative">Couldn’t sign out. Try again.</Type>}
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
  wordmark: { flexDirection: "row", alignItems: "center", gap: 8 },
  brand: { fontFamily: font.display, fontSize: 21, lineHeight: 28 },
  countryField: { borderWidth: 1, borderRadius: 10, overflow: "hidden" },
  input: {
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontFamily: font.body,
    fontSize: 16,
  },
  option: {
    minHeight: 44,
    justifyContent: "center",
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  empty: { textAlignVertical: "center" },
  choices: { flexDirection: "row", gap: 6, flexWrap: "wrap" },
  choice: {
    minHeight: 42,
    paddingHorizontal: 10,
    justifyContent: "center",
    borderWidth: 1,
    borderRadius: 7,
  },
});
