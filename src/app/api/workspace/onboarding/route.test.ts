import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";

const { currentUser, saveOnboarding } = vi.hoisted(() => ({
  currentUser: vi.fn(),
  saveOnboarding: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@clerk/nextjs/server", () => ({ currentUser }));
vi.mock("@/lib/auth-config", () => import("../../../../lib/auth-config"));
vi.mock("@/lib/server/api", () => import("../../../../lib/server/api"));
vi.mock("@/lib/server/onboarding", () => ({ saveOnboarding }));

function request(body: unknown) {
  return new Request("https://example.test/api/workspace/onboarding", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/workspace/onboarding", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY", "test-public");
    vi.stubEnv("CLERK_SECRET_KEY", "test-secret");
    currentUser.mockResolvedValue({ id: "user_current", publicMetadata: {} });
  });

  afterEach(() => {
    vi.resetAllMocks();
    vi.unstubAllEnvs();
  });

  it("requires the current Clerk session", async () => {
    currentUser.mockResolvedValue(null);
    const response = await POST(request({ country: "India" }));
    expect(response.status).toBe(401);
    expect(saveOnboarding).not.toHaveBeenCalled();
  });

  it("writes validated preferences only to the signed-in account", async () => {
    const response = await POST(
      request({
        userId: "user_other",
        country: "India",
        roles: ["engineering-it", "engineering-it"],
      }),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(saveOnboarding).toHaveBeenCalledExactlyOnceWith("user_current", {
      country: "India",
      roles: ["engineering-it"],
    });
  });

  it("rejects unrecognized roles without saving anything", async () => {
    const response = await POST(
      request({ country: "India", roles: ["unrecognized"] }),
    );
    expect(response.status).toBe(400);
    expect(saveOnboarding).not.toHaveBeenCalled();
  });

  it("does not replace onboarding already completed from another device", async () => {
    currentUser.mockResolvedValue({
      id: "user_current",
      publicMetadata: { country: "India" },
    });
    const response = await POST(request({ country: "Japan" }));
    expect(await response.json()).toEqual({ complete: true });
    expect(saveOnboarding).not.toHaveBeenCalled();
  });
});
