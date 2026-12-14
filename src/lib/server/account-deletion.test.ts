import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  processAccountDeletions,
  requestAccountDeletion,
} from "./account-deletion";

const { query, jobs, getUser, banUser, deleteUser, deleteResumeObjects } =
  vi.hoisted(() => ({
    query: vi.fn(),
    jobs: vi.fn(),
    getUser: vi.fn(),
    banUser: vi.fn(),
    deleteUser: vi.fn(),
    deleteResumeObjects: vi.fn(),
  }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth-config", () => import("../auth-config"));
vi.mock("@clerk/nextjs/server", () => ({
  clerkClient: async () => ({ users: { getUser, banUser, deleteUser } }),
}));
vi.mock("./db", () => ({
  database: () => ({ query: jobs }),
  transaction: async (work: (db: { query: typeof query }) => unknown) =>
    work({ query }),
}));
vi.mock("./resumes", () => ({ deleteResumeObjects }));

describe("account deletion", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY", "pk_test_hound");
    vi.stubEnv("CLERK_SECRET_KEY", "sk_test_hound");
    jobs.mockResolvedValue({ rows: [{ owner_user_id: "deleting-account" }] });
    query.mockImplementation(async (sql: string) => {
      if (sql.includes("SELECT purge_after"))
        return { rows: [{ purge_after: new Date(0) }] };
      if (sql.includes("SELECT id, object_key"))
        return { rows: [{ id: "resume", object_key: "resumes/account/file" }] };
      return { rows: [] };
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.resetAllMocks();
    vi.unstubAllEnvs();
  });

  it("queues and suspends an account before any data is purged", async () => {
    query.mockResolvedValueOnce({ rows: [{ purge_after: null }] });
    getUser.mockResolvedValueOnce({ banned: false });
    await requestAccountDeletion("deleting-account");
    expect(jobs).toHaveBeenCalledWith(
      expect.stringContaining("ON CONFLICT DO NOTHING"),
      ["pk_test_hound", "deleting-account"],
    );
    expect(banUser).toHaveBeenCalledExactlyOnceWith("deleting-account");
    expect(query).toHaveBeenCalledWith(
      expect.stringContaining("interval '15 minutes'"),
      ["pk_test_hound", "deleting-account"],
    );
    expect(deleteResumeObjects).not.toHaveBeenCalled();
    expect(deleteUser).not.toHaveBeenCalled();
  });

  it("deletes only the current instance's queued account and its files", async () => {
    expect(await processAccountDeletions()).toEqual({
      completed: 1,
      failed: 0,
    });
    expect(jobs).toHaveBeenCalledWith(
      expect.stringContaining("WHERE clerk_instance = $1"),
      ["pk_test_hound"],
    );
    expect(deleteResumeObjects).toHaveBeenCalledExactlyOnceWith([
      "resumes/account/file",
    ]);
    expect(deleteUser).toHaveBeenCalledExactlyOnceWith("deleting-account");
    expect(query).toHaveBeenLastCalledWith(
      expect.stringContaining("DELETE FROM hound.account_deletions"),
      ["pk_test_hound", "deleting-account"],
    );
  });

  it("keeps the request available to retry if resume storage fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    deleteResumeObjects.mockRejectedValueOnce(new Error("R2 unavailable"));
    expect(await processAccountDeletions()).toEqual({
      completed: 0,
      failed: 1,
    });
    expect(deleteUser).not.toHaveBeenCalled();
    expect(query).not.toHaveBeenCalledWith(
      expect.stringContaining("DELETE FROM hound.account_deletions"),
      expect.anything(),
    );
  });

  it("finishes a retry if Clerk has already deleted the identity", async () => {
    deleteUser.mockRejectedValueOnce({ status: 404 });
    expect(await processAccountDeletions()).toEqual({
      completed: 1,
      failed: 0,
    });
    expect(query).toHaveBeenLastCalledWith(
      expect.stringContaining("DELETE FROM hound.account_deletions"),
      ["pk_test_hound", "deleting-account"],
    );
  });
});
