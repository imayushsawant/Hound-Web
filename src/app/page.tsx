import { Landing } from "@/components/landing/landing";

export default function Home() {
  return (
    <>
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
