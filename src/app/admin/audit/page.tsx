import Link from "next/link";
import { redirect } from "next/navigation";

import { AppShell } from "@/components/app-shell";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { formatDateTime } from "@/lib/dates";
import { gatewayFetch, getAccessToken, getProfile } from "@/lib/session";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 50;
const TARGET_TYPES = [
  "user",
  "role",
  "invitation",
  "project",
  "item",
  "sprint",
  "screenshot",
  "device",
  "tenant",
  "session",
];

type AuditRow = {
  id: string;
  actor_id: string | null;
  actor_name: string | null;
  actor_email: string | null;
  action: string;
  target_type: string | null;
  target_id: string | null;
  created_at: string;
  request_id: string | null;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
};

type User = { id: string; full_name: string; email: string };

export default async function AuditPage({
  searchParams,
}: {
  searchParams: Promise<{
    action?: string;
    actor?: string;
    target_type?: string;
    from?: string;
    to?: string;
    page?: string;
  }>;
}) {
  const profile = await getProfile();
  if (!profile) redirect("/login");
  if (!profile.permissions.includes("report:audit:view")) redirect("/admin/settings");
  const token = await getAccessToken();
  const params = await searchParams;
  const today = new Date().toISOString().slice(0, 10);
  const from =
    params.from ?? new Date(Date.now() - 6 * 86_400_000).toISOString().slice(0, 10);
  const to = params.to ?? today;
  const action = params.action ?? "";
  const actor = params.actor ?? "";
  const targetType = params.target_type ?? "";
  const page = Math.max(1, Number(params.page ?? "1") || 1);
  const offset = (page - 1) * PAGE_SIZE;

  const query = new URLSearchParams({
    from,
    to,
    limit: String(PAGE_SIZE),
    offset: String(offset),
  });
  if (action) query.set("action", action);
  if (actor) query.set("actor_id", actor);
  if (targetType) query.set("target_type", targetType);

  const [response, usersResponse] = await Promise.all([
    gatewayFetch(`/iam/audit?${query.toString()}`, {}, token),
    gatewayFetch("/iam/users?per_page=200", {}, token),
  ]);
  const body: { data: AuditRow[]; meta?: { total?: number } } = response.ok
    ? await response.json()
    : { data: [], meta: {} };
  const rows = body.data ?? [];
  const total = body.meta?.total ?? rows.length;
  const users: User[] = usersResponse.ok
    ? ((await usersResponse.json()) as { data: User[] }).data
    : [];
  const userMap = new Map(users.map((user) => [user.id, user]));

  const pageHref = (target: number) => {
    const link = new URLSearchParams({ from, to });
    if (action) link.set("action", action);
    if (actor) link.set("actor", actor);
    if (targetType) link.set("target_type", targetType);
    if (target > 1) link.set("page", String(target));
    return `/admin/audit?${link.toString()}`;
  };
  const exportHref = `/api/session/audit?from=${from}&to=${to}&export=csv${
    action ? `&action=${encodeURIComponent(action)}` : ""
  }${actor ? `&actor_id=${actor}` : ""}${
    targetType ? `&target_type=${targetType}` : ""
  }`;

  return (
    <AppShell>
      <div className="mb-5">
        <p className="text-[13px] text-[var(--text-secondary)]">
          <Link href="/admin/settings" className="hover:text-[var(--text-primary)]">
            Admin
          </Link>{" "}
          / Audit
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">Audit log</h1>
        <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
          Append-only record of security and administration actions. {total} entries match.
        </p>
      </div>

      <div className="mb-4 flex flex-wrap items-end gap-2">
        <form method="get" className="flex flex-wrap items-end gap-2">
          <label className="text-[12px] text-[var(--text-secondary)]">
            <span className="mb-1 block">Action</span>
            <input
              name="action"
              defaultValue={action}
              placeholder="e.g. login"
              className="h-9 w-40 rounded-[var(--radius-md)] border bg-[var(--bg-surface)] px-2 text-[13px]"
            />
          </label>
          <label className="text-[12px] text-[var(--text-secondary)]">
            <span className="mb-1 block">Actor</span>
            <select
              name="actor"
              defaultValue={actor}
              className="h-9 max-w-52 rounded-[var(--radius-md)] border bg-[var(--bg-surface)] px-2 text-[13px]"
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
            <span className="mb-1 block">Target</span>
            <select
              name="target_type"
              defaultValue={targetType}
              className="h-9 rounded-[var(--radius-md)] border bg-[var(--bg-surface)] px-2 text-[13px]"
            >
              <option value="">All types</option>
              {TARGET_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </label>
          <label className="text-[12px] text-[var(--text-secondary)]">
            <span className="mb-1 block">From</span>
            <input
              type="date"
              name="from"
              defaultValue={from}
              className="h-9 rounded-[var(--radius-md)] border bg-[var(--bg-surface)] px-2 text-[13px]"
            />
          </label>
          <label className="text-[12px] text-[var(--text-secondary)]">
            <span className="mb-1 block">To</span>
            <input
              type="date"
              name="to"
              defaultValue={to}
              className="h-9 rounded-[var(--radius-md)] border bg-[var(--bg-surface)] px-2 text-[13px]"
            />
          </label>
          <button
            type="submit"
            className="h-9 rounded-[var(--radius-md)] bg-[var(--primary-600)] px-4 text-[13px] font-medium text-white"
          >
            Apply
          </button>
        </form>
        <a
          href={exportHref}
          className="ml-auto inline-flex h-9 items-center rounded-[var(--radius-md)] border px-3 text-[13px] font-medium hover:bg-[var(--bg-subtle)]"
        >
          Export CSV
        </a>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          title="No audit rows"
          description="Try a wider date range or a different filter."
        />
      ) : (
        <>
          <DataTable
            label="Audit log"
            columns={[
              { key: "time", label: "When" },
              { key: "action", label: "Action" },
              { key: "actor", label: "Actor" },
              { key: "target", label: "Target" },
              { key: "changes", label: "Changes" },
            ]}
          >
            <tbody className="divide-y">
              {rows.map((row) => {
                const actor = row.actor_id ? userMap.get(row.actor_id) : undefined;
                const targetUser =
                  row.target_type === "user" && row.target_id
                    ? userMap.get(row.target_id)
                    : undefined;
                const hasChanges = Boolean(row.before || row.after);
                return (
                  <tr key={row.id}>
                    <td className="px-3 py-2 text-[12px] text-[var(--text-secondary)]">
                      {formatDateTime(row.created_at)}
                    </td>
                    <td className="mono px-3 py-2 text-[12px] font-medium">{row.action}</td>
                    <td className="px-3 py-2 text-[12px]">
                      {row.actor_name ? (
                        <>
                          <span className="block">{row.actor_name}</span>
                          <span className="block text-[11px] text-[var(--text-tertiary)]">
                            {row.actor_email}
                          </span>
                        </>
                      ) : row.actor_id ? (
                        (actor?.full_name ?? "Unknown user")
                      ) : (
                        "System"
                      )}
                    </td>
                    <td className="px-3 py-2 text-[12px]">
                      {row.target_type ?? "—"}
                      {targetUser ? (
                        <span className="block text-[11px] text-[var(--text-tertiary)]">
                          {targetUser.full_name}
                        </span>
                      ) : row.target_id ? (
                        <span className="mono block text-[11px] text-[var(--text-tertiary)]">
                          {row.target_id.slice(0, 8)}
                        </span>
                      ) : null}
                    </td>
                    <td className="px-3 py-2 text-[12px]">
                      {hasChanges ? (
                        <details>
                          <summary className="cursor-pointer text-[var(--primary-600)]">
                            View diff
                          </summary>
                          <pre className="mt-1 max-h-48 overflow-auto rounded-[var(--radius-sm)] bg-[var(--bg-subtle)] p-2 text-[10px] leading-relaxed">
                            {JSON.stringify({ before: row.before, after: row.after }, null, 2)}
                          </pre>
                        </details>
                      ) : (
                        <span className="text-[var(--text-tertiary)]">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </DataTable>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[12px] text-[var(--text-secondary)]">
            <span>
              Showing {offset + 1}–{Math.min(offset + rows.length, total)} of {total}
            </span>
            <div className="flex gap-2">
              {page > 1 ? (
                <Link
                  href={pageHref(page - 1)}
                  className="rounded-[var(--radius-md)] border px-3 py-1.5 hover:bg-[var(--bg-subtle)]"
                >
                  ← Previous
                </Link>
              ) : null}
              {offset + rows.length < total ? (
                <Link
                  href={pageHref(page + 1)}
                  className="rounded-[var(--radius-md)] border px-3 py-1.5 hover:bg-[var(--bg-subtle)]"
                >
                  Next →
                </Link>
              ) : null}
            </div>
          </div>
        </>
      )}
    </AppShell>
  );
}
