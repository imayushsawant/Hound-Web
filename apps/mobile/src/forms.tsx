import type { WorkspaceSnapshot } from "@hound/core/workspace-api";
import { useState } from "react";
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { WorkspaceError } from "./api";
import { font, useTheme } from "./theme";
import { Button, Panel, Type } from "./ui";

export type RefreshWorkspace = () => Promise<WorkspaceSnapshot | undefined>;
export type Values = Record<string, string>;
export type Field = {
  name: string;
  label: string;
  multiline?: boolean;
  limit?: number;
  choices?: readonly string[];
  placeholder?: string;
};

export function changedValues(values: Values, original: Values) {
  return Object.fromEntries(
    Object.entries(values).filter(([key, value]) => value !== original[key]),
  );
}

export function calendarDate(value: string, required = false) {
  if (
    (!value && !required) ||
    (/^\d{4}-\d{2}-\d{2}$/.test(value) &&
      !value.startsWith("0000") &&
      Number.isFinite(Date.parse(value)) &&
      new Date(value).toISOString().slice(0, 10) === value)
  )
    return;
  throw new Error("Enter a valid date in YYYY-MM-DD format.");
}

export function RecordForm({
  title,
  initial,
  fields,
  revision,
  refresh,
  close,
  save,
  children,
}: {
  title: string;
  initial: Values;
  fields: readonly Field[];
  revision: number;
  refresh?: RefreshWorkspace;
  close: () => void;
  save: (
    values: Values,
    changed: Values,
    expectedRevision: number,
  ) => Promise<unknown>;
  children?: React.ReactNode;
}) {
  const theme = useTheme();
  const [original] = useState(initial);
  const [values, setValues] = useState(original);
  const [expectedRevision, setRevision] = useState(revision);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const [conflict, setConflict] = useState(false);
  const [review, setReview] = useState(false);
  const changed = changedValues(values, original);

  function dismiss() {
    if (busy) return;
    if (!Object.keys(changed).length) return close();
    Alert.alert("Discard this edit?", "Your changes haven’t been saved.", [
      { text: "Keep editing", style: "cancel" },
      { text: "Discard", style: "destructive", onPress: close },
    ]);
  }

  async function submit() {
    setBusy(true);
    setFailure("");
    try {
      if (conflict && refresh) {
        const latest = await refresh();
        if (!latest)
          throw new Error(
            "Couldn’t reload your workspace. Your draft is still here.",
          );
        setRevision(latest.revision);
        setConflict(false);
        setReview(true);
      } else {
        await save(values, changed, expectedRevision);
        close();
      }
    } catch (error) {
      if (error instanceof WorkspaceError && error.status === 409 && refresh)
        setConflict(true);
      setFailure(
        error instanceof Error ? error.message : "Couldn’t save your changes.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal onRequestClose={dismiss} animationType="slide">
      <SafeAreaView style={[styles.fill, { backgroundColor: theme.canvas }]}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.sheet}
        >
          <Type variant="title" accessibilityRole="header">
            {title}
          </Type>
          <Panel>
            {fields.map((field) => (
              <View key={field.name} style={styles.field}>
                <Type variant="label">{field.label}</Type>
                {field.choices ? (
                  <ChoiceList
                    values={field.choices}
                    selected={values[field.name]}
                    onChange={(value) =>
                      setValues((current) => ({
                        ...current,
                        [field.name]: value,
                      }))
                    }
                  />
                ) : (
                  <TextInput
                    accessibilityLabel={field.label}
                    value={values[field.name] ?? ""}
                    onChangeText={(value) =>
                      setValues((current) => ({
                        ...current,
                        [field.name]: value,
                      }))
                    }
                    editable={!busy}
                    multiline={field.multiline}
                    maxLength={field.limit ?? 200000}
                    placeholder={field.placeholder}
                    placeholderTextColor={theme.muted}
                    style={[
                      styles.input,
                      field.multiline && styles.multiline,
                      {
                        backgroundColor: theme.canvas,
                        color: theme.text,
                        borderColor: theme.border,
                      },
                    ]}
                  />
                )}
              </View>
            ))}
            {children}
          </Panel>
          {failure && (
            <Type tone="negative" accessibilityLiveRegion="polite">
              {failure}
            </Type>
          )}
          {review && (
            <Type tone="muted">
              The workspace was refreshed. Review your draft before saving it.
            </Type>
          )}
          <Button
            label={conflict ? "Load latest workspace" : "Save"}
            busy={busy}
            onPress={() => void submit()}
          />
          <Button secondary label="Cancel" disabled={busy} onPress={dismiss} />
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

export function ChoiceList({
  values,
  selected,
  onChange,
}: {
  values: readonly string[];
  selected?: string;
  onChange: (value: string) => void;
}) {
  const theme = useTheme();
  return (
    <View style={styles.choices}>
      {values.map((value) => (
        <Pressable
          key={value}
          accessibilityRole="button"
          accessibilityState={{ selected: value === selected }}
          onPress={() => onChange(value)}
          style={[
            styles.choice,
            {
              borderColor: theme.border,
              backgroundColor:
                value === selected ? theme.accentSoft : theme.surface,
            },
          ]}
        >
          <Type
            variant="meta"
            tone={value === selected ? "accentInk" : "muted"}
          >
            {value}
          </Type>
        </Pressable>
      ))}
    </View>
  );
}

export function AsyncAction({
  label,
  run,
  confirm,
}: {
  label: string;
  run: () => Promise<unknown>;
  confirm?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function execute() {
    setBusy(true);
    setError("");
    try {
      await run();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Couldn’t finish this action.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Button
        label={label}
        secondary
        busy={busy}
        onPress={() => {
          if (confirm)
            Alert.alert(label, confirm, [
              { text: "Cancel", style: "cancel" },
              { text: "Continue", onPress: () => void execute() },
            ]);
          else void execute();
        }}
      />
      {error && (
        <Type tone="negative" accessibilityLiveRegion="polite">
          {error}
        </Type>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  sheet: {
    padding: 16,
    paddingBottom: 28,
    gap: 14,
    width: "100%",
    maxWidth: 680,
    alignSelf: "center",
  },
  field: { gap: 4 },
  input: {
    borderWidth: 1,
    borderRadius: 6,
    minHeight: 46,
    paddingHorizontal: 12,
    fontFamily: font.body,
    fontSize: 16,
  },
  multiline: { minHeight: 100, paddingTop: 10, textAlignVertical: "top" },
  choices: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  choice: {
    paddingHorizontal: 11,
    justifyContent: "center",
    minHeight: 42,
    borderWidth: 1,
    borderRadius: 7,
  },
});
