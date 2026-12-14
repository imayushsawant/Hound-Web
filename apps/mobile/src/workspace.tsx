import { demoStore, type Stage, type Store } from "@hound/core/domain";
import {
  workspaceOnboardingRequired,
  type WorkspaceSnapshot,
} from "@hound/core/workspace-api";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  AppState,
  Modal,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AccountPrivacy } from "./account-privacy";
import {
  completeWorkspaceOnboarding,
  fetchWorkspace,
  saveWorkspace,
  WorkspaceError,
  type GetToken,
} from "./api";
import { developmentToolsEnabled } from "./development";
import { Onboarding } from "./onboarding";
import { useTheme } from "./theme";
import { Button, HoundHeader, Message, Type } from "./ui";
import { WorkspaceView } from "./workspace-view";

export type StageEdit = {
  id: string;
  stage: Stage;
  revision: number;
  withdrawalReason?: string;
};

export type SaveChange = (
  change: (store: Store) => Store,
  revision: number,
) => Promise<WorkspaceSnapshot>;

function updateStage(
  snapshot: WorkspaceSnapshot,
  edit: StageEdit,
): WorkspaceSnapshot {
  const application = snapshot.store.applications.find(
    (item) => item.id === edit.id,
  );
  if (!application || application.deletedAt) {
    throw new WorkspaceError("This application is no longer available.", 404);
  }
  if (
    application.stage === edit.stage &&
    (edit.withdrawalReason === undefined ||
      application.withdrawalReason === edit.withdrawalReason)
  ) {
    return snapshot;
  }
  if (snapshot.revision !== edit.revision) {
    throw new WorkspaceError("Your workspace changed on another device.", 409);
  }

  return {
    ...snapshot,
    store: {
      ...snapshot.store,
      applications: snapshot.store.applications.map((item) =>
        item.id === edit.id
          ? {
              ...item,
              stage: edit.stage,
              ...(edit.withdrawalReason !== undefined && {
                withdrawalReason: edit.withdrawalReason,
              }),
              updated: new Date().toISOString().slice(0, 10),
            }
          : item,
      ),
    },
  };
}

