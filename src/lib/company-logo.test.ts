import { describe, expect, it } from "vitest";
import { companyFavicon, companyWebsite, websiteFavicon } from "./company-logo";
import { demoStore, validStore } from "./domain";

describe("company logos", () => {
  const company = {
    name: "Acme",
    domain: "acme.example/jobs",
    overview: "",
    notes: "",
  };

  it("normalizes a website and resolves its favicon from the origin", () => {
    expect(companyWebsite(" acme.example/jobs ")).toBe(
      "https://acme.example/jobs",
    );
    expect(companyFavicon(company)).toBe("https://acme.example/favicon.ico");
    expect(websiteFavicon("roles.example/search")).toBe(
      "https://roles.example/favicon.ico",
    );
    expect(companyFavicon()).toBe("");
  });

  it("rejects unsafe or malformed website URLs", () => {
    for (const value of [
      "javascript:alert(1)",
      "data:image/svg+xml,test",
      "file:///tmp/icon",
      "https://user:secret@example.com",
      "not a website",
    ]) {
      expect(companyWebsite(value)).toBe("");
      expect(websiteFavicon(value)).toBe("");
    }
  });

  it("ignores old favicon overrides while accepting older workspaces", () => {
    const store = demoStore();
    expect(validStore(store)).toBe(true);
    const legacyCompany = {
      ...company,
      faviconUrl: "https://cdn.example/old-icon.png",
    };
    expect(companyFavicon(legacyCompany)).toBe(
      "https://acme.example/favicon.ico",
    );
    store.companies[0] = {
      ...store.companies[0],
      ...{ faviconUrl: legacyCompany.faviconUrl },
    };
    expect(validStore(JSON.parse(JSON.stringify(store)))).toBe(true);
  });
});
