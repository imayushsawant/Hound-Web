import type { Metadata } from "next";
import { Landing } from "@/components/landing/landing";
import { siteDescription, siteName, siteUrl } from "@/lib/site";

const shareTitle = "Hound | Job application tracker";

export const metadata: Metadata = {
  description: siteDescription,
  alternates: { canonical: siteUrl },
  openGraph: {
    type: "website",
    title: shareTitle,
    description: siteDescription,
    siteName,
    url: siteUrl,
  },
  twitter: {
    card: "summary_large_image",
    title: shareTitle,
    description: siteDescription,
  },
};

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${siteUrl}#website`,
      url: siteUrl,
      name: siteName,
      alternateName: "Hound Web",
      inLanguage: "en",
    },
    {
      "@type": "WebApplication",
      "@id": `${siteUrl}#application`,
      url: siteUrl,
      name: siteName,
      description: siteDescription,
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web browser",
      featureList: [
        "Job application tracking",
        "Interview rounds and preparation notes",
        "Application follow-ups and job board check-ins",
        "Application data export",
      ],
      isPartOf: { "@id": `${siteUrl}#website` },
    },
  ],
};

export default function Home() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
        }}
      />
      <link rel="preconnect" href="https://api.fontshare.com" />
      <link
        rel="preconnect"
        href="https://cdn.fontshare.com"
        crossOrigin="anonymous"
      />
      <link
        rel="stylesheet"
        href="https://api.fontshare.com/v2/css?f[]=switzer@1&display=swap"
        precedence="default"
      />
      <link
        rel="stylesheet"
        href="https://api.fontshare.com/v2/css?f[]=gambetta@1&display=swap"
        precedence="default"
      />
      <Landing />
    </>
  );
}
