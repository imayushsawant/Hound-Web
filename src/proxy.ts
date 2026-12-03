import { clerkMiddleware } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { clerkConfigured } from "./lib/auth-config";
import { workspacePath } from "./lib/routes";

const clerk = clerkMiddleware(async (auth, request) => {
  if (request.nextUrl.pathname !== "/" || !(await auth()).userId) return;

  return NextResponse.redirect(new URL(workspacePath, request.url), {
    headers: { "Cache-Control": "private, no-store" },
  });
});
export default function proxy(...args: Parameters<typeof clerk>) {
  if (!clerkConfigured()) return NextResponse.next();
  return clerk(...args);
}
export const config = {
  matcher: [
    "/((?!_next|robots\\.txt$|sitemap\\.xml$|opengraph-image(?:/|$)|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico)).*)",
    "/(api|trpc)(.*)",
    "/__clerk/(.*)",
  ],
};