export function AccountWorkspace({
  getToken,
  signOut,
  accountId,
  accountEmail,
  accountPhoto,
  onDemo,
}: {
  getToken: GetToken;
  signOut: () => Promise<unknown>;
  accountId: string;
  accountEmail?: string;
  accountPhoto?: string;
  onDemo?: () => void;
}) {
  const theme = useTheme();
  const [snapshot, setSnapshot] = useState<WorkspaceSnapshot>();
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<WorkspaceError>();
  const [exitError, setExitError] = useState(false);
  const [deletionRequested, setDeletionRequested] = useState(false);
  const [showOnboardingPreview, setShowOnboardingPreview] = useState(false);
  const busy = useRef(false);
  const latest = useRef<WorkspaceSnapshot | undefined>(undefined);

  function receive(next: WorkspaceSnapshot | undefined) {
    latest.current = next;
    setSnapshot(next);
  }

  async function refresh() {
    if (busy.current) return;
    busy.current = true;
    setRefreshing(true);
    try {
      const next = await fetchWorkspace(getToken);
      receive(next);
      setError(undefined);
      return next;
    } catch (caught) {
      if (caught instanceof WorkspaceError && caught.status === 401)
        receive(undefined);
      setError(
        caught instanceof WorkspaceError
          ? caught
          : new WorkspaceError("Couldn’t load your workspace. Try again."),
      );
    } finally {
      busy.current = false;
      setRefreshing(false);
    }
  }

  const refreshOnForeground = useEffectEvent(() => {
    void refresh();
  });
  useEffect(() => {
    refreshOnForeground();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") refreshOnForeground();
    });
    return () => subscription.remove();
  }, []);

  const saveChange: SaveChange = async (change, expectedRevision) => {
    const current = latest.current;
    if (!current || busy.current)
      throw new WorkspaceError("Wait for the workspace to finish refreshing.");
    if (current.revision !== expectedRevision)
      throw new WorkspaceError(
        "Your workspace changed on another device.",
        409,
      );
    const store = change(current.store);
    if (store === current.store) return current;

    busy.current = true;
    try {
      const revision = await saveWorkspace(getToken, {
        store,
        revision: current.revision,
      });
      const updated = { store, revision };
      receive(updated);
      return updated;
    } finally {
      busy.current = false;
    }
  };

  async function commit(edit: StageEdit) {
    await saveChange(
      (store) => updateStage({ store, revision: edit.revision }, edit).store,
      edit.revision,
    );
  }

  function exit() {
    setExitError(false);
    void signOut().catch(() => setExitError(true));
  }

  function closeOnboardingPreview() {
    setShowOnboardingPreview(false);
  }

  const privacy = (
    <AccountPrivacy
      getToken={getToken}
      onRequested={() => {
        setDeletionRequested(true);
        Alert.alert(
          "Deletion requested",
          "Hound will remove your account and workspace during scheduled cleanup.",
        );
        exit();
      }}
    />
  );

  if (deletionRequested) {
    return (
      <View style={styles.preview}>
        <HoundHeader />
        <View style={styles.loading}>
          <Message title="Deletion requested">
            <Type tone="muted">
              Hound will remove the account and workspace during scheduled
              cleanup.
            </Type>
            {exitError && (
              <Button secondary label="Try signing out again" onPress={exit} />
            )}
          </Message>
        </View>
      </View>
    );
  }

  if (!snapshot && error?.code === workspaceOnboardingRequired) {
    return (
      <Onboarding
        exit={exit}
        exitError={exitError}
        onDemo={onDemo}
        submit={async (preferences) => {
          await completeWorkspaceOnboarding(getToken, preferences);
          const workspace = await refresh();
          if (!workspace)
            throw new Error("Couldn’t open your workspace. Try again.");
        }}
      />
    );
  }

  if (!snapshot) {
    return (
      <View style={styles.preview}>
        <HoundHeader />
        <View style={styles.loading}>
          {error ? (
            <Message
              title={
                error.status === 401 ? "Sign in again" : "Workspace unavailable"
              }
            >
              <Type tone="muted">{error.message}</Type>
              <Button
                label="Try again"
                secondary
                onPress={() => void refresh()}
              />
              <Button
                label={error.status === 401 ? "Return to sign-in" : "Sign out"}
                secondary
                onPress={exit}
              />
              {onDemo && (
                <Button
                  secondary
                  label="Explore sample workspace"
                  onPress={onDemo}
                />
              )}
              {exitError && (
                <Type tone="negative">Couldn’t sign out. Try again.</Type>
              )}
            </Message>
          ) : (
            <ActivityIndicator
              color={theme.accentInk}
              accessibilityLabel="Loading your workspace"
            />
          )}
        </View>
      </View>
    );
  }

  return (
    <>
      <WorkspaceView
        snapshot={snapshot}
        refreshing={refreshing}
        refresh={refresh}
        syncError={error?.message}
        exitError={exitError}
        onExit={exit}
        onSaveStage={commit}
        saveChange={saveChange}
        getToken={getToken}
        accountId={accountId}
        accountEmail={accountEmail}
        accountPhoto={accountPhoto}
        onDemo={onDemo}
        onReplayOnboarding={
          developmentToolsEnabled
            ? () => setShowOnboardingPreview(true)
            : undefined
        }
        privacy={privacy}
      />
      {developmentToolsEnabled && showOnboardingPreview && (
        <Modal onRequestClose={closeOnboardingPreview}>
          <SafeAreaView
            style={[styles.preview, { backgroundColor: theme.canvas }]}
          >
            <Onboarding
              preview
              exit={closeOnboardingPreview}
              submit={async () => closeOnboardingPreview()}
            />
          </SafeAreaView>
        </Modal>
      )}
    </>
  );
}

export function SampleWorkspace({ onExit }: { onExit: () => void }) {
  const [snapshot, setSnapshot] = useState(() => ({
    store: demoStore(),
    revision: 0,
  }));
  const latest = useRef(snapshot);

  const saveChange: SaveChange = async (change, revision) => {
    const current = latest.current;
    if (current.revision !== revision)
      throw new WorkspaceError(
        "The sample changed. Review your edit and try again.",
        409,
      );
    const store = change(current.store);
    if (store === current.store) return current;
    const next = { store, revision: revision + 1 };
    latest.current = next;
    setSnapshot(next);
    return next;
  };

  async function commit(edit: StageEdit) {
    await saveChange(
      (store) => updateStage({ store, revision: edit.revision }, edit).store,
      edit.revision,
    );
  }

  return (
    <WorkspaceView
      snapshot={snapshot}
      onExit={onExit}
      onSaveStage={commit}
      saveChange={saveChange}
    />
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, justifyContent: "center", padding: 24 },
  preview: { flex: 1 },
});
