import { Landing } from "@/components/landing/landing";
import { Inter, Sora } from "next/font/google";

const sora = Sora({ subsets: ["latin"], variable: "--landing-heading-font" });
const inter = Inter({ subsets: ["latin"], variable: "--landing-body-font" });

export default function Home() {
  return <Landing fontClassName={`${sora.variable} ${inter.variable}`} />;
}
