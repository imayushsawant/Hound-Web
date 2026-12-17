import { Workspace } from "@/components/workspace";
import { WorkspaceAccount } from "@/components/workspace-account";
import { currentUser } from "@clerk/nextjs/server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { Suspense } from "react";
import { HoundMark } from "@/components/hound-mark";
import { clerkConfigured } from "@/lib/auth-config";
import { COUNTRIES } from "@/lib/options";
import { workspaceView, workspaceViewPage } from "@/lib/routes";
import { isEmailAdmin } from "@/lib/server/email-preferences";
import { cleanResumes, resumesConfigured } from "@/lib/server/resumes";
import { loadWorkspace } from "@/lib/server/workspaces";
import { workspaceThemeCookie } from "@/lib/workspace-theme";

export const dynamic = "force-dynamic";
export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ view?: string | string[] }>;
}) {
  const view = workspaceView((await searchParams).view);
  const initialTheme =
    (await cookies()).get(workspaceThemeCookie)?.value === "dark"
      ? "dark"
      : "light";
  if (!clerkConfigured()) {
    if (process.env.NODE_ENV === "development") {
      return <Workspace initialTheme={initialTheme} />;
    }
    return (
      <main className="auth-shell">
        <h1>Hound is being set up</h1>
        <p>Sign-in will be available once authentication is configured.</p>
      </main>
    );
  }
  const user = await currentUser();
  if (!user) redirect(view ? `/sign-in?view=${view}` : "/sign-in");
  const country = user.publicMetadata.country;
  if (typeof country !== "string" || !COUNTRIES.includes(country))
    redirect("/onboarding");
  return (
    <Suspense
      fallback={
        <main className="auth-shell" data-theme={initialTheme} role="status">
          <HoundMark />
          <p>Loading your workspace…</p>
        </main>
      }
    >
      <LoadedWorkspace
        user={user}
        country={country}
        initialTheme={initialTheme}
        view={view}
      />
    </Suspense>
  );
}

async function LoadedWorkspace({
  user,
  country,
  initialTheme,
  view,
}: {
  user: NonNullable<Awaited<ReturnType<typeof currentUser>>>;
  country: string;
  initialTheme: "dark" | "light";
  view: ReturnType<typeof workspaceView>;
}) {
  let workspace;
  try {
    workspace = await loadWorkspace(user.id, country);
  } catch {
    console.error("Workspace database could not be reached");
    return (
      <main className="auth-shell">
        <h1>Your workspace is temporarily unavailable</h1>
        <p>Please try reloading in a moment.</p>
      </main>
    );
  }
  const resumesEnabled = resumesConfigured();
  if (resumesEnabled) {
    after(() =>
      cleanResumes(user.id).catch(() =>
        console.error("Resume cleanup could not run"),
      ),
    );
  }
  return (
    <WorkspaceAccount
      key={user.id}
      initialStore={workspace.store}
      initialRevision={workspace.revision}
      initialTheme={initialTheme}
      initialPage={workspaceViewPage(view)}
      firstRunKey={
        user.publicMetadata.onboardingComplete === true
          ? `hound-web-v1:${user.id}:onboarding`
          : undefined
      }
      resumesEnabled={resumesEnabled}
      profile={{
        name: user.firstName || "Your account",
        email: user.primaryEmailAddress?.emailAddress,
        canManageEmailAccess: isEmailAdmin(user.id),
      }}
    />
  );
}
