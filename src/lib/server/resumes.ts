import "server-only";
import { randomUUID } from "node:crypto";
import { Readable } from "node:stream";
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  DeleteObjectsCommand,
  S3ServiceException,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { resumeContentType, resumeSizeLimit } from "../resume-types";
import { database, transaction } from "./db";

const uploadSeconds = 180;
const downloadSeconds = 60;
export class ResumeError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
export function resumesConfigured() {
  return Boolean(
    process.env.R2_ACCOUNT_ID &&
    process.env.R2_ACCESS_KEY_ID &&
    /^[a-f\d]{64}$/i.test(process.env.R2_SECRET_ACCESS_KEY ?? "") &&
    process.env.R2_BUCKET_NAME,
  );
}
let cachedClient: S3Client | undefined;
function storage() {
  if (!resumesConfigured())
    throw new ResumeError("Resume storage is not configured.", 503);
  cachedClient ??= new S3Client({
    region: "auto",
    endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: process.env.R2_ACCESS_KEY_ID!,
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
    },
    requestChecksumCalculation: "WHEN_REQUIRED",
  });
  return { client: cachedClient, bucket: process.env.R2_BUCKET_NAME! };
}

export async function reserveResume(
  owner: string,
  application: string,
  name: string,
  size: number,
) {
  const { client, bucket } = storage();
  const type = resumeContentType(name);
  if (
    !type ||
    !name.trim() ||
    name.length > 240 ||
    /[\x00-\x1f\x7f\/\\]/.test(name) ||
    !Number.isSafeInteger(size) ||
    size < 1 ||
    size > resumeSizeLimit
  ) {
    throw new ResumeError("Choose a PDF, DOC, or DOCX file of up to 10 MB.");
  }
  const id = randomUUID();
  const key = `resumes/${application}/${id}`;
  await transaction(async (db) => {
    const settings = await db.query(
      "SELECT 1 FROM hound.workspace_settings WHERE owner_user_id = $1 FOR UPDATE",
      [owner],
    );
    if (!settings.rowCount)
      throw new ResumeError(
        "Save the application before uploading a resume.",
        404,
      );
    const {
      rows: [eligibility],
    } = await db.query<{ application_exists: boolean; pending_count: number }>(
      `
      SELECT EXISTS (
        SELECT 1 FROM hound.applications
        WHERE owner_user_id = $1 AND id = $2 AND deleted_at IS NULL
      ) AS application_exists, (
        SELECT count(*)::int FROM hound.resumes WHERE owner_user_id = $1
          AND upload_status = 'pending' AND upload_expires_at > now()
      ) AS pending_count
    `,
      [owner, application],
    );
    if (!eligibility.application_exists)
      throw new ResumeError(
        "Save the application before uploading a resume.",
        404,
      );
    if (eligibility.pending_count >= 5)
      throw new ResumeError(
        "Too many pending uploads. Try again in a few minutes.",
        429,
      );
    await db.query(
      `
      INSERT INTO hound.resumes (id, owner_user_id, object_key, original_filename, content_type, size_bytes, upload_expires_at)
      VALUES ($1, $2, $3, $4, $5, $6, now() + ($7 * interval '1 second'))
    `,
      [id, owner, key, name, type, size, uploadSeconds + 30],
    );
  });
  const url = await getSignedUrl(
    client,
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      ContentType: type,
      ContentLength: size,
      IfNoneMatch: "*",
    }),
    {
      expiresIn: uploadSeconds,
      signableHeaders: new Set([
        "content-type",
        "content-length",
        "if-none-match",
      ]),
    },
  );
  return { id, url, contentType: type };
}

function matchesFile(bytes: Uint8Array, type: string) {
  const initial = Buffer.from(bytes);
  if (type === "application/pdf")
    return initial.subarray(0, 5).toString() === "%PDF-";
  if (type === "application/msword")
    return initial
      .subarray(0, 8)
      .equals(Buffer.from("d0cf11e0a1b11ae1", "hex"));
  return initial.subarray(0, 4).equals(Buffer.from("504b0304", "hex"));
}

export async function finishResume(
  owner: string,
  application: string,
  id: string,
) {
  const { client, bucket } = storage();
  return transaction(async (db) => {
    const {
      rows: [file],
    } = await db.query<{
      object_key: string;
      original_filename: string;
      content_type: string;
      size_bytes: number;
      upload_status: string;
    }>(
      `
      SELECT object_key, original_filename, content_type, size_bytes, upload_status
      FROM hound.resumes WHERE id = $1 AND owner_user_id = $2
        AND object_key = $3 AND (upload_status = 'ready' OR (upload_status = 'pending' AND upload_expires_at > now()))
      FOR UPDATE
    `,
      [id, owner, `resumes/${application}/${id}`],
    );
    if (!file)
      throw new ResumeError("That upload expired or is unavailable.", 404);
    if (file.upload_status !== "ready") {
      const object = { Bucket: bucket, Key: file.object_key };
      const prefixLength = Math.min(file.size_bytes, 8);
      const end = prefixLength - 1;
      const prefix = await client.send(
        new GetObjectCommand({ ...object, Range: `bytes=0-${end}` }),
        { abortSignal: AbortSignal.timeout(7000) },
      );
      // R2 reports the full object size in Content-Range and the prefix size in Content-Length.
      const expectedRange = `bytes 0-${end}/${file.size_bytes}`;
      const validRange =
        prefix.ContentRange === expectedRange ||
        (prefix.ContentRange === undefined &&
          prefix.$metadata.httpStatusCode === 200 &&
          prefixLength === file.size_bytes);
      if (
        !validRange ||
        prefix.ContentLength !== prefixLength ||
        prefix.ContentType !== file.content_type
      ) {
        if (prefix.Body instanceof Readable) prefix.Body.destroy();
        throw new ResumeError(
          "The uploaded file did not match its selected size or type.",
        );
      }
      const bytes = await prefix.Body?.transformToByteArray();
      if (
        !bytes ||
        bytes.length !== prefixLength ||
        !matchesFile(bytes, file.content_type)
      ) {
        throw new ResumeError("The uploaded file is not a supported document.");
      }
      await db.query(
        `
        UPDATE hound.resumes SET upload_status = 'ready', updated_at = now()
        WHERE id = $1 AND owner_user_id = $2
      `,
        [id, owner],
      );
    }
    return { id, name: file.original_filename };
  });
}

