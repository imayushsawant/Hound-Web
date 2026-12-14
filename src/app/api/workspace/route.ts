import { after } from "next/server";
import { currentUser } from "@clerk/nextjs/server";
import { validOnboardingCountry } from "@hound/core/onboarding";
import {
  workspaceOnboardingRequired,
  type WorkspaceSnapshot,
} from "@hound/core/workspace-api";
import { clerkConfigured } from "@/lib/auth-config";
import { accountId, BodyTooLarge, json, jsonBody } from "@/lib/server/api";
import { cleanResumes } from "@/lib/server/resumes";
import {
  BoardDescriptionsUnavailable,
  InvalidWorkspace,
  loadWorkspace,
  saveWorkspace,
  validAccountStore,
  WorkspaceConflict,
} from "@/lib/server/workspaces";

export async function GET() {
  try {
    const user = clerkConfigured() ? await currentUser() : null;
    if (!user) return json({ error: "Sign in to open your workspace." }, 401);

    const country = user.publicMetadata.country;
    if (!validOnboardingCountry(country)) {
      return json(
        {
          code: workspaceOnboardingRequired,
          error: "Finish setting up your Hound workspace.",
        },
        403,
      );
    }

    const workspace: WorkspaceSnapshot = await loadWorkspace(user.id, country);
    return json(workspace);
  } catch {
    console.error("Workspace load failed");
    return json(
      { error: "Your workspace could not be loaded. Please retry." },
      503,
    );
  }
}

export async function PUT(request: Request) {
  const owner = await accountId();
  if (!owner) return json({ error: "Sign in to save your workspace." }, 401);
  try {
    const body = await jsonBody(request, 4 * 1024 * 1024);
    if (
      !body ||
      typeof body !== "object" ||
      !("store" in body) ||
      !("revision" in body) ||
      typeof body.revision !== "number" ||
      !Number.isSafeInteger(body.revision) ||
      body.revision < 0 ||
      !validAccountStore(body.store)
    ) {
      return json({ error: "The workspace contains invalid data." }, 400);
    }
    const revision = await saveWorkspace(owner, body.revision, body.store);
    after(() =>
      cleanResumes(owner).catch(() =>
        console.error("Resume cleanup could not run"),
      ),
    );
    return json({ revision });
  } catch (error) {
    if (error instanceof BoardDescriptionsUnavailable) {
      return json(
        {
          error:
            "Board descriptions are unavailable until the database update is applied.",
        },
        503,
      );
    }
    if (error instanceof WorkspaceConflict) {
      return json(
        {
          error:
            "Your workspace changed in another tab or device. Export unsaved edits before reloading.",
        },
        409,
      );
    }
    if (error instanceof SyntaxError || error instanceof InvalidWorkspace) {
      return json({ error: "The workspace contains invalid data." }, 400);
    }
    if (error instanceof BodyTooLarge)
      return json(
        { error: "This workspace is too large to save at once." },
        413,
      );
    console.error("Workspace save failed");
    return json(
      { error: "Your workspace could not be saved. Please retry." },
      503,
    );
  }
}
