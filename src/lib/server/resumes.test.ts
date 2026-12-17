import { GetObjectCommand } from "@aws-sdk/client-s3";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { finishResume } from "./resumes";

const { query, send } = vi.hoisted(() => ({ query: vi.fn(), send: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("./db", () => ({
  transaction: (work: (db: { query: typeof query }) => unknown) =>
    work({ query }),
}));
vi.mock("@aws-sdk/client-s3", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@aws-sdk/client-s3")>()),
  S3Client: class {
    send = send;
  },
}));

const file = {
  object_key: "resumes/application/file",
  original_filename: "resume.pdf",
  content_type: "application/pdf",
  size_bytes: 42,
  upload_status: "pending",
};

function objectPrefix() {
  return {
    ContentRange: "bytes 0-7/42",
    ContentLength: 8,
    ContentType: "application/pdf",
    Body: { transformToByteArray: async () => Buffer.from("%PDF-1.7") },
    $metadata: { httpStatusCode: 206 },
  };
}

describe("finishing a resume upload", () => {
  beforeEach(() => {
    vi.stubEnv("R2_ACCOUNT_ID", "test");
    vi.stubEnv("R2_ACCESS_KEY_ID", "test");
    vi.stubEnv("R2_SECRET_ACCESS_KEY", "a".repeat(64));
    vi.stubEnv("R2_BUCKET_NAME", "test-bucket");
    query
      .mockResolvedValueOnce({ rows: [file] })
      .mockResolvedValue({ rows: [] });
  });

  afterEach(() => {
    vi.resetAllMocks();
    vi.unstubAllEnvs();
  });

  it("validates the size, type and signature with a single ranged read", async () => {
    send.mockResolvedValue(objectPrefix());

    await expect(finishResume("owner", "application", "file")).resolves.toEqual(
      {
        id: "file",
        name: "resume.pdf",
      },
    );

    expect(send).toHaveBeenCalledTimes(1);
    const command = send.mock.calls[0][0];
    expect(command).toBeInstanceOf(GetObjectCommand);
    expect(command.input).toEqual({
      Bucket: "test-bucket",
      Key: file.object_key,
      Range: "bytes=0-7",
    });
    expect(query).toHaveBeenLastCalledWith(
      expect.stringContaining("SET upload_status = 'ready'"),
      ["file", "owner"],
    );
  });

  it.each([
    { ContentRange: "bytes 0-7/420" },
    { ContentType: "application/octet-stream" },
    { ContentLength: 42 },
    { Body: { transformToByteArray: async () => Buffer.from("bad file") } },
    { Body: { transformToByteArray: async () => Buffer.from("%PDF-") } },
  ])(
    "rejects invalid object data without marking it ready",
    async (invalid) => {
      send.mockResolvedValue({ ...objectPrefix(), ...invalid });

      await expect(
        finishResume("owner", "application", "file"),
      ).rejects.toMatchObject({
        status: 400,
      });
      expect(query).toHaveBeenCalledTimes(1);
    },
  );

  it("accepts a complete small document when R2 answers without Content-Range", async () => {
    query.mockReset();
    query
      .mockResolvedValueOnce({ rows: [{ ...file, size_bytes: 7 }] })
      .mockResolvedValue({ rows: [] });
    send.mockResolvedValue({
      ...objectPrefix(),
      ContentRange: undefined,
      ContentLength: 7,
      Body: { transformToByteArray: async () => Buffer.from("%PDF-1.") },
      $metadata: { httpStatusCode: 200 },
    });

    await expect(
      finishResume("owner", "application", "file"),
    ).resolves.toMatchObject({
      id: "file",
    });
    expect(send.mock.calls[0][0].input.Range).toBe("bytes=0-6");
  });

  it("does no R2 work when the upload is already ready", async () => {
    query
      .mockReset()
      .mockResolvedValue({ rows: [{ ...file, upload_status: "ready" }] });

    await expect(
      finishResume("owner", "application", "file"),
    ).resolves.toMatchObject({
      id: "file",
    });
    expect(send).not.toHaveBeenCalled();
    expect(query).toHaveBeenCalledTimes(1);
  });
});
