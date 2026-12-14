import {
  archivedStages,
  day,
  formatDate,
  stages,
  type Application,
  type Round,
  type Stage,
  type Store,
} from "@hound/core/domain";
import { exportApplicationNotes, exportRoundNotes } from "@hound/core/notes";
import {
  EMPLOYMENT_TYPES,
  locationGroups,
  SOURCE_GROUPS,
  WORK_MODES,
} from "@hound/core/application-options";
import { randomUUID } from "expo-crypto";
import { Download, Pencil, Plus, Trash2 } from "lucide-react-native";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { WorkspaceError } from "./api";
import {
  AsyncAction,
  calendarDate,
  RecordForm,
  type Field,
  type RefreshWorkspace,
} from "./forms";
import { NotesPanel } from "./notes";
import { shareFile } from "./share-file";
import { useTheme } from "./theme";
import { IconButton, Panel, Type } from "./ui";
import type { SaveChange } from "./workspace";

type EditingContext = {
  revision: number;
  refresh?: RefreshWorkspace;
  saveChange: SaveChange;
};
const roleField = {
  name: "role",
  label: "Role",
  limit: 160,
  placeholder: "e.g. Product Designer",
} satisfies Field;
const appliedField = {
  name: "applied",
  label: "Applied date",
  placeholder: "YYYY-MM-DD",
  halfWidth: true,
} satisfies Field;
const employmentField = {
  name: "employment",
  label: "Employment type",
  dropdown: { groups: [{ values: EMPLOYMENT_TYPES }] },
} satisfies Field;
const workModeField = {
  name: "workMode",
  label: "Work mode",
  placeholder: "Select work mode",
  dropdown: { groups: [{ values: ["", ...WORK_MODES] }] },
} satisfies Field;
const sourceField = {
  name: "source",
  label: "Source",
  placeholder: "Search sources",
  dropdown: {
    searchPlaceholder: "Search sources",
    groups: [
      ...Object.entries(SOURCE_GROUPS).map(([label, values]) => ({
        label,
        values,
      })),
    ],
  },
} satisfies Field;
const urlField = {
  name: "url",
  label: "Posting URL",
  placeholder: "https://…",
  inputMode: "url",
} satisfies Field;
const statusField = {
  name: "stage",
  label: "Status",
  halfWidth: true,
  dropdown: { groups: [{ values: stages }] },
} satisfies Field;
const editDetailFields = [
  { name: "compensation", label: "Compensation" },
  { name: "nextAction", label: "Next step" },
  { name: "outcome", label: "Outcome" },
  { name: "offer", label: "Offer details", multiline: true },
  { name: "rejection", label: "Rejection notes", multiline: true },
] satisfies Field[];
const roundStatuses = ["Upcoming", "Completed", "Skipped"] as const;
const roundFields = [
  { name: "title", label: "Round name" },
  { name: "date", label: "Date", placeholder: "YYYY-MM-DD" },
  { name: "time", label: "Time", placeholder: "HH:MM" },
  { name: "status", label: "Status", choices: roundStatuses },
  { name: "nextAction", label: "Next step" },
  { name: "technicalTopics", label: "Technical topics", multiline: true },
  { name: "outcome", label: "Outcome", multiline: true },
] satisfies Field[];

export function changeApplication(
  store: Store,
  id: string,
  change: (record: Application) => Application,
): Store {
  if (
    !store.applications.some((record) => record.id === id && !record.deletedAt)
  )
    throw new WorkspaceError("This application is no longer available.", 404);
  return {
    ...store,
    applications: store.applications.map((record) =>
      record.id === id
        ? { ...change(record), updated: new Date().toISOString().slice(0, 10) }
        : record,
    ),
  };
}

const stringFields = (fields: readonly Field[], values: object) =>
  Object.fromEntries(
    fields.map(({ name }) => [
      name,
      (values as Record<string, string | undefined>)[name] ?? "",
    ]),
  );

