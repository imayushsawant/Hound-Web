import {
  active,
  archivedStages,
  day,
  formatDate,
  nextAction,
  safeUrl,
  stages,
  type Application,
  type Stage,
  type Store,
} from "@hound/core/domain";
import { localCalendarDate } from "@hound/core/email-reminders";
import type { WorkspaceSnapshot } from "@hound/core/workspace-api";
import {
  ArrowLeft,
  ArrowUpRight,
  Briefcase,
  Building2,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  Clock3,
  LayoutGrid,
  ListChecks,
  Plus,
  Search,
  UserRound,
} from "lucide-react-native";
import { useEffect, useEffectEvent, useState } from "react";
import {
  Alert,
  BackHandler,
  FlatList,
  Image,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import {
  publishableKey,
  workspaceApiHost,
  WorkspaceError,
  type GetToken,
} from "./api";
import {
  ApplicationActions,
  ApplicationActivities,
  ApplicationEditor,
  ApplicationExports,
  applicationFilters,
  changeApplication,
  matchesApplicationFilter,
  type ApplicationFilter,
} from "./application-editor";
import { developmentToolsEnabled } from "./development";
import { CompanyLogo } from "./company-logo";
import { AsyncAction, ChoiceList } from "./forms";
import { OptionReveal, OptionRow } from "./option-reveal";
import { Companies, JobBoards, type CompanyFilter } from "./organization";
import { ReminderSettings, useReminderSettings } from "./reminders";
import { ResumePanel } from "./resumes";
import { font, useTheme } from "./theme";
import { Button, HoundHeader, Message, Panel, StageBadge, Type } from "./ui";
import type { SaveChange, StageEdit } from "./workspace";
import { WorkspaceData } from "./workspace-data";

const tabs = [
  { label: "Overview", icon: LayoutGrid },
  { label: "Applications", icon: Briefcase },
  { label: "Interviews", icon: CalendarDays },
  { label: "Companies", icon: Building2 },
  { label: "Job boards", icon: ListChecks },
] as const;
type Tab = (typeof tabs)[number]["label"] | "Account";
type Refresh = () => Promise<WorkspaceSnapshot | undefined>;
type SaveStage = (edit: StageEdit) => Promise<void>;

export function WorkspaceView({
  snapshot,
  refresh,
  refreshing = false,
  syncError,
  exitError,
  onExit,
  onSaveStage,
  saveChange,
  getToken,
  accountId,
  accountEmail,
  accountPhoto,
  onDemo,
  onReplayOnboarding,
  privacy,
}: {
  snapshot: WorkspaceSnapshot;
  refresh?: Refresh;
  refreshing?: boolean;
  syncError?: string;
  exitError?: boolean;
  onExit: () => void;
  onSaveStage: SaveStage;
  saveChange: SaveChange;
  getToken?: GetToken;
  accountId?: string;
  accountEmail?: string;
  accountPhoto?: string;
  onDemo?: () => void;
  onReplayOnboarding?: () => void;
  privacy?: React.ReactNode;
}) {
  const { store, revision } = snapshot;
  const theme = useTheme();
  const reminders = useReminderSettings(getToken);
  const timeZone = reminders.data?.preferences.timeZone;
  const boardToday = timeZone ? localCalendarDate(timeZone) : day();
  const [tab, setTab] = useState<Tab>("Overview");
  const [applicationFilter, setApplicationFilter] =
    useState<ApplicationFilter>("Active");
  const [selection, setSelection] = useState<string>();
  const [selectedCompany, setSelectedCompany] = useState<string>();
  const [companyFilter, setCompanyFilter] = useState<CompanyFilter>("Active");
  const [creating, setCreating] = useState(false);
  const [showConnection, setShowConnection] = useState(false);
  const selected = store.applications.find(
    (application) => application.id === selection && !application.deletedAt,
  );
  const scrollProps = refresh
    ? {
        refreshControl: (
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void refresh()}
            colors={[theme.accent]}
          />
        ),
      }
    : {};
  const syncStatus = syncError ? (
    <Type tone="negative" accessibilityLiveRegion="polite">
      {syncError}
    </Type>
  ) : null;

  return (
    <View style={styles.fill}>
      <HoundHeader label={store.demo ? "Sample workspace" : undefined}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open account"
          accessibilityState={{ selected: tab === "Account" && !selection }}
          onPress={() => {
            setSelection(undefined);
            setTab("Account");
          }}
          style={styles.accountButton}
        >
          <View style={[styles.avatar, { backgroundColor: theme.accentSoft }]}>
            <UserRound size={20} color={theme.accentInk} />
            {accountPhoto && (
              <Image
                source={{ uri: accountPhoto }}
                style={styles.avatarPhoto}
              />
            )}
          </View>
        </Pressable>
      </HoundHeader>
      {selection ? (
        <ApplicationDetail
          key={selection}
          id={selection}
          application={selected}
          revision={revision}
          onBack={() => setSelection(undefined)}
          refresh={refresh}
          refreshing={refreshing}
          onSaveStage={onSaveStage}
          saveChange={saveChange}
          store={store}
          getToken={getToken}
        />
      ) : (
        <>
          {tab === "Applications" ? (
            <Applications
              store={store}
              open={setSelection}
              refresh={refresh}
              refreshing={refreshing}
              syncError={syncError}
              create={() => setCreating(true)}
              filter={applicationFilter}
              onFilter={setApplicationFilter}
              getToken={getToken}
            />
          ) : (
            <ScrollView
              key={tab}
              style={styles.fill}
              overScrollMode="never"
              contentContainerStyle={styles.screen}
              {...scrollProps}
            >
              {syncStatus}
              {tab === "Overview" && (
                <Overview
                  store={store}
                  open={setSelection}
                  getToken={getToken}
                  openInterviews={() => setTab("Interviews")}
                  openApplications={(filter) => {
                    setApplicationFilter(filter);
                    setTab("Applications");
                  }}
                />
              )}
              {tab === "Job boards" && (
                <JobBoards
                  store={store}
                  today={boardToday}
                  revision={revision}
                  refresh={refresh}
                  saveChange={saveChange}
                />
              )}
              {tab === "Companies" && (
                <Companies
                  store={store}
                  revision={revision}
                  refresh={refresh}
                  saveChange={saveChange}
                  open={setSelection}
                  selected={selectedCompany}
                  onSelect={setSelectedCompany}
                  filter={companyFilter}
                  onFilter={setCompanyFilter}
                  getToken={getToken}
                />
              )}
              {tab === "Interviews" && (
                <Interviews store={store} open={setSelection} />
              )}
              {tab === "Account" && (
                <>
                  <Type variant="title" accessibilityRole="header">
                    Account
                  </Type>
                  <Panel>
                    <Type variant="heading">
                      {store.demo
                        ? "Sample workspace"
                        : store.settings.name.trim() || "Your workspace"}
                    </Type>
                    <Type tone="muted">
                      {store.demo
                        ? "Sample changes are discarded when you leave."
                        : accountEmail || store.settings.country}
                    </Type>
                    {accountId && (
                      <Button
                        label="Refresh workspace"
                        secondary
                        busy={refreshing}
                        onPress={() => void refresh?.()}
                      />
                    )}
                    <Button
                      secondary
                      label={store.demo ? "Leave sample workspace" : "Sign out"}
                      onPress={onExit}
                    />
                    {exitError && (
                      <Type tone="negative">Couldn’t sign out. Try again.</Type>
                    )}
                  </Panel>
                  {developmentToolsEnabled && accountId && (
                    <Panel>
                      <Type variant="heading">Development</Type>
                      {onReplayOnboarding && (
                        <Button
                          secondary
                          label="Replay onboarding"
                          onPress={onReplayOnboarding}
                        />
                      )}
                      {onDemo && (
                        <Button
                          secondary
                          label="Explore sample workspace"
                          onPress={onDemo}
                        />
                      )}
                      <Button
                        label={
                          showConnection
                            ? "Hide connection details"
                            : "Show connection details"
                        }
                        secondary
                        onPress={() => setShowConnection(!showConnection)}
                      />
                      {showConnection && (
                        <>
                          <Type variant="meta" tone="muted">
                            {publishableKey?.startsWith("pk_live_")
                              ? "Production account"
                              : "Development account"}
                          </Type>
                          <Type variant="meta" tone="muted" selectable>
                            Account ID {accountId}
                          </Type>
                          <Type variant="meta" tone="muted" selectable>
                            Backend {workspaceApiHost}
                          </Type>
                          <Type variant="meta" tone="muted">
                            Workspace revision {revision}
                          </Type>
                        </>
                      )}
                    </Panel>
                  )}
                  <Type variant="heading" accessibilityRole="header">
                    Settings
                  </Type>
                  {getToken && <ReminderSettings settings={reminders} />}
                  <WorkspaceData
                    store={store}
                    revision={revision}
                    refresh={refresh}
                    saveChange={saveChange}
                    today={boardToday}
                  />
                  {privacy}
                </>
              )}
            </ScrollView>
          )}
          {tab === "Overview" && (
            <View style={styles.floatingRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Add application"
                onPress={() => setCreating(true)}
                style={({ pressed }) => [
                  styles.floatingAdd,
                  { backgroundColor: theme.accent, opacity: pressed ? 0.8 : 1 },
                ]}
              >
                <Plus size={24} color="#FFFFFF" />
              </Pressable>
            </View>
          )}
          <View accessibilityRole="tablist" style={styles.nav}>
            {tabs.map(({ label, icon: Icon }) => {
              const selectedTab = tab === label;
              return (
                <Pressable
                  key={label}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: selectedTab }}
                  onPress={() => setTab(label)}
                  style={styles.tab}
                >
                  <View
                    style={[
                      styles.tabIcon,
                      selectedTab && { backgroundColor: theme.accentSoft },
                    ]}
                  >
                    <Icon
                      size={19}
                      strokeWidth={1.8}
                      color={selectedTab ? theme.accentInk : theme.muted}
                    />
                  </View>
                  <Type
                    variant="meta"
                    tone={selectedTab ? "accentInk" : "muted"}
                    style={styles.tabText}
                  >
                    {label}
                  </Type>
                </Pressable>
              );
            })}
          </View>
        </>
      )}
      {creating && (
        <ApplicationEditor
          store={store}
          revision={revision}
          refresh={refresh}
          saveChange={saveChange}
          onClose={() => setCreating(false)}
          onCreated={setSelection}
        />
      )}
    </View>
  );
}

