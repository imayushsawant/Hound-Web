import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { AdminEmailAccess } from "@/components/admin-email-access";
import { accountId } from "@/lib/server/api";
import { isEmailAdmin } from "@/lib/server/email-preferences";
import { workspaceThemeCookie } from "@/lib/workspace-theme";
import "@/components/email-reminders.css";

export default async function EmailAccessPage() {
  if (!isEmailAdmin(await accountId())) notFound();
  const dark = (await cookies()).get(workspaceThemeCookie)?.value === "dark";
  return (
    <main
      className="email-admin-page"
      data-email-theme={dark ? "dark" : "light"}
    >
      <AdminEmailAccess />
    </main>
  );
}