export function ApplicationEditor({
  application,
  store,
  revision,
  refresh,
  saveChange,
  onClose,
  onCreated,
}: EditingContext & {
  application?: Application;
  store: Store;
  onClose: () => void;
  onCreated?: (id: string) => void;
}) {
  const [id] = useState(() => application?.id ?? randomUUID());
  const companyNames = new Map<string, string>();
  for (const name of [
    ...store.companies.map((company) => company.name),
    ...store.applications.map((item) => item.company),
  ]) {
    if (name.trim() && !companyNames.has(name.trim().toLowerCase()))
      companyNames.set(name.trim().toLowerCase(), name.trim());
  }
  const companyField = {
    name: "company",
    label: "Company",
    limit: 120,
    placeholder: "Select or add a company",
    suggestions: [...companyNames.values()].sort((a, b) => a.localeCompare(b)),
  } satisfies Field;
  const country = store.settings.country;
  const { local, global } = locationGroups(country);
  const locationField = {
    name: "location",
    label: "Location",
    placeholder: "Search locations",
    dropdown: {
      searchPlaceholder: "Search locations",
      groups: [
        { values: ["Remote"] },
        ...(local.length
          ? [{ label: `Cities in ${country}`, values: local }]
          : []),
        { label: "Global tech cities", values: global },
      ],
    },
  } satisfies Field;
  const moreFields = [locationField, employmentField, sourceField, urlField];
  const fields = application
    ? [
        companyField,
        roleField,
        locationField,
        employmentField,
        workModeField,
        sourceField,
        urlField,
        appliedField,
        ...editDetailFields,
      ]
    : [companyField, roleField, statusField, appliedField];
  const firstApplication = store.applications.length === 0;
  const initial = application
    ? stringFields(fields, application)
    : {
        ...stringFields([...fields, ...moreFields], {}),
        stage: firstApplication ? "Saved" : "Applied",
        applied: firstApplication ? "" : day(),
        employment: EMPLOYMENT_TYPES[0],
        withdrawalReason: "",
      };
  return (
    <RecordForm
      title={application ? "Edit application" : "Add application"}
      initial={initial}
      fields={fields}
      moreFields={application ? undefined : moreFields}
      revision={revision}
      refresh={refresh}
      close={onClose}
      submitLabel={application ? "Save" : "Add application"}
      confirmBeforeSave={
        !application
          ? (values) =>
              values.stage === "Withdrawn" &&
              values.company.trim() &&
              values.role.trim()
                ? {
                    title: "Withdraw application",
                    field: {
                      name: "withdrawalReason",
                      label: "Reason for withdrawal",
                      multiline: true,
                    },
                    submitLabel: "Add as withdrawn",
                  }
                : undefined
          : undefined
      }
      save={async (values, changed, expected) => {
        const companyName = values.company.trim();
        const role = values.role.trim();
        if (!companyName || !role) throw new Error("Enter a company and role.");
        calendarDate(values.applied);
        const stage = values.stage as Stage;
        if (
          !application &&
          stage === "Withdrawn" &&
          !values.withdrawalReason.trim()
        )
          throw new Error("Enter a reason for withdrawing.");
        await saveChange((store) => {
          const moveCompany = !application || changed.company !== undefined;
          const existing =
            moveCompany &&
            store.companies.find(
              (company) =>
                company.name.toLowerCase() === companyName.toLowerCase(),
            );
          const canonical = existing ? existing.name : companyName;
          const withCompany =
            moveCompany && !existing
              ? {
                  ...store,
                  companies: [
                    ...store.companies,
                    { name: canonical, domain: "", overview: "", notes: "" },
                  ],
                }
              : store;
          if (application) {
            return changeApplication(withCompany, id, (record) => ({
              ...record,
              ...changed,
              ...(moveCompany && { company: canonical }),
              ...(changed.role !== undefined && { role }),
            }));
          }
          const created: Application = {
            id,
            company: canonical,
            role,
            stage,
            updated: day(),
            location: values.location,
            source: values.source,
            url: values.url.trim(),
            applied: values.applied,
            employment: values.employment,
            nextAction: "",
            offer: "",
            rejection: "",
            notes: "",
            followUpDone: false,
            resumeId: null,
            resumeName: "",
            rounds: [],
            ...(stage === "Withdrawn" && {
              withdrawalReason: values.withdrawalReason.trim(),
            }),
          };
          return {
            ...withCompany,
            applications: [created, ...store.applications],
          };
        }, expected);
        if (!application) onCreated?.(id);
      }}
    />
  );
}