function Overview({
  store,
  open,
  openInterviews,
  openApplications,
  getToken,
}: {
  store: Store;
  open: (id: string) => void;
  openInterviews: () => void;
  openApplications: (filter: ApplicationFilter) => void;
  getToken?: GetToken;
}) {
  const theme = useTheme();
  const applications = store.applications.filter((item) => !item.deletedAt);
  const interviews = applications
    .flatMap((application) =>
      application.rounds
        .filter((round) => round.status === "Upcoming")
        .map((round) => ({ application, round })),
    )
    .sort(
      (a, b) =>
        a.round.date.localeCompare(b.round.date) ||
        (a.round.time ?? "").localeCompare(b.round.time ?? ""),
    );
  const followups = applications.filter(
    (application) =>
      !archivedStages.includes(application.stage) &&
      nextAction(application, store.settings.followUpDays) === "Follow up",
  );
  const counts = [
    {
      label: "Active",
      value: applications.filter(active).length,
      icon: Briefcase,
    },
    { label: "Interviews", value: interviews.length, icon: CalendarDays },
    { label: "Follow-ups", value: followups.length, icon: Clock3 },
  ];
  const recent = applications
    .filter((item) => !archivedStages.includes(item.stage))
    .slice(0, 2);

  return (
    <>
      <Type variant="title" accessibilityRole="header">
        Overview
      </Type>
      <View
        style={[
          styles.metrics,
          { borderColor: theme.border, backgroundColor: theme.surface },
        ]}
      >
        {counts.map(({ label, value, icon: Icon }, index) => (
          <View
            key={label}
            style={[
              styles.metric,
              index > 0 && { borderLeftWidth: 1, borderColor: theme.border },
            ]}
          >
            <View style={styles.metricValue}>
              <Icon size={20} strokeWidth={1.8} color={theme.accentInk} />
              <Type variant="metric">{value}</Type>
            </View>
            <Type variant="meta" tone="muted">
              {label}
            </Type>
          </View>
        ))}
      </View>
      <Panel compact>
        <OverviewHeading
          title="Upcoming interviews"
          open={interviews.length > 2 ? openInterviews : undefined}
        />
        {interviews.length ? (
          interviews
            .slice(0, 2)
            .map(({ application, round }) => (
              <SummaryRow
                key={round.id}
                title={round.title}
                meta={application.company}
                trailing={[formatDate(round.date), round.time]
                  .filter(Boolean)
                  .join(" · ")}
                onPress={() => open(application.id)}
              />
            ))
        ) : (
          <Type tone="muted">No interviews scheduled.</Type>
        )}
      </Panel>
      <Panel compact>
        <OverviewHeading
          title="Follow-ups due"
          open={
            followups.length > 2
              ? () => openApplications("Follow-ups")
              : undefined
          }
        />
        {followups.length ? (
          followups
            .slice(0, 2)
            .map((application) => (
              <SummaryRow
                key={application.id}
                title={application.company}
                meta={application.role}
                onPress={() => open(application.id)}
              />
            ))
        ) : (
          <Type tone="muted">No follow-ups due.</Type>
        )}
      </Panel>
      <Panel compact>
        <OverviewHeading
          title="Recent applications"
          open={
            recent.length
              ? () => openApplications("All applications")
              : undefined
          }
        />
        {recent.length ? (
          recent.map((application) => (
            <ApplicationRow
              key={application.id}
              application={application}
              domain={
                store.companies.find(
                  (company) => company.name === application.company,
                )?.domain
              }
              getToken={getToken}
              onPress={() => open(application.id)}
            />
          ))
        ) : (
          <Type tone="muted">Your applications will appear here.</Type>
        )}
      </Panel>
    </>
  );
}

