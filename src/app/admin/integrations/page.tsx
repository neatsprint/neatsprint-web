import { redirect } from "next/navigation";

import { ApiKeys, type ApiKeyRow } from "@/app/admin/integrations/api-keys";
import { Webhooks, type WebhookRow } from "@/app/admin/integrations/webhooks";
import { AppShell } from "@/components/app-shell";
import { InlineAlert } from "@/components/ui/inline-alert";
import { gatewayFetch, getAccessToken, getProfile } from "@/lib/session";

export const dynamic = "force-dynamic";

type Permission = { code: string; description: string | null };
type EventType = { type: string; description: string };

export default async function IntegrationsPage() {
  const profile = await getProfile();
  if (!profile) redirect("/login");
  const token = await getAccessToken();

  const canManageKeys = profile.permissions.includes("core:apikey:manage");
  const canManageWebhooks = profile.permissions.includes("core:webhook:manage");
  if (!canManageKeys && !canManageWebhooks) {
    return (
      <AppShell>
        <h1 className="text-2xl font-semibold tracking-tight">Integrations</h1>
        <p className="mt-2 max-w-xl text-[13px] text-[var(--text-secondary)]">
          API keys and webhooks are managed by owners and admins. Ask one for access.
        </p>
      </AppShell>
    );
  }

  const [keysResponse, webhooksResponse, permissionsResponse, eventsResponse] = await Promise.all([
    canManageKeys ? gatewayFetch("/iam/api-keys", {}, token) : Promise.resolve(null),
    canManageWebhooks ? gatewayFetch("/iam/webhooks", {}, token) : Promise.resolve(null),
    canManageKeys ? gatewayFetch("/iam/permissions", {}, token) : Promise.resolve(null),
    canManageWebhooks ? gatewayFetch("/iam/webhooks/event-types", {}, token) : Promise.resolve(null),
  ]);

  const keys: ApiKeyRow[] = keysResponse?.ok
    ? ((await keysResponse.json()) as { data: ApiKeyRow[] }).data
    : [];
  const hooks: WebhookRow[] = webhooksResponse?.ok
    ? ((await webhooksResponse.json()) as { data: WebhookRow[] }).data
    : [];
  const permissions: Permission[] = permissionsResponse?.ok
    ? ((await permissionsResponse.json()) as { data: Permission[] }).data
    : [];
  const eventTypes: EventType[] = eventsResponse?.ok
    ? ((await eventsResponse.json()) as { data: EventType[] }).data
    : [];
  const failed =
    (canManageKeys && !keysResponse?.ok) || (canManageWebhooks && !webhooksResponse?.ok);

  return (
    <AppShell>
      <header className="mb-5">
        <h1 className="text-2xl font-semibold tracking-tight">Integrations</h1>
        <p className="mt-1 max-w-2xl text-[13px] text-[var(--text-secondary)]">
          Machine access to this workspace. API keys are scoped to your own permissions; webhooks
          send signed domain events to your services.
        </p>
      </header>

      {failed ? (
        <InlineAlert>Some integration settings could not be loaded. Try refreshing the page.</InlineAlert>
      ) : null}

      {canManageKeys ? <ApiKeys keys={keys} permissions={permissions} /> : null}
      {canManageWebhooks ? <Webhooks hooks={hooks} eventTypes={eventTypes} /> : null}
    </AppShell>
  );
}