export function ApplicationActions({
  application,
  store,
  revision,
  refresh,
  saveChange,
  onDeleted,
  disabled,
}: EditingContext & {
  application: Application;
  store: Store;
  onDeleted?: () => void;
  disabled?: boolean;
}) {
  const [edit, setEdit] = useState(false);
  return (
    <>
      <View style={activityStyles.actions}>
        <IconButton
          icon={Pencil}
          label="Edit application"
          disabled={disabled}
          onPress={() => setEdit(true)}
        />
        <AsyncAction
          icon={Trash2}
          label="Move application to Recycle bin"
          confirm="You can restore this application for one month."
          disabled={disabled}
          run={async () => {
            await saveChange(
              (current) =>
                changeApplication(current, application.id, (record) => ({
                  ...record,
                  deletedAt: new Date().toISOString(),
                })),
              revision,
            );
            onDeleted?.();
          }}
        />
      </View>
      {edit && (
        <ApplicationEditor
          store={store}
          application={application}
          revision={revision}
          refresh={refresh}
          saveChange={saveChange}
          onClose={() => setEdit(false)}
        />
      )}
    </>
  );
}

export function ApplicationActivities({
  application,
  revision,
  refresh,
  saveChange,
}: EditingContext & { application: Application }) {
  const theme = useTheme();
  const [roundId, setRoundId] = useState<"new" | string>();
  const round = application.rounds.find((item) => item.id === roundId);
  const change = (
    update: (current: Application) => Application,
    expected = revision,
  ) =>
    saveChange(
      (store) => changeApplication(store, application.id, update),
      expected,
    );

  return (
    <>
      <NotesPanel
        label="Application notes"
        value={application.notes}
        fullScreen
        exportable={false}
        revision={revision}
        refresh={refresh}
        save={(notes, expected) =>
          change((current) => ({ ...current, notes }), expected)
        }
      />
      <Panel>
        <View style={activityStyles.heading}>
          <Type variant="heading">Interview rounds</Type>
          <IconButton
            icon={Plus}
            label="Schedule interview"
            onPress={() => setRoundId("new")}
          />
        </View>
        {!application.rounds.length && (
          <Type tone="muted">No interviews scheduled.</Type>
        )}
        {application.rounds.map((item) => (
          <View
            key={item.id}
            style={[activityStyles.round, { borderColor: theme.divider }]}
          >
            <View style={activityStyles.heading}>
              <Type variant="heading" style={activityStyles.headingText}>
                {item.title}
              </Type>
              <View style={activityStyles.actions}>
                <IconButton
                  icon={Pencil}
                  label={`Edit ${item.title}`}
                  onPress={() => setRoundId(item.id)}
                />
                <AsyncAction
                  icon={Trash2}
                  label={`Delete ${item.title}`}
                  confirm="This removes the interview round and its notes."
                  run={() =>
                    change((current) => ({
                      ...current,
                      rounds: current.rounds.filter(
                        (candidate) => candidate.id !== item.id,
                      ),
                    }))
                  }
                />
              </View>
            </View>
            <Type tone="muted">
              {[formatDate(item.date), item.time, item.status]
                .filter(Boolean)
                .join(" · ")}
            </Type>
            {item.nextAction && <Type>{item.nextAction}</Type>}
            {item.technicalTopics && (
              <Type tone="muted">{item.technicalTopics}</Type>
            )}
            {item.outcome && <Type>{item.outcome}</Type>}
            <View style={activityStyles.noteActions}>
              <NotesPanel
                label="Preparation notes"
                value={item.prep}
                fullScreen
                exportable={false}
                revision={revision}
                refresh={refresh}
                save={(prep, expected) =>
                  change(
                    (current) => withRound(current, item.id, { prep }),
                    expected,
                  )
                }
              />
              <NotesPanel
                label="Interview notes"
                value={item.notes}
                fullScreen
                exportable={false}
                revision={revision}
                refresh={refresh}
                save={(notes, expected) =>
                  change(
                    (current) => withRound(current, item.id, { notes }),
                    expected,
                  )
                }
              />
            </View>
          </View>
        ))}
      </Panel>
      {roundId && (round || roundId === "new") && (
        <RecordForm
          title={round ? "Edit interview round" : "Schedule interview"}
          initial={
            round
              ? stringFields(roundFields, round)
              : {
                  ...stringFields(roundFields, {}),
                  date: day(1),
                  status: "Upcoming",
                }
          }
          fields={roundFields}
          revision={revision}
          refresh={refresh}
          close={() => setRoundId(undefined)}
          save={(values, changed, expected) => {
            const title = values.title.trim();
            if (!title) throw new Error("Enter a round name.");
            calendarDate(values.date, true);
            if (values.time && !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(values.time))
              throw new Error("Enter a time in HH:MM format.");
            if (round)
              return change(
                (current) =>
                  withRound(current, round.id, {
                    ...changed,
                    ...(changed.title !== undefined && { title }),
                  }),
                expected,
              );
            const id = randomUUID();
            return change(
              (current) => ({
                ...current,
                stage: ["Saved", "Applied", "Screening", "OA"].includes(
                  current.stage,
                )
                  ? "Interview"
                  : current.stage,
                rounds: [
                  ...current.rounds,
                  {
                    ...values,
                    id,
                    title,
                    date: values.date,
                    status: values.status as Round["status"],
                    prep: "",
                    notes: "",
                  },
                ],
              }),
              expected,
            );
          }}
        />
      )}
    </>
  );
}

