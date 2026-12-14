import {
  boardDescriptionLimit,
  formatDate,
  safeUrl,
  type Board,
  type Company,
  type Store,
} from "@hound/core/domain";
import {
  defaultBoardReminderHour,
  isReminderHour,
} from "@hound/core/email-reminders";
import {
  boardCalendarMonth,
  boardCheckDue,
  boardCheckedOn,
  boardNextCheck,
  changeBoardFrequency,
  initializeBoardTracking,
  markBoardChecked,
} from "@hound/core/job-board-schedule";
import { randomUUID } from "expo-crypto";
import { useState } from "react";
import { Linking, Pressable, StyleSheet, View } from "react-native";
import { WorkspaceError } from "./api";
import { AsyncAction, RecordForm, type RefreshWorkspace } from "./forms";
import { NotesPanel } from "./notes";
import { useTheme } from "./theme";
import { Button, Message, Panel, Type } from "./ui";
import type { SaveChange } from "./workspace";

type Props = {
  store: Store;
  revision: number;
  refresh?: RefreshWorkspace;
  saveChange: SaveChange;
};

export function Companies({
  store,
  revision,
  refresh,
  saveChange,
  open,
}: Props & { open: (id: string) => void }) {
  const [selected, setSelected] = useState<string>();
  const [editing, setEditing] = useState(false);
  const company = store.companies.find(({ name }) => selected === name);
  const name = company?.name;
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
      <Type variant="title" accessibilityRole="header">
        {company ? company.name : "Companies"}
      </Type>
      {company ? (
        <>
          <Button
            secondary
            label="All companies"
            onPress={() => setSelected(undefined)}
          />
          <Panel>
            <Type variant="heading">Company overview</Type>
            {company.overview ? (
              <Type>{company.overview}</Type>
            ) : (
              <Type tone="muted">No company overview yet.</Type>
            )}
            {company.domain && safeUrl(company.domain) ? (
              <AsyncAction
                label="Open company website"
                run={() => Linking.openURL(safeUrl(company.domain))}
              />
            ) : null}
            <Button
              secondary
              label="Edit company"
              onPress={() => setEditing(true)}
            />
          </Panel>
          <NotesPanel
            label="Company notes"
            value={company.notes}
            revision={revision}
            refresh={refresh}
            save={(notes, expected) => update({ notes }, expected)}
          />
          <Panel>
            <Type variant="heading">Applications at {company.name}</Type>
            {store.applications
              .filter(
                (item) => !item.deletedAt && item.company === company.name,
              )
              .map((item) => (
                <Button
                  key={item.id}
                  secondary
                  label={item.role}
                  onPress={() => open(item.id)}
                />
              ))}
          </Panel>
          {editing && (
            <RecordForm
              title="Edit company"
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
                if (values.domain.trim() && !safeUrl(values.domain.trim()))
                  throw new Error("Enter a valid company website.");
                await update(
                  {
                    ...changed,
                    ...(changed.name !== undefined && { name: nextName }),
                    ...(changed.domain !== undefined && {
                      domain: values.domain.trim(),
                    }),
                  },
                  expected,
                );
                setSelected(nextName);
              }}
            />
          )}
        </>
      ) : store.companies.length ? (
        store.companies.map((item) => (
          <Panel key={item.name}>
            <Button
              label={item.name}
              secondary
              onPress={() => setSelected(item.name)}
            />
            {item.domain ? <Type tone="muted">{item.domain}</Type> : null}
          </Panel>
        ))
      ) : (
        <Message title="No companies yet">
          <Type tone="muted">Companies appear when you add applications.</Type>
        </Message>
      )}
    </>
  );
}

