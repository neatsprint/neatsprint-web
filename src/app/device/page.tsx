import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { DeviceApproval, type DeviceLinkInfo } from "@/app/device/device-approval";
import { DeviceCodeEntry } from "@/app/device/device-code-entry";
import { gatewayFetch, getAccessToken, getProfile } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Sign in your desktop agent",
  referrer: "no-referrer",
};

type TenantResponse = { data?: { name?: string } };

function Card({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-md rounded-[var(--radius-xl)] border bg-[var(--bg-surface)] p-8 shadow-[var(--shadow-e2)]">
        <p className="mb-6 text-sm font-semibold tracking-tight">NeatSprint</p>
        {children}
      </div>
    </main>
  );
}

function Notice({ title, body }: { title: string; body: string }) {
  return (
    <div className="space-y-3">
      <h1 className="text-xl font-semibold">{title}</h1>
      <p className="text-sm text-[var(--text-secondary)]">{body}</p>
    </div>
  );
}

export default async function DevicePage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string }>;
}) {
  const { code } = await searchParams;
  const target = code ? `/device?code=${encodeURIComponent(code)}` : "/device";

  const profile = await getProfile();
  if (!profile) redirect(`/login?next=${encodeURIComponent(target)}`);
  const token = await getAccessToken();
  if (!token) redirect(`/login?next=${encodeURIComponent(target)}`);

  if (!code) {
    return (
      <Card>
        <DeviceCodeEntry />
      </Card>
    );
  }

  const response = await gatewayFetch(
    `/auth/device-link/codes/${encodeURIComponent(code)}`,
    {},
    token,
  );
  if (response.status === 410) {
    return (
      <Card>
        <Notice
          title="This code has expired"
          body="Start a new sign-in from the desktop app."
        />
      </Card>
    );
  }
  if (!response.ok) {
    return (
      <Card>
        <Notice
          title="Sign-in request unavailable"
          body="The request could not be loaded. Try again from the desktop app."
        />
      </Card>
    );
  }

  const payload = (await response.json()) as { data: DeviceLinkInfo };
  const tenantResponse = await gatewayFetch("/core/tenants/current", {}, token);
  const tenant = tenantResponse.ok
    ? (((await tenantResponse.json()) as TenantResponse).data?.name ?? null)
    : null;

  return (
    <Card>
      <DeviceApproval
        code={code}
        account={profile.email}
        tenant={tenant}
        device={payload.data}
      />
    </Card>
  );
}
