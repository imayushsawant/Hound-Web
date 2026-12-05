import "server-only";
import { createHash } from "node:crypto";
import { clerkClient } from "@clerk/nextjs/server";
import { workspaceViewPath } from "@/lib/routes";
import { siteUrl } from "@/lib/site";
import { transaction } from "./db";
import { verifiedPrimaryEmail } from "./email-preferences";
import {
  dueReminders,
  reserveReminder,
  type DueReminder,
  type ReminderLimits,
} from "./reminder-schedule";
import { reminderUnsubscribeToken } from "./reminder-unsubscribe";

type Sender = {
  apiKey: string;
  from: string;
  unsubscribeSecret: string;
  origin: string;
  limits: ReminderLimits;
};

function limit(name: string, fallback: number) {
  const value = process.env[name]?.trim();
  if (!value) return fallback;
  if (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value))) {
    throw new Error("Invalid email quota configuration");
  }
  return Number(value);
}

export function reminderSenderConfig(): Sender | null {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_REMINDER_FROM;
  const unsubscribeSecret = process.env.EMAIL_UNSUBSCRIBE_SECRET;
  if (!apiKey || !from || !unsubscribeSecret) return null;
  const origin = new URL(process.env.EMAIL_REMINDER_ORIGIN || siteUrl);
  if (
    origin.protocol !== "https:" &&
    !(process.env.NODE_ENV !== "production" && origin.hostname === "localhost")
  ) {
    throw new Error("Invalid reminder origin");
  }
  return {
    apiKey,
    from,
    unsubscribeSecret,
    origin: origin.origin,
    limits: {
      daily: limit("EMAIL_DAILY_LIMIT", 90),
      monthly: limit("EMAIL_MONTHLY_LIMIT", 2400),
      boardDaily: limit("EMAIL_BOARD_DAILY_LIMIT", 60),
      boardMonthly: limit("EMAIL_BOARD_MONTHLY_LIMIT", 1800),
    },
  };
}

function message(sender: Sender, reminder: DueReminder, email: string) {
  const category = reminder.category;
  const workspace = new URL(workspaceViewPath(category), sender.origin);
  const settings = new URL(workspaceViewPath("settings"), sender.origin);
  const unsubscribe = new URL("/email/unsubscribe", sender.origin);
  unsubscribe.searchParams.set(
    "token",
    reminderUnsubscribeToken(
      reminder.owner,
      category,
      sender.unsubscribeSecret,
    ),
  );
  let subject: string;
  let details: string[];
  if (category === "interviews") {
    const { title, company, role, scheduledOn } = reminder.content;
    const date = new Intl.DateTimeFormat("en", {
      dateStyle: "full",
      timeZone: "UTC",
    }).format(new Date(scheduledOn + "T12:00:00Z"));
    subject =
      "Interview tomorrow: " +
      company.replace(/\s+/g, " ").trim().slice(0, 100);
    details = [title, role + " at " + company, date];
  } else {
    subject = "Job boards to check";
    details = reminder.content.map(({ name }) => "- " + name);
  }
  return JSON.stringify({
    from: sender.from,
    to: [email],
    subject,
    text: [
      ...details,
      "",
      "Open Hound: " + workspace.href,
      "Email preferences: " + settings.href,
      "Unsubscribe: " + unsubscribe.href,
    ].join("\n"),
  });
}

type ProviderResult = {
  state: "sent" | "retry" | "failed";
  providerId?: string;
};

async function sendEmail(
  sender: Sender,
  key: string,
  body: string,
): Promise<ProviderResult> {
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + sender.apiKey,
        "Content-Type": "application/json",
        "Idempotency-Key": "hound-reminder/" + key,
      },
      body,
      signal: AbortSignal.timeout(6000),
    });
    const result = await response.json().catch(() => null);
    if (response.ok) {
      return typeof result?.id === "string"
        ? { state: "sent", providerId: result.id }
        : { state: "retry" };
    }
    if (
      response.status >= 500 ||
      (response.status === 429 &&
        result?.name !== "daily_quota_exceeded" &&
        result?.name !== "monthly_quota_exceeded") ||
      (response.status === 409 &&
        result?.name === "concurrent_idempotent_requests")
    ) {
      return { state: "retry" };
    }
    console.warn("Email provider declined a reminder", {
      status: response.status,
    });
    return { state: "failed" };
  } catch {
    return { state: "retry" };
  }
}

function payloadHash(body: string) {
  return createHash("sha256").update(body).digest("hex");
}

async function deliver(sender: Sender, candidate: DueReminder, email: string) {
  const hash = payloadHash(message(sender, candidate, email));
  const reserved = await transaction((db) =>
    reserveReminder(db, candidate.key, candidate.category, hash, sender.limits),
  );
  if (reserved === "quota" || reserved === "claimed") return reserved;

  return transaction(async (db) => {
    // Serialize the final check with preference writes and normal workspace edits.
    await db.query(
      "SELECT 1 FROM hound.email_preferences WHERE owner_user_id = $1 FOR UPDATE",
      [candidate.owner],
    );
    await db.query(
      "SELECT 1 FROM hound.workspace_settings WHERE owner_user_id = $1 FOR SHARE",
      [candidate.owner],
    );
    const [latest] = await dueReminders(db, {
      owner: candidate.owner,
      key: candidate.key,
    });
    const {
      rows: [claim],
    } = await db.query<{ today: boolean }>(
      `SELECT budget_day = (clock_timestamp() AT TIME ZONE 'UTC')::date AS today
       FROM hound.email_deliveries WHERE delivery_key = $1 FOR UPDATE`,
      [candidate.key],
    );
    const body = latest && message(sender, latest, email);
    if (!body || payloadHash(body) !== hash || !claim?.today) {
      if (reserved === "new") {
        await db.query(
          "DELETE FROM hound.email_deliveries WHERE delivery_key = $1",
          [candidate.key],
        );
      } else {
        await db.query(
          "UPDATE hound.email_deliveries SET state = 'failed' WHERE delivery_key = $1",
          [candidate.key],
        );
      }
      return "changed";
    }
    const { state, providerId } = await sendEmail(sender, candidate.key, body);
    await db.query(
      "UPDATE hound.email_deliveries SET state = $2, provider_id = $3 WHERE delivery_key = $1",
      [candidate.key, state, providerId ?? null],
    );
    return state;
  });
}

export async function sendDueReminders(sender: Sender) {
  const stopAt = Date.now() + 40_000;
  const candidates = await dueReminders();
  const client = await clerkClient();
  const results = {
    sent: 0,
    retry: 0,
    failed: 0,
    quota: 0,
    claimed: 0,
    changed: 0,
    ineligible: 0,
  };
  for (const candidate of candidates) {
    if (Date.now() >= stopAt) break;
    try {
      const user = await client.users.getUser(candidate.owner);
      const email = verifiedPrimaryEmail(user);
      if (!email || user.banned || user.locked) {
        results.ineligible += 1;
        continue;
      }
      results[await deliver(sender, candidate, email)] += 1;
    } catch (error) {
      if (
        error &&
        typeof error === "object" &&
        "status" in error &&
        error.status === 404
      ) {
        results.ineligible += 1;
      } else {
        results.failed += 1;
        console.error("An email reminder could not be processed");
      }
    }
  }
  return results;
}
