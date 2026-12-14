import "server-only";
import { clerkClient } from "@clerk/nextjs/server";
import type { OnboardingPreferences } from "@hound/core/onboarding";

export async function saveOnboarding(
  userId: string,
  { country, roles }: OnboardingPreferences,
) {
  const client = await clerkClient();
  await client.users.updateUserMetadata(userId, {
    publicMetadata: { country, onboardingComplete: true },
    privateMetadata: roles.length ? { roleFamilies: roles } : undefined,
  });
}