export function JobBoards({
  store,
  today,
  revision,
  refresh,
  saveChange,
}: Props & { today: string }) {
  const [editing, setEditing] = useState<string>();
  const [selected, setSelected] = useState<string>();
  const board = store.boards.find(({ id }) => id === selected);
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
        {board?.name ?? "Job boards"}
      </Type>
      {board ? (
        <>
          <Button
            secondary
            label="All job boards"
            onPress={() => setSelected(undefined)}
          />
          <Panel>
            <Type variant="heading">Check-in schedule</Type>
            <Type tone="muted">
              Last checked {board.checked ? formatDate(board.checked) : "—"} ·
              Next check {formatDate(boardNextCheck(board, today))}
            </Type>
            <BoardCalendar key={board.id} board={board} today={today} />
            {boardCheckedOn(board, today) ? (
              <Type tone="positive">Checked today</Type>
            ) : (
              <AsyncAction
                label="Mark checked today"
                run={() =>
                  update(board.id, (item) => markBoardChecked(item, today))
                }
              />
            )}
          </Panel>
          <Panel>
            {board.description ? <Type>{board.description}</Type> : null}
            {board.url && safeUrl(board.url) ? (
              <AsyncAction
                label="Open job board"
                run={() => Linking.openURL(safeUrl(board.url))}
              />
            ) : null}
            <Button
              secondary
              label="Edit job board"
              onPress={() => setEditing(board.id)}
            />
            <AsyncAction
              label="Remove job board"
              confirm="This removes the board and its check-in history."
              run={async () => {
                await saveChange(
                  (latest) => ({
                    ...latest,
                    boards: latest.boards.filter(({ id }) => id !== board.id),
                  }),
                  revision,
                );
                setSelected(undefined);
              }}
            />
          </Panel>
        </>
      ) : (
        <>
          <Button label="Add job board" onPress={() => setEditing("new")} />
          {store.boards.length ? (
            store.boards.map((item) => (
              <Panel key={item.id}>
                <Button
                  secondary
                  label={item.name}
                  onPress={() => setSelected(item.id)}
                />
                <Type tone={boardCheckDue(item, today) ? "accentInk" : "muted"}>
                  {boardCheckDue(item, today)
                    ? "Check-in due"
                    : "Next check " + formatDate(boardNextCheck(item, today))}
                </Type>
              </Panel>
            ))
          ) : (
            <Message title="No job boards yet">
              <Type tone="muted">
                Add a job board to schedule its check-ins.
              </Type>
            </Message>
          )}
        </>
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
  const month = new Date(today.slice(0, 7) + "-01");
  month.setUTCMonth(month.getUTCMonth() + offset);
  const { leadingDays, days } = boardCalendarMonth(
    initializeBoardTracking(board, today),
    month.toISOString().slice(0, 10),
  );
  return (
    <>
      <View style={styles.calendarHeading}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Previous month"
          hitSlop={10}
          onPress={() => setOffset(offset - 1)}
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
          onPress={() => setOffset(offset + 1)}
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
          const past = Boolean(status) && status !== "checked" && date < today;
          return (
            <View
              key={date}
              accessible
              accessibilityLabel={[
                date,
                status === "checked"
                  ? "Checked"
                  : past
                    ? "Missed"
                    : status
                      ? "Scheduled"
                      : "",
              ]
                .filter(Boolean)
                .join(", ")}
              style={styles.date}
            >
              <Type
                variant="label"
                style={[
                  styles.day,
                  {
                    backgroundColor:
                      status === "checked"
                        ? theme.positiveSoft
                        : past
                          ? theme.negativeSoft
                          : status
                            ? theme.accentSoft
                            : theme.surface,
                  },
                  date === today && {
                    borderWidth: 1,
                    borderColor: theme.accentInk,
                  },
                ]}
                tone={
                  status === "checked"
                    ? "positive"
                    : past
                      ? "negative"
                      : status
                        ? "accentInk"
                        : "muted"
                }
              >
                {Number(date.slice(-2))}
              </Type>
            </View>
          );
        })}
      </View>
      <Type variant="meta" tone="muted">
        Blue scheduled · Green checked · Red missed
      </Type>
    </>
  );
}

const styles = StyleSheet.create({
  calendarHeading: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 9,
  },
  calendar: { flexDirection: "row", flexWrap: "wrap" },
  date: { width: "14.285%", padding: 2, alignItems: "center" },
  day: {
    borderRadius: 5,
    textAlign: "center",
    width: "100%",
    minHeight: 29,
    textAlignVertical: "center",
  },
});
