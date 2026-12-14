import {
  applicationDeletionDeadline,
  applicationDeletionExpired,
  day,
  emptyStore,
  validStore,
  type Store,
} from "@hound/core/domain";
import { COUNTRIES } from "@hound/core/countries";
import { removeFixtures } from "@hound/core/fixtures";
import { initializeBoardTracking } from "@hound/core/job-board-schedule";
import { randomUUID } from "expo-crypto";
import { getDocumentAsync } from "expo-document-picker";
import { File } from "expo-file-system";
import { useState } from "react";
import { WorkspaceError } from "./api";
import { AsyncAction, RecordForm, type RefreshWorkspace } from "./forms";
import { shareFile } from "./share-file";
import { Button, Panel, Type } from "./ui";
import type { SaveChange } from "./workspace";

const followUpChoices = ["3", "5", "7", "10", "14"];

export function prepareBackup(data: unknown, today: string): Store {
  if (!validStore(data) || !COUNTRIES.includes(data.settings.country))
    throw new Error("Choose a valid Hound workspace backup.");
  const clean = removeFixtures(data);
  return {
    ...clean,
    applications: clean.applications
      .filter((item) => !item.deletedAt)
      .map((item) => ({
        ...item,
        id: randomUUID(),
        resumeId: null,
        resumeName: "",
        rounds: item.rounds.map((round) => ({ ...round, id: randomUUID() })),
      })),
    boards: clean.boards.map((board) => ({
      ...initializeBoardTracking(board, today),
      id: randomUUID(),
    })),
  };
}

export function WorkspaceData({
  store,
  revision,
  refresh,
  saveChange,
  today,
}: {
  store: Store;
  revision: number;
  refresh?: RefreshWorkspace;
  saveChange: SaveChange;
  today: string;
}) {
  const [edit, setEdit] = useState(false);
  const [backup, setBackup] = useState<{ store: Store; revision: number }>();
  const [feedback, setFeedback] = useState("");
  const recoverable = store.applications
    .filter((item) => item.deletedAt && !applicationDeletionExpired(item))
    .sort((a, b) => (a.deletedAt ?? "").localeCompare(b.deletedAt ?? ""));

  async function chooseBackup() {
    const result = await getDocumentAsync({ copyToCacheDirectory: true });
    if (result.canceled) return;
    const file = new File(result.assets[0].uri);
    try {
      if (file.size > 5 * 1024 * 1024)
        throw new Error("Choose a JSON backup under 5 MB.");
      let data: unknown;
      try {
        data = JSON.parse(await file.text());
      } catch {
        throw new Error("Choose a valid Hound workspace backup.");
      }
      setBackup({ store: prepareBackup(data, today), revision });
    } finally {
      if (file.exists) file.delete();
    }
  }

  return (
    <>
      <Panel>
        <Type variant="heading">Personal preferences</Type>
        <Type tone="muted">
          {store.settings.country} · Follow up after{" "}
          {store.settings.followUpDays} days
        </Type>
        <Button
          label="Edit workspace preferences"
          secondary
          onPress={() => setEdit(true)}
        />
      </Panel>
      <Panel>
        <Type variant="heading">Recycle bin</Type>
        {!recoverable.length && (
          <Type tone="muted">No applications to restore.</Type>
        )}
        {recoverable.map((item) => (
          <Panel key={item.id}>
            <Type variant="label">
              {item.company} · {item.role}
            </Type>
            <Type tone="muted">
              Restore before{" "}
              {applicationDeletionDeadline(
                item.deletedAt!,
              ).toLocaleDateString()}
            </Type>
            <AsyncAction
              label="Restore application"
              run={() =>
                saveChange((current) => {
                  const record = current.applications.find(
                    (candidate) => candidate.id === item.id,
                  );
                  if (!record?.deletedAt || applicationDeletionExpired(record))
                    throw new WorkspaceError(
                      "The recovery period has ended for that application.",
                      410,
                    );
                  return {
                    ...current,
                    applications: current.applications.map((candidate) =>
                      candidate.id === record.id
                        ? {
                            ...candidate,
                            deletedAt: null,
                            updated: new Date().toISOString().slice(0, 10),
                          }
                        : candidate,
                    ),
                  };
                }, revision)
              }
            />
          </Panel>
        ))}
      </Panel>
      <Panel>
        <Type variant="heading">Workspace backup</Type>
        <Type tone="muted">
          Backups include active workspace data. Resume files are separate.
        </Type>
        <AsyncAction
          label="Export workspace"
          run={() =>
            shareFile(
              "hound-" + day() + ".json",
              JSON.stringify(
                {
                  ...store,
                  applications: store.applications.filter(
                    (item) => !item.deletedAt,
                  ),
                },
                null,
                2,
              ),
              "application/json",
            )
          }
        />
        <AsyncAction label="Choose workspace backup" run={chooseBackup} />
        {backup && (
          <>
            <Type tone="muted">
              Selected backup has {backup.store.applications.length}{" "}
              applications and {backup.store.boards.length} job boards.
            </Type>
            <AsyncAction
              label="Replace workspace from backup"
              confirm="This replaces your workspace and recycle bin. Export your current data first if you want to keep it."
              run={async () => {
                try {
                  await saveChange(
                    (current) => ({ ...backup.store, demo: current.demo }),
                    backup.revision,
                  );
                  setBackup(undefined);
                  setFeedback(
                    "Workspace imported. Upload any resume files again.",
                  );
                } catch (error) {
                  if (
                    error instanceof WorkspaceError &&
                    error.status === 409 &&
                    refresh
                  ) {
                    const latest = await refresh();
                    if (latest)
                      setBackup({ ...backup, revision: latest.revision });
                  }
                  throw error;
                }
              }}
            />
            <Button
              label="Cancel restore"
              secondary
              onPress={() => setBackup(undefined)}
            />
          </>
        )}
        <AsyncAction
          label="Clear workspace"
          confirm="This permanently clears your workspace and recycle bin. Export first if you want to keep a copy."
          run={async () => {
            await saveChange(
              (current) => ({
                ...emptyStore(),
                settings: current.settings,
                demo: current.demo,
              }),
              revision,
            );
            setFeedback("Workspace cleared.");
          }}
        />
        {feedback && (
          <Type tone="positive" accessibilityLiveRegion="polite">
            {feedback}
          </Type>
        )}
      </Panel>
      {edit && (
        <RecordForm
          title="Workspace preferences"
          revision={revision}
          refresh={refresh}
          close={() => setEdit(false)}
          initial={{
            name: store.settings.name,
            country: store.settings.country,
            days: String(store.settings.followUpDays),
          }}
          fields={[
            { name: "name", label: "Display name", limit: 60 },
            { name: "country", label: "Preferred country" },
            {
              name: "days",
              label: "Follow-up interval (days)",
              choices: followUpChoices,
            },
          ]}
          save={(values, changed, expected) => {
            const country = COUNTRIES.find(
              (option) =>
                option.toLowerCase() === values.country.trim().toLowerCase(),
            );
            if (!country)
              throw new Error("Enter a country name recognized by Hound.");
            return saveChange(
              (current) => ({
                ...current,
                settings: {
                  ...current.settings,
                  ...(changed.name !== undefined && {
                    name: values.name.trim(),
                  }),
                  ...(changed.country !== undefined && { country }),
                  ...(changed.days !== undefined && {
                    followUpDays: Number(values.days),
                  }),
                },
              }),
              expected,
            );
          }}
        />
      )}
    </>
  );
}