export function ApplicationExports({
  application,
}: {
  application: Application;
}) {
  return (
    <Panel compact>
      <View style={activityStyles.heading}>
        <Type variant="heading">Export notes</Type>
        <AsyncAction
          icon={Download}
          label="Export application and round notes"
          run={() =>
            shareFile(
              application.company + "-notes.md",
              exportApplicationNotes(application),
              "text/markdown",
            )
          }
        />
      </View>
      {application.rounds.map((round, index) => (
        <View key={round.id} style={activityStyles.heading}>
          <Type variant="label" style={activityStyles.headingText}>
            {round.title}
          </Type>
          <AsyncAction
            icon={Download}
            label={`Export notes for ${round.title}`}
            run={() =>
              shareFile(
                round.title + ".md",
                exportRoundNotes(application, round, index),
                "text/markdown",
              )
            }
          />
        </View>
      ))}
    </Panel>
  );
}

const activityStyles = StyleSheet.create({
  noteActions: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  heading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
  },
  headingText: { flex: 1, minWidth: 0 },
  actions: { flexDirection: "row", alignItems: "center" },
  round: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 8, gap: 5 },
});

function withRound(
  application: Application,
  id: string,
  change: Partial<Round>,
) {
  if (!application.rounds.some((round) => round.id === id))
    throw new WorkspaceError("This round is no longer available.", 404);
  return {
    ...application,
    rounds: application.rounds.map((round) =>
      round.id === id ? { ...round, ...change } : round,
    ),
  };
}

export const applicationFilters = [
  "Active",
  "All applications",
  "Saved",
  "Follow-ups",
  "Offers",
  "Archived",
] as const;
export type ApplicationFilter = (typeof applicationFilters)[number];
export function matchesApplicationFilter(
  application: Application,
  filter: ApplicationFilter,
  followUpDays: number,
  next: (application: Application, days: number) => string,
) {
  if (application.deletedAt) return false;
  const archived = archivedStages.includes(application.stage);
  if (filter === "Archived") return archived;
  if (archived) return false;
  if (filter === "Active")
    return application.stage !== "Offer" && application.stage !== "Saved";
  if (filter === "Saved") return application.stage === "Saved";
  if (filter === "Offers") return application.stage === "Offer";
  if (filter === "Follow-ups")
    return next(application, followUpDays) === "Follow up";
  return true;
}
