import { SignUp } from "@clerk/nextjs";
import { clerkConfigured } from "@/lib/auth-config";
export default function SignUpPage() {
  return (
    <main className="auth-shell">
      {clerkConfigured() ? (
        <SignUp
          routing="path"
          path="/sign-up"
          signInUrl="/sign-in"
          forceRedirectUrl="/onboarding"
        />
      ) : (
        <p>Configure Clerk to enable registration.</p>
      )}
    </main>
  );
}
