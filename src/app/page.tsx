import { Workspace } from "@/components/workspace";
import { UserButton } from "@clerk/nextjs";
import { currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { clerkConfigured } from "@/lib/auth-config";
import { COUNTRIES } from "@/lib/options";

export const dynamic = "force-dynamic";
export default async function Home() {
  if (!clerkConfigured()) {
    if (process.env.NODE_ENV === "development") return <Workspace />;
    return (
      <main className="auth-shell">
        <h1>Hound is being set up</h1>
        <p>Sign-in will be available once authentication is configured.</p>
      </main>
    );
  }
  const user = await currentUser();
  if (!user) redirect("/sign-in");
  const country = user.publicMetadata.country;
  if (typeof country !== "string" || !COUNTRIES.includes(country))
    redirect("/onboarding");
  return (
    <Workspace
      key={user.id}
      storageKey={`hound-web-user-${user.id}`}
      preferredCountry={country}
      account={
        <div className="profile">
          <UserButton />
          <div>
            <strong>{user.firstName || "Your account"}</strong>
            <span>{user.primaryEmailAddress?.emailAddress}</span>
          </div>
        </div>
      }
    />
  );
}
