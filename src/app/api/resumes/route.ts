import { after } from "next/server";
import { accountId, BodyTooLarge, json, jsonBody } from "@/lib/server/api";
import {
  cleanResumes,
  finishResume,
  reserveResume,
  resumeDownload,
  ResumeError,
  resumePreview,
} from "@/lib/server/resumes";
import { uuid } from "@/lib/server/workspaces";

export async function POST(request: Request) {
  const owner = await accountId();
  if (!owner) return json({ error: "Sign in to manage resumes." }, 401);
  try {
    const value = await jsonBody(request, 4096);
    if (
      !value ||
      typeof value !== "object" ||
      !("action" in value) ||
      !("applicationId" in value) ||
      typeof value.applicationId !== "string" ||
      !uuid.test(value.applicationId)
    )
      return json({ error: "Invalid request." }, 400);
    const app = value.applicationId.toLowerCase();
    if (
      value.action === "upload" &&
      "name" in value &&
      typeof value.name === "string" &&
      "size" in value &&
      typeof value.size === "number"
    ) {
      const result = await reserveResume(owner, app, value.name, value.size);
      after(() =>
        cleanResumes(owner).catch(() =>
          console.error("Resume cleanup could not run"),
        ),
      );
      return json(result);
    }
    if (
      value.action === "finish" &&
      "id" in value &&
      typeof value.id === "string" &&
      uuid.test(value.id)
    ) {
      return json(await finishResume(owner, app, value.id.toLowerCase()));
    }
    if (value.action === "preview") {
      const pdf = await resumePreview(owner, app, request.signal);
      return new Response(pdf, {
        headers: {
          "Cache-Control": "private, no-store",
          "Content-Type": "application/pdf",
        },
      });
    }
    if (value.action === "download")
      return json({ url: await resumeDownload(owner, app) });
    return json({ error: "Invalid request." }, 400);
  } catch (error) {
    if (error instanceof ResumeError)
      return json({ error: error.message }, error.status);
    if (error instanceof SyntaxError || error instanceof BodyTooLarge)
      return json({ error: "Invalid request." }, 400);
    console.error("Resume request failed");
    return json(
      { error: "Resume storage could not be reached. Please try again." },
      503,
    );
  }
}
