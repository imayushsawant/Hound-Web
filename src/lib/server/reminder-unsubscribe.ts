import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { isReminderCategory, type ReminderCategory } from "../email-reminders";

function sign(value: string, secret: string) {
  return createHmac("sha256", secret).update(value).digest();
}

export function reminderUnsubscribeToken(
  owner: string,
  category: ReminderCategory,
  secret: string,
) {
  const value = Buffer.from(JSON.stringify([owner, category])).toString(
    "base64url",
  );
  return value + "." + sign(value, secret).toString("base64url");
}

export function verifyReminderUnsubscribeToken(
  token: unknown,
  secret = process.env.EMAIL_UNSUBSCRIBE_SECRET,
) {
  if (
    !secret ||
    typeof token !== "string" ||
    !/^[\w-]{1,250}\.[\w-]{43}$/.test(token)
  )
    return null;
  const [value, signature] = token.split(".");
  const bytes = Buffer.from(signature, "base64url");
  if (bytes.length !== 32 || !timingSafeEqual(bytes, sign(value, secret)))
    return null;
  try {
    const [owner, category] = JSON.parse(
      Buffer.from(value, "base64url").toString(),
    );
    if (
      typeof owner !== "string" ||
      !/^user_[a-zA-Z0-9]+$/.test(owner) ||
      !isReminderCategory(category)
    )
      return null;
    return { owner, category };
  } catch {
    return null;
  }
}
