import { type NextRequest, NextResponse } from "next/server";
import { workspacePath } from "../../lib/routes";
import {
  workspaceThemeCookie,
  workspaceThemeMaxAge,
} from "../../lib/workspace-theme";

export function GET(request: NextRequest) {
  const response = new NextResponse(null, {
    status: 308,
    headers: {
      Location: `${workspacePath}${request.nextUrl.search}`,
      "Cache-Control": "private, no-store",
    },
  });

  const currentTheme = request.cookies.get(workspaceThemeCookie)?.value;
  const legacyTheme = request.cookies.get("hound-workspace-theme")?.value;
  if (
    currentTheme !== "light" &&
    currentTheme !== "dark" &&
    (legacyTheme === "light" || legacyTheme === "dark")
  ) {
    response.cookies.set(workspaceThemeCookie, legacyTheme, {
      path: "/",
      maxAge: workspaceThemeMaxAge,
      sameSite: "lax",
      secure: request.nextUrl.protocol === "https:",
    });
  }

  return response;
}
