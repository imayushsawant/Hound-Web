import { companyWebsite } from "../company-logo";
import type { DueReminder } from "./reminder-schedule";

type ReminderLinks = {
  workspace: URL;
  settings: URL;
  unsubscribe: URL;
};

const entities: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => entities[character]);
}

function interviewDetails(
  content: Extract<DueReminder, { category: "interviews" }>["content"],
) {
  const { title, company, role, scheduledOn } = content;
  const date = new Intl.DateTimeFormat("en", {
    dateStyle: "full",
    timeZone: "UTC",
  }).format(new Date(scheduledOn + "T12:00:00Z"));
  const rows = [
    { label: "Date", value: date },
    { label: "Company", value: company },
    { label: "Role", value: role },
    { label: "Round", value: title },
  ];
  return {
    subject: `Interview tomorrow: ${company.replace(/\s+/g, " ").trim().slice(0, 100)}`,
    heading: "Interview tomorrow",
    preview: `${title} · ${role} at ${company} · ${date}`,
    action: "View interviews",
    unsubscribe: "Unsubscribe from interview reminders",
    text: rows.map(({ label, value }) => `${label}: ${value}`).join("\n"),
    html: `<dl style="margin:0">
    ${rows
      .map(
        ({
          label,
          value,
        }) => `<dt style="margin:0;color:#52617a;font-size:13px;line-height:20px">${label}</dt>
      <dd style="margin:0 0 12px;color:#17243a;font-size:16px;font-weight:bold;line-height:23px;overflow-wrap:anywhere">${escapeHtml(value)}</dd>`,
      )
      .join("\n")}
    </dl>`,
  };
}

function boardDetails(
  boards: Extract<DueReminder, { category: "boards" }>["content"],
) {
  const due =
    boards.length === 1
      ? "1 saved board is due"
      : `${boards.length} saved boards are due`;
  const entries = boards.map(({ name, url }) => ({
    name,
    url: companyWebsite(url),
  }));
  return {
    subject: "Job boards to check",
    heading: "Job boards to check",
    preview: `${due} for a check-in.`,
    action: "View job boards",
    unsubscribe: "Unsubscribe from job-board reminders",
    text: `${due} for a check-in.\n${entries.map(({ name, url }) => (url ? `- ${name}: ${url}` : `- ${name}`)).join("\n")}`,
    html: `<p style="margin:0 0 10px;color:#52617a;font-size:14px;line-height:21px">${due} for a check-in.</p>
      <ul style="margin:0;padding:0 0 0 20px;color:#17243a;font-size:16px;line-height:24px;overflow-wrap:anywhere">
      ${entries
        .map(({ name, url }) => {
          const label = escapeHtml(name);
          const item = url
            ? `<a href="${escapeHtml(url)}" style="color:#284dc8;text-decoration:underline">${label}</a>`
            : label;
          return `<li style="margin:0 0 6px">${item}</li>`;
        })
        .join("\n")}
      </ul>`,
  };
}

export function renderReminderEmail(
  reminder: DueReminder,
  links: ReminderLinks,
) {
  const details =
    reminder.category === "interviews"
      ? interviewDetails(reminder.content)
      : boardDetails(reminder.content);
  const workspaceUrl = escapeHtml(links.workspace.href);
  const settingsUrl = escapeHtml(links.settings.href);
  const unsubscribeUrl = escapeHtml(links.unsubscribe.href);

  return {
    subject: details.subject,
    text: [
      details.heading,
      "",
      details.text,
      "",
      `${details.action}: ${links.workspace.href}`,
      `Email preferences: ${links.settings.href}`,
      `${details.unsubscribe}: ${links.unsubscribe.href}`,
    ].join("\n"),
    html: `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(details.subject)}</title>
</head>
<body style="margin:0;padding:0;background:#f6f7f8;color:#17243a;font-family:Arial,sans-serif">
  <div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;mso-hide:all" aria-hidden="true">${escapeHtml(details.preview)}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f6f7f8">
    <tr><td align="center" style="padding:24px 12px">
      <!--[if mso]><table role="presentation" width="560" cellspacing="0" cellpadding="0"><tr><td><![endif]-->
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#ffffff;border:1px solid #dce4f1;border-radius:14px">
        <tr><td style="padding:24px">
          <p style="margin:0 0 16px;color:#284dc8;font-size:18px;font-weight:bold;line-height:24px">Hound</p>
          <h1 style="margin:0 0 20px;color:#17243a;font-size:30px;line-height:36px">${details.heading}</h1>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="table-layout:fixed;background:#f4f6fa;border-radius:8px">
            <tr><td style="padding:16px 16px 10px">${details.html}</td></tr>
          </table>
          <table role="presentation" cellspacing="0" cellpadding="0" style="margin-top:24px">
            <tr><td bgcolor="#284dc8" style="border-radius:7px;mso-padding-alt:12px 16px">
              <a href="${workspaceUrl}" style="display:inline-block;padding:12px 16px;color:#ffffff;font-size:15px;font-weight:bold;line-height:20px;text-decoration:none">${details.action}</a>
            </td></tr>
          </table>
        </td></tr>
        <tr><td style="border-top:1px solid #dce4f1;padding:16px 24px;color:#52617a;font-size:13px;line-height:22px">
          <a href="${settingsUrl}" style="color:#284dc8;text-decoration:underline">Email preferences</a><br>
          <a href="${unsubscribeUrl}" style="color:#284dc8;text-decoration:underline">${details.unsubscribe}</a>
        </td></tr>
      </table>
      <!--[if mso]></td></tr></table><![endif]-->
    </td></tr>
  </table>
</body>
</html>`,
  };
}
