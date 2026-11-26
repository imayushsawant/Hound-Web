import { describe, expect, it } from "vitest";
import { COUNTRIES, locationGroups, SOURCE_GROUPS } from "./options";
import { demoStore } from "./domain";
import { removeFixtures } from "./fixtures";

describe("application choices", () => {
  it("puts home-country cities in their own first group without global duplicates", () => {
    const india = locationGroups("India");
    expect(india.local[0]).toBe("Bengaluru, India");
    expect(india.global).toContain("London, United Kingdom");
    expect(india.global.some((c) => c.endsWith(", India"))).toBe(false);
    expect(new Set([...india.local, ...india.global]).size).toBe(
      india.local.length + india.global.length,
    );
  });
  it("changes the preferred group with the selected country and supports countries without curated hubs", () => {
    expect(locationGroups("Canada").local).toContain("Toronto, Canada");
    expect(locationGroups("Canada").global).toContain("Bengaluru, India");
    expect(locationGroups("Iceland").local).toEqual([]);
    expect(locationGroups("Iceland").global.length).toBeGreaterThan(50);
    expect(COUNTRIES).toContain("India");
    expect(COUNTRIES).toContain("Canada");
  });
  it("offers a finite unique source list with a fallback", () => {
    const sources = Object.values(SOURCE_GROUPS).flat();
    expect(sources).toContain("Referral");
    expect(sources).toContain("Other");
    expect(new Set(sources).size).toBe(sources.length);
  });
});
describe("development samples", () => {
  it("removes sample records while keeping user-created applications even at sample companies", () => {
    const s = demoStore();
    s.applications.push({
      ...s.applications[0],
      id: "user-created",
      applied: "2026-11-26",
    });
    const clean = removeFixtures(s);
    expect(clean.demo).toBe(false);
    expect(clean.applications).toHaveLength(1);
    expect(clean.applications[0].id).toBe("user-created");
    expect(clean.companies.map((c) => c.name)).toEqual(["Linear"]);
    expect(clean.boards).toEqual([]);
  });
});
