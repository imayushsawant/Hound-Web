import { describe, expect, it, vi } from "vitest";
import { emptyStore, validStore } from "./domain";
import { localCalendarDate } from "./email-reminders";
import { parseEmailPreferences } from "./server/email-preferences";
import {
  reminderUnsubscribeToken,
  verifyReminderUnsubscribeToken,
} from "./server/reminder-unsubscribe";

vi.mock("server-only", () => ({}));

describe("email reminder preferences", () => {
  it("accepts a local time zone and requires one for an opt-in", () => {
    const preferences = {
      revision: 0,
      boards: true,
      interviews: false,
      timeZone: "Asia/Kolkata",
    };
    expect(parseEmailPreferences(preferences)).toMatchObject(preferences);
    expect(
      parseEmailPreferences({ ...preferences, timeZone: null }),
    ).toBeNull();
    expect(
      parseEmailPreferences({ ...preferences, timeZone: "Nowhere/Invalid" }),
    ).toBeNull();
    expect(
      parseEmailPreferences({ ...preferences, boards: false, timeZone: null }),
    ).not.toBeNull();
  });

  it("calculates a board check date in the account time zone", () => {
    const date = new Date("2026-12-04T23:30:00Z");
    expect(localCalendarDate("Asia/Kolkata", date)).toBe("2026-12-05");
    expect(localCalendarDate("America/New_York", date)).toBe("2026-12-04");
  });

  it("accepts older boards and rejects invalid reminder hours", () => {
    const store = emptyStore();
    const board = {
      id: "board-1",
      name: "LinkedIn",
      url: "",
      frequency: 1,
      checked: "",
    };
    store.boards = [board];
    expect(validStore(store)).toBe(true);
    store.boards = [{ ...board, reminderHour: 0 }];
    expect(validStore(store)).toBe(true);
    store.boards = [{ ...board, reminderHour: 24 }];
    expect(validStore(store)).toBe(false);
  });
});

describe("reminder unsubscribe links", () => {
  it("authorizes only the signed account and category", () => {
    const secret = "unit-fixture-secret";
    const token = reminderUnsubscribeToken("user_test", "boards", secret);
    expect(verifyReminderUnsubscribeToken(token, secret)).toEqual({
      owner: "user_test",
      category: "boards",
    });
    const forgedValue = Buffer.from(
      JSON.stringify(["user_test", "interviews"]),
    ).toString("base64url");
    expect(
      verifyReminderUnsubscribeToken(
        forgedValue + "." + token.split(".")[1],
        secret,
      ),
    ).toBeNull();
    expect(verifyReminderUnsubscribeToken(token, "wrong-secret")).toBeNull();
    expect(verifyReminderUnsubscribeToken("invalid-link", secret)).toBeNull();
  });
});
