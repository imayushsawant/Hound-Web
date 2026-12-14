import { emptyStore } from "@hound/core/domain";
import { workspaceOnboardingRequired } from "@hound/core/workspace-api";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET, PUT } from "./route";

const { auth, currentUser, loadWorkspace, saveWorkspace, WorkspaceConflict } =
  vi.hoisted(() => ({
    auth: vi.fn(),
    currentUser: vi.fn(),
    loadWorkspace: vi.fn(),
    saveWorkspace: vi.fn(),
    WorkspaceConflict: class extends Error {},
  }));

vi.mock("server-only", () => ({}));
vi.mock("@clerk/nextjs/server", () => ({ auth, currentUser }));
vi.mock("@/lib/auth-config", () => import("../../../lib/auth-config"));
vi.mock("@/lib/options", () => import("../../../lib/options"));
vi.mock("@/lib/server/api", () => import("../../../lib/server/api"));
vi.mock("@/lib/server/resumes", () => ({ cleanResumes: vi.fn() }));
vi.mock("@/lib/server/workspaces", () => ({
  BoardDescriptionsUnavailable: class extends Error {},
  loadWorkspace,
  saveWorkspace,
  validAccountStore: () => true,
  WorkspaceConflict,
}));

describe("/api/workspace", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY", "test-public");
    vi.stubEnv("CLERK_SECRET_KEY", "test-secret");
  });

  afterEach(() => {
    vi.resetAllMocks();
    vi.unstubAllEnvs();
  });

  it("rejects requests without a Clerk user before reading data", async () => {
    currentUser.mockResolvedValue(null);
    const response = await GET();

    expect(response.status).toBe(401);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(loadWorkspace).not.toHaveBeenCalled();
  });

  it("uses the current account and returns its workspace revision", async () => {
    currentUser.mockResolvedValue({
      id: "user_mobile",
      publicMetadata: { country: "India" },
    });
    const snapshot = { store: emptyStore(), revision: 2 };
    loadWorkspace.mockResolvedValue(snapshot);

    const response = await GET();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(loadWorkspace).toHaveBeenCalledExactlyOnceWith(
      "user_mobile",
      "India",
    );
    expect(await response.json()).toEqual(snapshot);
  });

  it("requires the same country onboarding as the web workspace", async () => {
    currentUser.mockResolvedValue({ id: "user_mobile", publicMetadata: {} });
    const response = await GET();

    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({
      code: workspaceOnboardingRequired,
    });
    expect(loadWorkspace).not.toHaveBeenCalled();
  });

  it("reports a stale write as a conflict so the client can retain the edit", async () => {
    auth.mockResolvedValue({ userId: "user_mobile" });
    saveWorkspace.mockRejectedValue(new WorkspaceConflict());
    const store = emptyStore();
    const request = new Request("https://hound.example/api/workspace", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ store, revision: 2 }),
    });

    const response = await PUT(request);
    expect(response.status).toBe(409);
    expect(saveWorkspace).toHaveBeenCalledExactlyOnceWith(
      "user_mobile",
      2,
      store,
    );
  });
});
