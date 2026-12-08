import { redirect } from "next/navigation";

import { NotificationPreferences } from "@/app/me/notifications/preferences";
import { AppShell } from "@/components/app-shell";
import { InlineAlert } from "@/components/ui/inline-alert";
import { gatewayFetch, getAccessToken, getProfile } from "@/lib/session";

export const dynamic = "force-dynamic";

type Preference = {
  type: string;
  label: string;
  description: string;
  in_app: boolean;
  email: boolean;
};

export default async function NotificationsPage() {
  const profile = await getProfile();
  if (!profile) redirect("/login");
  const token = await getAccessToken();
  const response = await gatewayFetch("/iam/me/notification-preferences", {}, token);
  if (response.status === 401) redirect("/login");
  const preferences: Preference[] = response.ok
    ? ((await response.json()) as { data: Preference[] }).data
    : [];

  return (
    <AppShell>
      <header className="mb-5">
        <h1 className="text-2xl font-semibold tracking-tight">Notifications</h1>
        <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
          Control how work notifications reach you.
        </p>
      </header>
      {!response.ok ? (
        <InlineAlert>Your preferences could not be loaded. Try refreshing the page.</InlineAlert>
      ) : null}
      <NotificationPreferences initial={preferences} />
    </AppShell>
  );
}
