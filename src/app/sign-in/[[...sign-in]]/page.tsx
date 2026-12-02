import { SignIn } from "@clerk/nextjs";
import { clerkConfigured } from "@/lib/auth-config";
import { workspacePath } from "@/lib/routes";
export default function SignInPage() {
  return (
    <main className="auth-shell">
      {clerkConfigured() ? (
        <SignIn
          routing="path"
          path="/sign-in"
          signUpUrl="/sign-up"
          forceRedirectUrl={workspacePath}
        />
      ) : (
        <p>Configure Clerk to enable sign-in.</p>
      )}
    </main>
  );
}
