import { parseOnboardingPreferences } from "@hound/core/onboarding";

export { roleFamilies } from "@hound/core/onboarding";

export type OnboardingState = {
  attempt: number;
  error?: string;
  country?: string;
  roles?: readonly string[];
};

export function parseOnboarding(formData: FormData) {
  return parseOnboardingPreferences(
    formData.get("country"),
    formData.get("intent") === "skip" ? [] : formData.getAll("roleFamilies"),
  );
}
