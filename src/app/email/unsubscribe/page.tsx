import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { UnsubscribeForm } from "@/components/email-unsubscribe";
import { isReminderCategory, reminderCategories } from "@/lib/email-reminders";
import { unsubscribeFromReminders } from "@/lib/server/email-preferences";
import { verifyReminderUnsubscribeToken } from "@/lib/server/reminder-unsubscribe";
import { workspaceThemeCookie } from "@/lib/workspace-theme";
import "@/components/email-reminders.css";

export const metadata: Metadata = {
  title: "Unsubscribe | Hound",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};

async function confirm(_: string, data: FormData) {
  "use server";
  const subscription = verifyReminderUnsubscribeToken(data.get("token"));
  if (!subscription)
    return "This unsubscribe link is invalid. Open a link from a recent reminder.";
  try {
    await unsubscribeFromReminders(subscription.owner, subscription.category);
  } catch {
    console.error("Email reminder unsubscribe could not be saved");
    return "Could not unsubscribe right now. Please try again.";
  }
  redirect("/email/unsubscribe?done=" + subscription.category);
}

export default async function UnsubscribePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; done?: string }>;
}) {
  const { token, done } = await searchParams;
  const subscription = verifyReminderUnsubscribeToken(token);
  const dark = (await cookies()).get(workspaceThemeCookie)?.value === "dark";
  return (
    <main
      className="email-unsubscribe-page"
      data-email-theme={dark ? "dark" : "light"}
    >
      <section className="email-unsubscribe-content">
        {isReminderCategory(done) ? (
          <>
            <h1>Unsubscribed</h1>
            <p className="muted">
              You’ll no longer receive {reminderCategories[done].toLowerCase()}.
            </p>
          </>
        ) : subscription && token ? (
          <>
            <h1>Unsubscribe</h1>
            <p className="muted">
              Stop receiving{" "}
              {reminderCategories[subscription.category].toLowerCase()} from
              Hound.
            </p>
            <UnsubscribeForm token={token} action={confirm} />
          </>
        ) : (
          <>
            <h1>Link unavailable</h1>
            <p className="muted">
              Open the unsubscribe link in a recent reminder or update your
              email preferences in Hound.
            </p>
          </>
        )}
        <a className="email-back-link" href="/workspace?view=settings">
          Email preferences in Hound
        </a>
      </section>
    </main>
  );
}
