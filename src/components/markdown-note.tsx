"use client";

import { createContext, useContext, useId, useRef, useState } from "react";
import { Download, Pencil } from "lucide-react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { downloadMarkdown, toggleMarkdownTask } from "@/lib/notes";
import "./markdown-note.css";

const TaskOffset = createContext<number | undefined>(undefined);
const TaskUpdate = createContext<(offset: number, checked: boolean) => void>(
  () => {},
);

function PreviewTask({ checked }: { checked: boolean }) {
  const offset = useContext(TaskOffset);
  const update = useContext(TaskUpdate);
  return (
    <input
      type="checkbox"
      aria-label={checked ? "Mark task incomplete" : "Mark task complete"}
      checked={checked}
      disabled={offset === undefined}
      onChange={(event) => {
        if (offset !== undefined) update(offset, event.target.checked);
      }}
    />
  );
}

export function MarkdownNote({
  label,
  value,
  template,
  filename,
  onSave,
}: {
  label: string;
  value: string;
  template: string;
  filename: string;
  onSave: (markdown: string) => void;
}) {
  const id = useId();
  const editor = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState("");
  function open() {
    setDraft(value);
    editor.current?.showModal();
  }
  function save() {
    if (draft !== value) onSave(draft);
    editor.current?.close();
  }
  return (
    <section className="markdown-note" aria-labelledby={id}>
      <div className="markdown-note-toolbar">
        <h4 id={id}>{label}</h4>
        <div role="group" aria-label={`${label} controls`}>
          <button
            type="button"
            className="button small"
            onClick={open}
            aria-label={`Edit ${label.toLowerCase()}`}
          >
            <Pencil size={14} /> {value.trim() ? "Edit note" : "Write note"}
          </button>
          <button
            type="button"
            className="text-button"
            aria-label={`Export ${label.toLowerCase()}`}
            onClick={() => downloadMarkdown(filename, value)}
          >
            <Download size={14} /> .md
          </button>
        </div>
      </div>
      {value.trim() && <MarkdownPreview text={value} onChange={onSave} />}
      <dialog
        ref={editor}
        className="markdown-editor"
        aria-labelledby={`${id}-editor`}
      >
        <div className="markdown-editor-header">
          <h2 id={`${id}-editor`}>{label}</h2>
          <div>
            <button
              type="button"
              className="button"
              onClick={() => editor.current?.close()}
            >
              Cancel
            </button>
            <button type="button" className="button primary" onClick={save}>
              Save note
            </button>
          </div>
        </div>
        <div className="markdown-editor-panes">
          <div className="markdown-editor-pane">
            <label htmlFor={`${id}-write`}>Markdown</label>
            <textarea
              id={`${id}-write`}
              value={draft}
              placeholder="Write in Markdown…"
              onChange={(event) => setDraft(event.target.value)}
              autoFocus
            />
            {!draft.trim() && (
              <button
                type="button"
                className="text-button"
                onClick={() => setDraft(template)}
              >
                Insert starter headings
              </button>
            )}
          </div>
          <div className="markdown-editor-pane">
            <h3>Preview</h3>
            <MarkdownPreview text={draft} onChange={setDraft} />
          </div>
        </div>
      </dialog>
    </section>
  );
}

function MarkdownPreview({
  text,
  onChange,
}: {
  text: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="markdown-note-preview">
      {text.trim() ? (
        <TaskUpdate.Provider
          value={(offset, checked) =>
            onChange(toggleMarkdownTask(text, offset, checked))
          }
        >
          <Markdown
            remarkPlugins={[remarkGfm]}
            skipHtml
            disallowedElements={["img"]}
            components={{
              li: ({ node, children, ...props }) => (
                <li {...props}>
                  <TaskOffset.Provider value={node?.position?.start.offset}>
                    {children}
                  </TaskOffset.Provider>
                </li>
              ),
              input: ({ checked }) => (
                <PreviewTask checked={Boolean(checked)} />
              ),
              a: ({ node: _, ...props }) => (
                <a {...props} target="_blank" rel="noopener noreferrer" />
              ),
            }}
          >
            {text}
          </Markdown>
        </TaskUpdate.Provider>
      ) : (
        <p className="muted">This note is empty.</p>
      )}
    </div>
  );
}
