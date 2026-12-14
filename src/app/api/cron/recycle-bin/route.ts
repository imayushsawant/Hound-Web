import { cleanQueuedResumes } from "@/lib/server/resumes";
import { processAccountDeletions } from "@/lib/server/account-deletion";
import { purgeExpiredApplications } from "@/lib/server/workspaces";

export const maxDuration = 60;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }

  try {
    const deletedApplications = await purgeExpiredApplications();
    await cleanQueuedResumes();
    const accountDeletions = await processAccountDeletions();
    return Response.json({ deletedApplications, accountDeletions });
  } catch {
    console.error("Scheduled recycle bin cleanup could not run");
    return new Response("Recycle bin cleanup failed", { status: 503 });
  }
}