function OverviewHeading({
  title,
  open,
}: {
  title: string;
  open?: () => void;
}) {
  const theme = useTheme();
  return (
    <View style={styles.sectionHeading}>
      <Type variant="heading" accessibilityRole="header">
        {title}
      </Type>
      {open && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`View all ${title.toLowerCase()}`}
          hitSlop={8}
          onPress={open}
          style={styles.textAction}
        >
          <Type variant="meta" tone="accentInk">
            View all
          </Type>
          <ArrowUpRight size={13} color={theme.accentInk} />
        </Pressable>
      )}
    </View>
  );
}

function Applications({
  store,
  open,
  refresh,
  refreshing,
  syncError,
  create,
  filter,
  onFilter,
  getToken,
}: {
  store: Store;
  open: (id: string) => void;
  refresh?: Refresh;
  refreshing: boolean;
  syncError?: string;
  create: () => void;
  filter: ApplicationFilter;
  onFilter: (filter: ApplicationFilter) => void;
  getToken?: GetToken;
}) {
  const theme = useTheme();
  const [query, setQuery] = useState("");
  const search = query.trim().toLowerCase();
  const applications = store.applications.filter(
    (item) =>
      matchesApplicationFilter(
        item,
        filter,
        store.settings.followUpDays,
        nextAction,
      ) &&
      [item.company, item.role, item.location, item.stage].some((value) =>
        value.toLowerCase().includes(search),
      ),
  );

  return (
    <FlatList
      data={applications}
      keyExtractor={(item) => item.id}
      keyboardShouldPersistTaps="handled"
      overScrollMode="never"
      style={styles.fill}
      contentContainerStyle={styles.screen}
      refreshControl={
        refresh && (
          <RefreshControl
            refreshing={refreshing}
            colors={[theme.accent]}
            onRefresh={() => void refresh()}
          />
        )
      }
      ListHeaderComponent={
        <View style={styles.listHeader}>
          <View style={styles.sectionHeading}>
            <Type variant="title" accessibilityRole="header">
              Applications
            </Type>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Add application"
              onPress={create}
              style={({ pressed }) => [
                styles.listAdd,
                pressed && { backgroundColor: theme.accentSoft },
              ]}
            >
              <Plus size={16} color={theme.accentInk} />
              <Type variant="meta" tone="accentInk" style={styles.actionLabel}>
                Add application
              </Type>
            </Pressable>
          </View>
          {syncError && (
            <Type tone="negative" accessibilityLiveRegion="polite">
              {syncError}
            </Type>
          )}
          <View
            style={[
              styles.search,
              { borderColor: theme.border, backgroundColor: theme.surface },
            ]}
          >
            <Search size={17} strokeWidth={1.8} color={theme.muted} />
            <TextInput
              accessibilityLabel="Search applications"
              placeholder="Search applications…"
              placeholderTextColor={theme.muted}
              value={query}
              onChangeText={setQuery}
              style={[styles.searchInput, { color: theme.text }]}
              returnKeyType="search"
            />
          </View>
          <ChoiceList
            values={applicationFilters}
            selected={filter}
            onChange={(value) => onFilter(value as ApplicationFilter)}
          />
        </View>
      }
      ListEmptyComponent={
        <Message
          title={
            search
              ? "No matches"
              : filter === "Archived"
                ? "No archived applications"
                : "No applications yet"
          }
        >
          <Type tone="muted">
            {search
              ? "Try another search."
              : filter === "Archived"
                ? "Closed applications will appear here."
                : "Add an application or choose another view."}
          </Type>
        </Message>
      }
      renderItem={({ item }) => (
        <Panel>
          <ApplicationRow
            application={item}
            domain={
              store.companies.find((company) => company.name === item.company)
                ?.domain
            }
            getToken={getToken}
            onPress={() => open(item.id)}
          />
        </Panel>
      )}
    />
  );
}

