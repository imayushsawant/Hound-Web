"use client";

import { useState } from "react";
import {
  boardDescriptionLimit,
  boardNextCheck,
  formatDate,
  type Board,
} from "@/lib/domain";
import { companyWebsite, websiteFavicon } from "@/lib/company-logo";
import { ReminderHourSelect } from "./email-reminder-settings";
import {
  Check,
  ChevronRight,
  ExternalLink,
  JobBoardsIcon,
} from "./hound-icons";

function BoardIcon({ url }: { url: string }) {
  const source = websiteFavicon(url);
  const [failed, setFailed] = useState("");
  return (
    <span className="board-icon" aria-hidden="true">
      {source && source !== failed ? (
        <img
          src={source}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => setFailed(source)}
        />
      ) : (
        <JobBoardsIcon size={20} />
      )}
    </span>
  );
}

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
  const due = boardNextCheck(board, today) <= today;
  return (
    <li className="board-card">
      <button
        className="board-open"
        type="button"
        aria-label={`Edit ${board.name}`}
        aria-haspopup="dialog"
        onClick={onOpen}
      >
        <span className="board-identity">
          <BoardIcon url={board.url} />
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
            {due ? "Due" : "Checked"}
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

export function JobBoardForm({
  board,
  today,
  timeZone,
  onSave,
  onCheck,
  onRemove,
  onClose,
}: {
  board?: Board;
  today: string;
  timeZone?: string | null;
  onSave: (edits: BoardEdits) => void;
  onCheck?: () => void;
  onRemove?: () => void;
  onClose: () => void;
}) {
  const url = companyWebsite(board?.url ?? "");
  const checked = board && boardNextCheck(board, today) > today;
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
        const url = companyWebsite(urlField.value);
        nameField.setCustomValidity(name ? "" : "Enter a board name.");
        urlField.setCustomValidity(
          url ? "" : "Enter a valid HTTP or HTTPS website.",
        );
        if (!form.reportValidity()) return;
        const data = new FormData(form);
        onSave({
          name,
          url,
          description: String(data.get("description") ?? "").trim(),
          frequency: Number(data.get("frequency")),
          reminderHour: Number(data.get("reminderHour")),
        });
      }}
    >
      {board && (
        <div className="board-editor-check-in">
          <BoardDates board={board} today={today} />
          <button
            type="button"
            className={checked ? "button board-checked" : "button"}
            onClick={() => {
              onCheck?.();
              if (url) window.open(url, "_blank", "noopener,noreferrer");
            }}
          >
            <Check size={16} aria-hidden="true" />{" "}
            {checked ? "Checked" : "Mark checked"}
          </button>
        </div>
      )}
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
          Website
          <input
            name="boardUrl"
            inputMode="url"
            defaultValue={board?.url}
            required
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
            Remove board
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