async function attachedResume(owner: string, application: string) {
  const {
    rows: [file],
  } = await database().query<{ object_key: string; original_filename: string }>(
    `
    SELECT r.object_key, r.original_filename FROM hound.applications a
    JOIN hound.resumes r ON (r.owner_user_id, r.id) = (a.owner_user_id, a.resume_id)
    WHERE a.owner_user_id = $1 AND a.id = $2 AND a.deleted_at IS NULL AND r.upload_status = 'ready'
  `,
    [owner, application],
  );
  if (!file)
    throw new ResumeError("That application has no available resume.", 404);
  return file;
}

export async function resumePreview(
  owner: string,
  application: string,
  signal: AbortSignal,
) {
  const { client, bucket } = storage();
  const file = await attachedResume(owner, application);
  if (!/\.pdf$/i.test(file.original_filename))
    throw new ResumeError("Only PDF resumes can be previewed.", 400);

  try {
    const { Body } = await client.send(
      new GetObjectCommand({ Bucket: bucket, Key: file.object_key }),
      { abortSignal: AbortSignal.any([signal, AbortSignal.timeout(30_000)]) },
    );
    if (!Body)
      throw new ResumeError("The stored resume could not be read.", 503);
    return Body.transformToWebStream();
  } catch (error) {
    if (error instanceof S3ServiceException && error.name === "NoSuchKey")
      throw new ResumeError(
        "The stored PDF is missing. Upload the resume again.",
        404,
      );
    throw error;
  }
}

export async function resumeDownload(owner: string, application: string) {
  const { client, bucket } = storage();
  const file = await attachedResume(owner, application);
  const name = encodeURIComponent(file.original_filename).replace(
    /['()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  );
  return getSignedUrl(
    client,
    new GetObjectCommand({
      Bucket: bucket,
      Key: file.object_key,
      ResponseContentDisposition: `attachment; filename*=UTF-8''${name}`,
      ResponseCacheControl: "private, no-store",
    }),
    { expiresIn: downloadSeconds },
  );
}

export async function cleanResumes(owner: string) {
  if (!resumesConfigured()) return;
  const { client, bucket } = storage();
  const files = await transaction(async (db) => {
    await db.query(
      "SELECT 1 FROM hound.workspace_settings WHERE owner_user_id = $1 FOR UPDATE",
      [owner],
    );
    const { rows } = await db.query<{ id: string; object_key: string }>(
      `
    WITH candidates AS (
      SELECT r.id FROM hound.resumes r WHERE r.owner_user_id = $1
        AND r.upload_expires_at < now() AND (
          r.upload_status IN ('pending', 'delete_pending') OR
          (r.updated_at < now() - interval '1 day' AND NOT EXISTS (
            SELECT 1 FROM hound.applications a WHERE a.owner_user_id = $1 AND a.resume_id = r.id
          ))
        ) ORDER BY r.upload_expires_at LIMIT 10 FOR UPDATE SKIP LOCKED
    )
    UPDATE hound.resumes r SET upload_status = 'delete_pending' FROM candidates
    WHERE r.id = candidates.id AND r.owner_user_id = $1 RETURNING r.id, r.object_key
    `,
      [owner],
    );
    return rows;
  });
  await Promise.allSettled(
    files.map(async (file) => {
      await client.send(
        new DeleteObjectCommand({ Bucket: bucket, Key: file.object_key }),
        { abortSignal: AbortSignal.timeout(7000) },
      );
      await database().query(
        "DELETE FROM hound.resumes WHERE owner_user_id = $1 AND id = $2 AND upload_status = 'delete_pending'",
        [owner, file.id],
      );
    }),
  );
}

export async function deleteResumeObjects(keys: string[]) {
  if (keys.length === 0) return;
  const { client, bucket } = storage();
  const result = await client.send(
    new DeleteObjectsCommand({
      Bucket: bucket,
      Delete: { Objects: keys.map((Key) => ({ Key })), Quiet: true },
    }),
    { abortSignal: AbortSignal.timeout(8000) },
  );
  if (result.Errors?.length) throw new Error("Resume deletion was incomplete");
}

export async function cleanQueuedResumes() {
  if (!resumesConfigured()) return;
  const { rows } = await database().query<{ owner_user_id: string }>(
    `
    SELECT owner_user_id FROM hound.resumes
    WHERE upload_status = 'delete_pending' AND upload_expires_at < now()
    GROUP BY owner_user_id ORDER BY min(upload_expires_at) LIMIT 20
    `,
  );
  const results = await Promise.allSettled(
    rows.map((row) => cleanResumes(row.owner_user_id)),
  );
  if (results.some((result) => result.status === "rejected")) {
    throw new Error("Some queued resume cleanup could not run");
  }
}
