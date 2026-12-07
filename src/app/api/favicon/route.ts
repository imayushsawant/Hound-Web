import { clerkConfigured } from "@/lib/auth-config";
import { accountId } from "@/lib/server/api";
import {
  discoverFavicons,
  faviconWebUrl,
} from "@/lib/server/favicon-discovery";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const value = new URL(request.url).searchParams.get("url");
  const website = value && value.length <= 2048 ? faviconWebUrl(value) : null;
  if (!website) return new Response(null, { status: 400 });
  if (
    !(process.env.NODE_ENV === "development" && !clerkConfigured()) &&
    !(await accountId())
  ) {
    return new Response(null, { status: 401 });
  }

  website.search = "";
  const icons = await discoverFavicons(website);
  return Response.json(
    { icons },
    {
      headers: { "Cache-Control": "private, max-age=300" },
    },
  );
}
