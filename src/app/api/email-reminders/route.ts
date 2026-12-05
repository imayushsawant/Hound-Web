import { currentUser } from "@clerk/nextjs/server";
import { clerkConfigured } from "@/lib/auth-config";
import { BodyTooLarge, json, jsonBody } from "@/lib/server/api";
import {
  EmailPreferenceConflict,
  loadEmailPreferences,
  parseEmailPreferences,
  saveEmailPreferences,
  UnsupportedReminderTimeZone,
  UnverifiedReminderEmail,
  verifiedPrimaryEmail,
} from "@/lib/server/email-preferences";

export async function GET() {
  const user = clerkConfigured() ? await currentUser() : null;
  if (!user) return json({ error: "Sign in to manage email reminders." }, 401);
  try {
    return json({
      preferences: await loadEmailPreferences(user.id),
      email: verifiedPrimaryEmail(user),
    });
  } catch {
    console.error("Email reminder preferences could not be loaded");
    return json(
      { error: "Email settings could not be loaded. Please retry." },
      503,
    );
  }
}

export async function PUT(request: Request) {
  const user = clerkConfigured() ? await currentUser() : null;
  if (!user) return json({ error: "Sign in to manage email reminders." }, 401);
  try {
    const input = parseEmailPreferences(await jsonBody(request, 4096));
    if (!input)
      return json(
        { error: "Choose a valid time zone and reminder preferences." },
        400,
      );
    return json(
      await saveEmailPreferences(
        user.id,
        input,
        Boolean(verifiedPrimaryEmail(user)),
      ),
    );
  } catch (error) {
    if (error instanceof EmailPreferenceConflict) {
      return json(
        {
          error:
            "Email preferences changed. Review the updated settings and try again.",
        },
        409,
      );
    }
    if (error instanceof UnverifiedReminderEmail) {
      return json(
        { error: "Verify your primary email address before subscribing." },
        403,
      );
    }
    if (error instanceof BodyTooLarge)
      return json({ error: "The request is too large." }, 413);
    if (
      error instanceof SyntaxError ||
      error instanceof UnsupportedReminderTimeZone
    ) {
      return json(
        { error: "Choose a valid time zone and reminder preferences." },
        400,
      );
    }
    console.error("Email reminder preferences could not be saved");
    return json(
      { error: "Email settings could not be saved. Please retry." },
      503,
    );
  }
}
