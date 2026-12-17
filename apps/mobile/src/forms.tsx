import type { WorkspaceSnapshot } from "@hound/core/workspace-api";
import {
  ChevronDown,
  ChevronUp,
  X,
  type LucideIcon,
} from "lucide-react-native";
import { useState } from "react";
import {
  Alert,
  Keyboard,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
  type TextInputProps,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { WorkspaceError } from "./api";
import { OptionReveal, OptionRow } from "./option-reveal";
import { font, useTheme } from "./theme";
import { Button, HoundHeader, IconButton, Panel, Type } from "./ui";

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
  halfWidth?: boolean;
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
  moreFields,
  revision,
  refresh,
  close,
  save,
  headerAction,
  children,
  submitLabel = "Save",
  confirmBeforeSave,
}: {
  title: string;
  initial: Values;
  fields: readonly Field[];
  moreFields?: readonly Field[];
  revision: number;
  refresh?: RefreshWorkspace;
  close: () => void;
  save: (
    values: Values,
    changed: Values,
    expectedRevision: number,
  ) => Promise<unknown>;
  headerAction?: (busy: boolean) => React.ReactNode;
  children?: React.ReactNode;
  submitLabel?: string;
  confirmBeforeSave?: (values: Values) => FormConfirmation | undefined;
}) {
  const theme = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const canPairFields = width >= 340 && fontScale <= 1.2;
  const [original] = useState(initial);
  const [values, setValues] = useState(original);
  const [expectedRevision, setRevision] = useState(revision);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const [conflict, setConflict] = useState(false);
  const [review, setReview] = useState(false);
  const [openField, setOpenField] = useState<string>();
  const [showMore, setShowMore] = useState(false);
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
    Keyboard.dismiss();
    if (followUp) {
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

  function renderField(field: Field) {
    function updateValue(value: string) {
      setValues((current) => ({ ...current, [field.name]: value }));
    }
    return (
      <View
        key={field.name}
        style={[
          styles.field,
          field.halfWidth && canPairFields && styles.halfField,
        ]}
      >
        <Type variant="label">{field.label}</Type>
        {field.dropdown || field.suggestions ? (
          <FieldPicker
            field={field}
            value={values[field.name] ?? ""}
            open={openField === field.name}
            disabled={busy}
            setOpen={(open) => setOpenField(open ? field.name : undefined)}
            onChange={updateValue}
          />
        ) : field.choices ? (
          <ChoiceList
            values={field.choices}
            selected={values[field.name]}
            onChange={updateValue}
          />
        ) : (
          <TextInput
            accessibilityLabel={field.label}
            value={values[field.name] ?? ""}
            onFocus={() => setOpenField(undefined)}
            onChangeText={updateValue}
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
    );
  }

  return (
    <Modal onRequestClose={dismiss} animationType="slide">
      <SafeAreaView style={[styles.fill, { backgroundColor: theme.canvas }]}>
        <HoundHeader />
        <ScrollView
          style={styles.fill}
          keyboardShouldPersistTaps="handled"
          overScrollMode="never"
          contentContainerStyle={styles.sheet}
        >
          <View style={styles.heading}>
            <Type
              variant="title"
              accessibilityRole="header"
              style={styles.headingTitle}
            >
              {confirmation?.title ?? title}
            </Type>
            {!confirmation && headerAction?.(busy)}
          </View>
          <Panel>
            <View style={styles.fieldGrid}>
              {(confirmation ? [confirmation.field] : fields).map(renderField)}
            </View>
            {!confirmation && Boolean(moreFields?.length) && (
              <>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ expanded: showMore, disabled: busy }}
                  disabled={busy}
                  onPress={() => {
                    Keyboard.dismiss();
                    setOpenField(undefined);
                    setShowMore(!showMore);
                  }}
                  style={[styles.moreDetails, { borderColor: theme.divider }]}
                >
                  <Type variant="label" tone="accentInk">
                    More details
                  </Type>
                  <ChevronDown
                    size={17}
                    color={theme.accentInk}
                    style={showMore ? styles.expandedChevron : undefined}
                  />
                </Pressable>
                {showMore && (
                  <View style={styles.fieldGrid}>
                    {moreFields?.map(renderField)}
                  </View>
                )}
              </>
            )}
            {!confirmation && children}
          </Panel>
        </ScrollView>
        <View style={styles.footer}>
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
          <View style={styles.actions}>
            <View style={styles.action}>
              <Button
                secondary
                label="Cancel"
                disabled={busy}
                onPress={dismiss}
              />
            </View>
            <View style={[styles.action, styles.primaryAction]}>
              <Button
                label={
                  conflict
                    ? "Load latest workspace"
                    : (confirmation?.submitLabel ?? submitLabel)
                }
                busy={busy}
                onPress={() => void submit()}
              />
            </View>
          </View>
        </View>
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
  const [listHeight, setListHeight] = useState(208);
  const searchPlaceholder = field.dropdown?.searchPlaceholder;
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
  const triggerStyle = [styles.input, styles.pickerTrigger];

  function select(option: string) {
    setOpen(false);
    onChange(option);
    Keyboard.dismiss();
  }

  return (
    <View
      style={[
        styles.pickerFrame,
        { backgroundColor: theme.surface, borderColor: theme.border },
      ]}
    >
      {field.suggestions ? (
        <TextInput
          accessibilityLabel={field.label}
          value={value}
          editable={!disabled}
          autoCorrect={false}
          maxLength={field.limit}
          placeholder={field.placeholder}
          placeholderTextColor={theme.muted}
          style={[triggerStyle, { color: theme.text }]}
          onFocus={() => setOpen(true)}
          onChangeText={(text) => {
            onChange(text);
            setOpen(true);
          }}
        />
      ) : open && searchPlaceholder ? (
        <View style={styles.searchTrigger}>
          <TextInput
            accessibilityLabel={searchPlaceholder}
            value={query}
            onChangeText={setQuery}
            editable={!disabled}
            autoFocus
            autoCorrect={false}
            placeholder={searchPlaceholder}
            placeholderTextColor={theme.muted}
            style={[triggerStyle, styles.pickerLabel, { color: theme.text }]}
          />
          {value && !query && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Clear ${field.label.toLowerCase()}`}
              disabled={disabled}
              onPress={() => select("")}
              style={styles.pickerIcon}
            >
              <X size={16} color={theme.muted} />
            </Pressable>
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Close ${field.label.toLowerCase()} options`}
            onPress={() => {
              setOpen(false);
              Keyboard.dismiss();
            }}
            style={styles.pickerIcon}
          >
            <ChevronUp size={16} color={theme.muted} />
          </Pressable>
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${field.label}, ${value || field.placeholder || "Choose an option"}`}
          accessibilityState={{ expanded: open, disabled }}
          disabled={disabled}
          style={[triggerStyle, styles.picker]}
          onPress={() => {
            if (!searchPlaceholder) Keyboard.dismiss();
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
      <OptionReveal open={open}>
        <ScrollView
          nestedScrollEnabled
          keyboardShouldPersistTaps="handled"
          overScrollMode="never"
          style={{ height: listHeight }}
          onContentSizeChange={(_, height) =>
            setListHeight(Math.min(height, 208))
          }
        >
          {matches.map(({ label, values }, index) => (
            <View key={label ?? index}>
              {label && (
                <Type variant="meta" tone="muted" style={styles.optionGroup}>
                  {label}
                </Type>
              )}
              {values.map((option) => (
                <OptionRow
                  key={option}
                  label={option || field.placeholder || "None"}
                  selected={value === option}
                  disabled={disabled}
                  onPress={() => select(option)}
                />
              ))}
            </View>
          ))}
          {addTyped && (
            <OptionRow
              label={`Add “${typed}”`}
              disabled={disabled}
              onPress={() => select(typed)}
            />
          )}
          {!matches.length && !addTyped && (
            <Type tone="muted" style={styles.optionGroup}>
              {field.suggestions
                ? "Type a company name to add it."
                : "No matching options."}
            </Type>
          )}
        </ScrollView>
      </OptionReveal>
    </View>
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
  confirmLabel = "Continue",
  icon,
  disabled,
}: {
  label: string;
  run: () => Promise<unknown>;
  confirm?: string;
  confirmLabel?: string;
  icon?: LucideIcon;
  disabled?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function execute() {
    setBusy(true);
    setError("");
    try {
      await run();
    } catch (caught) {
      const message =
        caught instanceof Error
          ? caught.message
          : "Couldn’t finish this action.";
      if (icon) Alert.alert(label, message);
      else setError(message);
    } finally {
      setBusy(false);
    }
  }
  function press() {
    if (confirm) {
      Alert.alert(label, confirm, [
        { text: "Cancel", style: "cancel" },
        {
          text: confirmLabel,
          style: "destructive",
          onPress: () => void execute(),
        },
      ]);
    } else {
      void execute();
    }
  }
  return (
    <>
      {icon ? (
        <IconButton
          icon={icon}
          label={label}
          busy={busy}
          disabled={disabled}
          destructive={Boolean(confirm)}
          onPress={press}
        />
      ) : (
        <Button
          label={label}
          secondary
          busy={busy}
          disabled={disabled}
          onPress={press}
        />
      )}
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
    paddingTop: 4,
    gap: 12,
    width: "100%",
    maxWidth: 680,
    alignSelf: "center",
  },
  heading: { flexDirection: "row", alignItems: "center", gap: 8 },
  headingTitle: { flex: 1 },
  fieldGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    alignItems: "flex-start",
  },
  field: { width: "100%", gap: 4 },
  halfField: { width: "48%", flexGrow: 1 },
  footer: {
    width: "100%",
    maxWidth: 680,
    alignSelf: "center",
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 6,
  },
  actions: { flexDirection: "row", gap: 8 },
  action: { flex: 1 },
  primaryAction: { flex: 2 },
  moreDetails: {
    minHeight: 44,
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  expandedChevron: { transform: [{ rotate: "180deg" }] },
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
  pickerFrame: { borderWidth: 1, borderRadius: 10, overflow: "hidden" },
  pickerTrigger: { borderWidth: 0, minHeight: 44 },
  searchTrigger: { flexDirection: "row", alignItems: "center" },
  pickerIcon: {
    minWidth: 44,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  optionGroup: { paddingHorizontal: 10, paddingVertical: 8 },
  choices: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  choice: {
    paddingHorizontal: 11,
    justifyContent: "center",
    minHeight: 42,
    borderWidth: 1,
    borderRadius: 7,
  },
});
