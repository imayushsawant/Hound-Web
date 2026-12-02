import { COUNTRIES } from "./options";

export type OnboardingState = {
  attempt: number;
  error?: string;
  country?: string;
  roles?: readonly string[];
};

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

export function parseOnboarding(formData: FormData) {
  const country = formData.get("country");
  if (typeof country !== "string" || !COUNTRIES.includes(country)) {
    return { error: "Choose a country to continue." } as const;
  }

  const selected = new Set(
    formData.get("intent") === "skip" ? [] : formData.getAll("roleFamilies"),
  );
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
