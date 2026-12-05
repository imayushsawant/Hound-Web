import { describe, expect, it } from "vitest";
import { renderReminderEmail } from "./reminder-templates";

const delivery = { key: "fixture", owner: "user_fixture" };
const settings = new URL("https://hound.example/workspace?view=settings");
const unsubscribe = new URL(
  "https://hound.example/email/unsubscribe?token=fixture&source=email",
);

describe("reminder email templates", () => {
  it("includes the interview date, company, role, and round in both formats", () => {
    const workspace = new URL(
      "https://hound.example/workspace?view=interviews",
    );
    const email = renderReminderEmail(
      {
        ...delivery,
        category: "interviews",
        content: {
          title: 'Round <2> "Technical"',
          company: "Maple & Pine\nStudio",
          role: "Product Designer",
          scheduledOn: "2026-12-06",
        },
      },
      { workspace, settings, unsubscribe },
    );

    expect(email.subject).toBe("Interview tomorrow: Maple & Pine Studio");
    expect(email.text).toContain('Round: Round <2> "Technical"');
    expect(email.text).toContain("Date: Sunday, December 6, 2026");
    expect(email.html).toContain("Round &lt;2&gt; &quot;Technical&quot;");
    expect(email.html).toContain("Maple &amp; Pine");
    expect(email.html).toContain("Product Designer");
    expect(email.html).toContain("Sunday, December 6, 2026");
    expect(email.html).toContain(`href="${workspace.href}"`);
    expect(email.html).toContain(`href="${settings.href}"`);
    expect(email.html).toContain("token=fixture&amp;source=email");
    expect(email.text).toContain(unsubscribe.href);
    expect(email.html).toContain("Unsubscribe from interview reminders");
  });

  it.each([1, 2])(
    "formats a job-board digest containing %i saved boards",
    (count) => {
      const boards = [
        { name: "Wellfound", url: "wellfound.com/jobs" },
        {
          name: "<img src=bad> & Indeed",
          url: "https://www.indeed.com/jobs?q=design&l=Pune",
        },
      ].slice(0, count);
      const workspace = new URL("https://hound.example/workspace?view=boards");
      const email = renderReminderEmail(
        { ...delivery, category: "boards", content: boards },
        { workspace, settings, unsubscribe },
      );

      const summary =
        count === 1 ? "1 saved board is due" : "2 saved boards are due";
      expect(email.subject).toBe("Job boards to check");
      expect(email.html).toContain(summary);
      expect(email.text).toContain(summary);
      expect(email.html).toMatch(
        /<a href="https:\/\/wellfound\.com\/jobs"[^>]*>Wellfound<\/a>/,
      );
      expect(email.text).toContain("- Wellfound: https://wellfound.com/jobs");
      expect(email.html).not.toContain("<img src=bad>");
      if (count === 2) {
        expect(email.html).toMatch(
          /<a href="https:\/\/www\.indeed\.com\/jobs\?q=design&amp;l=Pune"[^>]*>&lt;img src=bad&gt; &amp; Indeed<\/a>/,
        );
        expect(email.text).toContain(
          "- <img src=bad> & Indeed: https://www.indeed.com/jobs?q=design&l=Pune",
        );
      }
      expect(email.text).toContain(`View job boards: ${workspace.href}`);
      expect(email.html).toContain(`href="${workspace.href}"`);
      expect(email.html).toContain("Unsubscribe from job-board reminders");
    },
  );

  it("shows a board name without a link when its saved URL is unusable", () => {
    const workspace = new URL("https://hound.example/workspace?view=boards");
    const email = renderReminderEmail(
      {
        ...delivery,
        category: "boards",
        content: [{ name: "Archived link", url: "javascript:alert(1)" }],
      },
      { workspace, settings, unsubscribe },
    );
    expect(email.html).toContain(">Archived link</li>");
    expect(email.text).toContain("- Archived link\n");
    expect(email.html).not.toContain("javascript:");
    expect(email.text).not.toContain("javascript:");
  });
});
