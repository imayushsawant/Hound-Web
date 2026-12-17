import {
  active,
  boardDescriptionLimit,
  companyDeletionPrompt,
  deleteCompany,
  formatDate,
  nextAction,
  safeUrl,
  type Board,
  type Company,
  type Store,
} from "@hound/core/domain";
import { companyWebsite } from "@hound/core/company-logo";
import {
  defaultBoardReminderHour,
  isReminderHour,
} from "@hound/core/email-reminders";
import {
  boardCalendarMonth,
  boardCheckedOn,
  boardNextCheck,
  changeBoardFrequency,
  initializeBoardTracking,
  markBoardChecked,
} from "@hound/core/job-board-schedule";
import { randomUUID } from "expo-crypto";
import {
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  ExternalLink,
  Pencil,
  Search,
  Trash2,
} from "lucide-react-native";
import { useEffect, useState } from "react";
import {
  BackHandler,
  Linking,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { WorkspaceError, type GetToken } from "./api";
import {
  ApplicationActions,
  matchesApplicationFilter,
} from "./application-editor";
import { CompanyLogo } from "./company-logo";
import {
  AsyncAction,
  ChoiceList,
  RecordForm,
  type RefreshWorkspace,
} from "./forms";
import { NotesPanel } from "./notes";
import { useTheme } from "./theme";
import { Button, IconButton, Message, Panel, StageBadge, Type } from "./ui";
import type { SaveChange } from "./workspace";

type Props = {
  store: Store;
  revision: number;
  refresh?: RefreshWorkspace;
  saveChange: SaveChange;
};

const companyFilters = [
  "Active",
  "All applications",
  "Follow-ups",
  "Archived",
] as const;
export type CompanyFilter = (typeof companyFilters)[number];

export function Companies({
  store,
  revision,
  refresh,
  saveChange,
  open,
  selected,
  onSelect,
  filter,
  onFilter,
  getToken,
}: Props & {
  open: (id: string) => void;
  selected?: string;
  onSelect: (name: string | undefined) => void;
  filter: CompanyFilter;
  onFilter: (filter: CompanyFilter) => void;
  getToken?: GetToken;
}) {
  const theme = useTheme();
  const [editing, setEditing] = useState(false);
  const [query, setQuery] = useState("");
  const company = store.companies.find(({ name }) => selected === name);
  const name = company?.name;
  useEffect(() => {
    if (!name) return;
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      onSelect(undefined);
      return true;
    });
    return () => back.remove();
  }, [name, onSelect]);
  const website = companyWebsite(company?.domain ?? "");
  const applications = store.applications.filter((item) => !item.deletedAt);
  const companyApplications = applications.filter(
    (item) =>
      item.company === name &&
      matchesApplicationFilter(
        item,
        filter,
        store.settings.followUpDays,
        nextAction,
      ),
  );
  const companies = store.companies.filter((item) =>
    item.name.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const update = (patch: Partial<Company>, expected: number) =>
    saveChange((latest) => {
      const current = latest.companies.find((item) => item.name === name);
      if (!current)
        throw new WorkspaceError("This company is no longer available.", 404);
      const updated = { ...current, ...patch };
      if (
        latest.companies.some(
          (item) =>
            item.name !== name &&
            item.name.trim().toLowerCase() === updated.name.toLowerCase(),
        )
      )
        throw new Error("A company with that name already exists.");
      return {
        ...latest,
        companies: latest.companies.map((item) =>
          item.name === name ? updated : item,
        ),
        applications:
          updated.name === name
            ? latest.applications
            : latest.applications.map((item) =>
                item.company === name
                  ? { ...item, company: updated.name }
                  : item,
              ),
      };
    }, expected);
  return (
    <>
      {company ? (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="All companies"
            style={companyStyles.back}
            onPress={() => onSelect(undefined)}
          >
            <ChevronLeft size={18} color={theme.accentInk} />
            <Type tone="accentInk" variant="label">
              All companies
            </Type>
          </Pressable>
          <Panel compact>
            <View style={companyStyles.identity}>
              <CompanyLogo
                name={company.name}
                domain={company.domain}
                getToken={getToken}
              />
              <View style={companyStyles.identityText}>
                <Type variant="heading" accessibilityRole="header">
                  {company.name}
                </Type>
                {website && (
                  <Type tone="muted" variant="meta" numberOfLines={1}>
                    {companyUrlLabel(website)}
                  </Type>
                )}
              </View>
              {website && (
                <AsyncAction
                  icon={ExternalLink}
                  label="Open company website"
                  run={() => Linking.openURL(website)}
                />
              )}
              <IconButton
                icon={Pencil}
                label="Edit company"
                onPress={() => setEditing(true)}
              />
            </View>
            {company.overview ? (
              <Type tone="muted">{company.overview}</Type>
            ) : null}
          </Panel>
          <Panel compact>
            <Type variant="heading" accessibilityRole="header">
              Applications
            </Type>
            <ChoiceList
              values={companyFilters}
              selected={filter}
              onChange={(value) => onFilter(value as CompanyFilter)}
            />
            {companyApplications.length ? (
              companyApplications.map((item) => (
                <View
                  key={item.id}
                  style={[
                    companyStyles.applicationRow,
                    { borderColor: theme.divider },
                  ]}
                >
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${item.role}, ${item.stage}`}
                    style={companyStyles.applicationLink}
                    onPress={() => open(item.id)}
                  >
                    <Type variant="label">{item.role}</Type>
                    <StageBadge stage={item.stage} />
                  </Pressable>
                  <ApplicationActions
                    application={item}
                    store={store}
                    revision={revision}
                    refresh={refresh}
                    saveChange={saveChange}
                  />
                </View>
              ))
            ) : (
              <Type tone="muted">No applications in this view.</Type>
            )}
          </Panel>
          <NotesPanel
            label="Company notes"
            value={company.notes}
            revision={revision}
            refresh={refresh}
            save={(notes, expected) => update({ notes }, expected)}
          />
          {editing && (
            <RecordForm
              title="Edit company"
              headerAction={(busy) => (
                <AsyncAction
                  icon={Trash2}
                  label="Delete company"
                  confirm={companyDeletionPrompt(store, company.name)}
                  confirmLabel="Delete company"
                  disabled={busy}
                  run={async () => {
                    try {
                      await saveChange(
                        (latest) => deleteCompany(latest, company.name),
                        revision,
                      );
                      setEditing(false);
                      onSelect(undefined);
                    } catch (error) {
                      if (error instanceof WorkspaceError && error.status === 409) {
                        await refresh?.();
                      }
                      throw error;
                    }
                  }}
                />
              )}
              initial={{
                name: company.name,
                domain: company.domain,
                overview: company.overview,
              }}
              fields={[
                { name: "name", label: "Company" },
                { name: "domain", label: "Website" },
                { name: "overview", label: "Overview", multiline: true },
              ]}
              revision={revision}
              refresh={refresh}
              close={() => setEditing(false)}
              save={async (values, changed, expected) => {
                const nextName = values.name.trim();
                if (!nextName) throw new Error("Enter a company name.");
                const nextWebsite = companyWebsite(values.domain);
                if (values.domain.trim() && !nextWebsite)
                  throw new Error("Enter a valid company website.");
                await update(
                  {
                    ...changed,
                    ...(changed.name !== undefined && { name: nextName }),
                    ...(changed.domain !== undefined && {
                      domain: nextWebsite,
                    }),
                  },
                  expected,
                );
                onSelect(nextName);
              }}
            />
          )}
        </>
      ) : (
        <>
          <Type variant="title" accessibilityRole="header">
            Companies
          </Type>
          {store.companies.length > 1 && (
            <View
              style={[
                companyStyles.search,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              <Search size={17} color={theme.muted} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                autoCorrect={false}
                placeholder="Find a company…"
                placeholderTextColor={theme.muted}
                accessibilityLabel="Find a company"
                style={[companyStyles.searchInput, { color: theme.text }]}
              />
            </View>
          )}
          {companies.map((item) => {
            const records = applications.filter(
              (application) => application.company === item.name,
            );
            const activeCount = records.filter(active).length;
            return (
              <Pressable
                key={item.name}
                accessibilityRole="button"
                accessibilityLabel={`${item.name}, ${records.length} applications, ${activeCount} active`}
                onPress={() => {
                  onFilter("Active");
                  onSelect(item.name);
                }}
                style={({ pressed }) => [
                  companyStyles.directoryRow,
                  {
                    borderColor: theme.border,
                    backgroundColor: pressed ? theme.raised : theme.surface,
                  },
                ]}
              >
                <CompanyLogo
                  name={item.name}
                  domain={item.domain}
                  getToken={getToken}
                />
                <Type
                  variant="heading"
                  numberOfLines={1}
                  style={companyStyles.identityText}
                >
                  {item.name}
                </Type>
                <View style={companyStyles.counts}>
                  <View style={companyStyles.count}>
                    <Type variant="label">{records.length}</Type>
                    <Type variant="meta" tone="muted">
                      Applications
                    </Type>
                  </View>
                  <View style={companyStyles.count}>
                    <Type variant="label" tone="accentInk">
                      {activeCount}
                    </Type>
                    <Type variant="meta" tone="muted">
                      Active
                    </Type>
                  </View>
                </View>
              </Pressable>
            );
          })}
          {!companies.length && (
            <Message
              title={
                store.companies.length
                  ? "No matching companies"
                  : "No companies yet"
              }
            >
              <Type tone="muted">
                {store.companies.length
                  ? "Try a different name."
                  : "Companies appear when you add applications."}
              </Type>
            </Message>
          )}
        </>
      )}
    </>
  );
}

function companyUrlLabel(website: string) {
  const url = new URL(website);
  return url.host + (url.pathname === "/" ? "" : url.pathname);
}

const companyStyles = StyleSheet.create({
  back: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    minHeight: 44,
    gap: 4,
  },
  identity: { flexDirection: "row", alignItems: "center", gap: 8 },
  identityText: { flex: 1, minWidth: 0 },
  search: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    gap: 8,
  },
  searchInput: { flex: 1, minHeight: 44 },
  directoryRow: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 68,
    padding: 10,
    gap: 9,
    borderRadius: 12,
    borderWidth: 1,
  },
  counts: { flexDirection: "row", alignItems: "center", gap: 12 },
  count: { alignItems: "center" },
  applicationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 5,
  },
  applicationLink: {
    flex: 1,
    minWidth: 0,
    minHeight: 44,
    justifyContent: "center",
    gap: 4,
  },
});

export function JobBoards({
  store,
  today,
  revision,
  refresh,
  saveChange,
  getToken,
}: Props & { today: string; getToken?: GetToken }) {
  const theme = useTheme();
  const [editing, setEditing] = useState<string>();
  const [selected, setSelected] = useState<string>();
  const editedBoard = store.boards.find(({ id }) => id === editing);
  const update = (
    id: string,
    edit: (current: Board) => Board,
    expected = revision,
  ) =>
    saveChange((latest) => {
      if (!latest.boards.some((item) => item.id === id))
        throw new WorkspaceError("This job board is no longer available.", 404);
      return {
        ...latest,
        boards: latest.boards.map((item) =>
          item.id === id ? edit(item) : item,
        ),
      };
    }, expected);

  return (
    <>
      <Type variant="title" accessibilityRole="header">
        Job boards
      </Type>
      <Button label="Add job board" onPress={() => setEditing("new")} />
      {store.boards.map((board) => {
        const expanded = selected === board.id;
        const Chevron = expanded ? ChevronUp : ChevronDown;
        const lastChecked = board.checked
          ? formatDate(board.checked)
          : "Not yet";
        const nextCheck = boardNextCheck(board, today);
        const website = companyWebsite(board.url);

        return (
          <Panel key={board.id} compact>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded }}
              onPress={() =>
                setSelected((current) =>
                  current === board.id ? undefined : board.id,
                )
              }
              style={({ pressed }) => [
                styles.boardSummary,
                { opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <CompanyLogo
                name={board.name}
                domain={board.url}
                getToken={getToken}
              />
              <View style={styles.boardIdentity}>
                <Type variant="heading">{board.name}</Type>
                <View style={styles.boardDates}>
                  <View>
                    <Type variant="meta" tone="muted">
                      Last checked
                    </Type>
                    <Type variant="meta">{lastChecked}</Type>
                  </View>
                  <View>
                    <Type variant="meta" tone="muted">
                      Next check-in
                    </Type>
                    <Type
                      variant="meta"
                      tone={nextCheck === today ? "accentInk" : "text"}
                    >
                      {formatDate(nextCheck)}
                    </Type>
                  </View>
                </View>
              </View>
              <Chevron size={16} color={theme.muted} />
            </Pressable>
            {expanded && (
              <View
                style={[styles.boardSchedule, { borderColor: theme.divider }]}
              >
                <View style={styles.boardTools}>
                  <Type variant="label" style={styles.boardIdentity}>
                    Check-in schedule
                  </Type>
                  <IconButton
                    icon={Pencil}
                    label="Edit job board"
                    onPress={() => setEditing(board.id)}
                  />
                </View>
                <BoardCalendar board={board} today={today} />
                {board.description ? (
                  <Type tone="muted">{board.description}</Type>
                ) : null}
                <View style={styles.boardTools}>
                  <View style={styles.boardIdentity}>
                    {boardCheckedOn(board, today) ? (
                      <Type tone="positive">Checked today</Type>
                    ) : (
                      <AsyncAction
                        label="Mark checked today"
                        run={() =>
                          update(board.id, (item) =>
                            markBoardChecked(item, today),
                          )
                        }
                      />
                    )}
                  </View>
                  {website ? (
                    <AsyncAction
                      icon={ExternalLink}
                      label="Open job board"
                      run={() => Linking.openURL(website)}
                    />
                  ) : null}
                  <AsyncAction
                    icon={Trash2}
                    label="Remove job board"
                    confirm="This removes the board and its check-in history."
                    run={() =>
                      saveChange(
                        (latest) => ({
                          ...latest,
                          boards: latest.boards.filter(
                            ({ id }) => id !== board.id,
                          ),
                        }),
                        revision,
                      )
                    }
                  />
                </View>
              </View>
            )}
          </Panel>
        );
      })}
      {!store.boards.length && (
        <Message title="No job boards yet">
          <Type tone="muted">Add a job board to schedule its check-ins.</Type>
        </Message>
      )}
      {editing && (editedBoard || editing === "new") && (
        <RecordForm
          title={editedBoard ? "Edit job board" : "Add job board"}
          initial={{
            name: editedBoard?.name ?? "",
            url: editedBoard?.url ?? "",
            description: editedBoard?.description ?? "",
            frequency: String(editedBoard?.frequency ?? 7),
            reminderHour: String(
              editedBoard?.reminderHour ?? defaultBoardReminderHour,
            ),
          }}
          fields={[
            { name: "name", label: "Name" },
            { name: "url", label: "Website" },
            {
              name: "description",
              label: "Description",
              multiline: true,
              limit: boardDescriptionLimit,
            },
            { name: "frequency", label: "Check every (days)" },
            { name: "reminderHour", label: "Email reminder hour (0–23)" },
          ]}
          revision={revision}
          refresh={refresh}
          close={() => setEditing(undefined)}
          save={async (values, changed, expected) => {
            const name = values.name.trim();
            const url = values.url.trim();
            const frequency = Number(values.frequency);
            const reminderHour = Number(values.reminderHour);
            if (!name) throw new Error("Enter a job board name.");
            if (url && !safeUrl(url)) throw new Error("Enter a valid website.");
            if (
              !/^\d+$/.test(values.frequency) ||
              !Number.isSafeInteger(frequency) ||
              frequency < 1 ||
              frequency > 36500
            )
              throw new Error(
                "Enter a check-in interval from 1 to 36,500 days.",
              );
            if (
              !/^\d+$/.test(values.reminderHour) ||
              !isReminderHour(reminderHour)
            )
              throw new Error("Enter a reminder hour from 0 to 23.");
            if (editedBoard) {
              await update(
                editedBoard.id,
                (item) => ({
                  ...(changed.frequency !== undefined
                    ? changeBoardFrequency(item, frequency, today)
                    : item),
                  ...(changed.name !== undefined && { name }),
                  ...(changed.url !== undefined && { url }),
                  ...(changed.description !== undefined && {
                    description: values.description,
                  }),
                  ...(changed.reminderHour !== undefined && { reminderHour }),
                }),
                expected,
              );
            } else {
              const entry = initializeBoardTracking(
                {
                  id: randomUUID(),
                  name,
                  url,
                  description: values.description,
                  frequency,
                  checked: "",
                  reminderHour,
                },
                today,
              );
              await saveChange(
                (latest) => ({ ...latest, boards: [...latest.boards, entry] }),
                expected,
              );
              setSelected(entry.id);
            }
          }}
        />
      )}
    </>
  );
}

function BoardCalendar({ board, today }: { board: Board; today: string }) {
  const theme = useTheme();
  const [offset, setOffset] = useState(0);
  const target = new Date(today.slice(0, 7) + "-01");
  target.setUTCMonth(target.getUTCMonth() + offset);
  const { month, leadingDays, days } = boardCalendarMonth(
    board,
    today,
    target.toISOString().slice(0, 10),
  );
  const states = {
    checked: { label: "Checked", fill: theme.positiveSoft, tone: "positive" },
    missed: { label: "Missed", fill: theme.negativeSoft, tone: "negative" },
    upcoming: { label: "Scheduled", fill: theme.accentSoft, tone: "accentInk" },
  } as const;
  return (
    <>
      <View style={styles.calendarHeading}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Previous month"
          hitSlop={10}
          onPress={() => setOffset((current) => current - 1)}
        >
          <Type tone="accentInk">‹</Type>
        </Pressable>
        <Type variant="heading">
          {month.toLocaleDateString(undefined, {
            month: "long",
            year: "numeric",
            timeZone: "UTC",
          })}
        </Type>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Next month"
          hitSlop={10}
          onPress={() => setOffset((current) => current + 1)}
        >
          <Type tone="accentInk">›</Type>
        </Pressable>
      </View>
      <View style={styles.calendar}>
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((label) => (
          <View key={label} style={styles.date}>
            <Type variant="meta" tone="muted">
              {label}
            </Type>
          </View>
        ))}
        {Array.from({ length: leadingDays }, (_, index) => (
          <View key={index} style={styles.date} />
        ))}
        {days.map(({ date, status }) => {
          const state = status ? states[status] : undefined;
          return (
            <View
              key={date}
              accessible
              accessibilityLabel={state ? `${date}, ${state.label}` : date}
              style={styles.date}
            >
              <Type
                variant="label"
                style={[
                  styles.day,
                  { backgroundColor: state?.fill ?? theme.surface },
                  date === today && {
                    borderWidth: 1,
                    borderColor: theme.accentInk,
                  },
                ]}
                tone={state?.tone ?? "muted"}
              >
                {Number(date.slice(-2))}
              </Type>
            </View>
          );
        })}
      </View>
      <View style={styles.calendarLegend}>
        {[states.upcoming, states.checked, states.missed].map(
          ({ label, tone }) => (
            <View key={label} style={styles.legendItem}>
              <View
                style={[styles.legendDot, { backgroundColor: theme[tone] }]}
              />
              <Type variant="meta" tone="muted">
                {label}
              </Type>
            </View>
          ),
        )}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  boardSummary: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 3,
  },
  boardIdentity: { flex: 1, minWidth: 0, gap: 4 },
  boardDates: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: 18,
    rowGap: 3,
  },
  boardSchedule: { borderTopWidth: 1, marginTop: 4, gap: 7 },
  boardTools: { flexDirection: "row", alignItems: "center", gap: 2 },
  calendarHeading: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 9,
  },
  calendar: { flexDirection: "row", flexWrap: "wrap" },
  calendarLegend: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 5 },
  legendDot: { width: 7, height: 7, borderRadius: 4 },
  date: { width: "14.285%", padding: 2, alignItems: "center" },
  day: {
    borderRadius: 5,
    textAlign: "center",
    width: "100%",
    minHeight: 29,
    textAlignVertical: "center",
  },
});
