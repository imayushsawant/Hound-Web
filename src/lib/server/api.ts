import "server-only";
import { auth } from "@clerk/nextjs/server";
import { clerkConfigured } from "@/lib/auth-config";

export async function accountId() {
  return clerkConfigured() ? (await auth()).userId : null;
}

export function json(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

export class BodyTooLarge extends Error {}
export async function jsonBody(
  request: Request,
  limit: number,
): Promise<unknown> {
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    throw new SyntaxError("Expected JSON");
  }
  if (Number(request.headers.get("content-length")) > limit)
    throw new BodyTooLarge();
  const reader = request.body?.getReader();
  if (!reader) throw new SyntaxError("Missing request body");
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel();
      throw new BodyTooLarge();
    }
    chunks.push(value);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}
