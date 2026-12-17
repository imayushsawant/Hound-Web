import { SignInButton } from "@clerk/nextjs";
import type { Metadata } from "next";
import Link from "next/link";
import { HoundMark } from "@/components/hound-mark";
import { clerkConfigured } from "@/lib/auth-config";
import { requestAccountDeletion } from "@/lib/server/account-deletion";
import { accountId } from "@/lib/server/api";
import { DeletionForm } from "./deletion-form";
import "@/app/privacy/privacy.css";

export const metadata: Metadata = { title: "Delete your account | Hound" };

async function confirm(_previous: unknown, data: FormData) {
  "use server";
  const owner = await accountId();
  if (!owner) return { error: "Sign in again to request account deletion." };
  if (data.get("confirmation") !== "DELETE")
    return { error: "Type DELETE to confirm account deletion." };
  try {
    await requestAccountDeletion(owner);
    return { requested: true as const };
  } catch {
    console.error("Account deletion request could not be saved");
    return { error: "Couldn’t request deletion. Please try again." };
  }
}

export default async function DeleteAccountPage() {
  const owner = await accountId();
  const contact = process.env.HOUND_PRIVACY_CONTACT_EMAIL?.trim();
  return (
    <main className="hound-policy">
      <HoundMark />
      <h1>Delete your Hound account</h1>
      <p>
        Account deletion permanently removes your Hound account, synced
        workspace, uploaded resumes, and reminder preferences across devices.
      </p>
      {owner ? (
        <DeletionForm action={confirm} />
      ) : clerkConfigured() ? (
        <SignInButton mode="modal" forceRedirectUrl="/delete-account">
          <button className="button primary" type="button">
            Sign in to request deletion
          </button>
        </SignInButton>
      ) : (
        <p>Sign-in is temporarily unavailable.</p>
      )}
      {contact && (
        <p>
          If you can’t access your account, contact{" "}
          <a href={`mailto:${contact}`}>{contact}</a> for help.
        </p>
      )}
      <p>
        <Link href="/privacy">Privacy policy</Link>
      </p>
    </main>
  );
}
