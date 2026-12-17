import { describe, expect, it } from "vitest";
import {
  addDays,
  applicationDeletionDeadline,
  applicationDeletionExpired,
  boardDescriptionLimit,
  companyDeletionPrompt,
  deleteCompany,
  demoStore,
  emptyStore,
  ghostingReviewDue,
  nextAction,
  validStore,
} from "./domain";
import { boardNextCheck } from "./job-board-schedule";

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

describe("company deletion", () => {
  it("removes the company and its applications, including entries in the recycle bin", () => {
    const store = demoStore();
    const application = store.applications[0];
    store.applications.push({
      ...application,
      id: "deleted-application",
      deletedAt: "2026-12-01T12:00:00.000Z",
    });

    const next = deleteCompany(store, application.company);

    expect(companyDeletionPrompt(store, application.company)).toContain(
      "Recycle bin",
    );
    expect(next.companies).toEqual(store.companies.slice(1));
    expect(next.applications).toEqual(store.applications.slice(1, -1));
    expect(validStore(next)).toBe(true);
  });

  it("supports deleting a company without applications", () => {
    const store = {
      ...emptyStore(),
      companies: [{ name: "Test company", domain: "", overview: "", notes: "" }],
    };

    expect(companyDeletionPrompt(store, "Test company")).toBe(
      "Permanently delete Test company and its company notes?",
    );
    const next = deleteCompany(store, "Test company");
    expect(next).toEqual(emptyStore());
    expect(deleteCompany(next, "Test company")).toBe(next);
  });
});

describe("job board check-ins", () => {
  it("calculates the next date from the saved interval and last check", () => {
    const board = { ...demoStore().boards[0], checked: "2026-12-30" };
    expect(boardNextCheck({ ...board, frequency: 3 }, "2026-12-31")).toBe(
      "2027-01-02",
    );
    expect(boardNextCheck({ ...board, frequency: 7 }, "2026-12-31")).toBe(
      "2027-01-06",
    );
    expect(boardNextCheck({ ...board, checked: "" }, "2026-12-31")).toBe(
      "2026-12-31",
    );
  });

  it("accepts older boards and validates descriptions on import", () => {
    const store = demoStore();
    expect(validStore(store)).toBe(true);
    store.boards[0].description = "Check saved searches for early-stage teams.";
    expect(validStore(store)).toBe(true);
    store.boards[0].description = "x".repeat(boardDescriptionLimit + 1);
    expect(validStore(store)).toBe(false);
  });
});
describe("application recycle bin", () => {
  const deletedAt = "2026-01-31T14:25:00.000Z";
  const application = { ...demoStore().applications[1], deletedAt };

  it("expires one calendar month after deletion, clamped to the end of the month", () => {
    const deadline = applicationDeletionDeadline(deletedAt);
    expect(deadline.toISOString()).toBe("2026-02-28T14:25:00.000Z");
    expect(
      applicationDeletionExpired(application, deadline.getTime() - 1),
    ).toBe(false);
    expect(applicationDeletionExpired(application, deadline.getTime())).toBe(
      true,
    );
  });

  it("validates deletion timestamps and still accepts older workspace backups", () => {
    const store = demoStore();
    expect(validStore(store)).toBe(true);
    store.applications[1] = application;
    expect(validStore(store)).toBe(true);
    store.applications[1].deletedAt = "yesterday";
    expect(validStore(store)).toBe(false);
  });

  it("does not suggest follow-ups or ghosting reviews for trashed applications", () => {
    expect(nextAction({ ...application, nextAction: "Follow up" })).toBe("");
    expect(ghostingReviewDue(application, "2026-12-03")).toBe(false);
  });
});
describe("ghosting review", () => {
  const application = {
    ...demoStore().applications[0],
    stage: "Applied" as const,
    applied: "2026-09-01",
    updated: "2026-10-03",
  };

  it("uses the last update and waits two calendar months", () => {
    expect(ghostingReviewDue(application, "2026-12-02")).toBe(false);
    expect(ghostingReviewDue(application, "2026-12-03")).toBe(true);
  });

  it("handles short months and applications with only an applied date", () => {
    const older = { ...application, updated: "", applied: "2026-12-31" };
    expect(ghostingReviewDue(older, "2027-02-27")).toBe(false);
    expect(ghostingReviewDue(older, "2027-02-28")).toBe(true);
    expect(ghostingReviewDue({ ...older, applied: "" }, "2027-02-28")).toBe(
      false,
    );
  });

  it("ignores applications with future update dates", () => {
    expect(
      ghostingReviewDue(
        { ...application, updated: "9999-12-01" },
        "2026-12-03",
      ),
    ).toBe(false);
  });

  it.each(["Saved", "Offer", "Rejected", "Ghosted", "Withdrawn"] as const)(
    "skips applications with stage %s",
    (stage) => {
      expect(ghostingReviewDue({ ...application, stage }, "2026-12-03")).toBe(
        false,
      );
    },
  );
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
  it("uses the earliest scheduled time and its round action", () => {
    const a = base();
    const round = {
      id: "late",
      title: "Panel",
      date: "2026-11-23",
      time: "14:30",
      status: "Upcoming" as const,
      prep: "",
      notes: "",
    };
    a.rounds = [
      round,
      {
        ...round,
        id: "early",
        title: "Screen",
        time: "09:30",
        nextAction: "Review the brief",
      },
    ];
    expect(nextAction(a)).toBe("Review the brief");
    a.rounds[1].status = "Completed";
    expect(nextAction(a)).toContain("14:30");
  });
  it("handles month and year boundaries", () => {
    expect(addDays("2026-12-29", 7)).toBe("2027-01-05");
  });
});
