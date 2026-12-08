"use client";

import { Loader2, MailPlus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast";

type Role = { id: string; code: string; name: string };
type Team = { id: string; name: string };
export type Invitation = {
  id: string;
  email: string;
  role_ids: string[];
  team_ids: string[];
  expires_at: string;
};

export function InvitationsPanel({
  invitations,
  roles,
  teams,
}: {
  invitations: Invitation[];
  roles: Role[];
  teams: Team[];
}) {
  const router = useRouter();
  const toast = useToast();
  const [pending, setPending] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<Invitation | null>(null);
  const roleMap = new Map(roles.map((role) => [role.id, role.code]));
  const teamMap = new Map(teams.map((team) => [team.id, team.name]));

  async function resend(invitation: Invitation) {
    setPending(invitation.id);
    const response = await fetch(
      `/api/session/iam/invitations/${invitation.id}/resend`,
      { method: "POST" },
    ).catch(() => null);
    setPending(null);
    if (!response?.ok) {
      toast.error("Invitation not resent", "Check your permissions and try again.");
      return;
    }
    toast.success("Invitation resent", invitation.email);
    router.refresh();
  }

  async function revoke(invitation: Invitation) {
    setPending(invitation.id);
    const response = await fetch(`/api/session/iam/invitations/${invitation.id}`, {
      method: "DELETE",
    }).catch(() => null);
    setPending(null);
    setConfirm(null);
    if (!response?.ok) {
      toast.error("Invitation not revoked", "Check your permissions and try again.");
      return;
    }
    toast.success("Invitation revoked", invitation.email);
    router.refresh();
  }

  return (
    <section className="mb-6 overflow-hidden rounded-[var(--radius-lg)] border bg-[var(--bg-surface)] shadow-[var(--shadow-e1)]">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b bg-[var(--bg-subtle)] px-4 py-3">
        <div>
          <h2 className="text-[13px] font-semibold">Pending invitations</h2>
          <p className="text-[12px] text-[var(--text-secondary)]">
            {invitations.length === 0
              ? "No pending invitations."
              : `${invitations.length} waiting to be accepted.`}
          </p>
        </div>
      </header>
      {invitations.length > 0 ? (
        <table className="w-full text-left text-sm">
          <thead className="text-[12px] uppercase tracking-[0.06em] text-[var(--text-secondary)]">
            <tr>
              <th className="px-4 py-2 font-medium">Email</th>
              <th className="px-4 py-2 font-medium">Roles</th>
              <th className="px-4 py-2 font-medium">Teams</th>
              <th className="px-4 py-2 font-medium">Expires</th>
              <th className="px-4 py-2 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {invitations.map((invitation) => (
              <tr key={invitation.id} className="hover:bg-[var(--bg-subtle)]">
                <td className="px-4 py-3 font-medium">{invitation.email}</td>
                <td className="px-4 py-3">
                  <span className="flex flex-wrap gap-1">
                    {invitation.role_ids.map((id) => (
                      <span
                        key={id}
                        className="rounded-full border px-2 py-0.5 text-[11px] font-medium"
                      >
                        {roleMap.get(id) ?? "Role"}
                      </span>
                    ))}
                  </span>
                </td>
                <td className="px-4 py-3 text-[var(--text-secondary)]">
                  {invitation.team_ids.length > 0
                    ? invitation.team_ids.map((id) => teamMap.get(id) ?? "Team").join(", ")
                    : "—"}
                </td>
                <td className="px-4 py-3 text-[var(--text-secondary)]">
                  {new Date(invitation.expires_at).toLocaleDateString()}
                </td>
                <td className="px-4 py-3">
                  <span className="flex gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => void resend(invitation)}
                      disabled={pending === invitation.id}
                    >
                      {pending === invitation.id ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : (
                        <MailPlus size={14} />
                      )}
                      Resend
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setConfirm(invitation)}
                      disabled={pending === invitation.id}
                    >
                      <X size={14} />
                      Revoke
                    </Button>
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}

      {confirm ? (
        <ConfirmDialog
          title={`Revoke the invitation to ${confirm.email}?`}
          body="The invite link stops working immediately. You can send a new invitation later."
          confirmLabel="Revoke invitation"
          pending={pending === confirm.id}
          onConfirm={() => void revoke(confirm)}
          onCancel={() => setConfirm(null)}
        />
      ) : null}
    </section>
  );
}
