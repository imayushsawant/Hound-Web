export const defaultBoardReminderHour = 9;

export const reminderCategories = {
  interviews: "Interview reminders",
  boards: "Job-board reminders",
} as const;

export type ReminderCategory = keyof typeof reminderCategories;
export type EmailAccess = "unapproved" | "approved" | "revoked";
export type EmailPreferences = {
  access: EmailAccess;
  interviews: boolean;
  boards: boolean;
  timeZone: string | null;
  requestedAt: string | null;
  revision: number;
};

export type EmailPreferencesInput = {
  interviews: boolean;
  boards: boolean;
  timeZone: string | null;
  revision: number;
  requestAgain?: boolean;
};

export const defaultEmailPreferences: EmailPreferences = {
  access: "unapproved",
  interviews: false,
  boards: false,
  timeZone: null,
  requestedAt: null,
  revision: 0,
};

export function isReminderCategory(value: unknown): value is ReminderCategory {
  return value === "interviews" || value === "boards";
}

export function isReminderHour(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 0 &&
    value < 24
  );
}

export function isTimeZone(value: unknown): value is string {
  if (
    typeof value !== "string" ||
    !/^[A-Za-z][A-Za-z0-9_+/-]{0,63}$/.test(value)
  ) {
    return false;
  }
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export function localCalendarDate(timeZone: string, date = new Date()) {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const part = (type: string) =>
    parts.find((part) => part.type === type)?.value;
  return [part("year"), part("month"), part("day")].join("-");
}
