import "server-only";
import { Resolver } from "node:dns/promises";
import { request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";
import { BlockList, isIP } from "node:net";
import { parse } from "parse5";

const blockedAddresses = new BlockList();
for (const [address, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["168.63.129.16", 32],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.88.99.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 3],
] as const) {
  blockedAddresses.addSubnet(address, prefix);
}

const resolver = new Resolver({ timeout: 1000, tries: 1 });
const maxHtmlBytes = 256 * 1024;
const maxRedirects = 4;
const redirectStatuses = new Set([301, 302, 303, 307, 308]);

export function faviconWebUrl(value: string, base?: URL) {
  try {
    const url = new URL(value, base);
    if (
      !["https:", "http:"].includes(url.protocol) ||
      url.username ||
      url.password ||
      url.port ||
      !url.hostname.includes(".") ||
      isIP(url.hostname.replace(/^\[|\]$/g, "")) ||
      /\.(?:localhost|local|internal|home\.arpa)$/i.test(
        url.hostname.replace(/\.$/, ""),
      )
    )
      return null;
    url.hash = "";
    return url;
  } catch {
    return null;
  }
}

function declaredIcons(html: string, page: URL) {
  const document = parse(html);
  const root = document.childNodes.find((node) => node.nodeName === "html");
  const head =
    root && "childNodes" in root
      ? root.childNodes.find((node) => node.nodeName === "head")
      : undefined;
  if (!head || !("childNodes" in head)) return [];
  const metadata = head.childNodes.filter((node) => "attrs" in node);
  const baseHref = metadata
    .find(
      (node) =>
        node.nodeName === "base" &&
        node.attrs.some(({ name }) => name === "href"),
    )
    ?.attrs.find(({ name }) => name === "href")?.value;
  const base = (baseHref && faviconWebUrl(baseHref, page)) || page;
  const icons: string[] = [];
  for (const node of metadata) {
    if (node.nodeName !== "link") continue;
    const rel = node.attrs.find(({ name }) => name === "rel")?.value;
    if (!rel?.toLowerCase().split(/\s+/).includes("icon")) continue;
    const href = node.attrs.find(({ name }) => name === "href")?.value.trim();
    const icon = href && faviconWebUrl(href, base);
    if (icon) icons.unshift(icon.href);
  }
  return [...new Set(icons)].slice(0, 5);
}

type PageResult = { html: string } | { redirect: string };

async function requestHtml(
  url: URL,
  signal: AbortSignal,
): Promise<PageResult | null> {
  signal.throwIfAborted();
  const addresses = await resolver.resolve4(url.hostname.replace(/\.?$/, "."));
  const address = addresses.find(
    (ip) => isIP(ip) === 4 && !blockedAddresses.check(ip),
  );
  if (!address || signal.aborted) return null;

  // Connect to the address we validated, while preserving the HTTP host and TLS identity.
  const secure = url.protocol === "https:";
  const request = secure ? httpsRequest : httpRequest;
  return new Promise((resolve, reject) => {
    request(
      {
        hostname: address,
        port: secure ? 443 : 80,
        path: url.pathname + url.search,
        servername: url.hostname,
        agent: false,
        headers: { Host: url.host, Accept: "text/html, application/xhtml+xml" },
        signal,
      },
      async (response) => {
        const { statusCode = 0, headers } = response;
        if (redirectStatuses.has(statusCode) && headers.location) {
          response.destroy();
          resolve({ redirect: headers.location });
          return;
        }
        if (
          statusCode < 200 ||
          statusCode >= 300 ||
          !/^(text\/html|application\/xhtml\+xml)(?:;|$)/i.test(
            headers["content-type"] ?? "",
          )
        ) {
          response.destroy();
          resolve(null);
          return;
        }

        const chunks: Buffer[] = [];
        let remaining = maxHtmlBytes;
        try {
          for await (const chunk of response) {
            const bytes = Buffer.from(chunk);
            chunks.push(bytes.subarray(0, remaining));
            remaining -= bytes.length;
            if (remaining <= 0) break;
          }
          resolve({ html: Buffer.concat(chunks).toString("utf8") });
        } catch (error) {
          reject(error);
        }
      },
    )
      .once("error", reject)
      .end();
  });
}

async function loadPage(start: URL) {
  const signal = AbortSignal.timeout(2500);
  let url = start;
  const visited = new Set<string>();
  for (let redirects = 0; redirects <= maxRedirects; redirects++) {
    if (visited.has(url.href)) break;
    visited.add(url.href);
    const result = await requestHtml(url, signal).catch(() => null);
    if (!result) break;
    if ("html" in result)
      return { url, icons: declaredIcons(result.html, url) };
    const next = faviconWebUrl(result.redirect, url);
    if (!next) break;
    url = next;
  }
  return { url: start, icons: [] };
}

export async function discoverFavicons(url: URL) {
  const page = await loadPage(url);
  if (page.icons.length) {
    return [...page.icons, new URL("/favicon.ico", page.url).href];
  }

  const homeUrl = new URL("/", page.url);
  const home = homeUrl.href === page.url.href ? page : await loadPage(homeUrl);
  return [...home.icons, new URL("/favicon.ico", home.url).href];
}
