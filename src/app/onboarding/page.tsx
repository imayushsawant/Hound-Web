import { HoundMark } from "@/components/hound-mark";
import { clerkClient, currentUser } from "@clerk/nextjs/server";
import { redirect, RedirectType } from "next/navigation";
import { clerkConfigured } from "@/lib/auth-config";
import { parseOnboarding, type OnboardingState } from "@/lib/onboarding";
import { COUNTRIES } from "@/lib/options";
import { workspacePath } from "@/lib/routes";
import { OnboardingForm } from "./onboarding-form";
import { OnboardingPreview } from "./onboarding-preview";

async function completeOnboarding(
  previous: OnboardingState,
  data: FormData,
): Promise<OnboardingState> {
  "use server";
  const attempt =
    (Number.isSafeInteger(previous?.attempt) ? previous.attempt : 0) + 1;
  if (!clerkConfigured()) {
    return { attempt, error: "Sign-in is currently unavailable." };
  }
  const user = await currentUser();
  if (!user) redirect("/sign-in");
  if (
    typeof user.publicMetadata.country === "string" &&
    COUNTRIES.includes(user.publicMetadata.country)
  ) {
    redirect(workspacePath, RedirectType.replace);
  }

  const result = parseOnboarding(data);
  if (result.error) return { attempt, error: result.error };

  try {
    const client = await clerkClient();
    await client.users.updateUserMetadata(user.id, {
      publicMetadata: { country: result.country, onboardingComplete: true },
      privateMetadata: result.roles.length
        ? { roleFamilies: result.roles }
        : undefined,
    });
  } catch {
    console.error("Onboarding preferences could not be saved");
    return {
      attempt,
      country: result.country,
      roles: result.roles,
      error: "We couldn’t save your preferences. Please try again.",
    };
  }
  redirect(workspacePath, RedirectType.replace);
}
export default async function Onboarding() {
  if (!clerkConfigured())
    return (
      <main className="auth-shell">
        <p>Configure Clerk to enable account onboarding.</p>
      </main>
    );
  const user = await currentUser();
  if (!user) redirect("/sign-in");
  if (
    typeof user.publicMetadata.country === "string" &&
    COUNTRIES.includes(user.publicMetadata.country)
  )
    redirect(workspacePath);
  return (
    <main className="auth-shell onboarding-shell">
      <div className="onboarding-layout">
        <section className="onboarding-card">
          <HoundMark />
          <h1>Set up your workspace</h1>
          <p>
            We’ll put cities from your preferred country first when you add
            applications.
          </p>
          <OnboardingForm
            completeOnboarding={completeOnboarding}
            countries={COUNTRIES}
          />
        </section>
        <OnboardingPreview />
      </div>
    </main>
  );
}
