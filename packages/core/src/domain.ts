import { isReminderHour } from "./email-reminders";

export const stages = [
  "Saved",
  "Applied",
  "Screening",
  "OA",
  "Interview",
  "Offer",
  "Rejected",
  "Ghosted",
  "Withdrawn",
] as const;
export type Stage = (typeof stages)[number];
export type Round = {
  id: string;
  title: string;
  date: string;
  status: "Upcoming" | "Completed" | "Skipped";
  time?: string;
  nextAction?: string;
  technicalTopics?: string;
  outcome?: string;
  prep: string;
  notes: string;
};
export type Application = {
  id: string;
  company: string;
  role: string;
  stage: Stage;
  location: string;
  source: string;
  url: string;
  applied: string;
  updated: string;
  deletedAt?: string | null;
  employment: string;
  workMode?: string;
  compensation?: string;
  outcome?: string;
  withdrawalReason?: string;
  nextAction: string;
  followUpDone: boolean;
  resumeId: string | null;
  resumeName: string;
  notes: string;
  offer: string;
  rejection: string;
  rounds: Round[];
};
export const boardDescriptionLimit = 500;
export type BoardSchedule = { start: string; firstDue: string; frequency: number };
export type Board = {
  id: string;
  name: string;
  url: string;
  description?: string;
  frequency: number;
  checked: string;
  checkDates?: string[];
  schedule?: BoardSchedule[];
  reminderHour?: number;
};
export type Company = {
  name: string;
  domain: string;
  overview: string;
  notes: string;
};
export type Store = {
  version: 1;
  applications: Application[];
  companies: Company[];
  boards: Board[];
  settings: { name: string; followUpDays: number; country: string };
  demo: boolean;
};
export const archivedStages: readonly Stage[] = [
  "Rejected",
  "Ghosted",
  "Withdrawn",
];
export const terminal: readonly Stage[] = ["Offer", ...archivedStages];
export const active = (a: Application) =>
  !a.deletedAt && !terminal.includes(a.stage) && a.stage !== "Saved";
