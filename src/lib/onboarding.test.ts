import { describe, expect, it } from "vitest";
import { parseOnboarding } from "./onboarding";

function form(country: string, ...roles: string[]) {
  const data = new FormData();
  data.set("country", country);
  for (const role of roles) data.append("roleFamilies", role);
  return data;
}

describe("parseOnboarding", () => {
  it("accepts multiple role families and deduplicates the selections", () => {
    expect(
      parseOnboarding(
        form(
          "India",
          "engineering-it",
          "data-analytics",
          "design-research",
          "data-analytics",
        ),
      ),
    ).toEqual({
      country: "India",
      roles: ["engineering-it", "data-analytics", "design-research"],
    });
  });

  it("accepts a country without a role family", () => {
    expect(parseOnboarding(form("Canada"))).toEqual({
      country: "Canada",
      roles: [],
    });
  });

  it("discards checked choices when the user skips the optional question", () => {
    const data = form("Canada", "engineering-it", "design-research");
    data.set("intent", "skip");
    expect(parseOnboarding(data)).toEqual({ country: "Canada", roles: [] });
  });

  it("requires a valid country even when skipping the role-family question", () => {
    const data = form("Invalid country");
    data.set("intent", "skip");
    expect(parseOnboarding(data)).toHaveProperty("error");
  });

  it("rejects choices outside the supported role families", () => {
    expect(
      parseOnboarding(form("India", "design-research", "custom")),
    ).toHaveProperty("error");
  });
});
