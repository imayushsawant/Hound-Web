import { SignIn } from "@clerk/nextjs";
import { clerkConfigured } from "@/lib/auth-config";
import { workspaceView, workspaceViewPath } from "@/lib/routes";
export default async function SignInPage({ searchParams }: {
  searchParams: Promise<{ view?: string | string[] }>;
}) {
  return (
    <main className="auth-shell">
      {clerkConfigured() ? (
        <SignIn
          routing="path"
          path="/sign-in"
          signUpUrl="/sign-up"
          forceRedirectUrl={workspaceViewPath(workspaceView((await searchParams).view))}
        />
      ) : (
        <p>Configure Clerk to enable sign-in.</p>
      )}
    </main>
  );
}
