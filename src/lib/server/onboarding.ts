import "server-only";
import { clerkClient } from "@clerk/nextjs/server";
import {
  validOnboardingCountry,
  type OnboardingPreferences,
} from "@hound/core/onboarding";
import { transaction } from "./db";

export async function saveOnboarding(
  userId: string,
  { country, roles }: OnboardingPreferences,
) {
  const client = await clerkClient();
  await transaction(async (db) => {
    await db.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [
      `onboarding:${userId}`,
    ]);
    const user = await client.users.getUser(userId);
    if (validOnboardingCountry(user.publicMetadata.country)) return;

    await client.users.updateUserMetadata(userId, {
      publicMetadata: { country, onboardingComplete: true },
      privateMetadata: roles.length ? { roleFamilies: roles } : undefined,
    });
  });
}
