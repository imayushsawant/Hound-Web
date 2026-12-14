import { addDays, type Board, type BoardSchedule } from "./domain";

function boardSchedule(board: Board, today: string): BoardSchedule[] {
  const start = board.checked || today;
  return (
    board.schedule ?? [{ start, firstDue: start, frequency: board.frequency }]
  );
}

export function initializeBoardTracking(board: Board, today: string): Board {
  const checkDates = [
    ...new Set([...(board.checkDates ?? []), board.checked].filter(Boolean)),
  ].sort();
  return {
    ...board,
    schedule: boardSchedule(board, today),
    checked: checkDates.at(-1) ?? "",
    checkDates,
  };
}

export function markBoardChecked(board: Board, today: string): Board {
  return initializeBoardTracking(
    { ...board, checkDates: [...(board.checkDates ?? []), today] },
    today,
  );
}

export function changeBoardFrequency(
  board: Board,
  frequency: number,
  today: string,
): Board {
  if (frequency === board.frequency) return board;

  // Preserve the dates through today. The new interval is measured from the edit date.
  const schedule = boardSchedule(board, today).filter(
    ({ start }) => start <= today,
  );
  if (schedule.at(-1)?.frequency !== frequency) {
    schedule.push({
      start: addDays(today, 1),
      firstDue: addDays(today, frequency),
      frequency,
    });
  }
  return { ...board, frequency, schedule };
}

const daysBetween = (start: string, end: string) =>
  (Date.parse(end) - Date.parse(start)) / 86_400_000;

function nextScheduledDate(schedule: BoardSchedule[], from: string) {
  for (const [index, period] of schedule.entries()) {
    const elapsed = Math.max(0, daysBetween(period.firstDue, from));
    const date = addDays(
      period.firstDue,
      Math.ceil(elapsed / period.frequency) * period.frequency,
    );
    const nextPeriod = schedule[index + 1];
    if (!nextPeriod || date < nextPeriod.start) return date;
  }
  return "";
}

export function boardCheckedOn(board: Board, date: string) {
  return board.checked === date || Boolean(board.checkDates?.includes(date));
}

export function boardNextCheck(board: Board, today: string) {
  return nextScheduledDate(
    boardSchedule(board, today),
    boardCheckedOn(board, today) ? addDays(today, 1) : today,
  );
}

export function boardCheckDue(board: Board, today: string) {
  const schedule = boardSchedule(board, today);
  const latestCheck =
    board.checked <= today
      ? board.checked
      : board.checkDates?.findLast((date) => date <= today);
  const nextUnchecked = nextScheduledDate(
    schedule,
    latestCheck ? addDays(latestCheck, 1) : schedule[0].start,
  );
  return Boolean(nextUnchecked && nextUnchecked <= today);
}

export function boardCalendarMonth(
  board: Board,
  today: string,
  monthDate = today,
) {
  const first = `${monthDate.slice(0, 7)}-01`;
  const month = new Date(first);
  const leadingDays = (month.getUTCDay() + 6) % 7;
  const last = new Date(month);
  last.setUTCMonth(last.getUTCMonth() + 1, 0);
  const schedule = boardSchedule(board, today);
  let next = nextScheduledDate(schedule, first);

  const days = Array.from({ length: last.getUTCDate() }, (_, index) => {
    const date = addDays(first, index);
    const scheduled = next === date;
    if (scheduled) next = nextScheduledDate(schedule, addDays(date, 1));

    return {
      date,
      status: boardCheckedOn(board, date)
        ? "checked"
        : scheduled
          ? date < today
            ? "missed"
            : "upcoming"
          : null,
    } as const;
  });
  return { month, leadingDays, days };
}
