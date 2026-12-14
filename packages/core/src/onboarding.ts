import { COUNTRIES } from "./countries";

export const roleFamilies = [
  { value: "engineering-it", label: "Engineering & IT" },
  { value: "data-analytics", label: "Data & Analytics" },
  { value: "design-research", label: "Design & Research" },
  { value: "product", label: "Product" },
  { value: "marketing-sales", label: "Marketing & Sales" },
  { value: "operations", label: "Operations" },
  { value: "other", label: "Other" },
  { value: "still-exploring", label: "Still exploring" },
] as const;

export type OnboardingPreferences = {
  country: string;
  roles: readonly string[];
};

export function validOnboardingCountry(value: unknown): value is string {
  return typeof value === "string" && COUNTRIES.includes(value);
}

export function parseOnboardingPreferences(
  country: unknown,
  selection: readonly unknown[],
) {
  if (!validOnboardingCountry(country))
    return { error: "Choose a country to continue." } as const;
  const selected = new Set(selection);
  const roles = roleFamilies
    .map(({ value }) => value)
    .filter((value) => selected.has(value));
  if (roles.length !== selected.size) {
    return {
      error: "Choose from the listed types of work or skip the question.",
    } as const;
  }
  return { country, roles };
}