function Interviews({
  store,
  open,
}: {
  store: Store;
  open: (id: string) => void;
}) {
  const rounds = store.applications
    .filter((application) => !application.deletedAt)
    .flatMap((application) =>
      application.rounds.map((round) => ({ application, round })),
    )
    .sort((a, b) => a.round.date.localeCompare(b.round.date));
  return (
    <>
      <Type variant="title" accessibilityRole="header">
        Interviews
      </Type>
      {!rounds.length && (
        <Message title="No interview rounds">
          <Type tone="muted">Schedule a round from an application.</Type>
        </Message>
      )}
      {(["Upcoming", "Completed", "Skipped"] as const).map((status) => {
        const results = rounds.filter(({ round }) => round.status === status);
        return (
          results.length > 0 && (
            <Panel key={status}>
              <Type variant="heading">{status}</Type>
              {results.map(({ application, round }) => (
                <SummaryRow
                  key={round.id}
                  title={round.title}
                  meta={application.company}
                  trailing={[formatDate(round.date), round.time]
                    .filter(Boolean)
                    .join(" · ")}
                  onPress={() => open(application.id)}
                />
              ))}
            </Panel>
          )
        );
      })}
    </>
  );
}

function ApplicationRow({
  application,
  domain,
  getToken,
  onPress,
}: {
  application: Application;
  domain?: string;
  getToken?: GetToken;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.appRow, pressed && { opacity: 0.65 }]}
    >
      <CompanyLogo
        name={application.company}
        domain={domain}
        getToken={getToken}
      />
      <View style={styles.rowLabels}>
        <Type variant="label">{application.company}</Type>
        <Type variant="meta" tone="muted">
          {application.role}
        </Type>
      </View>
      <StageBadge stage={application.stage} />
      <ChevronRight size={15} color={theme.muted} />
    </Pressable>
  );
}

