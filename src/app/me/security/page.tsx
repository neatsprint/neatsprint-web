import { redirect } from "next/navigation";

import { MfaPanel } from "@/app/me/security/mfa-panel";
import { PasswordPanel } from "@/app/me/security/password-panel";
import { AppShell } from "@/components/app-shell";
import { InlineAlert } from "@/components/ui/inline-alert";
import { gatewayFetch, getAccessToken, getProfile } from "@/lib/session";

export const dynamic = "force-dynamic";

export type MfaStatus = {
  enrolled: boolean;
  confirmed: boolean;
  required: boolean;
  enforcement: "off" | "grace" | "on";
  recovery_codes_remaining: number;
};

export default async function SecurityPage() {
  const profile = await getProfile();
  if (!profile) redirect("/login");

  const token = await getAccessToken();
  const response = await gatewayFetch("/iam/me/mfa", {}, token);
  if (response.status === 401) redirect("/login");

  const status: MfaStatus = response.ok
    ? ((await response.json()) as { data: MfaStatus }).data
    : {
        enrolled: false,
        confirmed: false,
        required: false,
        enforcement: "off",
        recovery_codes_remaining: 0,
      };

  return (
    <AppShell>
      <div className="mb-6">
        <p className="text-[13px] text-[var(--text-secondary)]">Account</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">Security</h1>
        <p className="mt-1 text-[var(--text-secondary)]">
          Change your password and protect your account with an authenticator app.
        </p>
      </div>

      {!response.ok ? (
        <InlineAlert>Multi-factor settings could not be loaded. Try refreshing the page.</InlineAlert>
      ) : null}

      <div className="space-y-4">
        <PasswordPanel hasPassword={profile.has_password !== false} />
        <MfaPanel status={status} email={profile.email} />
      </div>
    </AppShell>
  );
}
