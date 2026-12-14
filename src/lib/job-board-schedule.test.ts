import { describe, expect, it } from "vitest";
import { emptyStore, validStore, type Board } from "./domain";
import {
  boardCalendarMonth,
  boardCheckDue,
  boardNextCheck,
  changeBoardFrequency,
  initializeBoardTracking,
  markBoardChecked,
} from "./job-board-schedule";

const board: Board = {
  id: "board",
  name: "Job board",
  url: "https://example.com/jobs",
  frequency: 2,
  checked: "2026-12-12",
};

const tuesday = "2026-12-15";
const status = (board: Board, today: string, date: string) =>
  boardCalendarMonth(board, today).days.find((day) => day.date === date)
    ?.status;

describe("job board calendars", () => {
  it("keeps missed and upcoming dates on schedule after a late check", () => {
    expect(boardCheckDue(board, tuesday)).toBe(true);

    const checked = markBoardChecked(board, tuesday);
    expect(checked.checkDates).toEqual(["2026-12-12", tuesday]);
    expect(status(checked, tuesday, "2026-12-10")).toBeNull();
    expect(status(checked, tuesday, "2026-12-12")).toBe("checked");
    expect(status(checked, tuesday, "2026-12-14")).toBe("missed");
    expect(status(checked, tuesday, tuesday)).toBe("checked");
    expect(status(checked, tuesday, "2026-12-16")).toBe("upcoming");
    expect(boardCheckDue(checked, tuesday)).toBe(false);
    expect(boardNextCheck(checked, tuesday)).toBe("2026-12-16");
    expect(boardCheckDue(checked, "2026-12-16")).toBe(true);

    const again = markBoardChecked(checked, tuesday);
    expect(again).toEqual(checked);
    const wednesday = markBoardChecked(checked, "2026-12-16");
    expect(status(wednesday, "2026-12-16", tuesday)).toBe("checked");
    expect(boardNextCheck(wednesday, "2026-12-16")).toBe("2026-12-18");
  });

  it("tracks an unchecked legacy board from the day it was initialized", () => {
    const unchecked = initializeBoardTracking(
      { ...board, checked: "" },
      tuesday,
    );
    expect(status(unchecked, "2026-12-16", "2026-12-14")).toBeNull();
    expect(status(unchecked, "2026-12-16", tuesday)).toBe("missed");
    expect(boardNextCheck(unchecked, "2026-12-16")).toBe("2026-12-17");
    expect(
      validStore({
        ...emptyStore(),
        boards: [board, { ...unchecked, id: "unchecked" }],
      }),
    ).toBe(true);
  });

  it("keeps historical schedule dates when the check frequency changes", () => {
    const checked = markBoardChecked(board, tuesday);
    const updated = changeBoardFrequency(checked, 3, tuesday);
    expect(status(updated, tuesday, "2026-12-14")).toBe("missed");
    expect(status(updated, tuesday, tuesday)).toBe("checked");
    expect(status(updated, tuesday, "2026-12-16")).toBeNull();
    expect(boardNextCheck(updated, tuesday)).toBe("2026-12-18");
    expect(changeBoardFrequency(updated, 2, tuesday)).toEqual(checked);
  });

  it("shows only the active month and continues the cadence across its boundaries", () => {
    const monthEnd = { ...board, checked: "2028-02-27", frequency: 3 };
    const { days, leadingDays } = boardCalendarMonth(monthEnd, "2028-02-29");
    expect(days).toHaveLength(29);
    expect(days[0].date).toBe("2028-02-01");
    expect(days.at(-1)?.date).toBe("2028-02-29");
    expect(leadingDays).toBe(1);
    expect(boardNextCheck(monthEnd, "2028-02-29")).toBe("2028-03-01");
    expect(status(monthEnd, "2028-03-02", "2028-03-01")).toBe("missed");
  });

  it("marks check-ins relative to today when browsing another month", () => {
    const today = "2027-01-03";
    const december = boardCalendarMonth(board, today, "2026-12-01");
    expect(december.days).toContainEqual({
      date: "2026-12-12",
      status: "checked",
    });
    expect(december.days).toContainEqual({
      date: "2026-12-14",
      status: "missed",
    });

    const february = boardCalendarMonth(board, today, "2027-02-01");
    expect(february.days.some(({ status }) => status === "upcoming")).toBe(
      true,
    );
    expect(february.days.some(({ status }) => status === "missed")).toBe(false);
  });
});
