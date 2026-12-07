import { Readable } from "node:stream";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { discoverFavicons, faviconWebUrl } from "./favicon-discovery";

const { resolve4, request } = vi.hoisted(() => ({
  resolve4: vi.fn(),
  request: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("node:dns/promises", () => ({
  Resolver: class {
    resolve4 = resolve4;
  },
}));
vi.mock("node:https", () => ({ request }));

function respond(statusCode: number, body = "", location?: string) {
  request.mockImplementationOnce((_options, callback) => ({
    once: () => ({
      end() {
        callback(
          Object.assign(Readable.from([Buffer.from(body)]), {
            statusCode,
            headers: { "content-type": "text/html", location },
          }),
        );
      },
    }),
  }));
}

describe("favicon discovery", () => {
  beforeEach(() => {
    request.mockReset();
    resolve4.mockReset().mockResolvedValue(["8.8.8.8"]);
  });

  it("reads declared icons after a redirect, resolving relative paths and CDN links", async () => {
    respond(302, "", "https://jobs.example.com/careers/list");
    respond(
      200,
      `
      <head>
        <!-- <link rel="icon" href="/comment.ico"> -->
        <base href="/assets/">
        <link href="brand.png?a=1&amp;b=2" rel="shortcut icon">
        <link rel="ICON" href="//cdn.example.com/brand.svg">
        <link rel="icon" href="data:image/svg+xml,ignored">
      </head>`,
    );

    await expect(
      discoverFavicons(new URL("https://example.com/jobs")),
    ).resolves.toEqual([
      "https://cdn.example.com/brand.svg",
      "https://jobs.example.com/assets/brand.png?a=1&b=2",
      "https://jobs.example.com/favicon.ico",
    ]);
    expect(request.mock.calls[1][0]).toMatchObject({
      hostname: "8.8.8.8",
      servername: "jobs.example.com",
      path: "/careers/list",
    });
  });

  it("tries the homepage when the pasted page does not declare an icon", async () => {
    respond(200, "<title>Jobs</title>");
    respond(200, '<link rel="icon" href="/brand.png">');
    await expect(
      discoverFavicons(new URL("https://example.com/jobs")),
    ).resolves.toEqual([
      "https://example.com/brand.png",
      "https://example.com/favicon.ico",
    ]);
    expect(request.mock.calls[1][0]).toMatchObject({ path: "/" });
  });

  it("keeps the conventional fallback when no icon is declared", async () => {
    respond(404);
    await expect(
      discoverFavicons(new URL("https://example.com/")),
    ).resolves.toEqual(["https://example.com/favicon.ico"]);
    expect(request).toHaveBeenCalledTimes(1);
  });

  it("does not connect to a redirect target that resolves to a private address", async () => {
    respond(302, "", "https://redirect.example.com/");
    resolve4
      .mockResolvedValueOnce(["8.8.8.8"])
      .mockResolvedValueOnce(["10.10.0.1", "169.254.169.254"]);
    await expect(
      discoverFavicons(new URL("https://example.com/")),
    ).resolves.toEqual(["https://example.com/favicon.ico"]);
    expect(request).toHaveBeenCalledTimes(1);
  });

  it.each([
    "http://127.1/",
    "http://[::1]/",
    "http://work.internal/",
    "https://example.com:8080/",
    "https://user:pass@example.com/",
    "file:///example.com/",
  ])("rejects %s", (url) => {
    expect(faviconWebUrl(url)).toBeNull();
  });
});
