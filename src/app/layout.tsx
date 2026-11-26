import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Hound — Your next chapter",
  description:
    "A focused workspace for your job search. Track applications, prepare for interviews, and know what comes next.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
