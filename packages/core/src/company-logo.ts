import type { Company } from "./domain";

export function companyInitials(name: string) {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((word) => Array.from(word)[0] ?? "")
      .join("")
      .toUpperCase() || "?"
  );
}

export function companyWebsite(value: string) {
  const text = value.trim();
  if (!text || /\s/.test(text)) return "";
  try {
    const url = new URL(
      /^[a-z][a-z\d+.-]*:/i.test(text) ? text : `https://${text}`,
    );
    if (
      !["https:", "http:"].includes(url.protocol) ||
      url.username ||
      url.password
    )
      return "";
    return url.href;
  } catch {
    return "";
  }
}

export function websiteFavicon(url: string) {
  const website = companyWebsite(url);
  return website ? new URL("/favicon.ico", website).href : "";
}

export function companyFavicon(company?: Company) {
  return websiteFavicon(company?.domain ?? "");
}
