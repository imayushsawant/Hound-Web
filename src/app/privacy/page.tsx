import type { Metadata } from "next";
import Link from "next/link";
import { HoundMark } from "@/components/hound-mark";
import "./privacy.css";

export const metadata: Metadata = { title: "Privacy policy | Hound" };

export default function PrivacyPage() {
  const contact = process.env.HOUND_PRIVACY_CONTACT_EMAIL?.trim();
  return (
    <main className="hound-policy">
      <HoundMark />
      <h1>Privacy policy</h1>
      <p>This policy applies to Hound on Android and in the browser.</p>
      <h2>What Hound processes</h2>
      <p>
        Hound uses your email address and sign-in information to secure your
        account. We store the workspace information you add, including job
        applications, interview notes, companies, job boards, preferences, and
        uploaded resumes. When you enable reminders, Hound uses your verified
        email address, time zone, and relevant workspace details to send the
        reminders you choose.
      </p>
      <h2>How Hound uses that information</h2>
      <p>
        We use it to run Hound, sync your workspace across devices, and deliver
        your reminders. Clerk handles authentication, Supabase stores
        workspaces, Cloudflare R2 stores uploaded files, Vercel hosts the
        service, and Resend delivers reminder emails. Google handles
        authentication when you choose Google sign-in.
      </p>
      <h2>Your choices and data retention</h2>
      <p>
        You can export a workspace backup and manage reminders in your account.
        To permanently delete your Hound account, use Delete account in the
        Android app or <Link href="/delete-account">request deletion here</Link>
        . Hound’s scheduled cleanup removes your account, workspace, uploaded
        resumes, and reminder preferences. Copies you exported and emails
        already sent remain with their recipients. Service providers may retain
        limited records for security, delivery, or legal obligations under their
        retention policies.
      </p>
      {contact && (
        <>
          <h2>Contact</h2>
          <p>
            For privacy questions, email{" "}
            <a href={`mailto:${contact}`}>{contact}</a>.
          </p>
        </>
      )}
    </main>
  );
}
