import { redirect } from "next/navigation";

import { AppShell } from "@/components/app-shell";
import { InvitationsPanel, type Invitation } from "@/app/admin/users/invitations-panel";
import { InviteForm } from "@/app/admin/users/invite-form";
import { UserManage } from "@/app/admin/users/user-manage";
import { formatDateTime } from "@/lib/dates";
import { gatewayFetch, getAccessToken, getProfile } from "@/lib/session";
import { getTenantTimeZone } from "@/lib/tenant";

export const dynamic = "force-dynamic";

type UserRow = {
  id: string;
  email: string;
  full_name: string;
  status: string;
  job_title: string | null;
  roles: string[];
  last_login_at: string | null;
};

type RoleRow = { id: string; code: string; name: string };

export default async function UsersPage() {
  const profile = await getProfile();
  if (!profile) redirect("/login");

  const token = await getAccessToken();
  const [usersResponse, timeZone] = await Promise.all([
    gatewayFetch("/iam/users?per_page=100", {}, token),
    getTenantTimeZone(token),
  ]);
  if (usersResponse.status === 401) redirect("/login");

  const usersBody = usersResponse.ok
    ? ((await usersResponse.json()) as { data: UserRow[] })
    : { data: [] };
  const canInvite = profile.permissions.includes("core:user:invite");
  const canManageRoles = profile.permissions.includes("core:role:manage");
  const canUpdateUsers = profile.permissions.includes("core:user:update");
  const canAdminister = canManageRoles || canUpdateUsers;

  let roles: RoleRow[] = [];
  let teams: Array<{ id: string; name: string }> = [];
  let invitations: Invitation[] = [];
  if (canInvite || canManageRoles) {
    const [rolesResponse, teamsResponse, invitationsResponse] = await Promise.all([
      gatewayFetch("/iam/roles", {}, token),
      canInvite ? gatewayFetch("/teams", {}, token) : Promise.resolve(null),
      canInvite ? gatewayFetch("/iam/invitations", {}, token) : Promise.resolve(null),
    ]);
    if (rolesResponse.ok) {
      const body = (await rolesResponse.json()) as { data: RoleRow[] };
      roles = body.data;
    }
    if (teamsResponse?.ok) {
      const body = (await teamsResponse.json()) as {
        data: Array<{ id: string; name: string }>;
      };
      teams = body.data;
    }
    if (invitationsResponse?.ok) {
      const body = (await invitationsResponse.json()) as { data: Invitation[] };
      invitations = body.data;
    }
  }

  return (
    <AppShell>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Users</h1>
          <p className="mt-1 text-[var(--text-secondary)]">
            {usersBody.data.length} people in this workspace · signed in as {profile.email}
          </p>
        </div>
        {canInvite ? <InviteForm roles={roles} teams={teams} /> : null}
      </div>

      {!canInvite ? (
        <p className="mb-4 rounded-[var(--radius-md)] border bg-[var(--bg-subtle)] p-3 text-[13px] text-[var(--text-secondary)]">
          You can view users but not invite them. Ask an owner or admin for access.
        </p>
      ) : null}

      {canInvite ? (
        <InvitationsPanel invitations={invitations} roles={roles} teams={teams} />
      ) : null}

      <section className="overflow-hidden rounded-[var(--radius-lg)] border bg-[var(--bg-surface)] shadow-[var(--shadow-e1)]">
        <table className="w-full text-left text-sm">
          <thead className="bg-[var(--bg-subtle)] text-[12px] uppercase tracking-[0.06em] text-[var(--text-secondary)]">
            <tr>
              <th className="px-4 py-3 font-medium">Name</th>
              <th className="px-4 py-3 font-medium">Email</th>
              <th className="px-4 py-3 font-medium">Roles</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Last active</th>
              {canAdminister ? <th className="px-4 py-3 font-medium">Actions</th> : null}
            </tr>
          </thead>
          <tbody className="divide-y">
            {usersBody.data.map((user) => (
              <tr key={user.id} className="hover:bg-[var(--bg-subtle)]">
                <td className="px-4 py-3 font-medium">{user.full_name}</td>
                <td className="px-4 py-3 text-[var(--text-secondary)]">{user.email}</td>
                <td className="px-4 py-3">
                  <span className="flex flex-wrap gap-1">
                    {user.roles.map((role) => (
                      <span
                        key={role}
                        className="rounded-full border px-2 py-0.5 text-[11px] font-medium"
                      >
                        {role}
                      </span>
                    ))}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span
                    className={
                      user.status === "ACTIVE"
                        ? "text-[var(--success-600)]"
                        : "text-[var(--text-tertiary)]"
                    }
                  >
                    {user.status}
                  </span>
                </td>
                <td className="px-4 py-3 text-[var(--text-secondary)]">
                  {user.last_login_at
                    ? formatDateTime(user.last_login_at, { timeZone })
                    : "Never"}
                </td>
                {canAdminister ? (
                  <td className="px-4 py-3">
                    <UserManage
                      user={user}
                      roles={roles}
                      canManageRoles={canManageRoles}
                      canUpdateUsers={canUpdateUsers}
                      isSelf={user.id === profile.id}
                    />
                  </td>
                ) : null}
              </tr>
            ))}
            {usersBody.data.length === 0 ? (
              <tr>
                <td colSpan={canAdminister ? 6 : 5} className="px-4 py-10 text-center text-[var(--text-secondary)]">
                  No users yet. Use “Invite user” in the header to add your first teammate.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </section>

      <p className="mt-4 text-xs text-[var(--text-tertiary)]">
        Role changes, invitations and sign-ins are written to the append-only audit log.
      </p>
    </AppShell>
  );
}
