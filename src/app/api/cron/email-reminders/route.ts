import { timingSafeEqual } from "node:crypto";
import {
  reminderSenderConfig,
  sendDueReminders,
} from "@/lib/server/reminder-delivery";

export const maxDuration = 60;

export async function POST(request: Request) {
  const secret = process.env.EMAIL_CRON_SECRET;
  const authorization = request.headers.get("authorization");
  const expected = secret ? Buffer.from("Bearer " + secret) : null;
  const actual = authorization ? Buffer.from(authorization) : null;
  if (
    !expected ||
    !actual ||
    actual.length !== expected.length ||
    !timingSafeEqual(actual, expected)
  ) {
    return new Response("Unauthorized", { status: 401 });
  }
  try {
    const sender = reminderSenderConfig();
    if (!sender)
      return new Response("Email reminders are not configured", {
        status: 503,
      });
    const results = await sendDueReminders(sender);
    if (Object.values(results).some(Boolean))
      console.info("Email reminder run", results);
    return Response.json(results);
  } catch {
    console.error("Scheduled email reminders could not run");
    return new Response("Email reminder run failed", { status: 503 });
  }
}
