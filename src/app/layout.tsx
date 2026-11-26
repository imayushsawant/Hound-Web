import type { Metadata } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import { clerkConfigured } from "@/lib/auth-config";
import "./globals.css";

export const metadata: Metadata = {
  title: "Hound — Your next chapter",
  icons: {
    icon: { url: "/hound.svg?v=2", type: "image/svg+xml" },
    shortcut: "/hound.svg?v=2",
  },
  description:
    "A focused workspace for your job search. Track applications, prepare for interviews, and know what comes next.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        {clerkConfigured() ? (
          <ClerkProvider>{children}</ClerkProvider>
        ) : (
          children
        )}
      </body>
    </html>
  );
}
