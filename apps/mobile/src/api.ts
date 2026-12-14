import { validStore } from "@hound/core/domain";
import type { WorkspaceSnapshot } from "@hound/core/workspace-api";

const configuredUrl = process.env.EXPO_PUBLIC_HOUND_API_URL?.trim();

export const publishableKey =
  process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY?.trim();

function workspaceUrl() {
  if (!configuredUrl) return null;

  try {
    const url = new URL(configuredUrl);
    if (url.protocol === "https:" || (__DEV__ && url.protocol === "http:")) {
      return new URL("/api/workspace", url.origin).href;
    }
  } catch {
    return null;
  }

  return null;
}

const endpoint = workspaceUrl();
export const workspaceConfigured = Boolean(endpoint);

export class WorkspaceError extends Error {
  constructor(
    message: string,
    readonly status?: number,
    readonly code?: string,
  ) {
    super(message);
  }
}

type GetToken = () => Promise<string | null>;

async function request(getToken: GetToken, snapshot?: WorkspaceSnapshot) {
  if (!endpoint) throw new WorkspaceError("The Hound API URL is unavailable.");

  const token = await getToken();
  if (!token)
    throw new WorkspaceError("Sign in again to open your workspace.", 401);

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: snapshot ? "PUT" : "GET",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
        ...(snapshot && { "Content-Type": "application/json" }),
      },
      body: snapshot && JSON.stringify(snapshot),
    });
  } catch {
    throw new WorkspaceError(
      "Couldn’t reach Hound. Check your connection and try again.",
    );
  }

  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const body = data && typeof data === "object" ? data : {};
    throw new WorkspaceError(
      "error" in body && typeof body.error === "string"
        ? body.error
        : "Hound couldn’t complete the request. Try again.",
      response.status,
      "code" in body && typeof body.code === "string" ? body.code : undefined,
    );
  }

  if (
    !data ||
    typeof data !== "object" ||
    !("revision" in data) ||
    typeof data.revision !== "number" ||
    !Number.isSafeInteger(data.revision) ||
    data.revision < 0
  ) {
    throw new WorkspaceError(
      "Hound returned an unexpected workspace response.",
    );
  }
  return { data, revision: data.revision };
}

export async function fetchWorkspace(
  getToken: GetToken,
): Promise<WorkspaceSnapshot> {
  const { data, revision } = await request(getToken);
  if (!("store" in data) || !validStore(data.store) || data.store.demo) {
    throw new WorkspaceError(
      "Hound returned workspace data this app couldn’t open.",
    );
  }
  return { store: data.store, revision };
}

export async function saveWorkspace(
  getToken: GetToken,
  snapshot: WorkspaceSnapshot,
) {
  return (await request(getToken, snapshot)).revision;
}

export function webUrl(path: string) {
  // Clerk redirects for onboarding use the same instance as the API.
  return new URL(path, endpoint ?? "https://hound.ayushsawant.dev").href;
}
