"use client";

import { useId, useRef, useState } from "react";
import { boardDescriptionLimit, formatDate, type Board } from "@/lib/domain";
import {
  boardCalendarMonth,
  boardCheckDue,
  boardCheckedOn,
  boardNextCheck,
} from "@/lib/job-board-schedule";
import { companyWebsite } from "@/lib/company-logo";
import { WebsiteFavicon } from "./website-favicon";
import { ReminderHourSelect } from "./email-reminder-settings";
import { Check, ChevronRight, ExternalLink, Pencil, X } from "./hound-icons";

function BoardDates({ board, today }: { board: Board; today: string }) {
  const next = boardNextCheck(board, today);
  return (
    <span className="board-dates">
      <span>
        <span className="board-date-label">Last checked</span>
        {board.checked ? (
          <time dateTime={board.checked}>{formatDate(board.checked)}</time>
        ) : (
          <span>Not yet</span>
        )}
      </span>
      <span>
        <span className="board-date-label">Next check-in</span>
        <time dateTime={next}>{formatDate(next)}</time>
      </span>
    </span>
  );
}

export function JobBoardRow({
  board,
  today,
  onOpen,
}: {
  board: Board;
  today: string;
  onOpen: () => void;
}) {
  const due = boardCheckDue(board, today);
  return (
    <li className="board-card">
      <button
        className="board-open"
        type="button"
        aria-label={`Open ${board.name}`}
        aria-haspopup="dialog"
        onClick={onOpen}
      >
        <span className="board-identity">
          <WebsiteFavicon
            url={board.url}
            name={board.name}
            className="board-icon"
          />
          <span className="board-details">
            <strong>{board.name}</strong>
            {board.description && (
              <span className="board-description">{board.description}</span>
            )}
          </span>
        </span>
        <BoardDates board={board} today={today} />
        <span className="board-state-wrap">
          <span
            className={
              due ? "board-state board-due" : "board-state board-checked"
            }
          >
            {!due && <Check size={14} aria-hidden="true" />}
            {due ? "Due" : "On track"}
          </span>
          <ChevronRight size={16} aria-hidden="true" />
        </span>
      </button>
    </li>
  );
}

type BoardEdits = Pick<
  Board,
  "name" | "url" | "description" | "frequency" | "reminderHour"
>;

