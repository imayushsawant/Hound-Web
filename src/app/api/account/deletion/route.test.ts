import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";

const { auth, requestAccountDeletion } = vi.hoisted(() => ({
  auth: vi.fn(),
  requestAccountDeletion: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth-config", () => import("../../../../lib/auth-config"));
vi.mock("@/lib/server/api", () => import("../../../../lib/server/api"));
vi.mock("@clerk/nextjs/server", () => ({ auth }));
vi.mock("@/lib/server/account-deletion", () => ({ requestAccountDeletion }));

function request(body: unknown) {
  return new Request("https://hound.test/api/account/deletion", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/account/deletion", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY", "pk_test_hound");
    vi.stubEnv("CLERK_SECRET_KEY", "sk_test_hound");
    auth.mockResolvedValue({ userId: "current-account" });
  });

  afterEach(() => {
    vi.resetAllMocks();
    vi.unstubAllEnvs();
  });

  it("rejects a signed-out request", async () => {
    auth.mockResolvedValue({ userId: null });
    expect((await POST(request({ confirmation: "DELETE" }))).status).toBe(401);
    expect(requestAccountDeletion).not.toHaveBeenCalled();
  });

  it("requires explicit confirmation", async () => {
    expect((await POST(request({ confirmation: true }))).status).toBe(400);
    expect(requestAccountDeletion).not.toHaveBeenCalled();
  });

  it("queues deletion for the session owner even if another ID is submitted", async () => {
    const result = await POST(
      request({ confirmation: "DELETE", userId: "other-account" }),
    );
    expect(result.status).toBe(202);
    expect(result.headers.get("Cache-Control")).toBe("private, no-store");
    expect(requestAccountDeletion).toHaveBeenCalledExactlyOnceWith(
      "current-account",
    );
  });
});
