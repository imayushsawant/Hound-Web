import { validStore } from "@hound/core/domain";
import type { OnboardingPreferences } from "@hound/core/onboarding";
import type { WorkspaceSnapshot } from "@hound/core/workspace-api";

export const publishableKey =
  process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY?.trim();

function backendOrigin() {
  const configuredUrl = process.env.EXPO_PUBLIC_HOUND_API_URL?.trim();
  if (!configuredUrl) return null;
  try {
    const url = new URL(configuredUrl);
    if (url.protocol === "https:" || (__DEV__ && url.protocol === "http:"))
      return url.origin;
  } catch {
    return null;
  }
  return null;
}

const origin = backendOrigin();
export const workspaceConfigured = Boolean(origin);
export const workspaceApiHost = origin ? new URL(origin).host : null;
export const privacyPolicyUrl = origin
  ? new URL("/privacy", origin).href
  : null;

export class WorkspaceError extends Error {
  constructor(
    message: string,
    readonly status?: number,
    readonly code?: string,
  ) {
    super(message);
  }
}

export type GetToken = (options?: {
  skipCache?: boolean;
}) => Promise<string | null>;

export async function houndRequest(
  getToken: GetToken,
  path:
    | "/api/workspace"
    | "/api/workspace/onboarding"
    | "/api/account/deletion"
    | "/api/email-reminders"
    | "/api/resumes"
    | `/api/favicon?${string}`,
  method: "GET" | "PUT" | "POST" = "GET",
  body?: unknown,
) {
  if (!origin) throw new WorkspaceError("The Hound API URL is unavailable.");
  const endpoint = new URL(path, origin).href;

  async function send(skipCache: boolean) {
    const token = await getToken({ skipCache });
    if (!token)
      throw new WorkspaceError("Sign in again to open your workspace.", 401);
    const timeout = new AbortController();
    const timer = setTimeout(() => timeout.abort(), 20_000);
    try {
      return await fetch(endpoint, {
        method,
        ...(method === "GET" && { cache: "no-store" }),
        headers: {
          Accept: "application/json, application/pdf",
          Authorization: "Bearer " + token,
          ...(body !== undefined && { "Content-Type": "application/json" }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: timeout.signal,
      });
    } catch {
      throw new WorkspaceError(
        "Couldn’t reach Hound. Check your connection and try again.",
      );
    } finally {
      clearTimeout(timer);
    }
  }

  let response = await send(false);
  if (response.status === 401) response = await send(true);
  if (!response.ok) {
    const data: unknown = await response.json().catch(() => null);
    const error = data && typeof data === "object" ? data : {};
    throw new WorkspaceError(
      "error" in error && typeof error.error === "string"
        ? error.error
        : "Hound couldn’t complete the request. Try again.",
      response.status,
      "code" in error && typeof error.code === "string"
        ? error.code
        : undefined,
    );
  }
  return response;
}

export async function fetchWebsiteFavicons(
  getToken: GetToken,
  website: string,
) {
  const query = new URLSearchParams({ url: website });
  const response = await houndRequest(getToken, `/api/favicon?${query}`);
  const data: unknown = await response.json();
  if (
    !data ||
    typeof data !== "object" ||
    !("icons" in data) ||
    !Array.isArray(data.icons)
  )
    return [];
  return data.icons.filter(
    (value): value is string => typeof value === "string",
  );
}

async function request(getToken: GetToken, snapshot?: WorkspaceSnapshot) {
  const response = await houndRequest(
    getToken,
    "/api/workspace",
    snapshot ? "PUT" : "GET",
    snapshot,
  );
  const data: unknown = await response.json().catch(() => null);
  if (
    !data ||
    typeof data !== "object" ||
    !("revision" in data) ||
    typeof data.revision !== "number" ||
    !Number.isSafeInteger(data.revision) ||
    data.revision < 0
  )
    throw new WorkspaceError(
      "Hound returned an unexpected workspace response.",
    );
  return { data, revision: data.revision };
}

export async function fetchWorkspace(
  getToken: GetToken,
): Promise<WorkspaceSnapshot> {
  const { data, revision } = await request(getToken);
  if (!("store" in data) || !validStore(data.store) || data.store.demo)
    throw new WorkspaceError(
      "Hound returned workspace data this app couldn’t open.",
    );
  return { store: data.store, revision };
}

export async function saveWorkspace(
  getToken: GetToken,
  snapshot: WorkspaceSnapshot,
) {
  return (await request(getToken, snapshot)).revision;
}

export async function completeWorkspaceOnboarding(
  getToken: GetToken,
  preferences: OnboardingPreferences,
) {
  await houndRequest(
    getToken,
    "/api/workspace/onboarding",
    "POST",
    preferences,
  );
}
