import { redirect } from "next/navigation";

import { DeviceTrustActions } from "@/app/admin/devices/device-trust-actions";
import { AppShell } from "@/components/app-shell";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { InlineAlert } from "@/components/ui/inline-alert";
import { formatDateTime } from "@/lib/dates";
import { gatewayFetch, getAccessToken, getProfile } from "@/lib/session";
import { getTenantTimeZone } from "@/lib/tenant";

export const dynamic = "force-dynamic";

type Policy = {
  tenant_min_version: string | null;
  enforce_agent_version: boolean;
  platform_min_version: string | null;
  effective_min_version: string | null;
  configured: boolean;
  require_managed_devices: boolean;
};

type Gap = {
  id: string;
  lease_id: string;
  slot_index: number;
  slot_time: string;
  reason: string;
};

type CaptureDeletion = {
  id: string;
  lease_id: string;
  slot_index: number;
  slot_time: string;
  deleted_at: string;
  request_source: string;
};

type DeviceRow = {
  id: string;
  user_id: string;
  name: string;
  platform: string;
  status: string;
  agent_version: string | null;
  last_seen_at: string | null;
  last_heartbeat_at: string | null;
  policy_state: string | null;
  policy_checked_at: string | null;
  trust_level: string;
  revoked_at: string | null;
  recent_gaps: Gap[];
  recent_deletions: CaptureDeletion[];
  gap_count: number;
  deletion_count: number;
};

type User = { id: string; full_name: string; email: string };

const POLICY_LABELS: Record<string, string> = {
  COMPLIANT: "Compliant",
  LOG_ONLY: "Below minimum - log only",
  UPGRADE_REQUIRED: "Blocked - upgrade required",
  NOT_CONFIGURED: "No minimum set",
};

function policyLabel(state: string | null): string {
  if (!state) return "Not evaluated";
  return POLICY_LABELS[state] ?? state;
}

function policyTone(state: string | null): string {
  if (state === "COMPLIANT" || state === "NOT_CONFIGURED") return "text-[var(--success-600)]";
  if (state === "LOG_ONLY") return "text-[var(--warning-500)]";
  if (state === "UPGRADE_REQUIRED") return "text-[var(--danger-600)]";
  return "text-[var(--text-tertiary)]";
}

