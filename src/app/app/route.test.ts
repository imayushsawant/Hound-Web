import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { workspaceThemeCookie } from "../../lib/workspace-theme";
import { GET } from "./route";

const oldBookmark = "https://hound.example/app?from=bookmark";

function openBookmark(cookie = "") {
  return GET(new NextRequest(oldBookmark, { headers: { cookie } }));
}

describe("legacy workspace bookmarks", () => {
  it("permanently redirects to the workspace with the original query", () => {
    const response = openBookmark();

    expect(response.status).toBe(308);
    expect(response.headers.get("location")).toBe("/workspace?from=bookmark");
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });

  it.each(["light", "dark"])("carries over a saved %s preference", (theme) => {
    const response = openBookmark(`hound-workspace-theme=${theme}`);

    expect(response.cookies.get(workspaceThemeCookie)).toMatchObject({
      value: theme,
      path: "/",
      secure: true,
      sameSite: "lax",
    });
  });

  it("keeps the newer preference when visiting an old bookmark", () => {
    const response = openBookmark(
      `hound-workspace-theme=dark; ${workspaceThemeCookie}=light`,
    );

    expect(response.cookies.has(workspaceThemeCookie)).toBe(false);
  });

  it("ignores an unsupported theme", () => {
    const response = openBookmark("hound-workspace-theme=unknown");

    expect(response.cookies.has(workspaceThemeCookie)).toBe(false);
  });
});
