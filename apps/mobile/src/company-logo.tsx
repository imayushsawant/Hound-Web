import {
  companyInitials,
  companyWebsite,
  websiteFavicon,
} from "@hound/core/company-logo";
import { useCallback, useEffect, useState } from "react";
import { Image, StyleSheet, View } from "react-native";
import { parse, SvgAst, type JsxAST } from "react-native-svg";
import { fetchWebsiteFavicons, type GetToken } from "./api";
import { useTheme } from "./theme";
import { Type } from "./ui";

const discoveries = new Map<
  string,
  { expires: number; request: Promise<string[]> }
>();

function lookup(getToken: GetToken, website: string) {
  const existing = discoveries.get(website);
  if (existing && existing.expires > Date.now()) return existing.request;
  const request = fetchWebsiteFavicons(getToken, website).catch(() => []);
  discoveries.delete(website);
  if (discoveries.size >= 120)
    discoveries.delete(discoveries.keys().next().value!);
  discoveries.set(website, { expires: Date.now() + 300_000, request });
  return request;
}

function LogoImage({ sources, label }: { sources: string[]; label: string }) {
  const [index, setIndex] = useState(0);
  const uri = sources[index];
  const useNext = useCallback(() => setIndex(index + 1), [index]);
  const fallback = (
    <Type variant="label" tone="accentInk">
      {companyInitials(label)}
    </Type>
  );
  if (!uri) return fallback;
  return /\.svgz?$/i.test(new URL(uri).pathname) ? (
    <SvgLogo key={uri} uri={uri} onError={useNext}>
      {fallback}
    </SvgLogo>
  ) : (
    <Image
      key={uri}
      source={{ uri }}
      resizeMode="contain"
      style={styles.image}
      onError={useNext}
    />
  );
}

function SvgLogo({
  uri,
  onError,
  children,
}: {
  uri: string;
  onError: () => void;
  children: React.ReactNode;
}) {
  const [ast, setAst] = useState<JsxAST>();
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const limit = 128 * 1024;
    void fetch(uri, { credentials: "omit", signal: controller.signal })
      .then(async (response) => {
        if (
          !response.ok ||
          Number(response.headers.get("content-length")) > limit
        )
          throw new Error("Icon unavailable");
        const xml = await response.text();
        const parsed = xml.length <= limit ? parse(xml) : null;
        if (parsed?.tag !== "svg") throw new Error("Invalid SVG icon");
        if (active) setAst(parsed);
      })
      .catch(() => {
        if (active) onError();
      })
      .finally(() => clearTimeout(timer));
    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [onError, uri]);
  return ast ? (
    <SvgAst ast={ast} override={{ width: 24, height: 24 }} />
  ) : (
    children
  );
}

export function CompanyLogo({
  name,
  domain = "",
  getToken,
}: {
  name: string;
  domain?: string;
  getToken?: GetToken;
}) {
  const theme = useTheme();
  const [result, setResult] = useState<{ website: string; icons: string[] }>();
  const normalized = companyWebsite(domain);
  const website = normalized ? new URL(normalized) : null;
  if (website) {
    website.search = "";
    website.hash = "";
  }
  const lookupUrl = website?.href ?? "";

  useEffect(() => {
    if (!getToken || !lookupUrl) return;
    let active = true;
    void lookup(getToken, lookupUrl).then((icons) => {
      if (active) setResult({ website: lookupUrl, icons });
    });
    return () => {
      active = false;
    };
  }, [getToken, lookupUrl]);

  const icons = result?.website === lookupUrl ? result.icons : [];
  const sources = [
    ...new Set(
      [...icons, websiteFavicon(normalized)]
        .map(companyWebsite)
        .filter(Boolean),
    ),
  ];
  return (
    <View
      style={[
        styles.tile,
        { backgroundColor: theme.raised, borderColor: theme.border },
      ]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <LogoImage key={sources.join("\n")} sources={sources} label={name} />
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    width: 40,
    height: 40,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  image: { width: 24, height: 24 },
});
