"use client";
import { HoundMark } from "@/components/hound-mark";

import {
  createContext,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import {
  ArrowDown,
  ArrowUpDown,
  Bell,
  BriefcaseBusiness,
  Building2,
  ArrowUp,
  CalendarDays,
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Download,
  Ellipsis,
  Maximize2,
  Pencil,
  ExternalLink,
  JobBoardsIcon,
  OverviewIcon,
  StackSimple,
  ChatsTeardrop,
  ListFilter,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Settings2,
  Sun,
  Trash2,
  Upload,
  X,
} from "./hound-icons";
import clsx from "clsx";
import {
  active,
  Application,
  applicationDeletionDeadline,
  applicationDeletionExpired,
  archivedStages,
  Company,
  companyDeletionPrompt,
  Round,
  day,
  deleteCompany,
  emptyStore,
  formatDate,
  ghostingReviewDue,
  nextAction,
  safeUrl,
  Stage,
  stages,
  Store,
  terminal,
  validStore,
} from "@/lib/domain";
import { readFile, removeFiles, saveFile } from "@/lib/files";
import {
  downloadResume,
  previewResume,
  uploadResume,
} from "@/lib/resume-client";
import { resumeContentType, resumeSizeLimit } from "@/lib/resume-types";
import { downloadMarkdown, exportRoundNotes } from "@/lib/notes";
import { EMPLOYMENT_TYPES, WORK_MODES } from "@/lib/options";
import { MarkdownNote } from "./markdown-note";
import {
  CompanySelect,
  CountrySelect,
  LocationSelect,
  SourceSelect,
} from "./application-fields";
import { removeFixtures } from "@/lib/fixtures";
import { companyWebsite } from "@/lib/company-logo";
import { WebsiteFavicon } from "./website-favicon";
import { workspacePath } from "@/lib/routes";
import {
  workspaceThemeCookie,
  workspaceThemeMaxAge,
  type WorkspaceTheme,
} from "@/lib/workspace-theme";
import { CompanyBranding } from "./company-branding";
import { RareUiBounceNav } from "./rare-ui-bounce-nav";
import "./workspace.css";
import "./workspace-revamp.css";
import "./workspace-navigation.css";
import "./workspace-floating-sidebar.css";
import "./workspace-theme.css";
import "./email-reminders.css";
import { localCalendarDate } from "@/lib/email-reminders";
import {
  EmailReminderSettings,
  type EmailReminders,
} from "./email-reminder-settings";
import {
  boardCheckDue,
  changeBoardFrequency,
  initializeBoardTracking,
  markBoardChecked,
} from "@/lib/job-board-schedule";
import {
  JobBoardDetails,
  JobBoardForm,
  JobBoardRow,
} from "./workspace-job-boards";

type Page =
  | "Overview"
  | "Applications"
  | "Interviews"
  | "Companies"
  | "Job boards"
  | "Settings";
const applicationViews = [
  "Active",
  "All applications",
  "Saved",
  "Follow-ups",
  "Offers",
  "Archived",
] as const;
type ApplicationView = (typeof applicationViews)[number];
const applicationViewStages: Partial<Record<ApplicationView, Stage>> = {
  Saved: "Saved",
  Offers: "Offer",
};
const openStages = stages.filter((stage) => !archivedStages.includes(stage));
type CloudWorkspace = {
  resumesEnabled: boolean;
  flush: () => Promise<boolean>;
  saved: boolean;
};
const navigation = [
  { name: "Overview", icon: OverviewIcon },
  { name: "Applications", icon: StackSimple },
  { name: "Interviews", icon: ChatsTeardrop },
  { name: "Companies", icon: Building2 },
  { name: "Job boards", icon: JobBoardsIcon },
] as const;
const CompanyDirectory = createContext<{ companies: Company[]; preview: boolean }>({
  companies: [],
  preview: false,
});
const mobileNavigationQuery = "(max-width: 760px)";
function Logo({ name }: { name: string }) {
  const { companies, preview } = useContext(CompanyDirectory);
  return (
    <WebsiteFavicon
      url={companies.find((company) => company.name === name)?.domain ?? ""}
      name={name}
      className="company-logo"
      imageClassName="company-favicon"
      discover={!preview}
    />
  );
}
function StageSelect({
  stage,
  label,
  onChange,
}: {
  stage: Stage;
  label: string;
  onChange: (stage: Stage) => void;
}) {
  return (
    <select
      className={clsx("stage-select", stage.toLowerCase())}
      aria-label={label}
      value={stage}
      onClick={(event) => event.stopPropagation()}
      onChange={(event) => onChange(event.target.value as Stage)}
    >
      {stages.map((option) => (
        <option key={option}>{option}</option>
      ))}
    </select>
  );
}
function RoundStatusSelect({
  round,
  onChange,
}: {
  round: Round;
  onChange: (status: Round["status"]) => void;
}) {
  return (
    <select
      className="round-status-select"
      aria-label={`Status of ${round.title}`}
      title={round.title}
      value={round.status}
      onClick={(event) => event.stopPropagation()}
      onChange={(event) => onChange(event.target.value as Round["status"])}
    >
      <option>Upcoming</option>
      <option>Completed</option>
      <option>Skipped</option>
    </select>
  );
}
function download(data: Blob, name: string) {
  const url = URL.createObjectURL(data);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function Workspace({
  storageKey = "hound-web-v1",
  preferredCountry = "India",
  account,
  previewAccount,
  preview = false,
  previewTheme = "light",
  previewSidebar = false,
  initialPage = "Overview",
  initialTheme = "light",
  controlledStore,
  onStoreChange,
  accountFirstRunKey,
  cloud,
  emailReminders,
}: {
  storageKey?: string;
  preferredCountry?: string;
  account?: {
    name: string;
    email?: string;
    menu: React.ReactNode;
    settings: React.ReactNode;
  };
  previewAccount?: React.ReactNode;
  preview?: boolean;
  previewTheme?: WorkspaceTheme;
  previewSidebar?: boolean;
  initialPage?: Page;
  initialTheme?: WorkspaceTheme;
  controlledStore?: Store;
  onStoreChange?: React.Dispatch<React.SetStateAction<Store>>;
  accountFirstRunKey?: string;
  cloud?: CloudWorkspace;
  emailReminders?: EmailReminders;
}) {
  const [localStore, setLocalStore] = useState<Store>(emptyStore);
  const store = controlledStore ?? localStore;
  const setStore = onStoreChange ?? setLocalStore;
  const applications = useMemo(
    () => store.applications.filter((a) => !a.deletedAt),
    [store.applications],
  );
  const [loaded, setLoaded] = useState(preview || Boolean(cloud));
  const [page, setPage] = useState<Page>(initialPage);
  const [theme, setTheme] = useState(initialTheme);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All stages");
  const [selectedTab, setTab] = useState<ApplicationView | null>(null);
  const activeApplicationCount = applications.filter(active).length;
  const defaultTab =
    page === "Applications" && activeApplicationCount > 0
      ? "Active"
      : "All applications";
  const tab = selectedTab ?? defaultTab;
  const [sort, setSort] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [roundCompletion, setRoundCompletion] = useState<{
    applicationId: string;
    roundId: string;
  } | null>(null);
  const [modal, setModal] = useState<
    | "application"
    | "board"
    | "company-delete"
    | { boardId: string }
    | { withdrawalId: string }
    | null
  >(null);
  const [withdrawalDraft, setWithdrawalDraft] = useState<FormData | null>(null);
  const addApplicationSubmit = useRef<HTMLButtonElement>(null);
  const [emailRequestSent, setEmailRequestSent] = useState(false);
  const [firstApplicationId, setFirstApplicationId] = useState<string | null>(null);
  const [firstActionHintDismissed, setFirstActionHintDismissed] = useState(true);
  const [toast, setToast] = useState("");
  const [workspaceTime, setWorkspaceTime] = useState(0);
  const [reminders, setReminders] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [selectedCompany, setCompany] = useState<string | null>(null);
  const [editingCompany, setEditingCompany] = useState(false);
  const companyProfile = store.companies.find(
    (entry) => entry.name === selectedCompany,
  );
  const company = companyProfile?.name ?? null;
  const removedCompanyFiles = useRef(new Set<string>());
  const [tablePage, setTablePage] = useState(0);
  const searchRef = useRef<HTMLInputElement>(null);
  const sidebarId = useId();
  const sidebarRef = useRef<HTMLElement>(null);
  const previewPaneRef = useRef<HTMLDivElement>(null);
  const mobileMenuRef = useRef<HTMLButtonElement>(null);
  const mobileCloseRef = useRef<HTMLButtonElement>(null);
  const headingRef = useRef<HTMLElement>(null);
  const dataHeadingRef = useRef<HTMLHeadingElement>(null);
  const firstSaveAnnounced = useRef(false);
  const sidebarPreference = `${storageKey}:sidebar`;
  const firstRunKey = preview
    ? undefined
    : cloud
      ? accountFirstRunKey
      : `${storageKey}:onboarding`;
  const showFirstApplication =
    Boolean(firstRunKey) && !firstApplicationId && applications.length === 0;
  const showWorkspaceSidebar = !preview || previewSidebar;
  const Content = preview ? "div" : "main";
  const PageTitle = preview ? "div" : "h1";
  useEffect(() => {
    if (preview) return;
    try {
      setCollapsed(localStorage.getItem(sidebarPreference) === "collapsed");
    } catch {
      // The control is still usable when browser storage is unavailable.
    }
  }, [preview, sidebarPreference]);
  useEffect(() => {
    if (!firstRunKey) return;
    try {
      setFirstActionHintDismissed(
        localStorage.getItem(firstRunKey) === "dismissed",
      );
    } catch {
      setFirstActionHintDismissed(false);
    }
  }, [firstRunKey]);
  useEffect(() => {
    if (previewSidebar) previewPaneRef.current?.scrollTo(0, 0);
  }, [company, page, previewSidebar, selected]);
  useEffect(() => {
    if (!mobile) return;
    mobileCloseRef.current?.focus();
    const viewport = window.matchMedia(mobileNavigationQuery);
    function dismissOnDesktop(event: MediaQueryListEvent) {
      if (!event.matches) setMobile(false);
    }
    viewport.addEventListener("change", dismissOnDesktop);
    return () => viewport.removeEventListener("change", dismissOnDesktop);
  }, [mobile]);

  function toggleSidebar() {
    const next = !collapsed;
    setCollapsed(next);
    if (preview) return;
    try {
      localStorage.setItem(sidebarPreference, next ? "collapsed" : "expanded");
    } catch {
      // Keep the current in-memory preference.
    }
  }

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    const secure = window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${workspaceThemeCookie}=${next}; Path=/; Max-Age=${workspaceThemeMaxAge}; SameSite=Lax${secure}`;
  }

  function closeMobileNavigation() {
    setMobile(false);
    requestAnimationFrame(() => mobileMenuRef.current?.focus());
  }

  function handleSidebarKey(event: ReactKeyboardEvent<HTMLElement>) {
    if (!mobile || event.defaultPrevented) return;
    if (event.key === "Escape") {
      event.preventDefault();
      closeMobileNavigation();
    }
    if (event.key !== "Tab") return;
    const focusable = Array.from(
      sidebarRef.current?.querySelectorAll<HTMLElement>(
        'button:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])',
      ) ?? [],
    ).filter((element) => element.getClientRects().length > 0);
    const next = event.shiftKey ? focusable.at(-1) : focusable[0];
    const edge = event.shiftKey ? focusable[0] : focusable.at(-1);
    if (document.activeElement === edge && next) {
      event.preventDefault();
      next.focus();
    }
  }
  useEffect(() => {
    if (preview || cloud) return;
    try {
      const raw = localStorage.getItem(storageKey);
      const parsed = raw ? JSON.parse(raw) : null;
      const initial = {
        ...emptyStore(),
        settings: { ...emptyStore().settings, country: preferredCountry },
      };
      if (validStore(parsed)) {
        const saved = removeFixtures(parsed);
        const today = day();
        setStore({
          ...saved,
          boards: saved.boards.map((board) =>
            initializeBoardTracking(board, today),
          ),
        });
      } else {
        setStore(initial);
      }
    } catch {
      setToast("Could not read saved data. Your browser may restrict storage.");
    }
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (preview || cloud) return;
    if (!loaded) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(store));
    } catch {
      setToast(
        "Changes could not be saved. Export your workspace from Settings.",
      );
      return;
    }
    if (removedCompanyFiles.current.size) {
      const retainedFiles = new Set(
        store.applications.map((app) => app.resumeId),
      );
      const files = [...removedCompanyFiles.current].filter(
        (id) => !retainedFiles.has(id),
      );
      removedCompanyFiles.current.clear();
      void removeFiles(files).catch(() =>
        setToast(
          "The company was deleted, but its local resume files could not be removed.",
        ),
      );
    }
  }, [store, loaded]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 4500);
    return () => clearTimeout(t);
  }, [toast]);
  useEffect(() => {
    if (preview) return;
    const checkTime = () => setWorkspaceTime(Date.now());
    checkTime();
    const timer = window.setInterval(checkTime, 60_000);
    window.addEventListener("focus", checkTime);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", checkTime);
    };
  }, [preview]);
  useEffect(() => {
    if (!loaded || preview || cloud || !workspaceTime) return;
    const expired = store.applications.filter((a) =>
      applicationDeletionExpired(a, workspaceTime),
    );
    if (!expired.length) return;
    const expiredIds = new Set(expired.map((a) => a.id));
    const retainedFiles = new Set(
      store.applications
        .filter((a) => !expiredIds.has(a.id))
        .map((a) => a.resumeId),
    );
    const files = expired.flatMap((a) =>
      a.resumeId && !retainedFiles.has(a.resumeId) ? [a.resumeId] : [],
    );
    let cancelled = false;
    void removeFiles(files)
      .then(() => {
        if (cancelled) return;
        setStore((s) => ({
          ...s,
          applications: s.applications.filter(
            (a) => !applicationDeletionExpired(a, workspaceTime),
          ),
        }));
      })
      .catch(() => console.error("Recycle bin cleanup could not run"));
    return () => {
      cancelled = true;
    };
  }, [cloud, loaded, preview, setStore, store.applications, workspaceTime]);
  useEffect(() => setTablePage(0), [query, filter, tab, company, page]);
  const update = (id: string, patch: Partial<Application>) =>
    setStore((s) => ({
      ...s,
      applications: s.applications.map((a) =>
        a.id === id ? { ...a, ...patch, updated: day() } : a,
      ),
    }));
  const changeApplicationStage = (application: Application, stage: Stage) => {
    if (stage === application.stage) return;
    if (stage === "Withdrawn") {
      setModal({ withdrawalId: application.id });
    } else {
      update(application.id, { stage });
    }
  };
  const updateRoundStatus = (
    application: Application,
    id: string,
    status: Round["status"],
  ) => {
    update(application.id, {
      rounds: application.rounds.map((round) =>
        round.id === id ? { ...round, status } : round,
      ),
    });
    if (
      page === "Overview" &&
      status === "Completed" &&
      application.rounds.some(
        (round) => round.id === id && round.status === "Upcoming",
      )
    ) {
      setRoundCompletion({ applicationId: application.id, roundId: id });
      setSelected(application.id);
    }
  };
  const updateCompany = (name: string, patch: Partial<Company>) =>
    setStore((store) => ({
      ...store,
      companies: store.companies.map((company) =>
        company.name === name ? { ...company, ...patch } : company,
      ),
      applications: store.applications.map((application) =>
        application.company === name
          ? { ...application, updated: day() }
          : application,
      ),
    }));
  const removeCompany = async (name: string) => {
    if (!cloud && !preview) {
      for (const app of store.applications) {
        if (app.company === name && app.resumeId)
          removedCompanyFiles.current.add(app.resumeId);
      }
    }
    setStore((current) => deleteCompany(current, name));
    setModal(null);
    setEditingCompany(false);
    setCompany(null);
    requestAnimationFrame(() => headingRef.current?.focus());
    if (!cloud || (await cloud.flush())) setToast("Company deleted");
  };
  const navigate = (p: Page) => {
    setRoundCompletion(null);
    setPage(p);
    setTab(null);
    setFilter("All stages");
    setQuery("");
    setCompany(null);
    setEditingCompany(false);
    setMobile(false);
    setSelected(null);
    setReminders(false);
    if (!preview) window.scrollTo(0, 0);
    if (mobile) requestAnimationFrame(() => headingRef.current?.focus());
  };
  const closeEmailRequest = () => {
    setEmailRequestSent(false);
    requestAnimationFrame(() =>
      document.getElementById("email-reminders-heading")?.focus(),
    );
  };
  const rounds = applications
    .flatMap((a) =>
      a.rounds
        .filter((r) => r.status === "Upcoming")
        .map((r) => ({ ...r, application: a })),
    )
    .sort((a, b) => a.date.localeCompare(b.date));
  const followups = applications.filter(
    (a) =>
      !archivedStages.includes(a.stage) &&
      nextAction(a, store.settings.followUpDays) === "Follow up",
  );
  const boardTimeZone = emailReminders?.data?.preferences.timeZone;
  const currentBoardDate = () =>
    boardTimeZone ? localCalendarDate(boardTimeZone) : day();
  const boardToday = currentBoardDate();
  const editingBoard =
    modal && typeof modal === "object" && "boardId" in modal
      ? store.boards.find(({ id }) => id === modal.boardId)
      : undefined;
  const withdrawingApplication =
    modal && typeof modal === "object" && "withdrawalId" in modal
      ? applications.find(({ id }) => id === modal.withdrawalId)
      : undefined;
  const dueBoards = store.boards.filter((board) =>
    boardCheckDue(board, boardToday),
  );
  const reminderCount =
    followups.length +
    dueBoards.length +
    rounds.filter((r) => r.date <= day()).length;
  const current = applications.find((a) => a.id === selected);
  const reviewDate = workspaceTime ? day() : "";
  const inactivityReview =
    !preview && reviewDate
      ? applications.find((a) => ghostingReviewDue(a, reviewDate))
      : undefined;
  const resolveInactivityReview = (review: Application, archive: boolean) => {
    const today = day();
    const updated = cloud ? new Date().toISOString().slice(0, 10) : today;
    setStore((s) => {
      const application = s.applications.find((a) => a.id === review.id);
      if (
        !application ||
        application.updated !== review.updated ||
        !ghostingReviewDue(application, today)
      )
        return s;

      return {
        ...s,
        applications: s.applications.map((a) =>
          a.id === application.id
            ? { ...a, stage: archive ? "Ghosted" : a.stage, updated }
            : a,
        ),
      };
    });
  };
  const cloudSaved = cloud?.saved;
  useEffect(() => {
    if (
      cloudSaved &&
      firstApplicationId &&
      !firstSaveAnnounced.current &&
      applications.some((application) => application.id === firstApplicationId)
    ) {
      firstSaveAnnounced.current = true;
      setToast("First application saved");
    }
  }, [cloudSaved, firstApplicationId, applications]);
  const scopedApplications = useMemo(
    () =>
      company
        ? applications.filter((a) => a.company === company)
        : applications,
    [applications, company],
  );
  const offerCount = applications.filter((a) => a.stage === "Offer").length;
  const availableViews = applicationViews.filter((view) => {
    const stage = applicationViewStages[view];
    return !stage || scopedApplications.some((a) => a.stage === stage);
  });
  if (!availableViews.includes(tab)) setTab(null);
  const viewStage = applicationViewStages[tab];
  const showingArchive = tab === "Archived";
  const openApplicationCount = scopedApplications.filter((a) =>
    openStages.includes(a.stage),
  ).length;
  const results = useMemo(
    () =>
      scopedApplications
        .filter(
          (a) =>
            archivedStages.includes(a.stage) === showingArchive &&
            (filter === "All stages" || a.stage === filter) &&
            (tab !== "Active" || active(a)) &&
            (!viewStage || a.stage === viewStage) &&
            (tab !== "Follow-ups" ||
              nextAction(a, store.settings.followUpDays) === "Follow up") &&
            `${a.company} ${a.role} ${a.location}`
              .toLowerCase()
              .includes(query.toLowerCase()),
        )
        .sort((a, b) => (sort ? b.updated.localeCompare(a.updated) : 0)),
    [
      scopedApplications,
      store.settings.followUpDays,
      showingArchive,
      filter,
      tab,
      viewStage,
      query,
      sort,
    ],
  );
  const safePage = Math.min(
    tablePage,
    Math.max(0, Math.ceil(results.length / 7) - 1),
  );
  const closeAddApplication = () => {
    if (withdrawalDraft) {
      setWithdrawalDraft(null);
      requestAnimationFrame(() => addApplicationSubmit.current?.focus());
    } else {
      setModal(null);
    }
  };
  const addApplication = (data: FormData, withdrawalReason?: string) => {
    const name = String(data.get("company") || "").trim();
    const role = String(data.get("role") || "").trim();
    if (!name || !role) return;
    const existing = store.companies.find(
      (c) => c.name.toLowerCase() === name.toLowerCase(),
    );
    const canonical = existing?.name || name;
    const app: Application = {
      id: crypto.randomUUID(),
      company: canonical,
      role,
      stage: data.get("stage") as Stage,
      location: String(data.get("location") || ""),
      source: String(data.get("source") || ""),
      url: String(data.get("url") || ""),
      applied: String(data.get("applied") || ""),
      updated: day(),
      employment: String(data.get("employment") || "Full-time"),
      nextAction: "",
      followUpDone: false,
      resumeId: null,
      resumeName: "",
      notes: "",
      offer: "",
      rejection: "",
      withdrawalReason,
      rounds: [],
    };
    setStore((s) => ({
      ...s,
      applications: [app, ...s.applications],
      companies: existing
        ? s.companies
        : [
            ...s.companies,
            { name: canonical, domain: "", overview: "", notes: "" },
          ],
    }));
    setWithdrawalDraft(null);
    setModal(null);
    if (showFirstApplication) {
      setFirstApplicationId(app.id);
      if (!cloud) setToast("First application saved");
    } else {
      setToast("Application added");
    }
    setSelected(app.id);
  };
  const notification = toast && (
    <div className="toast" role="status">
      <Check size={17} />
      <span>{toast}</span>
      <button
        className="icon-button"
        onClick={() => setToast("")}
        aria-label="Dismiss message"
      >
        <X size={15} />
      </button>
    </div>
  );
  const hasApplicationFilters =
    Boolean(query) ||
    filter !== "All stages" ||
    (tab !== "Active" && tab !== "All applications");
  const onlyArchivedApplications =
    !hasApplicationFilters &&
    openApplicationCount === 0 &&
    scopedApplications.length > 0;
  const noActiveApplications =
    !hasApplicationFilters && tab === "Active" && openApplicationCount > 0;
  const table = (
    <section className="table-card">
      <div className="table-title">
        <h2>
          {company
            ? `${company} applications`
            : page === "Overview"
              ? "Applications"
              : tab}
          <span className="count">{results.length}</span>
        </h2>
        {page === "Overview" && (
          <button
            className="text-button"
            onClick={() => navigate("Applications")}
          >
            View all <ChevronRight size={15} />
          </button>
        )}
      </div>
      <div className="table-tabs" role="group" aria-label="Application view">
        {availableViews.map((t) => (
          <button
            type="button"
            aria-pressed={tab === t}
            className={tab === t ? "chosen" : ""}
            key={t}
            onClick={() => {
              if (
                applicationViewStages[t] ||
                (t === "Archived") !== showingArchive
              )
                setFilter("All stages");
              setTab(t);
            }}
          >
            {t}
            {preview && t === "All applications" && (
              <span>{openApplicationCount}</span>
            )}
          </button>
        ))}
      </div>
      <div className="table-tools">
        <label className="search">
          <Search size={17} />
          <input
            ref={searchRef}
            placeholder="Search applications…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search applications"
          />
          {query && (
            <button aria-label="Clear search" onClick={() => setQuery("")}>
              <X size={14} />
            </button>
          )}
        </label>
        <div className="tool-group">
          {!viewStage && (
            <label className="select-button">
              <ListFilter size={15} />
              <select
                aria-label="Filter by stage"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              >
                <option>All stages</option>
                {(showingArchive ? archivedStages : openStages).map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
          )}
          <button
            className={clsx("button small", sort && "pressed")}
            onClick={() => setSort(!sort)}
            aria-pressed={sort}
          >
            <ArrowUpDown size={15} /> Last updated
          </button>
        </div>
      </div>
      <div
        className="table-scroll"
        role="region"
        aria-label="Application results"
        tabIndex={0}
      >
        <table>
          <thead>
            <tr>
              <th>Company & role</th>
              <th>Status</th>
              <th>Next action</th>
              <th>Applied</th>
              <th>Last updated</th>
              <th aria-label="Open application" />
            </tr>
          </thead>
          <tbody>
            {results.slice(safePage * 7, safePage * 7 + 7).map((a) => {
              return (
                <tr key={a.id} onClick={() => setSelected(a.id)}>
                  <td>
                    <div className="company-cell">
                      <Logo name={a.company} />
                      <div>
                        <button
                          className="row-link"
                          onClick={() => setSelected(a.id)}
                        >
                          {a.company}
                        </button>
                        <span>{a.role}</span>
                      </div>
                    </div>
                  </td>
                  <td className="application-stage-cell">
                    <StageSelect
                      stage={a.stage}
                      label={`Stage for ${a.company} · ${a.role}`}
                      onChange={(stage) => changeApplicationStage(a, stage)}
                    />
                  </td>
                  <td>
                    <span
                      className={clsx(
                        "action-text",
                        nextAction(a, store.settings.followUpDays) ===
                          "Follow up" && "due",
                      )}
                    >
                      {nextAction(a, store.settings.followUpDays) || (
                        <span className="muted">—</span>
                      )}
                    </span>
                  </td>
                  <td className="date-cell">
                    {company && a.applied
                      ? new Date(`${a.applied}T12:00:00`).toLocaleDateString(
                          "en-US",
                          { month: "short", day: "numeric", year: "numeric" },
                        )
                      : formatDate(a.applied)}
                  </td>
                  <td className="date-cell">
                    {a.updated ? (
                      <time dateTime={a.updated} title={a.updated}>
                        {formatDate(a.updated)}
                      </time>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td>
                    <button
                      className="icon-button row-open"
                      aria-label={`Open ${a.company} application`}
                      onClick={() => setSelected(a.id)}
                    >
                      <ChevronRight size={16} />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {!results.length && (
        <div className="empty">
          <BriefcaseBusiness size={26} />
          <h3>
            {onlyArchivedApplications
              ? "No open applications"
              : noActiveApplications
                ? "No active applications"
              : hasApplicationFilters
              ? "No matching applications"
              : "No applications yet"}
          </h3>
          <p>
            {onlyArchivedApplications
              ? "Your closed applications are in Archived."
              : noActiveApplications
                ? "Find saved roles and offers in All applications."
              : hasApplicationFilters
              ? "Try another search or clear your filters."
              : "Add an application to track its status and next steps."}
          </p>
          {onlyArchivedApplications ? (
            <button className="button" onClick={() => setTab("Archived")}>
              View archived
            </button>
          ) : noActiveApplications ? (
            <button className="button" onClick={() => setTab("All applications")}>
              View all applications
            </button>
          ) : hasApplicationFilters ? (
            <button
              className="button"
              onClick={() => {
                setQuery("");
                setFilter("All stages");
                if (!viewStage) setTab(null);
                searchRef.current?.focus();
              }}
            >
              Clear filters
            </button>
          ) : (
            <button className="button" onClick={() => setModal("application")}>
              <Plus size={15} /> Add application
            </button>
          )}
        </div>
      )}
      <div className="table-footer">
        <span>
          {results.length
            ? `${safePage * 7 + 1}–${Math.min((safePage + 1) * 7, results.length)} of ${results.length} applications`
            : "0 applications"}
        </span>
        <div>
          <button
            className="icon-button"
            aria-label="Previous page"
            disabled={safePage === 0}
            onClick={() => setTablePage(safePage - 1)}
          >
            <ChevronLeft size={16} />
          </button>
          <button
            className="icon-button"
            aria-label="Next page"
            disabled={(safePage + 1) * 7 >= results.length}
            onClick={() => setTablePage(safePage + 1)}
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
    </section>
  );
  if (!loaded)
    return (
      <div className="loading workspace-loading" data-theme={theme}>
        <HoundMark />
        <p>Opening Hound…</p>
      </div>
    );
  const detail = current && (
    <Detail
      key={current.id}
      application={current}
      preview={preview}
      cloud={cloud}
      country={store.settings.country}
      followUpDays={store.settings.followUpDays}
      onDismissFirstActionHint={
        firstRunKey &&
        !firstActionHintDismissed &&
        current.id === firstApplicationId
          ? () => {
              setFirstActionHintDismissed(true);
              try {
                localStorage.setItem(firstRunKey, "dismissed");
              } catch {
                // The hint can still be dismissed for the current visit.
              }
            }
          : undefined
      }
      website={companyWebsite(
        store.companies.find((entry) => entry.name === current.company)
          ?.domain ?? "",
      )}
      onOpenCompany={() => {
        navigate("Companies");
        setCompany(current.company);
        setEditingCompany(true);
        requestAnimationFrame(() => headingRef.current?.focus());
      }}
      completionRoundId={
        roundCompletion?.applicationId === current.id
          ? roundCompletion.roundId
          : undefined
      }
      onFinishCompletion={() => setRoundCompletion(null)}
      onClose={() => {
        setRoundCompletion(null);
        setSelected(null);
      }}
      onUpdate={(patch) => update(current.id, patch)}
      onStageChange={(stage) => changeApplicationStage(current, stage)}
      onDelete={() => {
        if (
          confirm(
            `Move your ${current.role} application at ${current.company} to the Recycle bin? You can restore it for one month.`,
          )
        ) {
          update(current.id, { deletedAt: new Date().toISOString() });
          setSelected(null);
          setToast("Application moved to the Recycle bin");
        }
      }}
      notify={setToast}
    />
  );
  const settingsLabel = (
    <>
      <span className="sidebar-nav-icon">
        <Settings2 size={18} />
      </span>
      <span className="sidebar-item-label">Settings</span>
      <span className="sidebar-tooltip" aria-hidden="true">
        Settings
      </span>
    </>
  );
  return (
    <CompanyDirectory.Provider value={{ companies: store.companies, preview }}>
      <div
        className={clsx(
          "app-layout",
          preview && "preview-workspace",
          showWorkspaceSidebar && "workspace-sidebar",
          current && "has-application-detail",
        )}
        data-theme={preview ? previewTheme : theme}
        data-sidebar-collapsed={collapsed || undefined}
      >
        {mobile && (
          <div
            className="sidebar-scrim"
            aria-hidden="true"
            onClick={closeMobileNavigation}
          />
        )}
        <aside
          id={sidebarId}
          ref={sidebarRef}
          className={clsx("sidebar", mobile && "mobile-open")}
          role={mobile ? "dialog" : undefined}
          aria-modal={mobile || undefined}
          aria-label={mobile ? "Workspace navigation" : undefined}
          onKeyDown={handleSidebarKey}
        >
          <div className="sidebar-header">
            <button
              type="button"
              className="brand"
              aria-label="Hound overview"
              onClick={() => navigate("Overview")}
            >
              <HoundMark />
              <span className="sidebar-wordmark">
                hound<span className="brand-period">.</span>
              </span>
            </button>
            <button
              ref={mobileCloseRef}
              className="icon-button sidebar-close"
              type="button"
              aria-label="Close navigation"
              onClick={closeMobileNavigation}
            >
              <X size={20} aria-hidden="true" />
            </button>
          </div>
          <RareUiBounceNav
            destinations={navigation.map(({ name, icon: Icon }) => ({
              label: name,
              icon: <Icon size={18} />,
              count:
                name === "Applications"
                  ? applications.length
                  : name === "Interviews"
                    ? rounds.length || undefined
                    : undefined,
            }))}
            active={navigation.findIndex(({ name }) => page === name)}
            onSelect={(index) => navigate(navigation[index].name)}
          />
          <div className="sidebar-bottom">
            {previewSidebar ? (
              <a
                href={workspacePath}
                className="nav-item"
                aria-label="Settings (opens workspace)"
              >
                {settingsLabel}
              </a>
            ) : (
              !preview && (
                <button
                  type="button"
                  className={clsx(
                    "nav-item",
                    page === "Settings" && "selected",
                  )}
                  aria-label="Settings"
                  aria-current={page === "Settings" ? "page" : undefined}
                  onClick={() => navigate("Settings")}
                >
                  {settingsLabel}
                </button>
              )
            )}
            {account ? (
              <div className="profile">
                {account.menu}
                <div className="profile-copy">
                  <button
                    className="profile-settings-trigger"
                    type="button"
                    aria-current={page === "Settings" ? "page" : undefined}
                    onClick={() => navigate("Settings")}
                  >
                    <strong>{account.name}</strong>
                    {account.email && <span>{account.email}</span>}
                  </button>
                </div>
              </div>
            ) : previewAccount || (
              <div className="profile local-profile">
                <span className="profile-avatar">
                  {store.settings.name.slice(0, 1) || "Y"}
                </span>
                <div className="profile-copy">
                  <strong>{store.settings.name || "Your account"}</strong>
                  <span>Personal</span>
                </div>
                <button
                  className="icon-button"
                  aria-label="Account settings"
                  onClick={() => navigate("Settings")}
                >
                  <Ellipsis size={18} />
                </button>
              </div>
            )}
          </div>
        </aside>
        <div
          ref={previewPaneRef}
          className="main-shell"
          role={previewSidebar ? "region" : undefined}
          aria-label={previewSidebar ? "Workspace preview" : undefined}
          tabIndex={previewSidebar ? 0 : undefined}
          inert={mobile || undefined}
        >
          <header className="topbar">
            <div>
              <button
                ref={mobileMenuRef}
                className="icon-button mobile-menu"
                type="button"
                aria-label="Open navigation"
                aria-controls={sidebarId}
                aria-expanded={mobile}
                onClick={() => setMobile(true)}
              >
                <Menu size={20} aria-hidden="true" />
              </button>
              {showWorkspaceSidebar && (
                <button
                  className="icon-button sidebar-toggle"
                  type="button"
                  aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                  aria-expanded={!collapsed}
                  aria-controls={sidebarId}
                  title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                  onClick={toggleSidebar}
                >
                  {collapsed ? (
                    <PanelLeftOpen size={19} aria-hidden="true" />
                  ) : (
                    <PanelLeftClose size={19} aria-hidden="true" />
                  )}
                </button>
              )}
              <span className="breadcrumb">
                <button
                  type="button"
                  className="workspace-home"
                  onClick={() => navigate("Overview")}
                >
                  Workspace
                </button>
                <ChevronRight size={13} /> <strong>{page}</strong>
              </span>
            </div>
            <div className="topbar-actions">
              <span className="today">
                {new Date().toLocaleDateString("en-US", {
                  weekday: "short",
                  month: "short",
                  day: "numeric",
                })}
              </span>
              {!preview && (
                <button
                  className="icon-button workspace-theme-toggle"
                  type="button"
                  aria-label="Dark mode"
                  aria-pressed={theme === "dark"}
                  title={
                    theme === "dark"
                      ? "Switch to light mode"
                      : "Switch to dark mode"
                  }
                  onClick={toggleTheme}
                >
                  {theme === "dark" ? (
                    <Sun size={18} aria-hidden="true" />
                  ) : (
                    <Moon size={18} aria-hidden="true" />
                  )}
                </button>
              )}
              <div className="notification-wrap">
                <button
                  className={clsx("icon-button", reminders && "pressed")}
                  aria-label={`Reminders, ${reminderCount} due`}
                  aria-expanded={reminders}
                  onClick={() => setReminders(!reminders)}
                >
                  <Bell size={18} />
                  {reminderCount > 0 && <i />}
                </button>
                {reminders && (
                  <div className="popover">
                    <h3>
                      Reminders <span className="count">{reminderCount}</span>
                    </h3>
                    {!reminderCount && (
                      <p className="muted">You’re all caught up.</p>
                    )}
                    {followups.map((a) => (
                      <button
                        key={a.id}
                        onClick={() => {
                          setSelected(a.id);
                          setReminders(false);
                        }}
                      >
                        <Clock3 size={17} />
                        <span>
                          Follow up with {a.company}
                          <small>{a.role}</small>
                        </span>
                      </button>
                    ))}
                    {rounds
                      .filter((r) => r.date <= day())
                      .map((r) => (
                        <button
                          key={r.id}
                          onClick={() => {
                            setSelected(r.application.id);
                            setReminders(false);
                          }}
                        >
                          <CalendarDays size={17} />
                          <span>
                            {r.title}
                            <small>
                              {r.application.company} · {formatDate(r.date)}
                            </small>
                          </span>
                        </button>
                      ))}
                    {dueBoards.map((b) => (
                      <button key={b.id} onClick={() => navigate("Job boards")}>
                        <JobBoardsIcon size={17} />
                        <span>
                          Check {b.name}
                          <small>Ready for your next check-in</small>
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </header>
          {detail && (
            <Content className="workspace-content application-detail">
              {detail}
            </Content>
          )}
          <Content className="workspace-content" hidden={Boolean(current)}>
            <div className="page-heading">
              <div>
                <PageTitle
                  className="workspace-title"
                  ref={(node) => {
                    headingRef.current = node;
                  }}
                  tabIndex={-1}
                >
                  {company ||
                    (page === "Overview"
                      ? preview
                        ? "Your search, in motion."
                        : "Job search overview"
                      : page)}
                </PageTitle>
                {preview && (
                  <p>
                    {page === "Overview"
                      ? "Your applications, conversations, and what comes next."
                      : "Every opportunity, from the first save to the final offer."}
                  </p>
                )}
              </div>
              {["Overview", "Applications", "Companies"].includes(page) &&
                !(page === "Overview" && showFirstApplication) && (
                  <button
                    className="button primary"
                    onClick={() => setModal("application")}
                  >
                    <Plus size={17} />
                    Add application
                  </button>
                )}
              {page === "Job boards" && (
                <button
                  className="button primary"
                  onClick={() => setModal("board")}
                >
                  <Plus size={17} />
                  Add job board
                </button>
              )}
            </div>
            {page === "Overview" && (
              <>
                {showFirstApplication && (
                  <section className="content-card workspace-first-run">
                    <div>
                      <h2>Start with one application</h2>
                      <p>
                        Save a role you’re considering or track one you’ve already applied for.
                      </p>
                    </div>
                    <div className="workspace-first-run-actions">
                      <button
                        className="button primary"
                        onClick={() => setModal("application")}
                      >
                        <Plus size={17} /> Add your first application
                      </button>
                      <button
                        className="text-button"
                        onClick={() => {
                          navigate("Settings");
                          requestAnimationFrame(() =>
                            dataHeadingRef.current?.focus(),
                          );
                        }}
                      >
                        Restore a backup
                      </button>
                    </div>
                  </section>
                )}
                <div className="stats">
                  {[
                    {
                      label: "Active applications",
                      value: activeApplicationCount,
                      icon: BriefcaseBusiness,
                      detail: applications.length
                        ? `Of ${applications.length} total`
                        : undefined,
                      tone: "green",
                      onClick: () => navigate("Applications"),
                    },
                    {
                      label: "Interviews ahead",
                      value: rounds.length,
                      icon: CalendarDays,
                      detail: rounds[0]
                        ? `Next up ${formatDate(rounds[0].date)}`
                        : "Nothing scheduled yet",
                      tone: "purple",
                      onClick: () => navigate("Interviews"),
                    },
                    {
                      label: "Offers received",
                      value: offerCount,
                      icon: CheckCheck,
                      tone: "amber",
                      onClick: () => {
                        navigate("Applications");
                        if (offerCount) setTab("Offers");
                      },
                    },
                    {
                      label: "Follow-ups due",
                      value: followups.length,
                      icon: Clock3,
                      tone: "blue",
                      onClick: () => {
                        navigate("Applications");
                        setTab("Follow-ups");
                      },
                    },
                  ].map(
                    ({ label, value, icon: Icon, detail, tone, onClick }) => (
                      <button className="stat" key={label} onClick={onClick}>
                        <div className="stat-top">
                          <span>{label}</span>
                          <Icon size={17} className={tone} />
                        </div>
                        <strong>{value}</strong>
                        {detail && <small>{detail}</small>}
                      </button>
                    ),
                  )}
                </div>
                <div className="overview-grid">
                  <section className="upcoming-card">
                    <div className="section-title">
                      <h2>
                        <CalendarDays size={17} />
                        Interview schedule
                      </h2>
                      <button
                        className="text-button"
                        onClick={() => navigate("Interviews")}
                      >
                        View schedule <ChevronRight size={14} />
                      </button>
                    </div>
                    {rounds.length ? (
                      rounds.slice(0, 2).map((r) => (
                        <div className="dashboard-round-row" key={r.id}>
                          <button
                            className="upcoming-row"
                            onClick={() => setSelected(r.application.id)}
                          >
                            <div className="date-block">
                              <span>
                                {new Date(
                                  `${r.date}T12:00:00`,
                                ).toLocaleDateString("en-US", {
                                  month: "short",
                                })}
                              </span>
                              <strong>{r.date.slice(8, 10)}</strong>
                            </div>
                            <div className="upcoming-info">
                              <strong>{r.title}</strong>
                              <span>
                                <Logo name={r.application.company} />
                                <span>
                                  {r.application.company} · {r.application.role}
                                </span>
                              </span>
                            </div>
                            <span className="round-label">
                              {r.date < day()
                                ? "Overdue"
                                : r.date === day()
                                  ? "Today"
                                  : r.date === day(1)
                                    ? "Tomorrow"
                                    : new Date(
                                        `${r.date}T12:00:00`,
                                      ).toLocaleDateString("en-US", {
                                        weekday: "long",
                                      })}
                            </span>
                            <ChevronRight size={16} />
                          </button>
                          <RoundStatusSelect
                            round={r}
                            onChange={(status) =>
                              updateRoundStatus(r.application, r.id, status)
                            }
                          />
                        </div>
                      ))
                    ) : (
                      <div className="compact-empty">
                        Your upcoming interviews will appear here.
                      </div>
                    )}
                  </section>
                  <section className="followup-card">
                    <div className="section-title">
                      <h2>
                        <Clock3 size={17} />
                        Follow-ups due
                      </h2>
                      {followups.length > 0 && (
                        <button
                          className="text-button"
                          onClick={() => {
                            navigate("Applications");
                            setTab("Follow-ups");
                          }}
                        >
                          View all <ChevronRight size={14} />
                        </button>
                      )}
                    </div>
                    {followups.length ? (
                      followups.slice(0, 2).map((a) => (
                        <button
                          className="followup-row"
                          key={a.id}
                          onClick={() => setSelected(a.id)}
                        >
                          <Logo name={a.company} />
                          <span>
                            <strong>{a.company}</strong>
                            <small>{a.role}</small>
                          </span>
                          <span className="followup-age">
                            Applied {formatDate(a.applied)}
                          </span>
                          <ChevronRight size={15} />
                        </button>
                      ))
                    ) : (
                      <div className="compact-empty">No follow-ups due.</div>
                    )}
                  </section>
                </div>
                {!showFirstApplication && table}
              </>
            )}
            {page === "Applications" && table}
            {page === "Interviews" && (
              <section className="content-card">
                <div className="section-title">
                  <h2>
                    Upcoming rounds{" "}
                    <span className="count">{rounds.length}</span>
                  </h2>
                </div>
                {rounds.length ? (
                  rounds.map((r) => (
                    <div className="dashboard-round-row" key={r.id}>
                      <button
                        className="schedule-row"
                        onClick={() => setSelected(r.application.id)}
                      >
                        <div className="date-block">
                          <span>
                            {new Date(`${r.date}T12:00:00`).toLocaleDateString(
                              "en-US",
                              { month: "short" },
                            )}
                          </span>
                          <strong>{r.date.slice(8, 10)}</strong>
                        </div>
                        <Logo name={r.application.company} />
                        <div>
                          <strong>{r.title}</strong>
                          <p>
                            {r.application.company} · {r.application.role}
                          </p>
                        </div>
                        <span className={r.date < day() ? "due" : "muted"}>
                          {r.date < day() ? "Overdue" : "Upcoming"}
                        </span>
                        <ChevronRight size={16} />
                      </button>
                      <RoundStatusSelect
                        round={r}
                        onChange={(status) =>
                          updateRoundStatus(r.application, r.id, status)
                        }
                      />
                    </div>
                  ))
                ) : (
                  <Empty
                    icon={CalendarDays}
                    title="Room for your next conversation"
                    text={
                      preview
                        ? "Add interview rounds inside an application to see your schedule here."
                        : "Add a round to an application and it’ll appear on this schedule."
                    }
                    action={
                      !preview && (
                        <button
                          className="button"
                          onClick={() => {
                            if (applications.length) navigate("Applications");
                            else setModal("application");
                          }}
                        >
                          {applications.length
                            ? "View applications"
                            : "Add an application"}
                        </button>
                      )
                    }
                  />
                )}
              </section>
            )}
            {page === "Companies" &&
              (companyProfile ? (
                <>
                  <button
                    className="text-button back-link"
                    onClick={() => {
                      setEditingCompany(false);
                      setCompany(null);
                    }}
                  >
                    <ChevronLeft size={15} />
                    All companies
                  </button>
                  <section className="content-card company-overview">
                    <Logo name={companyProfile.name} />
                    <div>
                      <h2>{companyProfile.name}</h2>
                      <p>
                        {companyProfile.domain || "Add company details below"}
                      </p>
                    </div>
                    <button
                      className="button"
                      type="button"
                      aria-expanded={editingCompany}
                      onClick={() => setEditingCompany(!editingCompany)}
                    >
                      {editingCompany ? (
                        <Check size={15} />
                      ) : (
                        <Pencil size={15} />
                      )}
                      {editingCompany ? "Done editing" : "Edit company"}
                    </button>
                  </section>
                  {(editingCompany ||
                    companyProfile.overview ||
                    companyProfile.notes) && (
                    <section className="content-card company-fields">
                      {editingCompany && (
                        <>
                          <div className="company-edit-heading">
                            <h2>Edit company</h2>
                            <button
                              className="icon-button danger"
                              type="button"
                              aria-label="Delete company"
                              aria-haspopup="dialog"
                              title="Delete company"
                              onClick={() => setModal("company-delete")}
                            >
                              <Trash2 size={18} />
                            </button>
                          </div>
                          <CompanyBranding
                            company={companyProfile}
                            onSave={(patch) =>
                              updateCompany(companyProfile.name, patch)
                            }
                          />
                        </>
                      )}
                      {(["overview", "notes"] as const).map((field) => {
                        const label =
                          field === "overview" ? "Company overview" : "Company notes";
                        if (!editingCompany)
                          return (
                            companyProfile[field] && (
                              <div key={field} className="company-field-value">
                                <h3>{label}</h3>
                                <p>{companyProfile[field]}</p>
                              </div>
                            )
                          );
                        return (
                          <label key={field}>
                            {label}
                            <textarea
                              rows={3}
                              defaultValue={companyProfile[field]}
                              placeholder="What would you like to remember?"
                              onBlur={(event) => {
                                const value = event.currentTarget.value;
                                if (value === companyProfile[field]) return;
                                setStore((current) => ({
                                  ...current,
                                  companies: current.companies.map((entry) =>
                                    entry.name === companyProfile.name
                                      ? { ...entry, [field]: value }
                                      : entry,
                                  ),
                                }));
                              }}
                            />
                          </label>
                        );
                      })}
                    </section>
                  )}
                  {table}
                </>
              ) : (
                <>
                  <label className="search company-search">
                    <Search size={17} />
                    <input
                      placeholder="Find a company…"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      aria-label="Find a company"
                    />
                  </label>
                  <div className="company-grid">
                    {store.companies
                      .filter((c) =>
                        c.name.toLowerCase().includes(query.toLowerCase()),
                      )
                      .map((c) => (
                        <button
                          className="company-card"
                          key={c.name}
                          onClick={() => {
                            setCompany(c.name);
                            setQuery("");
                          }}
                        >
                          <div>
                            <Logo name={c.name} />
                            <ChevronRight size={16} />
                          </div>
                          <h2>{c.name}</h2>
                          <p>{c.domain || "Company profile"}</p>
                          <footer>
                            <span>
                              {
                                applications.filter((a) => a.company === c.name)
                                  .length
                              }{" "}
                              applications
                            </span>
                            <span>
                              {
                                applications.filter(
                                  (a) => a.company === c.name && active(a),
                                ).length
                              }{" "}
                              active
                            </span>
                          </footer>
                        </button>
                      ))}
                  </div>
                  {!store.companies.length && (
                    <Empty
                      icon={Building2}
                      title="Your future teams"
                      text={
                        preview
                          ? "Companies are created automatically when you add an application."
                          : "Add an application to keep the company’s details and research in one place."
                      }
                    />
                  )}
                </>
              ))}
            {page === "Job boards" && (
              <div className="board-list">
                {store.boards.length ? (
                  <ul className="content-card board-collection">
                    {store.boards.map((board) => (
                      <JobBoardRow
                        key={board.id}
                        board={board}
                        today={boardToday}
                        onOpen={() => setModal({ boardId: board.id })}
                      />
                    ))}
                  </ul>
                ) : (
                  <Empty
                    icon={JobBoardsIcon}
                    title="Build your search routine"
                    text={
                      preview
                        ? "Add the job boards you visit and choose how often to check them."
                        : "Add a site you check for jobs and Hound will show when it’s time to look again."
                    }
                  />
                )}
              </div>
            )}
            {page === "Settings" && (
              <Settings
                store={store}
                setStore={setStore}
                notify={setToast}
                cloud={Boolean(cloud)}
                workspaceTime={workspaceTime}
                boardToday={boardToday}
                dataHeadingRef={dataHeadingRef}
                accountSettings={account?.settings}
                emailReminders={emailReminders}
                onEmailRequestSent={() => setEmailRequestSent(true)}
              />
            )}
            {preview && (
              <footer className="page-footer">
                <span>One opportunity at a time.</span>
                <span>Hound · Your next chapter</span>
              </footer>
            )}
          </Content>
        </div>
        {modal === "company-delete" && companyProfile && (
          <Dialog
            title="Delete company"
            description={companyDeletionPrompt(store, companyProfile.name)}
            className="company-delete-dialog"
            onClose={() => setModal(null)}
          >
            <div className="dialog-footer">
              <button
                className="button"
                type="button"
                data-dialog-initial-focus
                onClick={() => setModal(null)}
              >
                Cancel
              </button>
              <button
                className="button danger"
                type="button"
                onClick={() => void removeCompany(companyProfile.name)}
              >
                Delete company
              </button>
            </div>
          </Dialog>
        )}
        {modal === "application" && (
          <Dialog
            title={withdrawalDraft ? "Withdraw application" : "Add application"}
            description={
              withdrawalDraft
                ? undefined
                : showFirstApplication
                  ? "Company and role are required. Choose Applied if you’ve already applied."
                  : "Company and role are required."
            }
            onClose={closeAddApplication}
          >
            <form
              hidden={Boolean(withdrawalDraft)}
              onSubmit={(event) => {
                event.preventDefault();
                const data = new FormData(event.currentTarget);
                if (data.get("stage") === "Withdrawn") {
                  setWithdrawalDraft(data);
                } else {
                  addApplication(data);
                }
              }}
            >
              <label>
                Company <span className="required">*</span>
                <CompanySelect
                  companies={store.companies}
                  applications={applications}
                />
              </label>
              <label>
                Role <span className="required">*</span>
                <input
                  name="role"
                  required
                  maxLength={160}
                  placeholder="e.g. Product Designer"
                />
              </label>
              <ApplicationStatusFields firstRun={showFirstApplication} />
              <details>
                <summary>
                  More details <Plus size={14} />
                </summary>
                <div className="form-grid">
                  <label>
                    Location
                    <LocationSelect country={store.settings.country} />
                  </label>
                  <label>
                    Employment type
                    <select name="employment">
                      {EMPLOYMENT_TYPES.map((option) => (
                        <option key={option}>{option}</option>
                      ))}
                    </select>
                  </label>
                </div>
                <label>
                  Source
                  <SourceSelect />
                </label>
                <label>
                  Posting URL
                  <input name="url" type="url" placeholder="https://…" />
                </label>
              </details>
              <div className="dialog-footer">
                <button
                  type="button"
                  className="button"
                  onClick={closeAddApplication}
                >
                  Cancel
                </button>
                <button
                  className="button primary"
                  type="submit"
                  ref={addApplicationSubmit}
                >
                  <Plus size={16} /> Add application
                </button>
              </div>
            </form>
            {withdrawalDraft && (
              <WithdrawalReasonForm
                submitLabel="Add as withdrawn"
                onCancel={closeAddApplication}
                onSubmit={(reason) => addApplication(withdrawalDraft, reason)}
              />
            )}
          </Dialog>
        )}
        {withdrawingApplication && (
          <Dialog
            title="Withdraw application"
            description={`${withdrawingApplication.role} at ${withdrawingApplication.company}`}
            onClose={() => setModal(null)}
          >
            <WithdrawalReasonForm
              initialReason={withdrawingApplication.withdrawalReason}
              submitLabel="Withdraw application"
              onCancel={() => setModal(null)}
              onSubmit={(reason) => {
                const { id } = withdrawingApplication;
                update(id, { stage: "Withdrawn", withdrawalReason: reason });
                setModal(null);
                setToast("Application withdrawn");
                if (selected !== id) {
                  requestAnimationFrame(() => headingRef.current?.focus());
                }
              }}
            />
          </Dialog>
        )}
        {modal === "board" && (
          <Dialog
            title="Add job board"
            className="board-dialog"
            onClose={() => setModal(null)}
          >
            <JobBoardForm
              timeZone={boardTimeZone}
              onClose={() => setModal(null)}
              onSave={(edits) => {
                const board = initializeBoardTracking(
                  { ...edits, id: crypto.randomUUID(), checked: "" },
                  currentBoardDate(),
                );
                setStore((current) => ({
                  ...current,
                  boards: [...current.boards, board],
                }));
                setModal(null);
                setToast("Job board added");
              }}
            />
          </Dialog>
        )}
        {editingBoard && (
          <Dialog
            title={editingBoard.name}
            className="board-dialog board-check-dialog"
            onClose={() => setModal(null)}
          >
            <JobBoardDetails
              key={editingBoard.id}
              board={editingBoard}
              today={boardToday}
              timeZone={boardTimeZone}
              onSave={(edits) => {
                const today = currentBoardDate();
                setStore((current) => ({
                  ...current,
                  boards: current.boards.map((board) =>
                    board.id === editingBoard.id
                      ? {
                          ...changeBoardFrequency(board, edits.frequency, today),
                          ...edits,
                        }
                      : board,
                  ),
                }));
                setToast("Job board updated");
              }}
              onCheck={() => {
                const today = currentBoardDate();
                setStore((current) => ({
                  ...current,
                  boards: current.boards.map((board) =>
                    board.id === editingBoard.id
                      ? markBoardChecked(board, today)
                      : board,
                  ),
                }));
              }}
              onRemove={() => {
                if (!confirm("Delete " + editingBoard.name + "?")) return;
                setStore((current) => ({
                  ...current,
                  boards: current.boards.filter(
                    (board) => board.id !== editingBoard.id,
                  ),
                }));
                setModal(null);
                setToast("Job board deleted");
              }}
            />
          </Dialog>
        )}
        {emailRequestSent && (
          <Dialog
            title="Request sent"
            description="An admin needs to approve your access before emails can start."
            className="email-request-dialog"
            onClose={closeEmailRequest}
          >
            <div className="dialog-footer">
              <button
                className="button primary"
                type="button"
                onClick={closeEmailRequest}
              >
                Done
              </button>
            </div>
          </Dialog>
        )}
        {notification ||
          (inactivityReview && !modal && !mobile && !emailRequestSent && (
            <div className="toast inactivity-toast">
              <div role="status">
                <strong>No update in two months</strong>
                <p>
                  Mark {inactivityReview.role} at {inactivityReview.company} as
                  Ghosted and move it to Archived?
                </p>
              </div>
              <div className="inactivity-toast-actions">
                <button
                  className="button small"
                  type="button"
                  onClick={() =>
                    resolveInactivityReview(inactivityReview, false)
                  }
                >
                  Keep active
                </button>
                <button
                  className="button primary small"
                  type="button"
                  onClick={() =>
                    resolveInactivityReview(inactivityReview, true)
                  }
                >
                  Archive as ghosted
                </button>
              </div>
            </div>
          ))}
      </div>
    </CompanyDirectory.Provider>
  );
}

function Empty({
  icon: Icon,
  title,
  text,
  action,
}: {
  icon: typeof CalendarDays;
  title: string;
  text: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="empty">
      <Icon size={28} />
      <h3>{title}</h3>
      <p>{text}</p>
      {action}
    </div>
  );
}

function ApplicationStatusFields({ firstRun }: { firstRun: boolean }) {
  const [stage, setStage] = useState<Stage>(firstRun ? "Saved" : "Applied");
  const hideAppliedDate = firstRun && stage === "Saved";
  return (
    <div className="form-grid">
      <label>
        Status
        <select
          name="stage"
          value={stage}
          onChange={(event) => setStage(event.currentTarget.value as Stage)}
        >
          {stages.map((option) => (
            <option key={option}>{option}</option>
          ))}
        </select>
      </label>
      <label hidden={hideAppliedDate}>
        Applied date
        <input
          name="applied"
          type="date"
          defaultValue={day()}
          disabled={hideAppliedDate}
        />
      </label>
    </div>
  );
}

function WithdrawalReasonForm({
  initialReason,
  submitLabel,
  onCancel,
  onSubmit,
}: {
  initialReason?: string;
  submitLabel: string;
  onCancel: () => void;
  onSubmit: (reason: string) => void;
}) {
  const reasonField = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const frame = requestAnimationFrame(() => reasonField.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const field = reasonField.current;
        if (!field) return;
        const reason = field.value.trim();
        if (!reason) {
          field.setCustomValidity("Enter a reason for withdrawing.");
          field.reportValidity();
          return;
        }
        onSubmit(reason);
      }}
    >
      <label>
        Reason for withdrawal
        <textarea
          ref={reasonField}
          data-dialog-initial-focus
          defaultValue={initialReason}
          rows={4}
          required
          maxLength={200000}
          onChange={(event) => event.currentTarget.setCustomValidity("")}
        />
      </label>
      <div className="dialog-footer">
        <button className="button" type="button" onClick={onCancel}>
          Cancel
        </button>
        <button className="button primary" type="submit">
          {submitLabel}
        </button>
      </div>
    </form>
  );
}

function Dialog({
  title,
  description,
  className,
  onClose,
  children,
}: {
  title: string;
  description?: string;
  className?: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const previous = document.activeElement as HTMLElement;
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const timer = setTimeout(() => {
      const dialog = ref.current;
      const initialFocus =
        dialog?.querySelector<HTMLElement>("[data-dialog-initial-focus]") ??
        dialog?.querySelector<HTMLElement>("input, button, select, textarea");
      initialFocus?.focus();
    }, 0);
    const listener = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeRef.current();
      if (e.key === "Tab") {
        const elements = Array.from(
          ref.current?.querySelectorAll<HTMLElement>(
            'button:not(:disabled), input, select, textarea, a[href], summary, [tabindex="0"]',
          ) || [],
        ).filter((el) => el.getClientRects().length > 0);
        if (!elements.length) return;
        const first = elements[0],
          last = elements[elements.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", listener);
    return () => {
      clearTimeout(timer);
      document.body.style.overflow = old;
      document.removeEventListener("keydown", listener);
      previous?.focus();
    };
  }, []);
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={clsx("dialog", className)}
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
      >
        <div className="dialog-heading">
          <div>
            <h2 id={titleId}>{title}</h2>
            {description && <p id={descriptionId}>{description}</p>}
          </div>
          <button
            className="icon-button"
            aria-label="Close dialog"
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Detail({
  application: a,
  preview = false,
  cloud,
  country,
  followUpDays,
  onDismissFirstActionHint,
  website,
  onOpenCompany,
  completionRoundId,
  onFinishCompletion,
  onClose,
  onUpdate,
  onStageChange,
  onDelete,
  notify,
}: {
  application: Application;
  preview?: boolean;
  cloud?: CloudWorkspace;
  country: string;
  followUpDays: number;
  onDismissFirstActionHint?: () => void;
  website: string;
  onOpenCompany: () => void;
  completionRoundId?: string;
  onFinishCompletion: () => void;
  onClose: () => void;
  onUpdate: (p: Partial<Application>) => void;
  onStageChange: (stage: Stage) => void;
  onDelete: () => void;
  notify: (s: string) => void;
}) {
  const back = useRef<HTMLButtonElement>(null);
  const nextActionInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!preview) window.scrollTo(0, 0);
    back.current?.focus();
  }, [preview]);
  const computedAction = nextAction({ ...a, nextAction: "" }, followUpDays);
  const updateRound = (id: string, patch: Partial<Round>) =>
    onUpdate({
      rounds: a.rounds.map((round) =>
        round.id === id ? { ...round, ...patch } : round,
      ),
    });
  function moveRound(from: number, to: number) {
    const rounds = [...a.rounds];
    [rounds[from], rounds[to]] = [rounds[to], rounds[from]];
    onUpdate({ rounds });
  }
  const [overviewDraft, setOverviewDraft] = useState<{
    location: string;
    source: string;
  } | null>(null);
  const applicationNotesId = useId();
  const completedRoundNextAction = useRef<HTMLInputElement>(null);
  const [resumeExpanded, setResumeExpanded] = useState(false);
  const resumeSection = useRef<HTMLElement>(null);
  const previewWasExpanded = useRef(false);
  useEffect(() => {
    if (resumeExpanded || previewWasExpanded.current)
      resumeSection.current?.scrollIntoView({ block: "start" });
    previewWasExpanded.current = resumeExpanded;
  }, [resumeExpanded]);
  useEffect(() => {
    if (!completionRoundId) return;
    const field = completedRoundNextAction.current;
    field?.closest(".round-card")?.scrollIntoView({ block: "start" });
    field?.focus();
  }, [completionRoundId]);
  const resumeInput = useRef<HTMLInputElement>(null);
  const [selectedResume, setSelectedResume] = useState<File | null>(null);
  const [uploadError, setUploadError] = useState("");
  const [busy, setBusy] = useState(false);
  const [resumePreview, setResumePreview] = useState<
    | { id: string; url: string; error?: never }
    | { id: string; url?: never; error: string }
    | null
  >(null);
  const flush = cloud?.flush;
  const resumeId = a.resumeId;
  const isPdf = /\.pdf$/i.test(a.resumeName);
  const currentPreview = resumePreview?.id === resumeId ? resumePreview : null;
  const canUpload = !preview && (!cloud || cloud.resumesEnabled);
  useEffect(() => {
    if (!resumeExpanded || !resumeId || !isPdf) return;
    const controller = new AbortController();
    const { signal } = controller;
    let objectUrl = "";
    async function loadPreview(id: string) {
      try {
        if (flush) {
          if (!(await flush()))
            throw new Error(
              "Save the application before previewing the resume.",
            );
          if (signal.aborted) return;
        }
        const file = flush
          ? await previewResume(a.id, signal)
          : await readFile(id);
        if (signal.aborted) return;
        if (!file)
          throw new Error(
            "The stored PDF is missing. Upload the resume again.",
          );
        objectUrl = URL.createObjectURL(
          file.slice(0, file.size, "application/pdf"),
        );
        setResumePreview({ id, url: objectUrl });
      } catch (error) {
        if (!signal.aborted)
          setResumePreview({
            id,
            error:
              error instanceof Error
                ? error.message
                : "The PDF could not be loaded.",
          });
      }
    }
    void loadPreview(resumeId);
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [a.id, flush, isPdf, resumeExpanded, resumeId]);
  const [addRound, setAddRound] = useState(false);
  const [roundNote, setRoundNote] = useState<{
    roundId: string;
    field: "prep" | "notes";
  } | null>(null);
  const noteHeading = useRef<HTMLHeadingElement>(null);
  const noteOrigin = useRef<{
    button: HTMLButtonElement;
    scroll: number;
  } | null>(null);
  const noteRoundIndex = a.rounds.findIndex(
    (round) => round.id === roundNote?.roundId,
  );
  const noteRound = a.rounds[noteRoundIndex];
  const editingRoundNote = Boolean(roundNote && noteRound);
  useEffect(() => {
    if (editingRoundNote) {
      noteHeading.current?.focus();
      if (!preview) window.scrollTo(0, 0);
    } else if (noteOrigin.current) {
      const { button, scroll } = noteOrigin.current;
      button.focus({ preventScroll: true });
      window.scrollTo(0, scroll);
      noteOrigin.current = null;
    }
  }, [editingRoundNote, preview]);
  function selectResume(file: File) {
    setUploadError("");
    if (
      !resumeContentType(file.name) ||
      file.size === 0 ||
      file.size > resumeSizeLimit
    ) {
      setSelectedResume(null);
      setUploadError("Choose a non-empty PDF, DOC, or DOCX file up to 10 MB.");
      return;
    }
    setSelectedResume(file);
  }

  async function onUpload() {
    if (!selectedResume || !canUpload || busy) return;
    setBusy(true);
    setUploadError("");
    try {
      if (flush && !(await flush()))
        throw new Error("Save your application before uploading a resume.");
      const uploaded = cloud
        ? await uploadResume(a.id, selectedResume)
        : { id: await saveFile(selectedResume), name: selectedResume.name };
      onUpdate({ resumeId: uploaded.id, resumeName: uploaded.name });
      setSelectedResume(null);
      if (flush && !(await flush())) {
        notify("Resume uploaded. Retry saving the workspace to attach it.");
        return;
      }
      setResumeExpanded(/\.pdf$/i.test(uploaded.name));
      notify(cloud ? "Resume uploaded" : "Resume saved in this browser");
    } catch (error) {
      setUploadError(
        error instanceof Error
          ? error.message
          : "Could not store the resume. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  const noteFilename = `${a.company}-${a.role}`;
  return (
    <>
      <div
        className={clsx(
          "application-detail-body",
          resumeExpanded && "is-resume-expanded",
        )}
        hidden={editingRoundNote}
      >
        <div className="application-detail-nav">
          <button ref={back} className="text-button" onClick={onClose}>
            <ChevronLeft size={16} /> Back to workspace
          </button>
        </div>
        <header className="application-detail-header">
          <Logo name={a.company} />
          <div className="application-identity">
            <h1>
              <button
                type="button"
                className="application-company-name"
                onClick={onOpenCompany}
              >
                {a.company}
              </button>
            </h1>
            <p>
              {a.role} <span>· {a.employment}</span>
            </p>
            <div className="application-detail-meta">
              {a.location && <span>{a.location}</span>}
              {a.applied && <span>Applied {a.applied}</span>}
              <span>Updated {a.updated || "—"}</span>
            </div>
          </div>
          <div className="application-header-actions">
            <StageSelect
              stage={a.stage}
              label="Application stage"
              onChange={onStageChange}
            />
            <button
              type="button"
              className="icon-button"
              onClick={onDelete}
              aria-label="Delete application"
            >
              <Trash2 size={17} />
            </button>
          </div>
        </header>
        <div className="application-overview-group">
          <section className="application-section application-overview">
            <div className="application-section-heading">
              <h2>Application overview</h2>
              {!overviewDraft && (
                <button
                  type="button"
                  className="button small"
                  onClick={() =>
                    setOverviewDraft({ location: a.location, source: a.source })
                  }
                >
                  <Pencil size={14} /> Edit overview
                </button>
              )}
            </div>
            {overviewDraft ? (
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  const data = new FormData(event.currentTarget);
                  const role = String(data.get("role")).trim();
                  if (!role) return;
                  onUpdate({
                    role,
                    location: overviewDraft.location,
                    source: overviewDraft.source,
                    employment: String(data.get("employment")),
                    workMode: String(data.get("workMode")),
                    compensation: String(data.get("compensation")).trim(),
                    applied: String(data.get("applied")),
                    url: String(data.get("url")).trim(),
                  });
                  setOverviewDraft(null);
                }}
              >
                <div className="form-grid">
                  <label>
                    Role
                    <input
                      name="role"
                      defaultValue={a.role}
                      required
                      maxLength={160}
                      autoFocus
                    />
                  </label>
                  <label>
                    Location
                    <LocationSelect
                      country={country}
                      value={overviewDraft.location}
                      onChange={(location) =>
                        setOverviewDraft({ ...overviewDraft, location })
                      }
                    />
                  </label>
                  <label>
                    Employment type
                    <select name="employment" defaultValue={a.employment}>
                      {Array.from(
                        new Set([
                          a.employment,
                          ...EMPLOYMENT_TYPES,
                        ]),
                      )
                        .filter(Boolean)
                        .map((option) => (
                          <option key={option}>{option}</option>
                        ))}
                    </select>
                  </label>
                  <label>
                    Work mode
                    <select name="workMode" defaultValue={a.workMode ?? ""}>
                      <option value="">Select work mode</option>
                      {Array.from(
                        new Set([a.workMode, ...WORK_MODES]),
                      )
                        .filter(Boolean)
                        .map((option) => (
                          <option key={option}>{option}</option>
                        ))}
                    </select>
                  </label>
                  <label>
                    Compensation
                    <input
                      name="compensation"
                      defaultValue={a.compensation ?? ""}
                      placeholder={
                        a.employment === "Internship"
                          ? "e.g. ₹30,000 per month"
                          : "e.g. ₹15 lakh CTC"
                      }
                    />
                  </label>
                  <label>
                    Applied date
                    <input
                      name="applied"
                      type="date"
                      defaultValue={a.applied}
                    />
                  </label>
                  <label>
                    Source
                    <SourceSelect
                      value={overviewDraft.source}
                      onChange={(source) =>
                        setOverviewDraft({ ...overviewDraft, source })
                      }
                    />
                  </label>
                  <label>
                    Posting URL
                    <input
                      name="url"
                      defaultValue={a.url}
                      placeholder="https://…"
                    />
                  </label>
                </div>
                <div className="application-section-actions">
                  <button
                    type="button"
                    className="button"
                    onClick={() => setOverviewDraft(null)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="button primary">
                    Save overview
                  </button>
                </div>
              </form>
            ) : (
              <dl className="application-facts">
                {[
                  ["Work mode", a.workMode],
                  ["Compensation", a.compensation],
                  ["Source", a.source],
                ].map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value || "—"}</dd>
                  </div>
                ))}
                <div>
                  <dt>Posting URL</dt>
                  <dd>
                    {a.url && safeUrl(a.url) ? (
                      <a href={safeUrl(a.url)} target="_blank" rel="noreferrer">
                        Open job posting <ExternalLink size={13} />
                      </a>
                    ) : (
                      a.url || "—"
                    )}
                  </dd>
                </div>
                {a.stage === "Withdrawn" && a.withdrawalReason && (
                  <div className="application-withdrawal-reason">
                    <dt>Withdrawal reason</dt>
                    <dd>{a.withdrawalReason}</dd>
                  </div>
                )}
              </dl>
            )}
            <div className="application-next-action">
              <h3>
                <Clock3 size={18} /> Next action
              </h3>
              <input
                aria-label="Next action"
                ref={nextActionInput}
                key={a.nextAction || computedAction}
                defaultValue={a.nextAction || computedAction}
                placeholder="Add a next action"
                onBlur={(e) => {
                  const value = e.currentTarget.value.trim();
                  if (value !== (a.nextAction || computedAction))
                    onUpdate({ nextAction: value });
                  if (!value) e.currentTarget.value = computedAction;
                }}
              />
              {onDismissFirstActionHint && (
                <div className="first-action-hint">
                  <p>
                    Use this field to plan your next step. Follow-ups for active
                    applications appear in Overview when they’re due.
                  </p>
                  <button
                    className="text-button"
                    onClick={() => {
                      onDismissFirstActionHint();
                      nextActionInput.current?.focus();
                    }}
                  >
                    Got it
                  </button>
                </div>
              )}
              {nextAction(a, followUpDays) === "Follow up" && (
                <button
                  className="text-button"
                  onClick={() => onUpdate({ followUpDone: true })}
                >
                  <Check size={15} />
                  Mark follow-up done
                </button>
              )}
            </div>
          </section>
          <section className="application-section">
            <div className="application-section-heading">
              <h2>Company details</h2>
              <button
                type="button"
                className="button small"
                onClick={onOpenCompany}
              >
                <Pencil size={14} /> Edit company
              </button>
            </div>
            <dl className="application-facts">
              <div>
                <dt>Website</dt>
                <dd>
                  {website ? (
                    <a href={website} target="_blank" rel="noreferrer">
                      {new URL(website).hostname} <ExternalLink size={13} />
                    </a>
                  ) : (
                    "—"
                  )}
                </dd>
              </div>
            </dl>
          </section>
          <section className="application-section application-notes">
            <h2>
              <label htmlFor={applicationNotesId}>Application notes</label>
            </h2>
            <textarea
              id={applicationNotesId}
              defaultValue={a.notes}
              rows={5}
              maxLength={200000}
              placeholder="Write a note…"
              onBlur={(event) => {
                if (event.currentTarget.value !== a.notes)
                  onUpdate({ notes: event.currentTarget.value });
              }}
            />
          </section>
          <section
            className="application-section application-resume"
            ref={resumeSection}
          >
            <div className="application-section-heading">
              <div>
                <h2>Resume</h2>
                {a.resumeName && (
                  <p className="resume-filename">{a.resumeName}</p>
                )}
              </div>
              <div className="application-section-actions">
                {resumeId && isPdf && (
                  <button
                    type="button"
                    className="button small"
                    aria-expanded={resumeExpanded}
                    onClick={() => {
                      setResumePreview(null);
                      setResumeExpanded(!resumeExpanded);
                    }}
                  >
                    {resumeExpanded ? <X size={15} /> : <Maximize2 size={15} />}
                    {resumeExpanded ? "Close preview" : "Preview resume"}
                  </button>
                )}
                {resumeExpanded && currentPreview?.url && (
                  <a
                    className="button small"
                    href={currentPreview.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <ExternalLink size={15} />
                    Open PDF
                  </a>
                )}
                <button
                  type="button"
                  className="button small"
                  disabled={busy || !canUpload}
                  onClick={() => resumeInput.current?.click()}
                >
                  Choose file
                </button>
                <input
                  ref={resumeInput}
                  type="file"
                  accept=".pdf,.doc,.docx"
                  aria-label="Resume file"
                  hidden
                  onChange={(event) => {
                    const file = event.currentTarget.files?.[0];
                    event.currentTarget.value = "";
                    if (file) selectResume(file);
                  }}
                />
                <button
                  type="button"
                  className="button primary small"
                  disabled={busy || !canUpload || !selectedResume}
                  onClick={() => void onUpload()}
                >
                  <Upload size={15} />
                  {busy ? "Uploading…" : "Upload resume"}
                </button>
                {resumeId && (
                  <>
                    <button
                      className="icon-button"
                      aria-label="Download resume"
                      title="Download resume"
                      onClick={async () => {
                        try {
                          if (cloud) {
                            if (await cloud.flush()) await downloadResume(a.id);
                          } else {
                            const file = await readFile(resumeId);
                            if (!file) throw new Error("Resume unavailable");
                            download(file, a.resumeName);
                          }
                        } catch {
                          notify("Could not read the resume.");
                        }
                      }}
                    >
                      <Download size={17} />
                    </button>
                    <button
                      className="icon-button danger"
                      aria-label="Remove resume"
                      title="Remove resume"
                      disabled={busy}
                      onClick={() => {
                        setResumeExpanded(false);
                        setResumePreview(null);
                        onUpdate({ resumeId: null, resumeName: "" });
                      }}
                    >
                      <Trash2 size={16} />
                    </button>
                  </>
                )}
              </div>
            </div>
            {selectedResume && (
              <p className="resume-empty" role="status">
                Selected file: {selectedResume.name}
              </p>
            )}
            {uploadError && (
              <p className="resume-error" role="alert">
                {uploadError}
              </p>
            )}
            {!resumeId && !selectedResume && !uploadError && (
              <p className="resume-empty">
                {preview
                  ? "Upload resumes in your personal workspace."
                  : canUpload
                    ? "Upload a PDF, DOC or DOCX up to 10 MB."
                    : "Resume storage is unavailable."}
              </p>
            )}
            {resumeId && !isPdf && (
              <p className="resume-empty">
                Download this Word document to view it.
              </p>
            )}
            {resumeExpanded &&
              isPdf &&
              (currentPreview?.url ? (
                <iframe
                  className="resume-preview"
                  title="Full-screen resume PDF"
                  src={currentPreview.url + "#view=Fit"}
                />
              ) : currentPreview?.error ? (
                <p className="resume-error" role="alert">
                  {currentPreview.error}
                </p>
              ) : (
                <p className="resume-empty" role="status">
                  Loading resume…
                </p>
              ))}
          </section>
        </div>
        {terminal.includes(a.stage) && (
          <section className="application-section detail-form">
            <h2>Outcome</h2>
            <label>
              Application outcome
              <textarea
                rows={3}
                defaultValue={a.outcome ?? ""}
                onBlur={(e) => {
                  if (e.target.value !== (a.outcome ?? ""))
                    onUpdate({ outcome: e.target.value });
                }}
              />
            </label>
            {a.stage === "Offer" && (
              <label>
                Offer details
                <textarea
                  rows={3}
                  defaultValue={a.offer}
                  placeholder="Compensation, benefits, joining date…"
                  onBlur={(e) => onUpdate({ offer: e.target.value })}
                />
              </label>
            )}
            {a.stage === "Withdrawn" && (
              <label>
                Withdrawal reason
                <textarea
                  rows={3}
                  defaultValue={a.withdrawalReason ?? ""}
                  maxLength={200000}
                  placeholder="Add a withdrawal reason"
                  onBlur={(event) => {
                    const reason = event.currentTarget.value.trim();
                    event.currentTarget.value = reason;
                    if (reason !== (a.withdrawalReason ?? "")) {
                      onUpdate({ withdrawalReason: reason });
                    }
                  }}
                />
              </label>
            )}
            {a.stage === "Rejected" && (
              <label>
                Rejection notes
                <textarea
                  rows={2}
                  defaultValue={a.rejection}
                  placeholder="Feedback or reason, if shared"
                  onBlur={(e) => onUpdate({ rejection: e.target.value })}
                />
              </label>
            )}
            <p className="save-hint">
              <Check size={13} />
              Changes save when you leave a field.
            </p>
          </section>
        )}
        <section className="application-section rounds-panel">
          <div className="section-title">
            <h2>Rounds and timeline</h2>
            <button
              className="button small"
              onClick={() => setAddRound(!addRound)}
            >
              <Plus size={15} />
              Add round
            </button>
          </div>
          {addRound && (
            <form
              className="round-add"
              onSubmit={(e) => {
                e.preventDefault();
                const data = new FormData(e.currentTarget);
                const title = String(data.get("title")).trim();
                if (!title) return;
                onUpdate({
                  rounds: [
                    ...a.rounds,
                    {
                      id: crypto.randomUUID(),
                      title,
                      date: String(data.get("date") || day()),
                      status: "Upcoming",
                      time: String(data.get("time") || ""),
                      prep: "",
                      notes: "",
                    },
                  ],
                  stage: ["Saved", "Applied", "Screening", "OA"].includes(
                    a.stage,
                  )
                    ? "Interview"
                    : a.stage,
                });
                setAddRound(false);
              }}
            >
              <label>
                Round name
                <input
                  name="title"
                  defaultValue={`Round ${a.rounds.length + 1}`}
                  placeholder="e.g. Technical interview"
                  required
                  autoFocus
                />
              </label>
              <label>
                Date
                <input name="date" type="date" defaultValue={day(1)} required />
              </label>
              <label>
                Time
                <input name="time" type="time" />
              </label>
              <button className="button primary small">Save round</button>
            </form>
          )}
          {a.rounds.map((r, i) => (
            <section key={r.id} className="round-card">
              <div className="round-title">
                <span className="round-number">{i + 1}</span>
                <div>
                  <h3>{r.title}</h3>
                  <span>
                    {[formatDate(r.date), r.time].filter(Boolean).join(" · ")}
                  </span>
                </div>
                <select
                  aria-label={`Status of ${r.title}`}
                  value={r.status}
                  onChange={(e) =>
                    onUpdate({
                      rounds: a.rounds.map((x) =>
                        x.id === r.id
                          ? { ...x, status: e.target.value as typeof r.status }
                          : x,
                      ),
                    })
                  }
                >
                  <option>Upcoming</option>
                  <option>Completed</option>
                  <option>Skipped</option>
                </select>
                <button
                  type="button"
                  className="icon-button"
                  disabled={i === 0}
                  aria-label={`Move ${r.title} up`}
                  onClick={() => moveRound(i, i - 1)}
                >
                  <ArrowUp size={15} />
                </button>
                <button
                  type="button"
                  className="icon-button"
                  disabled={i === a.rounds.length - 1}
                  aria-label={`Move ${r.title} down`}
                  onClick={() => moveRound(i, i + 1)}
                >
                  <ArrowDown size={15} />
                </button>
                <button
                  className="icon-button"
                  aria-label={`Delete ${r.title}`}
                  onClick={() => {
                    if (confirm(`Delete ${r.title} and its notes?`))
                      onUpdate({
                        rounds: a.rounds.filter((x) => x.id !== r.id),
                      });
                  }}
                >
                  <Trash2 size={14} />
                </button>
              </div>
              {completionRoundId === r.id && (
                <div className="round-completion-prompt" role="status">
                  <strong>Record the next action and round outcome</strong>
                  <button
                    type="button"
                    className="button small"
                    onClick={onFinishCompletion}
                  >
                    Done
                  </button>
                </div>
              )}
              <div className="form-grid">
                <label>
                  Round name
                  <input
                    defaultValue={r.title}
                    onBlur={(e) => {
                      const title = e.target.value.trim();
                      e.target.value = title || r.title;
                      if (title && title !== r.title)
                        updateRound(r.id, { title });
                    }}
                  />
                </label>
                <label>
                  Scheduled date
                  <input
                    type="date"
                    defaultValue={r.date}
                    onBlur={(e) => {
                      if (!e.target.value) e.target.value = r.date;
                      else if (e.target.value !== r.date)
                        updateRound(r.id, { date: e.target.value });
                    }}
                  />
                </label>
                <label>
                  Scheduled time
                  <input
                    type="time"
                    defaultValue={r.time ?? ""}
                    onBlur={(e) => {
                      if (e.target.value !== (r.time ?? ""))
                        updateRound(r.id, { time: e.target.value });
                    }}
                  />
                </label>
                <label>
                  Next action
                  <input
                    ref={
                      completionRoundId === r.id
                        ? completedRoundNextAction
                        : undefined
                    }
                    defaultValue={r.nextAction ?? ""}
                    onBlur={(e) => {
                      if (e.target.value !== (r.nextAction ?? ""))
                        updateRound(r.id, { nextAction: e.target.value });
                    }}
                  />
                </label>
                <label>
                  Technical topics asked
                  <textarea
                    rows={3}
                    defaultValue={r.technicalTopics ?? ""}
                    onBlur={(e) => {
                      if (e.target.value !== (r.technicalTopics ?? ""))
                        updateRound(r.id, { technicalTopics: e.target.value });
                    }}
                  />
                </label>
                <label>
                  Round outcome
                  <textarea
                    rows={3}
                    defaultValue={r.outcome ?? ""}
                    onBlur={(e) => {
                      if (e.target.value !== (r.outcome ?? ""))
                        updateRound(r.id, { outcome: e.target.value });
                    }}
                  />
                </label>
              </div>
              <div className="round-notes">
                {(
                  [
                    ["prep", "Preparation notes"],
                    ["notes", "Interview notes"],
                  ] as const
                ).map(([field, label]) => (
                  <button
                    key={field}
                    type="button"
                    className="button small"
                    onClick={(event) => {
                      noteOrigin.current = {
                        button: event.currentTarget,
                        scroll: window.scrollY,
                      };
                      setRoundNote({ roundId: r.id, field });
                    }}
                  >
                    <Pencil size={14} /> {label}
                  </button>
                ))}
                <button
                  type="button"
                  className="text-button"
                  onClick={() =>
                    downloadMarkdown(
                      `${noteFilename}-round-${i + 1}`,
                      exportRoundNotes(a, r, i),
                    )
                  }
                >
                  <Download size={14} /> Export round notes
                </button>
              </div>
            </section>
          ))}
          {!a.rounds.length && !addRound && (
            <Empty
              icon={CalendarDays}
              title="Prepare for what’s next"
              text="Add your first round to keep interview dates and notes together."
            />
          )}
        </section>
      </div>
      {roundNote && noteRound && (
        <div className="round-note-workspace">
          <button
            type="button"
            className="text-button"
            onClick={() => setRoundNote(null)}
          >
            <ChevronLeft size={16} /> Back to application
          </button>
          <h1 ref={noteHeading} tabIndex={-1}>
            {noteRound.title}
          </h1>
          <p>
            {a.company} · {a.role}
          </p>
          <MarkdownNote
            key={`${noteRound.id}-${roundNote.field}`}
            label={
              roundNote.field === "prep"
                ? "Preparation notes"
                : "Interview notes"
            }
            value={noteRound[roundNote.field]}
            filename={`${noteFilename}-round-${noteRoundIndex + 1}-${roundNote.field === "prep" ? "prep" : "interview"}`}
            onSave={(value) =>
              updateRound(noteRound.id, { [roundNote.field]: value })
            }
          />
        </div>
      )}
    </>
  );
}

function Settings({
  store,
  setStore,
  notify,
  cloud,
  workspaceTime,
  boardToday,
  dataHeadingRef,
  accountSettings,
  emailReminders,
  onEmailRequestSent,
}: {
  store: Store;
  setStore: React.Dispatch<React.SetStateAction<Store>>;
  notify: (s: string) => void;
  cloud: boolean;
  workspaceTime: number;
  boardToday: string;
  dataHeadingRef: React.Ref<HTMLHeadingElement>;
  accountSettings?: React.ReactNode;
  emailReminders?: EmailReminders;
  onEmailRequestSent: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const recycleBinHeading = useId();
  const recycleBin = store.applications
    .flatMap((application) =>
      application.deletedAt &&
      !applicationDeletionExpired(application, workspaceTime)
        ? [
            {
              application,
              deadline: applicationDeletionDeadline(application.deletedAt),
            },
          ]
        : [],
    )
    .sort((a, b) => a.deadline.getTime() - b.deadline.getTime());

  function restoreApplication(application: Application) {
    if (applicationDeletionExpired(application)) {
      notify("The recovery period has ended for that application");
      return;
    }
    setStore((s) => ({
      ...s,
      applications: s.applications.map((a) =>
        a.id === application.id && a.deletedAt === application.deletedAt
          ? { ...a, deletedAt: null, updated: day() }
          : a,
      ),
    }));
    notify("Application restored");
  }
  return (
    <div className="settings-layout">
      {accountSettings}
      <section className="content-card settings-card">
        <h2>Personal preferences</h2>
        <div className="settings-fields">
          <label>
            Your name
            <input
              defaultValue={store.settings.name}
              maxLength={60}
              onBlur={(event) => {
                const name = event.currentTarget.value.trim();
                setStore((current) =>
                  current.settings.name === name
                    ? current
                    : {
                        ...current,
                        settings: { ...current.settings, name },
                      },
                );
              }}
            />
          </label>
          <label>
            Preferred country
            <CountrySelect
              value={store.settings.country}
              onChange={(country) =>
                setStore((s) => ({
                  ...s,
                  settings: { ...s.settings, country },
                }))
              }
            />
          </label>
        </div>
        <div className="settings-row">
          <div>
            <h3>Follow-up interval</h3>
            <p>Remind you after applying, unless a round is scheduled.</p>
          </div>
          <select
            aria-label="Follow-up interval"
            value={store.settings.followUpDays}
            onChange={(e) =>
              setStore((s) => ({
                ...s,
                settings: {
                  ...s.settings,
                  followUpDays: Number(e.target.value),
                },
              }))
            }
          >
            {[3, 5, 7, 10, 14].map((n) => (
              <option key={n} value={n}>
                {n} days
              </option>
            ))}
          </select>
        </div>
      </section>
      {emailReminders && (
        <EmailReminderSettings
          reminders={emailReminders}
          onRequestSent={onEmailRequestSent}
          onSaved={() => notify("Email preferences saved")}
        />
      )}
      <section
        className="content-card settings-card"
        aria-labelledby={recycleBinHeading}
      >
        <h2 id={recycleBinHeading}>Recycle bin</h2>
        <p className="muted">
          Deleted applications can be restored for one month.
        </p>
        {recycleBin.length ? (
          recycleBin.map(({ application, deadline }) => (
            <div className="settings-row" key={application.id}>
              <div>
                <h3>{application.role}</h3>
                <p>
                  {application.company} · Expires{" "}
                  <time dateTime={deadline.toISOString()}>
                    {deadline.toLocaleDateString(undefined, {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </time>
                </p>
              </div>
              <button
                type="button"
                className="button"
                aria-label={`Restore ${application.role} at ${application.company}`}
                onClick={() => restoreApplication(application)}
              >
                Restore
              </button>
            </div>
          ))
        ) : (
          <p className="settings-empty muted">The recycle bin is empty.</p>
        )}
      </section>
      <section className="content-card settings-card">
        <h2 ref={dataHeadingRef} tabIndex={-1}>
          Your data
        </h2>
        <p className="muted">
          {cloud
            ? "Your workspace saves to your account and syncs when you open it on another device."
            : "This workspace saves to your browser. Files stay on this device."}
        </p>
        <div className="settings-row">
          <div>
            <h3>Export workspace</h3>
            <p>
              Current applications, companies, rounds, and preferences. Resume
              files are separate.
            </p>
          </div>
          <button
            className="button"
            onClick={() =>
              download(
                new Blob(
                  [
                    JSON.stringify(
                      {
                        ...store,
                        applications: store.applications.filter(
                          (a) => !a.deletedAt,
                        ),
                      },
                      null,
                      2,
                    ),
                  ],
                  { type: "application/json" },
                ),
                `hound-${day()}.json`,
              )
            }
          >
            <Download size={15} />
            Export
          </button>
        </div>
        <div className="settings-row">
          <div>
            <h3>Restore workspace</h3>
            <p>Replace your workspace with a Hound backup.</p>
          </div>
          <button className="button" onClick={() => input.current?.click()}>
            <Upload size={15} />
            Import
          </button>
          <input
            type="file"
            ref={input}
            accept=".json"
            hidden
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              try {
                if (file.size > 5 * 1024 * 1024) throw Error();
                const data = JSON.parse(await file.text());
                if (!validStore(data)) throw Error();
                if (
                  confirm(
                    "Replace this workspace? Export your current data first if you want to keep it.",
                  )
                ) {
                  const backup = removeFixtures(data);
                  const restored = {
                    ...backup,
                    boards: backup.boards.map((board) =>
                      initializeBoardTracking(board, boardToday),
                    ),
                    applications: backup.applications.filter(
                      (a) => !a.deletedAt,
                    ),
                  };
                  setStore(
                    cloud
                      ? {
                          ...restored,
                          applications: restored.applications.map((app) => ({
                            ...app,
                            id: crypto.randomUUID(),
                            resumeId: null,
                            resumeName: "",
                            rounds: app.rounds.map((round) => ({
                              ...round,
                              id: crypto.randomUUID(),
                            })),
                          })),
                          boards: restored.boards.map((board) => ({
                            ...board,
                            id: crypto.randomUUID(),
                          })),
                        }
                      : restored,
                  );
                  notify(
                    cloud
                      ? "Backup imported. Upload resume files again."
                      : "Workspace restored. Resume files are available only if they still exist in this browser.",
                  );
                }
              } catch {
                notify("That file is not a valid Hound backup.");
              }
              e.target.value = "";
            }}
          />
        </div>
        <div className="settings-row">
          <div>
            <h3>Clear workspace</h3>
            <p>
              Remove all applications, companies, interview rounds, and job
              boards
              {cloud ? " from your account." : " from this browser."}
            </p>
          </div>
          <button
            className="button danger"
            onClick={() => {
              if (
                confirm(
                  "Permanently clear your workspace and recycle bin? Export first to keep a copy of current applications.",
                )
              ) {
                setStore({ ...emptyStore(), settings: store.settings });
                notify("Workspace cleared");
              }
            }}
          >
            <Trash2 size={15} />
            Clear
          </button>
        </div>
      </section>
    </div>
  );
}