function SummaryRow({
  title,
  meta,
  trailing,
  onPress,
}: {
  title: string;
  meta: string;
  trailing?: string;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={[styles.summaryRow, { borderColor: theme.divider }]}
    >
      <View style={styles.rowLabels}>
        <Type variant="label">{title}</Type>
        <Type variant="meta" tone="muted">
          {meta}
        </Type>
      </View>
      {trailing && (
        <Type variant="meta" tone="muted">
          {trailing}
        </Type>
      )}
      <ChevronRight size={15} color={theme.muted} />
    </Pressable>
  );
}

function ApplicationDetail({
  id,
  application,
  revision,
  refresh,
  refreshing,
  onBack,
  onSaveStage,
  saveChange,
  store,
  getToken,
}: {
  id: string;
  application?: Application;
  revision: number;
  refresh?: Refresh;
  refreshing: boolean;
  onBack: () => void;
  onSaveStage: SaveStage;
  saveChange: SaveChange;
  store: Store;
  getToken?: GetToken;
}) {
  const followUpDays = store.settings.followUpDays;
  const theme = useTheme();
  const [picking, setPicking] = useState(false);
  const [draft, setDraft] = useState<Omit<StageEdit, "id">>();
  const [working, setWorking] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  function goBack() {
    if (working) return;
    if (picking) {
      setPicking(false);
      return;
    }
    if (!draft) {
      onBack();
      return;
    }
    Alert.alert(
      "Discard your stage change?",
      "Your stage selection hasn’t been saved.",
      [
        { text: "Keep editing", style: "cancel" },
        { text: "Discard", style: "destructive", onPress: onBack },
      ],
    );
  }
  const goBackFromAndroid = useEffectEvent(goBack);
  useEffect(() => {
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      goBackFromAndroid();
      return true;
    });
    return () => back.remove();
  }, []);

  async function save(selection = draft) {
    if (!selection || working || conflict) return;
    const withdrawalReason = selection.withdrawalReason?.trim();
    if (selection.stage === "Withdrawn" && !withdrawalReason) return;
    setWorking(true);
    setError("");
    try {
      await onSaveStage({ id, ...selection, withdrawalReason });
      setDraft(undefined);
      setSaved(true);
    } catch (caught) {
      if (caught instanceof WorkspaceError && caught.status === 409) {
        setConflict(true);
        setError(
          "Your workspace changed elsewhere. Load the latest stage before applying your selection.",
        );
      } else {
        setError(
          caught instanceof Error
            ? caught.message
            : "Couldn’t save this stage. Try again.",
        );
      }
    } finally {
      setWorking(false);
    }
  }

  function selectStage(stage: Stage) {
    setPicking(false);
    setError("");
    setSaved(false);
    if (stage === application?.stage) {
      setDraft(undefined);
      return;
    }
    const selection = {
      stage,
      revision,
      ...(stage === "Withdrawn" && {
        withdrawalReason: application?.withdrawalReason ?? "",
      }),
    };
    setDraft(selection);
    if (stage !== "Withdrawn") void save(selection);
  }

  async function reload() {
    if (!refresh || !draft) return;
    const next = await refresh();
    if (!next) {
      setError(
        "Couldn’t load the latest workspace. Your stage selection is still here.",
      );
      return;
    }
    setConflict(false);
    setDraft((current) => current && { ...current, revision: next.revision });
    setError("");
  }

  return (
    <>
      <ScrollView
        style={styles.fill}
        contentContainerStyle={styles.screen}
        keyboardShouldPersistTaps="handled"
      >
        <Pressable
          accessibilityRole="button"
          onPress={goBack}
          style={styles.back}
        >
          <ArrowLeft size={18} color={theme.accentInk} />
          <Type variant="label" tone="accentInk">
            Back
          </Type>
        </Pressable>
        {application ? (
          <>
            <View style={styles.detailHeading}>
              <CompanyLogo
                name={application.company}
                domain={
                  store.companies.find(
                    (company) => company.name === application.company,
                  )?.domain
                }
                getToken={getToken}
              />
              <View style={styles.rowLabels}>
                <Type variant="title" accessibilityRole="header">
                  {application.company}
                </Type>
                <Type tone="muted">{application.role}</Type>
              </View>
              <ApplicationActions
                application={application}
                store={store}
                revision={revision}
                refresh={refresh}
                saveChange={saveChange}
                onDeleted={onBack}
                disabled={working || refreshing}
              />
            </View>
            <View
              style={[
                styles.stageDropdown,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Application stage, ${draft?.stage ?? application.stage}`}
                accessibilityState={{
                  expanded: picking,
                  disabled: working || refreshing || conflict,
                  busy: working,
                }}
                disabled={working || refreshing || conflict}
                onPress={() => setPicking(!picking)}
                style={styles.stageTrigger}
              >
                <StageBadge stage={draft?.stage ?? application.stage} />
                <ChevronDown size={16} color={theme.muted} />
              </Pressable>
              <OptionReveal open={picking}>
                <ScrollView
                  nestedScrollEnabled
                  overScrollMode="never"
                  keyboardShouldPersistTaps="handled"
                  style={styles.stageOptions}
                >
                  {stages.map((stage) => (
                    <OptionRow
                      key={stage}
                      label={stage}
                      selected={stage === (draft?.stage ?? application.stage)}
                      onPress={() => selectStage(stage)}
                    />
                  ))}
                </ScrollView>
              </OptionReveal>
            </View>
            {draft && !working && (
              <Panel compact>
                {draft.stage === "Withdrawn" && (
                  <>
                    <Type variant="label">Reason for withdrawal</Type>
                    <TextInput
                      accessibilityLabel="Reason for withdrawal"
                      multiline
                      maxLength={200000}
                      value={draft.withdrawalReason}
                      editable={!working && !refreshing}
                      onChangeText={(withdrawalReason) =>
                        setDraft(
                          (current) =>
                            current && { ...current, withdrawalReason },
                        )
                      }
                      style={[
                        styles.reasonInput,
                        {
                          color: theme.text,
                          borderColor: theme.border,
                          backgroundColor: theme.canvas,
                        },
                      ]}
                    />
                  </>
                )}
                {error ? (
                  <Type tone="negative" accessibilityLiveRegion="polite">
                    {error}
                  </Type>
                ) : null}
                {conflict ? (
                  <Button
                    label="Load latest workspace"
                    busy={refreshing}
                    onPress={() => void reload()}
                  />
                ) : (
                  <Button
                    label="Save stage"
                    busy={working}
                    disabled={
                      refreshing ||
                      (draft.stage === "Withdrawn" &&
                        !draft.withdrawalReason?.trim())
                    }
                    onPress={() => void save()}
                  />
                )}
                <Button
                  secondary
                  label="Cancel change"
                  disabled={working || refreshing}
                  onPress={() => {
                    setDraft(undefined);
                    setConflict(false);
                    setError("");
                  }}
                />
              </Panel>
            )}
            {saved && (
              <Type tone="positive" accessibilityLiveRegion="polite">
                Stage saved.
              </Type>
            )}
            <Panel>
              <Type variant="heading">Application overview</Type>
              {[
                ["Location", application.location],
                ["Employment", application.employment],
                ["Source", application.source],
                [
                  "Applied",
                  application.applied && formatDate(application.applied),
                ],
              ]
                .filter(([, value]) => value)
                .map(([label, value]) => (
                  <View key={label} style={styles.sectionHeading}>
                    <Type tone="muted">{label}</Type>
                    <Type variant="label" style={styles.detailValue}>
                      {value}
                    </Type>
                  </View>
                ))}
              {application.stage === "Withdrawn" &&
              application.withdrawalReason ? (
                <>
                  <Type variant="label">Reason for withdrawal</Type>
                  <Type tone="muted">{application.withdrawalReason}</Type>
                </>
              ) : null}
              {application.url && safeUrl(application.url) ? (
                <AsyncAction
                  label="Open job posting"
                  run={() => Linking.openURL(safeUrl(application.url))}
                />
              ) : null}
            </Panel>
            {(application.followUpDone ||
              nextAction(application, followUpDays) === "Follow up") && (
              <Panel>
                <Type variant="heading">Follow-up</Type>
                <Type tone="muted">
                  {application.followUpDone ? "Completed" : "Due"}
                </Type>
                <AsyncAction
                  label={
                    application.followUpDone
                      ? "Reopen follow-up"
                      : "Mark follow-up complete"
                  }
                  run={() =>
                    saveChange(
                      (latest) =>
                        changeApplication(latest, id, (item) => ({
                          ...item,
                          followUpDone: !application.followUpDone,
                        })),
                      revision,
                    )
                  }
                />
              </Panel>
            )}
            <ApplicationActivities
              application={application}
              revision={revision}
              refresh={refresh}
              saveChange={saveChange}
            />
            {getToken && (
              <ResumePanel
                application={application}
                revision={revision}
                getToken={getToken}
                saveChange={saveChange}
              />
            )}
            <ApplicationExports application={application} />
          </>
        ) : (
          <Message title="Application unavailable">
            <Type tone="muted">
              This application may have been removed on another device.
            </Type>
            {draft && (
              <Type tone="muted">Your selected stage was {draft.stage}.</Type>
            )}
          </Message>
        )}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  accountButton: {
    minWidth: 44,
    minHeight: 44,
    justifyContent: "center",
    alignItems: "center",
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  avatarPhoto: { position: "absolute", top: 0, left: 0, width: 36, height: 36 },
  screen: {
    width: "100%",
    maxWidth: 680,
    alignSelf: "center",
    padding: 16,
    paddingVertical: 10,
    gap: 10,
  },
  metrics: {
    flexDirection: "row",
    borderRadius: 14,
    borderWidth: 1,
    overflow: "hidden",
  },
  metric: {
    flex: 1,
    minHeight: 106,
    paddingHorizontal: 10,
    paddingVertical: 16,
    justifyContent: "center",
    gap: 5,
  },
  metricValue: { flexDirection: "row", alignItems: "center", gap: 6 },
  sectionHeading: {
    flexDirection: "row",
    gap: 9,
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
  },
  textAction: {
    flexDirection: "row",
    gap: 5,
    alignItems: "center",
    minHeight: 34,
  },
  listAdd: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 44,
    paddingHorizontal: 8,
    borderRadius: 8,
    gap: 4,
  },
  actionLabel: { fontFamily: font.semibold },
  summaryRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 44,
    borderTopWidth: 1,
    paddingVertical: 3,
  },
  appRow: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 49 },
  rowLabels: { flex: 1, minWidth: 0 },
  floatingRow: { alignItems: "center", paddingVertical: 5 },
  floatingAdd: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    elevation: 3,
  },
  nav: {
    width: "100%",
    maxWidth: 680,
    alignSelf: "center",
    flexDirection: "row",
    paddingHorizontal: 8,
    paddingBottom: 4,
  },
  tab: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 49,
    gap: 2,
    paddingHorizontal: 1,
  },
  tabIcon: { borderRadius: 7, paddingHorizontal: 10, paddingVertical: 4 },
  tabText: { textAlign: "center" },
  listHeader: { gap: 12 },
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderRadius: 7,
    paddingHorizontal: 12,
  },
  searchInput: {
    flex: 1,
    minHeight: 46,
    paddingVertical: 8,
    fontFamily: font.body,
    fontSize: 14,
  },
  filters: { flexDirection: "row", gap: 8 },
  filter: {
    minHeight: 44,
    paddingHorizontal: 14,
    justifyContent: "center",
    borderRadius: 7,
    borderWidth: 1,
  },
  back: {
    alignSelf: "flex-start",
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  detailValue: { flexShrink: 1, textAlign: "right" },
  detailHeading: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  stageDropdown: {
    alignSelf: "flex-start",
    minWidth: 148,
    borderWidth: 1,
    borderRadius: 10,
    overflow: "hidden",
  },
  stageTrigger: {
    minHeight: 44,
    paddingHorizontal: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  stageOptions: { height: 196 },
  reasonInput: {
    minHeight: 80,
    padding: 10,
    borderRadius: 6,
    borderWidth: 1,
    textAlignVertical: "top",
    fontFamily: font.body,
    fontSize: 14,
  },
});
