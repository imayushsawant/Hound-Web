"use client";

import { useEffect, useState } from "react";
import { companyWebsite, websiteFavicon } from "@/lib/company-logo";

const pendingLookups = new Map<string, Promise<string[]>>();

function lookupIcons(website: string) {
  const pending = pendingLookups.get(website);
  if (pending) return pending;

  const query = new URLSearchParams({ url: website });
  const request = fetch(`/api/favicon?${query}`)
    .then(async (response) => {
      if (!response.ok) return [];
      const { icons } = await response.json();
      return Array.isArray(icons)
        ? icons.filter((icon) => typeof icon === "string")
        : [];
    })
    .catch(() => [])
    .finally(() => pendingLookups.delete(website));

  pendingLookups.set(website, request);
  return request;
}

function FaviconImage({
  sources,
  name,
  className,
}: {
  sources: string[];
  name: string;
  className?: string;
}) {
  const [index, setIndex] = useState(0);
  const source = sources[index];
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => Array.from(word)[0] ?? "")
    .join("")
    .toUpperCase();

  return source ? (
    <img
      key={source}
      src={source}
      alt=""
      className={className}
      referrerPolicy="no-referrer"
      onError={() => setIndex(index + 1)}
    />
  ) : (
    <span className="website-initials">{initials || "?"}</span>
  );
}

export function WebsiteFavicon({
  url,
  name,
  className,
  imageClassName,
  discover = true,
}: {
  url: string;
  name: string;
  className: string;
  imageClassName?: string;
  discover?: boolean;
}) {
  const normalized = companyWebsite(url);
  const website = normalized ? new URL(normalized) : null;
  if (website) {
    website.search = "";
    website.hash = "";
  }
  const lookupUrl = discover ? (website?.href ?? "") : "";
  const [lookup, setLookup] = useState<{ url: string; icons: string[] }>();
  useEffect(() => {
    if (!lookupUrl) return;

    let active = true;
    void lookupIcons(lookupUrl).then((icons) => {
      if (active) setLookup({ url: lookupUrl, icons });
    });
    return () => {
      active = false;
    };
  }, [lookupUrl]);

  const rootIcon = websiteFavicon(normalized);
  const sources =
    !lookupUrl || lookup?.url === lookupUrl
      ? [
          ...new Set([...(lookupUrl ? (lookup?.icons ?? []) : []), rootIcon]),
        ].filter(Boolean)
      : [];

  return (
    <span className={className} aria-hidden="true">
      <FaviconImage
        key={JSON.stringify(sources)}
        sources={sources}
        name={name}
        className={imageClassName}
      />
    </span>
  );
}
