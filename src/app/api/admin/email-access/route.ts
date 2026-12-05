
import { clerkClient } from "@clerk/nextjs/server";
import { defaultEmailPreferences } from "@/lib/email-reminders";
import { accountId, BodyTooLarge, json, jsonBody } from "@/lib/server/api";
import {
  accountEmailPreferences,
  isEmailAdmin,
  pendingEmailRequests,
  setEmailAccess,
  verifiedPrimaryEmail,
} from "@/lib/server/email-preferences";

const pageSize = 20;

export async function GET(request: Request) {
  if (!isEmailAdmin(await accountId())) return json({ error: "Not found." }, 404);
  const params = new URL(request.url).searchParams;
  const query = params.get("q")?.trim().slice(0, 200);
  const offset = Number(params.get("offset") ?? 0);
  if (!Number.isSafeInteger(offset) || offset < 0 || offset > 100_000) {
    return json({ error: "Invalid page." }, 400);
  }
  try {
    const client = await clerkClient();
    if (params.get("view") === "pending") {
      const { rows, total } = await pendingEmailRequests(pageSize, offset);
      const users = rows.length
        ? (await client.users.getUserList({ userId: rows.map(({ owner }) => owner), limit: pageSize })).data
        : [];
      const profiles = new Map(users.map((user) => [user.id, user]));
      return json({
        total,
        pageSize,
        accounts: rows.map(({ owner, ...preferences }) => accountRow(owner, profiles.get(owner), preferences)),
      });
    }
    const { data, totalCount } = await client.users.getUserList({ query, limit: pageSize, offset });
    const preferences = await accountEmailPreferences(data.map((user) => user.id));
    return json({
      total: totalCount,
      pageSize,
      accounts: data.map((user) => accountRow(user.id, user, preferences.get(user.id))),
    });
  } catch {
    console.error("Email access accounts could not be loaded");
    return json({ error: "Accounts could not be loaded. Please retry." }, 503);
  }
}

type AccountProfile = NonNullable<Parameters<typeof verifiedPrimaryEmail>[0]> & {
  firstName: string | null;
  lastName: string | null;
};

function accountRow(
  id: string,
  user: AccountProfile | undefined,
  preferences = defaultEmailPreferences,
) {
  return {
    id,
    name: user ? [user.firstName, user.lastName].filter(Boolean).join(" ") : "Account unavailable",
    email: verifiedPrimaryEmail(user ?? null),
    available: Boolean(user),
    preferences,
  };
}

export async function PUT(request: Request) {
  if (!isEmailAdmin(await accountId())) return json({ error: "Not found." }, 404);
  try {
    const body = await jsonBody(request, 4096);
    if (
      !body || typeof body !== "object" || !("id" in body) ||
      typeof body.id !== "string" || !/^user_[a-zA-Z0-9]+$/.test(body.id) ||
      body.id.length > 100 || !("approved" in body) || typeof body.approved !== "boolean"
    ) {
      return json({ error: "Choose a valid account and access state." }, 400);
    }
    if (body.approved) await (await clerkClient()).users.getUser(body.id);
    await setEmailAccess(body.id, body.approved);
    return json({ approved: body.approved });
  } catch (error) {
    if (error instanceof BodyTooLarge) return json({ error: "The request is too large." }, 413);
    if (error instanceof SyntaxError) return json({ error: "The request is invalid." }, 400);
    if (error && typeof error === "object" && "status" in error && error.status === 404) {
      return json({ error: "That account is unavailable." }, 404);
    }
    console.error("Email access could not be saved");
    return json({ error: "Email access could not be saved. Please retry." }, 503);
  }
}
