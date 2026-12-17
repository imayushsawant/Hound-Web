import { ClerkProvider } from "@clerk/nextjs";
import { clerkConfigured } from "@/lib/auth-config";

export default function AccountLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return clerkConfigured() ? (
    <ClerkProvider>{children}</ClerkProvider>
  ) : (
    children
  );
}
