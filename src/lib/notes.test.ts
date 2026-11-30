import { describe, expect, it } from "vitest";
import { demoStore } from "./domain";
import {
  exportApplicationNotes,
  exportRoundNotes,
  toggleMarkdownTask,
} from "./notes";

describe("Markdown notes", () => {
  it("changes only the selected checkbox marker", () => {
    const markdown = "- [ ] Review\n  - [x] Nested\n  1. [ ] Ordered\n";
    expect(toggleMarkdownTask(markdown, markdown.indexOf("- [x]"), false)).toBe(
      "- [ ] Review\n  - [ ] Nested\n  1. [ ] Ordered\n",
    );
    expect(
      toggleMarkdownTask(markdown, markdown.indexOf("1."), true),
    ).toContain("1. [x] Ordered");
    expect(toggleMarkdownTask(markdown, 1, true)).toBe(markdown);
  });

  it("exports shared application notes once, then both raw notes in round order", () => {
    const application = demoStore().applications[0];
    const first = {
      id: "first",
      title: "Technical",
      date: "2026-11-30",
      status: "Completed" as const,
      prep: "- [x] Review SQL",
      notes: "What went **well**",
    };
    const second = {
      ...first,
      id: "second",
      title: "Final",
      prep: "Read the **brief**",
      notes: "Follow up",
    };
    const withNotes = {
      ...application,
      notes: "[Careers](https://example.com)",
      rounds: [first, second],
    };
    const markdown = exportApplicationNotes(withNotes);
    expect(markdown.indexOf(withNotes.notes)).toBeLessThan(
      markdown.indexOf(first.prep),
    );
    expect(markdown.indexOf(first.notes)).toBeLessThan(
      markdown.indexOf(second.prep),
    );
    expect(markdown.match(/## Application notes/g)).toHaveLength(1);
    const round = exportRoundNotes(withNotes, first, 0);
    expect(round).toContain(first.notes);
    expect(round).not.toContain(second.prep);
  });
});
