import type { WorkspaceSnapshot } from "@hound/core/workspace-api";
import { ChevronDown } from "lucide-react-native";
import { useState } from "react";
import {
  Alert,
  Keyboard,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  type TextInputProps,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { WorkspaceError } from "./api";
import { font, useTheme } from "./theme";
import { Button, Panel, Type } from "./ui";

export type RefreshWorkspace = () => Promise<WorkspaceSnapshot | undefined>;
export type Values = Record<string, string>;
type OptionGroup = { label?: string; values: readonly string[] };
export type Field = {
  name: string;
  label: string;
  multiline?: boolean;
  limit?: number;
  choices?: readonly string[];
  placeholder?: string;
  inputMode?: TextInputProps["inputMode"];
  suggestions?: readonly string[];
  dropdown?: { groups: readonly OptionGroup[]; searchPlaceholder?: string };
};
type FormConfirmation = { title: string; field: Field; submitLabel: string };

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
  submitLabel = "Save",
  confirmBeforeSave,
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
  submitLabel?: string;
  confirmBeforeSave?: (values: Values) => FormConfirmation | undefined;
}) {
  const theme = useTheme();
  const [original] = useState(initial);
  const [values, setValues] = useState(original);
  const [expectedRevision, setRevision] = useState(revision);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const [conflict, setConflict] = useState(false);
  const [review, setReview] = useState(false);
  const [openField, setOpenField] = useState<string>();
  const [confirmation, setConfirmation] = useState<FormConfirmation>();
  const changed = changedValues(values, original);

  function dismiss() {
    if (busy) return;
    if (confirmation) {
      setConfirmation(undefined);
      setFailure("");
      return;
    }
    if (!Object.keys(changed).length) return close();
    Alert.alert("Discard this edit?", "Your changes haven’t been saved.", [
      { text: "Keep editing", style: "cancel" },
      { text: "Discard", style: "destructive", onPress: close },
    ]);
  }

  async function submit() {
    const followUp = !conflict && !confirmation && confirmBeforeSave?.(values);
    setOpenField(undefined);
    if (followUp) {
      Keyboard.dismiss();
      setFailure("");
      setConfirmation(followUp);
      return;
    }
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
            {confirmation?.title ?? title}
          </Type>
          <Panel>
            {(confirmation ? [confirmation.field] : fields).map((field) => (
              <View key={field.name} style={styles.field}>
                <Type variant="label">{field.label}</Type>
                {field.dropdown || field.suggestions ? (
                  <FieldPicker
                    field={field}
                    value={values[field.name] ?? ""}
                    open={openField === field.name}
                    disabled={busy}
                    setOpen={(open) =>
                      setOpenField(open ? field.name : undefined)
                    }
                    onChange={(value) =>
                      setValues((current) => ({
                        ...current,
                        [field.name]: value,
                      }))
                    }
                  />
                ) : field.choices ? (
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
                    onFocus={() => setOpenField(undefined)}
                    onChangeText={(value) =>
                      setValues((current) => ({
                        ...current,
                        [field.name]: value,
                      }))
                    }
                    editable={!busy}
                    multiline={field.multiline}
                    inputMode={field.inputMode}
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
            {!confirmation && children}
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
            label={
              conflict
                ? "Load latest workspace"
                : (confirmation?.submitLabel ?? submitLabel)
            }
            busy={busy}
            onPress={() => void submit()}
          />
          <Button secondary label="Cancel" disabled={busy} onPress={dismiss} />
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

function FieldPicker({
  field,
  value,
  open,
  disabled,
  setOpen,
  onChange,
}: {
  field: Field;
  value: string;
  open: boolean;
  disabled: boolean;
  setOpen: (open: boolean) => void;
  onChange: (value: string) => void;
}) {
  const theme = useTheme();
  const [query, setQuery] = useState("");
  const typed = field.suggestions ? value.trim() : query.trim();
  const search = typed.toLowerCase();
  const groups: OptionGroup[] = field.dropdown
    ? [...field.dropdown.groups]
    : [{ values: field.suggestions ?? [] }];
  if (
    field.dropdown &&
    value &&
    !groups.some((group) => group.values.includes(value))
  ) {
    groups.unshift({ values: [value] });
  }
  const addTyped =
    field.suggestions &&
    Boolean(typed) &&
    !field.suggestions.some((option) => option.toLowerCase() === search);
  const matches = groups
    .map(({ label, values }) => ({
      label,
      values: values.filter((option) => option.toLowerCase().includes(search)),
    }))
    .filter((group) => group.values.length);
  const inputStyle = [
    styles.input,
    {
      backgroundColor: theme.canvas,
      color: theme.text,
      borderColor: theme.border,
    },
  ];

  function select(option: string) {
    setOpen(false);
    onChange(option);
    Keyboard.dismiss();
  }

  return (
    <>
      {field.suggestions ? (
        <TextInput
          accessibilityLabel={field.label}
          value={value}
          editable={!disabled}
          autoCorrect={false}
          maxLength={field.limit}
          placeholder={field.placeholder}
          placeholderTextColor={theme.muted}
          style={inputStyle}
          onFocus={() => setOpen(true)}
          onChangeText={(text) => {
            onChange(text);
            setOpen(true);
          }}
        />
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${field.label}, ${value || field.placeholder || "Choose an option"}`}
          accessibilityState={{ expanded: open, disabled }}
          disabled={disabled}
          style={[inputStyle, styles.picker]}
          onPress={() => {
            Keyboard.dismiss();
            setQuery("");
            setOpen(!open);
          }}
        >
          <Type tone={value ? "text" : "muted"} style={styles.pickerLabel}>
            {value || field.placeholder || "Choose an option"}
          </Type>
          <ChevronDown size={16} color={theme.muted} />
        </Pressable>
      )}
      {open && (
        <View style={[styles.pickerOptions, { borderColor: theme.border }]}>
          {field.dropdown?.searchPlaceholder && (
            <TextInput
              accessibilityLabel={field.dropdown.searchPlaceholder}
              value={query}
              onChangeText={setQuery}
              autoCorrect={false}
              placeholder={field.dropdown.searchPlaceholder}
              placeholderTextColor={theme.muted}
              style={inputStyle}
            />
          )}
          <ScrollView
            nestedScrollEnabled
            keyboardShouldPersistTaps="handled"
            style={styles.optionList}
          >
            {matches.map(({ label, values }, index) => (
              <View key={label ?? index}>
                {label && (
                  <Type variant="meta" tone="muted" style={styles.optionGroup}>
                    {label}
                  </Type>
                )}
                {values.map((option) => (
                  <Pressable
                    key={option}
                    accessibilityRole="button"
                    accessibilityState={{ selected: value === option }}
                    disabled={disabled}
                    onPress={() => select(option)}
                    style={({ pressed }) => [
                      styles.pickerOption,
                      {
                        backgroundColor:
                          pressed || option === value
                            ? theme.accentSoft
                            : theme.surface,
                      },
                    ]}
                  >
                    <Type>{option || field.placeholder || "None"}</Type>
                  </Pressable>
                ))}
              </View>
            ))}
            {addTyped && (
              <Pressable
                accessibilityRole="button"
                disabled={disabled}
                onPress={() => select(typed)}
                style={styles.pickerOption}
              >
                <Type tone="accentInk">Add “{typed}”</Type>
              </Pressable>
            )}
            {!matches.length && !addTyped && (
              <Type tone="muted" style={styles.optionGroup}>
                {field.suggestions
                  ? "Type a company name to add it."
                  : "No matching options."}
              </Type>
            )}
          </ScrollView>
        </View>
      )}
    </>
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
  picker: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 8,
    gap: 8,
  },
  pickerLabel: { flex: 1 },
  pickerOptions: { borderWidth: 1, borderRadius: 6, padding: 4, gap: 4 },
  optionList: { maxHeight: 208 },
  optionGroup: { paddingHorizontal: 10, paddingVertical: 8 },
  pickerOption: {
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 4,
  },
  choices: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  choice: {
    paddingHorizontal: 11,
    justifyContent: "center",
    minHeight: 42,
    borderWidth: 1,
    borderRadius: 7,
  },
});