const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const calendarStates = {
  checked: { label: "Checked", icon: Check },
  missed: { label: "Missed", icon: X },
  upcoming: { label: "Scheduled", icon: null },
};
const monthLabel = new Intl.DateTimeFormat("en-US", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

function JobBoardCalendar({ board, today }: { board: Board; today: string }) {
  const titleId = useId();
  const { month, leadingDays, days } = boardCalendarMonth(board, today);
  const weeks = Math.ceil((leadingDays + days.length) / weekdays.length);

  return (
    <section className="board-calendar" aria-labelledby={titleId}>
      <div className="board-calendar-heading">
        <h3 id={titleId}>{monthLabel.format(month)}</h3>
        <span>
          Every {board.frequency === 1 ? "day" : `${board.frequency} days`}
        </span>
      </div>
      <table aria-labelledby={titleId}>
        <thead>
          <tr>
            {weekdays.map((weekday) => (
              <th key={weekday} scope="col">
                {weekday}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: weeks }, (_, week) => (
            <tr key={week}>
              {weekdays.map((weekday, column) => {
                const index = week * weekdays.length + column - leadingDays;
                const day = days[index];
                if (!day) return <td key={weekday} />;
                const state = day.status && calendarStates[day.status];
                const Icon = state ? state.icon : null;
                const current = day.date === today;
                const label =
                  current && day.status === "upcoming"
                    ? "Due today"
                    : state && state.label;
                return (
                  <td key={weekday}>
                    <time
                      dateTime={day.date}
                      data-status={day.status ?? undefined}
                      aria-current={current ? "date" : undefined}
                      aria-label={[formatDate(day.date), label]
                        .filter(Boolean)
                        .join(", ")}
                      title={label || undefined}
                    >
                      {index + 1}
                      {Icon && <Icon size={11} aria-hidden="true" />}
                      {day.status === "upcoming" && (
                        <span
                          className="board-calendar-dot"
                          aria-hidden="true"
                        />
                      )}
                    </time>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="board-calendar-legend" aria-label="Calendar legend">
        {(["upcoming", "checked", "missed"] as const).map((status) => {
          const { label, icon: Icon } = calendarStates[status];
          return (
            <li key={status}>
              <span data-status={status} aria-hidden="true">
                {Icon ? (
                  <Icon size={11} />
                ) : (
                  <span className="board-calendar-dot" />
                )}
              </span>
              {label}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function JobBoardDetails({
  board,
  today,
  timeZone,
  onCheck,
  onSave,
  onRemove,
}: {
  board: Board;
  today: string;
  timeZone?: string | null;
  onCheck: () => void;
  onSave: (edits: BoardEdits) => void;
  onRemove: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const editorId = useId();
  const editButton = useRef<HTMLButtonElement>(null);
  const checked = boardCheckedOn(board, today);
  const url = companyWebsite(board.url);

  const closeEditor = () => {
    setEditing(false);
    editButton.current?.focus();
  };

  return (
    <>
      <JobBoardCalendar board={board} today={today} />
      <div className="board-calendar-actions">
        <button
          className="button"
          type="button"
          ref={editButton}
          aria-expanded={editing}
          aria-controls={editorId}
          onClick={() => setEditing((open) => !open)}
        >
          <Pencil size={15} aria-hidden="true" /> Edit
        </button>
        <button
          type="button"
          className={checked ? "button board-checked" : "button primary"}
          aria-description={
            url ? "Opens the job board in a new tab." : undefined
          }
          onClick={() => {
            onCheck();
            if (url) window.open(url, "_blank", "noopener,noreferrer");
          }}
        >
          <Check size={16} aria-hidden="true" />
          {checked ? "Checked today" : "Mark Checked"}
          {url && <ExternalLink size={14} aria-hidden="true" />}
        </button>
      </div>
      <div
        id={editorId}
        className={editing ? "board-editor-reveal" : undefined}
      >
        {editing && (
          <div className="board-editor-reveal-content">
            <JobBoardForm
              board={board}
              timeZone={timeZone}
              onClose={closeEditor}
              onSave={(edits) => {
                onSave(edits);
                closeEditor();
              }}
              onRemove={onRemove}
            />
          </div>
        )}
      </div>
    </>
  );
}

export function JobBoardForm({
  board,
  timeZone,
  onSave,
  onRemove,
  onClose,
}: {
  board?: Board;
  timeZone?: string | null;
  onSave: (edits: BoardEdits) => void;
  onRemove?: () => void;
  onClose: () => void;
}) {
  const url = companyWebsite(board?.url ?? "");
  const intervals = [1, 2, 3, 7, 14];
  if (board && !intervals.includes(board.frequency)) {
    intervals.push(board.frequency);
    intervals.sort((a, b) => a - b);
  }

  return (
    <form
      className="board-editor"
      onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const nameField = form.elements.namedItem(
          "boardName",
        ) as HTMLInputElement;
        const urlField = form.elements.namedItem(
          "boardUrl",
        ) as HTMLInputElement;
        const name = nameField.value.trim();
        const website = urlField.value.trim();
        const url = companyWebsite(website);
        nameField.setCustomValidity(name ? "" : "Enter a board name.");
        urlField.setCustomValidity(
          website && !url ? "Enter a valid HTTP or HTTPS website." : "",
        );
        if (!form.reportValidity()) return;
        const data = new FormData(form);
        const frequency = Number(data.get("frequency"));
        if (!board) {
          const message = [
            `Add "${name}" to your job boards?`,
            !url && "This board has no website.",
            frequency === 1 &&
              "If job board email reminders are enabled, this board can trigger an email every day.",
          ]
            .filter(Boolean)
            .join("\n\n");
          if (!window.confirm(message)) return;
        }
        onSave({
          name,
          url,
          description: String(data.get("description") ?? "").trim(),
          frequency,
          reminderHour: Number(data.get("reminderHour")),
        });
      }}
    >
      <label>
        Name
        <input
          name="boardName"
          defaultValue={board?.name}
          required
          maxLength={120}
          onChange={(event) => event.currentTarget.setCustomValidity("")}
        />
      </label>
      <div className="board-editor-website">
        <label>
          Website <span className="optional">(optional)</span>
          <input
            name="boardUrl"
            inputMode="url"
            defaultValue={board?.url}
            maxLength={2048}
            placeholder="https://…"
            onChange={(event) => event.currentTarget.setCustomValidity("")}
          />
        </label>
        {url && (
          <a className="button" href={url} target="_blank" rel="noreferrer">
            Visit <ExternalLink size={14} aria-hidden="true" />
          </a>
        )}
      </div>
      <label>
        Description
        <textarea
          name="description"
          defaultValue={board?.description}
          rows={2}
          maxLength={boardDescriptionLimit}
        />
      </label>
      <div className="board-editor-schedule">
        <label>
          Check every
          <select name="frequency" defaultValue={board?.frequency ?? 1}>
            {intervals.map((days) => (
              <option key={days} value={days}>
                {days} {days === 1 ? "day" : "days"}
              </option>
            ))}
          </select>
        </label>
        <label>
          Reminder time
          <ReminderHourSelect
            hour={board?.reminderHour}
            label="Reminder time"
          />
        </label>
        {timeZone && (
          <span className="muted board-editor-time-zone">{timeZone}</span>
        )}
      </div>
      <div className="dialog-footer board-editor-footer">
        {board && (
          <button className="button danger" type="button" onClick={onRemove}>
            Delete board
          </button>
        )}
        <div className="board-editor-save">
          <button className="button" type="button" onClick={onClose}>
            Cancel
          </button>
          <button className="button primary" type="submit">
            {board ? "Save changes" : "Add board"}
          </button>
        </div>
      </div>
    </form>
  );
}