export function day(offset = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export function addDays(date: string, count: number) {
  const d = new Date(`${date}T12:00:00`);
  d.setDate(d.getDate() + count);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function addUtcMonths(date: Date, months: number) {
  const due = new Date(date);
  const originalDay = due.getUTCDate();
  due.setUTCMonth(due.getUTCMonth() + months + 1, 0);
  due.setUTCDate(Math.min(originalDay, due.getUTCDate()));
  return due;
}
export function applicationDeletionDeadline(deletedAt: string) {
  return addUtcMonths(new Date(deletedAt), 1);
}
export function applicationDeletionExpired(a: Application, now = Date.now()) {
  return Boolean(
    a.deletedAt && applicationDeletionDeadline(a.deletedAt).getTime() <= now,
  );
}
export function companyDeletionPrompt(store: Store, name: string) {
  const hasApplications = store.applications.some((app) => app.company === name);
  const prompt = `Permanently delete ${name} and its company notes?`;
  return hasApplications
    ? `${prompt}\n\nThis also permanently deletes its applications (including any in the Recycle bin), interview rounds, and attached resumes.`
    : prompt;
}
export function deleteCompany(store: Store, name: string): Store {
  if (!store.companies.some((company) => company.name === name)) return store;
  return {
    ...store,
    companies: store.companies.filter((company) => company.name !== name),
    applications: store.applications.filter((app) => app.company !== name),
  };
}
export function ghostingReviewDue(a: Application, today = day()) {
  const lastActivity = a.updated || a.applied;
  if (!active(a) || !lastActivity) return false;

  const due = addUtcMonths(new Date(`${lastActivity}T12:00:00Z`), 2);
  return due.getTime() <= Date.parse(`${today}T12:00:00Z`);
}
export function nextAction(a: Application, followUpDays = 7, today = day()) {
  if (a.deletedAt) return "";
  if (a.nextAction.trim()) return a.nextAction.trim();
  if (terminal.includes(a.stage))
    return a.stage === "Offer" ? "Review offer" : "";
  const upcoming = a.rounds.filter((r) => r.status === "Upcoming");
  const round =
    upcoming
      .filter((r) => r.date)
      .sort((x, y) =>
        `${x.date}T${x.time ?? ""}`.localeCompare(`${y.date}T${y.time ?? ""}`),
      )[0] ?? upcoming[0];
  if (round)
    return (
      round.nextAction?.trim() ||
      [round.title, round.date && formatDate(round.date), round.time]
        .filter(Boolean)
        .join(" · ")
    );
  if (
    a.applied &&
    active(a) &&
    !a.followUpDone &&
    addDays(a.applied, followUpDays) <= today
  )
    return "Follow up";
  return "";
}
export function formatDate(value: string) {
  return value
    ? new Date(`${value.slice(0, 10)}T12:00:00`).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      })
    : "—";
}
export function safeUrl(value: string) {
  try {
    const url = new URL(
      /^https?:\/\//i.test(value) ? value : `https://${value}`,
    );
    return ["http:", "https:"].includes(url.protocol) ? url.href : "";
  } catch {
    return "";
  }
}
export function emptyStore(): Store {
  return {
    version: 1,
    demo: false,
    applications: [],
    companies: [],
    boards: [],
    settings: { name: "", followUpDays: 7, country: "India" },
  };
}
export function demoStore(): Store {
  const specs: [string, string, Stage, string, number][] = [
    ["Linear", "Product Designer", "Interview", "San Francisco, CA", -9],
    ["Vercel", "Design Engineer", "Applied", "Remote", -3],
    ["Notion", "Product Designer", "Screening", "New York, NY", -5],
    ["Figma", "Brand Designer", "Interview", "San Francisco, CA", -12],
    ["Stripe", "Product Designer", "Applied", "Remote", -10],
    ["Raycast", "Design Engineer", "Saved", "Remote", 0],
    ["Framer", "Product Designer", "Offer", "Amsterdam, NL", -18],
    ["Spotify", "Product Designer", "Rejected", "London, UK", -21],
  ];
  return {
    ...emptyStore(),
    demo: true,
    companies: specs.map(([name]) => ({
      name,
      domain: `${name.toLowerCase()}.${name === "Linear" ? "app" : name === "Notion" ? "so" : "com"}`,
      overview: "",
      notes: "",
    })),
    applications: specs.map(([company, role, stage, location, offset], i) => ({
      id: `demo-${i}`,
      company,
      role,
      stage,
      location,
      source: i % 2 ? "Company website" : "LinkedIn",
      url: "",
      applied: stage === "Saved" ? "" : day(offset),
      updated: day(-i % 3),
      employment: "Full-time",
      nextAction: "",
      followUpDone: false,
      resumeId: null,
      resumeName: "",
      notes: "",
      offer:
        stage === "Offer" ? "Offer received — add compensation details" : "",
      rejection: "",
      rounds:
        i === 0 || i === 3
          ? [
              {
                id: `round-${i}`,
                title: i === 0 ? "Portfolio review" : "Design interview",
                date: day(i === 0 ? 1 : 3),
                status: "Upcoming",
                prep: "",
                notes: "",
              },
            ]
          : [],
    })),
    boards: [
      {
        id: "board-1",
        name: "LinkedIn",
        url: "https://www.linkedin.com/jobs",
        frequency: 2,
        checked: day(-3),
      },
      {
        id: "board-2",
        name: "Wellfound",
        url: "https://wellfound.com/jobs",
        frequency: 3,
        checked: day(-1),
      },
    ],
  };
}
export function validStore(value: unknown): value is Store {
  if (!value || typeof value !== "object") return false;
  const s = value as Store;
  const text = (v: unknown): v is string =>
    typeof v === "string" && v.length <= 200000;
  const optionalText = (v: unknown) => v === undefined || text(v);
  const date = (v: unknown) =>
    text(v) &&
    (v === "" ||
      (/^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v))));
  const calendarDate = (v: unknown): v is string =>
    typeof v === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(v) &&
    !v.startsWith("0000") &&
    Number.isFinite(Date.parse(v)) &&
    new Date(v).toISOString().slice(0, 10) === v;
  const checkDates = (dates: unknown) =>
    Array.isArray(dates) &&
    dates.every(
      (day, index) => calendarDate(day) && (!index || dates[index - 1] < day),
    );
  const boardSchedule = (schedule: unknown) =>
    Array.isArray(schedule) &&
    schedule.length > 0 &&
    schedule.every(
      (period, index) =>
        period &&
        calendarDate(period.start) &&
        calendarDate(period.firstDue) &&
        period.firstDue >= period.start &&
        Number.isInteger(period.frequency) &&
        period.frequency > 0 &&
        period.frequency <= 2_147_483_647 &&
        (!index || schedule[index - 1].start < period.start),
    );
  const timestamp = (v: unknown) => {
    if (!text(v) || !/^\d{4}-/.test(v)) return false;
    const parsed = new Date(v);
    return Number.isFinite(parsed.getTime()) && parsed.toISOString() === v;
  };
  const unique = (rows: { id: string }[]) =>
    new Set(rows.map((r) => r.id)).size === rows.length;
  try {
    return (
      s.version === 1 &&
      typeof s.demo === "boolean" &&
      Array.isArray(s.applications) &&
      unique(s.applications) &&
      s.applications.every(
        (a) =>
          !!a &&
          text(a.id) &&
          !!a.id &&
          text(a.company) &&
          !!a.company.trim() &&
          text(a.role) &&
          !!a.role.trim() &&
          stages.includes(a.stage) &&
          [
            a.location,
            a.source,
            a.url,
            a.employment,
            a.nextAction,
            a.resumeName,
            a.notes,
            a.offer,
            a.rejection,
          ].every(text) &&
          [a.workMode, a.compensation, a.outcome, a.withdrawalReason].every(
            optionalText,
          ) &&
          date(a.applied) &&
          date(a.updated) &&
          (a.deletedAt == null || timestamp(a.deletedAt)) &&
          (a.resumeId === null || text(a.resumeId)) &&
          typeof a.followUpDone === "boolean" &&
          Array.isArray(a.rounds) &&
          unique(a.rounds) &&
          a.rounds.every(
            (r) =>
              !!r &&
              text(r.id) &&
              !!r.id &&
              text(r.title) &&
              !!r.title.trim() &&
              date(r.date) &&
              (r.time === undefined ||
                r.time === "" ||
                (typeof r.time === "string" &&
                  /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(r.time))) &&
              [r.nextAction, r.technicalTopics, r.outcome].every(
                optionalText,
              ) &&
              ["Upcoming", "Completed", "Skipped"].includes(r.status) &&
              text(r.prep) &&
              text(r.notes),
          ),
      ) &&
      Array.isArray(s.companies) &&
      s.companies.every(
        (c) =>
          !!c &&
          text(c.name) &&
          !!c.name.trim() &&
          [c.domain, c.overview, c.notes].every(text),
      ) &&
      new Set(s.companies.map((c) => c.name.trim().toLowerCase())).size ===
        s.companies.length &&
      s.applications.every((a) =>
        s.companies.some((c) => c.name === a.company),
      ) &&
      Array.isArray(s.boards) &&
      unique(s.boards) &&
      s.boards.every(
        (b) =>
          !!b &&
          text(b.id) &&
          text(b.name) &&
          !!b.name.trim() &&
          text(b.url) &&
          Number.isInteger(b.frequency) &&
          b.frequency > 0 &&
          (b.description === undefined ||
            (typeof b.description === "string" && b.description.length <= boardDescriptionLimit)) &&
          (b.reminderHour === undefined || isReminderHour(b.reminderHour)) &&
          (b.checked === "" || calendarDate(b.checked)) &&
          (b.checkDates === undefined || checkDates(b.checkDates)) &&
          (b.schedule === undefined || boardSchedule(b.schedule)),
      ) &&
      !!s.settings &&
      text(s.settings.name) &&
      text(s.settings.country) &&
      Number.isInteger(s.settings.followUpDays) &&
      s.settings.followUpDays > 0
    );
  } catch {
    return false;
  }
}
