import { redirect } from "next/navigation";

import { AppShell } from "@/components/app-shell";
import { getProfile } from "@/lib/session";

import { PrivacyClient } from "./privacy-client";

export const dynamic = "force-dynamic";

export default async function PrivacyPage() {
  const profile = await getProfile();
  if (!profile) redirect("/login");
  return (
    <AppShell>
      <div className="mb-6">
        <p className="text-[13px] text-[var(--text-secondary)]">Account</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">Privacy &amp; data</h1>
        <p className="mt-1 text-[var(--text-secondary)]">
          Exercise your GDPR rights: download everything we hold about you, or erase your account
          and monitoring data.
        </p>
      </div>
      <PrivacyClient />
    </AppShell>
  );
}
