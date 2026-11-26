import { HoundMark } from "@/components/hound-mark";
import { clerkClient, currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { CountrySelect } from "@/components/application-fields";
import { clerkConfigured } from "@/lib/auth-config";
import { COUNTRIES } from "@/lib/options";

async function saveCountry(data: FormData) {
  "use server";
  if (!clerkConfigured()) throw new Error("Authentication is not configured");
  const user = await currentUser();
  if (!user) redirect("/sign-in");
  const country = data.get("country");
  if (typeof country !== "string" || !COUNTRIES.includes(country))
    throw new Error("Select a valid country");
  const client = await clerkClient();
  await client.users.updateUserMetadata(user.id, {
    publicMetadata: { country },
  });
  redirect("/app");
}
export default async function Onboarding() {
  if (!clerkConfigured())
    return (
      <main className="auth-shell">
        <p>Configure Clerk to enable account onboarding.</p>
      </main>
    );
  const user = await currentUser();
  if (!user) redirect("/sign-in");
  if (
    typeof user.publicMetadata.country === "string" &&
    COUNTRIES.includes(user.publicMetadata.country)
  )
    redirect("/app");
  return (
    <main className="auth-shell">
      <section className="onboarding-card">
        <HoundMark />
        <h1>Where are you based?</h1>
        <p>We’ll put cities in your country first when you add applications.</p>
        <form action={saveCountry}>
          <label>
            Your country
            <CountrySelect required />
          </label>
          <button className="button primary" type="submit">
            Continue to Hound
          </button>
        </form>
      </section>
    </main>
  );
}
