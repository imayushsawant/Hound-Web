import { type NextFetchEvent, NextRequest, NextResponse } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import proxy from "./proxy";

const { auth } = vi.hoisted(() => ({
  auth: vi.fn<() => Promise<{ userId: string | null }>>(),
}));

vi.mock("@clerk/nextjs/server", () => ({
  clerkMiddleware:
    (handler?: (getAuth: typeof auth, request: NextRequest) => unknown) =>
    async (request: NextRequest) =>
      (await handler?.(auth, request)) ?? NextResponse.next(),
}));

function visit(path: string) {
  const request = new NextRequest(`https://hound.example${path}`);
  return proxy(request, {} as NextFetchEvent);
}

describe("home page routing", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY", "test-publishable-key");
    vi.stubEnv("CLERK_SECRET_KEY", "test-secret-key");
    auth.mockResolvedValue({ userId: "user_test" });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    auth.mockReset();
  });

  it("temporarily redirects signed-in visitors to their workspace", async () => {
    const response = await visit("/");

    expect(response?.status).toBe(307);
    expect(response?.headers.get("location")).toBe(
      "https://hound.example/workspace",
    );
    expect(response?.headers.get("cache-control")).toBe("private, no-store");
  });

  it("lets signed-out visitors reach the landing page", async () => {
    auth.mockResolvedValue({ userId: null });

    expect((await visit("/"))?.headers.get("x-middleware-next")).toBe("1");
  });

  it("leaves onboarding available to signed-in visitors", async () => {
    expect((await visit("/onboarding"))?.headers.get("x-middleware-next")).toBe(
      "1",
    );
    expect(auth).not.toHaveBeenCalled();
  });

  it("lets visitors reach the landing page when Clerk is unconfigured", async () => {
    vi.stubEnv("CLERK_SECRET_KEY", undefined);

    const response = await visit("/");

    expect(response?.headers.get("x-middleware-next")).toBe("1");
    expect(auth).not.toHaveBeenCalled();
  });
});
