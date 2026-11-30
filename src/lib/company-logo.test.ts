import { describe, expect, it } from "vitest";
import { companyFavicon, companyWebsite } from "./company-logo";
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
    expect(companyFavicon()).toBe("");
  });

  it("uses the supplied icon URL and rejects unsafe or malformed URLs", () => {
    expect(
      companyFavicon({
        ...company,
        faviconUrl: "https://cdn.example/icon.png?v=2",
      }),
    ).toBe("https://cdn.example/icon.png?v=2");
    for (const value of [
      "javascript:alert(1)",
      "data:image/svg+xml,test",
      "file:///tmp/icon",
      "https://user:secret@example.com",
      "not a website",
    ]) {
      expect(companyWebsite(value)).toBe("");
    }
  });

  it("accepts older workspaces and persists optional icon URLs", () => {
    const store = demoStore();
    expect(validStore(store)).toBe(true);
    store.companies[0].faviconUrl = "https://cdn.example/icon.png";
    expect(validStore(JSON.parse(JSON.stringify(store)))).toBe(true);
    store.companies[0].faviconUrl = 12 as never;
    expect(validStore(store)).toBe(false);
  });
});
