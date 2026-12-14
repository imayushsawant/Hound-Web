import { emptyStore } from "@hound/core/domain";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv("EXPO_PUBLIC_HOUND_API_URL", "https://api.hound.test");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("refreshes an expired Clerk token once before reading the account", async () => {
  const { fetchWorkspace } = await import("./api");
  const snapshot = { store: emptyStore(), revision: 2 };
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(Response.json({}, { status: 401 }))
    .mockResolvedValueOnce(Response.json(snapshot));
  vi.stubGlobal("fetch", fetch);
  const getToken = vi
    .fn()
    .mockResolvedValueOnce("expired")
    .mockResolvedValueOnce("fresh");

  await expect(fetchWorkspace(getToken)).resolves.toEqual(snapshot);
  expect(getToken.mock.calls).toEqual([
    [{ skipCache: false }],
    [{ skipCache: true }],
  ]);
  expect(fetch.mock.calls[1][1].headers.Authorization).toBe("Bearer fresh");
  expect(fetch.mock.calls[1][1].cache).toBe("no-store");
});

it("surfaces a stale write and does not replay it", async () => {
  const { saveWorkspace } = await import("./api");
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({ error: "Workspace changed." }, { status: 409 }),
    );
  vi.stubGlobal("fetch", fetch);
  const snapshot = { store: emptyStore(), revision: 2 };
  await expect(
    saveWorkspace(async () => "session", snapshot),
  ).rejects.toMatchObject({ status: 409 });
  expect(fetch).toHaveBeenCalledTimes(1);
});
