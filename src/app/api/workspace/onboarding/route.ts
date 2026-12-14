import { currentUser } from "@clerk/nextjs/server";
import {
  parseOnboardingPreferences,
  validOnboardingCountry,
} from "@hound/core/onboarding";
import { clerkConfigured } from "@/lib/auth-config";
import { BodyTooLarge, json, jsonBody } from "@/lib/server/api";
import { saveOnboarding } from "@/lib/server/onboarding";

export async function POST(request: Request) {
  try {
    const user = clerkConfigured() ? await currentUser() : null;
    if (!user) return json({ error: "Sign in to set up your workspace." }, 401);
    if (validOnboardingCountry(user.publicMetadata.country))
      return json({ complete: true });

    const body = await jsonBody(request, 4096);
    if (!body || typeof body !== "object" || !("country" in body)) {
      return json(
        { error: "Choose your workspace preferences and try again." },
        400,
      );
    }
    const roles = "roles" in body ? body.roles : [];
    if (!Array.isArray(roles))
      return json({ error: "Choose from the listed types of work." }, 400);
    const preferences = parseOnboardingPreferences(body.country, roles);
    if (preferences.error) return json({ error: preferences.error }, 400);
    await saveOnboarding(user.id, preferences);
    return json({ complete: true });
  } catch (error) {
    if (error instanceof SyntaxError)
      return json({ error: "Couldn’t read your preferences." }, 400);
    if (error instanceof BodyTooLarge)
      return json({ error: "Your preferences are too large." }, 413);
    console.error("Workspace onboarding could not be saved");
    return json({ error: "Couldn’t set up your workspace. Try again." }, 503);
  }
}
