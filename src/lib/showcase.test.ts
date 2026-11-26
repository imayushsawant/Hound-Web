import { describe, expect, it } from "vitest";
import { createShowcaseStore } from "./showcase";
import { emptyStore, validStore } from "./domain";

describe("public product tour", () => {
  it("has usable product data without enabling account sample mode", () => {
    const store = createShowcaseStore();
    expect(validStore(store)).toBe(true);
    expect(store.demo).toBe(false);
    expect(store.applications.length).toBeGreaterThan(0);
    expect(store.applications.some((a) => a.rounds.length > 0)).toBe(true);
  });
  it("starts independently for each visitor and never seeds an account", () => {
    const first = createShowcaseStore();
    const second = createShowcaseStore();
    first.applications[0].role = "Changed in tour";
    first.applications.pop();
    expect(second.applications[0].role).not.toBe("Changed in tour");
    expect(second.applications).toHaveLength(8);
    expect(emptyStore().applications).toHaveLength(0);
  });
});