export default async function DevicesPage({
  searchParams,
}: {
  searchParams: Promise<{ user?: string; status?: string }>;
}) {
  const profile = await getProfile();
  if (!profile) redirect("/login");
  if (!profile.permissions.includes("monitor:device:manage")) redirect("/");
  const token = await getAccessToken();
  const params = await searchParams;
  const userFilter = params.user ?? "";
  const statusFilter = params.status ?? "";

  const query = new URLSearchParams();
  if (userFilter) query.set("user_id", userFilter);
  if (statusFilter) query.set("status", statusFilter);

  const queryString = query.toString();
  const [response, usersResponse, timeZone] = await Promise.all([
    gatewayFetch(
      `/monitor/admin/devices${queryString ? `?${queryString}` : ""}`,
      {},
      token,
    ),
    gatewayFetch("/iam/users?per_page=200", {}, token),
    getTenantTimeZone(token),
  ]);
  if (response.status === 401) redirect("/login");

  const body = response.ok
    ? ((await response.json()) as { data: { policy: Policy; devices: DeviceRow[] } }).data
    : null;
  const users: User[] = usersResponse.ok
    ? ((await usersResponse.json()) as { data: User[] }).data
    : [];
  const userMap = new Map(users.map((user) => [user.id, user]));
  const policy = body?.policy ?? {
    tenant_min_version: null,
    enforce_agent_version: false,
    platform_min_version: null,
    effective_min_version: null,
    configured: false,
    require_managed_devices: false,
  };
  const devices = body?.devices ?? [];

  return (
    <AppShell>
      <div className="mb-5">
        <h1 className="text-2xl font-semibold tracking-tight">Devices</h1>
        <p className="mt-1 max-w-3xl text-[13px] text-[var(--text-secondary)]">
          Desktop agents in this workspace with their reported version, last heartbeat, agent
          version policy state and recent capture gaps or deletion intents. Versions are
          self-reported. Managed is administrator approval of the registered device key; it is
          not hardware attestation. Times are shown in {timeZone}.
        </p>
      </div>

      {!response.ok || body === null ? (
        <InlineAlert>The device inventory could not be loaded.</InlineAlert>
      ) : null}

      <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <section className="rounded-[var(--radius-lg)] border bg-[var(--bg-surface)] p-4">
          <h2 className="text-[12px] font-medium uppercase tracking-wide text-[var(--text-tertiary)]">
            Tenant minimum
          </h2>
          <p className="mono mt-1 text-[15px] font-semibold">
            {policy.tenant_min_version ?? "Not set"}
          </p>
        </section>
        <section className="rounded-[var(--radius-lg)] border bg-[var(--bg-surface)] p-4">
          <h2 className="text-[12px] font-medium uppercase tracking-wide text-[var(--text-tertiary)]">
            Platform floor
          </h2>
          <p className="mono mt-1 text-[15px] font-semibold">
            {policy.platform_min_version ?? "Not set"}
          </p>
        </section>
        <section className="rounded-[var(--radius-lg)] border bg-[var(--bg-surface)] p-4">
          <h2 className="text-[12px] font-medium uppercase tracking-wide text-[var(--text-tertiary)]">
            Effective minimum
          </h2>
          <p className="mono mt-1 text-[15px] font-semibold">
            {policy.effective_min_version ?? "Off"}
          </p>
        </section>
        <section className="rounded-[var(--radius-lg)] border bg-[var(--bg-surface)] p-4">
          <h2 className="text-[12px] font-medium uppercase tracking-wide text-[var(--text-tertiary)]">
            Rollout mode
          </h2>
          <p className="mt-1 text-[15px] font-semibold">
            {!policy.configured
              ? "Policy off"
              : policy.enforce_agent_version
                ? "Enforced"
                : "Log only"}
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--text-tertiary)]">
            {policy.configured && !policy.enforce_agent_version
              ? "Below-minimum agents are recorded, not blocked. The platform floor is always enforced."
              : "Blocked agents receive 426 agent_upgrade_required."}
          </p>
        </section>
        <section className="rounded-[var(--radius-lg)] border bg-[var(--bg-surface)] p-4">
          <h2 className="text-[12px] font-medium uppercase tracking-wide text-[var(--text-tertiary)]">
            Managed devices
          </h2>
          <p className="mt-1 text-[15px] font-semibold">
            {policy.require_managed_devices ? "Required" : "Optional"}
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--text-tertiary)]">
            {policy.require_managed_devices
              ? "Sessions and timers require an administrator-approved device; other devices receive 403 managed_device_required."
              : "Approve a device as Managed to strengthen assurance, or require managed devices in Tenant settings."}
          </p>
        </section>
      </div>

      <form method="get" className="mb-4 flex flex-wrap items-end gap-2">
        <label className="text-[12px] text-[var(--text-secondary)]">
          <span className="mb-1 block">User</span>
          <select
            name="user"
            defaultValue={userFilter}
            className="h-9 min-w-48 rounded-[var(--radius-md)] border bg-[var(--bg-surface)] px-2 text-[13px]"
          >
            <option value="">Anyone</option>
            {users.map((user) => (
              <option key={user.id} value={user.id}>
                {user.full_name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-[12px] text-[var(--text-secondary)]">
          <span className="mb-1 block">Status</span>
          <select
            name="status"
            defaultValue={statusFilter}
            className="h-9 rounded-[var(--radius-md)] border bg-[var(--bg-surface)] px-2 text-[13px]"
          >
            <option value="">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="SUSPENDED">Suspended</option>
            <option value="REVOKED">Revoked</option>
          </select>
        </label>
        <button
          type="submit"
          className="h-9 rounded-[var(--radius-md)] bg-[var(--primary-600)] px-4 text-[13px] font-medium text-white"
        >
          Apply
        </button>
      </form>

      {devices.length === 0 ? (
        <EmptyState
          title="No devices"
          description="Devices appear after a desktop agent signs in. Try clearing the filters."
        />
      ) : (
        <DataTable
          label="Desktop agents"
          columns={[
            { key: "device", label: "Device" },
            { key: "user", label: "User" },
            { key: "version", label: "Version" },
            { key: "heartbeat", label: "Last heartbeat" },
            { key: "policy", label: "Policy" },
            { key: "trust", label: "Trust" },
            { key: "activity", label: "Recent gaps / deletions" },
          ]}
        >
          <tbody className="divide-y">
            {devices.map((device) => {
              const user = userMap.get(device.user_id);
              return (
                <tr key={device.id} className="align-top">
                  <td className="px-3 py-2 text-[12px]">
                    <span className="block font-medium">{device.name}</span>
                    <span className="block text-[11px] text-[var(--text-tertiary)]">
                      {device.platform} - {device.status}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-[12px]">
                    {user ? (
                      <>
                        <span className="block">{user.full_name}</span>
                        <span className="block text-[11px] text-[var(--text-tertiary)]">
                          {user.email}
                        </span>
                      </>
                    ) : (
                      <span className="mono text-[11px]">{device.user_id.slice(0, 8)}</span>
                    )}
                  </td>
                  <td className="mono px-3 py-2 text-[12px]">
                    {device.agent_version ?? "Not reported"}
                  </td>
                  <td className="px-3 py-2 text-[12px] text-[var(--text-secondary)]">
                    {device.last_heartbeat_at ? (
                      formatDateTime(device.last_heartbeat_at, { timeZone })
                    ) : (
                      <span className="text-[var(--text-tertiary)]">No heartbeat yet</span>
                    )}
                    {device.last_seen_at ? (
                      <span className="block text-[11px] text-[var(--text-tertiary)]">
                        Seen {formatDateTime(device.last_seen_at, { timeZone })}
                      </span>
                    ) : null}
                  </td>
                  <td className="px-3 py-2 text-[12px]">
                    <span className={`font-medium ${policyTone(device.policy_state)}`}>
                      {policyLabel(device.policy_state)}
                    </span>
                    {device.policy_checked_at ? (
                      <span className="block text-[11px] text-[var(--text-tertiary)]">
                        Checked {formatDateTime(device.policy_checked_at, { timeZone })}
                      </span>
                    ) : null}
                  </td>
                  <td className="px-3 py-2 text-[12px]">
                    <DeviceTrustActions
                      deviceId={device.id}
                      deviceName={device.name}
                      trustLevel={device.trust_level}
                    />
                    <span className="mt-1 block text-[11px] text-[var(--text-tertiary)]">
                      {device.trust_level === "MANAGED" ? "Managed" : "Standard"}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-[12px]">
                    <span className="block">
                      {device.gap_count} gap{device.gap_count === 1 ? "" : "s"} -{" "}
                      {device.deletion_count} deletion
                      {device.deletion_count === 1 ? "" : "s"}
                    </span>
                    {device.recent_gaps[0] ? (
                      <span className="block text-[11px] text-[var(--text-tertiary)]">
                        Last gap {formatDateTime(device.recent_gaps[0].slot_time, { timeZone })} - slot{" "}
                        {device.recent_gaps[0].slot_index + 1}
                      </span>
                    ) : null}
                    {device.recent_deletions[0] ? (
                      <span className="block text-[11px] text-[var(--text-tertiary)]">
                        Last deletion {formatDateTime(device.recent_deletions[0].deleted_at, { timeZone })} -{" "}
                        {device.recent_deletions[0].request_source}
                      </span>
                    ) : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </DataTable>
      )}
    </AppShell>
  );
}
