import { describe, expect, it } from "vitest";
import {
  addDays,
  demoStore,
  emptyStore,
  nextAction,
  validStore,
} from "./domain";

describe("workspace integrity", () => {
  it("accepts empty and demo workspaces", () => {
    expect(validStore(emptyStore())).toBe(true);
    expect(validStore(demoStore())).toBe(true);
  });
  it("rejects malformed nested records and duplicate identifiers", () => {
    const s = demoStore();
    s.applications[0].rounds[0].status = "invalid" as never;
    expect(validStore(s)).toBe(false);
    const other = demoStore();
    other.applications.push(other.applications[0]);
    expect(validStore(other)).toBe(false);
  });
  it("rejects orphaned applications and invalid boards", () => {
    const s = demoStore();
    s.companies = [];
    expect(validStore(s)).toBe(false);
    const other = demoStore();
    other.boards[0].frequency = 0;
    expect(validStore(other)).toBe(false);
    expect(validStore({ version: 1 })).toBe(false);
  });
});
describe("next actions", () => {
  const base = () => ({
    ...demoStore().applications[1],
    applied: "2026-11-01",
  });
  it("uses the configured follow-up interval", () => {
    expect(nextAction(base(), 7, "2026-11-07")).toBe("");
    expect(nextAction(base(), 7, "2026-11-08")).toBe("Follow up");
    expect(nextAction(base(), 14, "2026-11-08")).toBe("");
  });
  it("honors manual actions and completed follow-ups", () => {
    expect(
      nextAction({ ...base(), nextAction: "Email recruiter" }, 7, "2026-11-20"),
    ).toBe("Email recruiter");
    expect(nextAction({ ...base(), followUpDone: true }, 7, "2026-11-20")).toBe(
      "",
    );
  });
  it("prioritizes an upcoming round and excludes terminal applications", () => {
    const a = base();
    a.rounds = [
      {
        id: "r",
        title: "Technical",
        date: "2026-11-23",
        status: "Upcoming",
        prep: "",
        notes: "",
      },
    ];
    expect(nextAction(a, 7, "2026-11-20")).toContain("Technical");
    expect(nextAction({ ...a, stage: "Rejected" }, 7, "2026-11-20")).toBe("");
  });
  it("handles month and year boundaries", () => {
    expect(addDays("2026-12-29", 7)).toBe("2027-01-05");
  });
});
