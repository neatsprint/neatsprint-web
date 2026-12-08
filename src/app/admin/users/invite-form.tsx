"use client";

import { Loader2, UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Drawer } from "@/components/ui/drawer";
import { useToast } from "@/components/ui/toast";

type Role = { id: string; code: string; name: string };
type Team = { id: string; name: string };

export function InviteForm({ roles, teams }: { roles: Role[]; teams: Team[] }) {
  const toast = useToast();
  const router = useRouter();
  const defaultRole = roles.find((role) => role.code === "MEMBER")?.id ?? roles[0]?.id;
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [roleIds, setRoleIds] = useState<string[]>(defaultRole ? [defaultRole] : []);
  const [teamIds, setTeamIds] = useState<string[]>([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [inviteLink, setInviteLink] = useState<string | null>(null);

  function toggle(list: string[], id: string): string[] {
    return list.includes(id) ? list.filter((value) => value !== id) : [...list, id];
  }

  function close() {
    if (pending) return;
    setOpen(false);
    setError(null);
    setInviteLink(null);
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (roleIds.length === 0) {
      setError("Choose at least one role.");
      return;
    }
    setPending(true);
    try {
      const response = await fetch("/api/session/invitations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, role_ids: roleIds, team_ids: teamIds }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(body.detail ?? "Invitation could not be sent.");
        return;
      }
      const token = body.data?.dev_token as string | undefined;
      toast.success("Invitation sent", email);
      router.refresh();
      setEmail("");
      setTeamIds([]);
      if (token) {
        // Local development: show the accept link so the admin can test it.
        setInviteLink(`/accept-invitation?token=${token}`);
      } else {
        setOpen(false);
      }
    } catch {
      setError("Cannot reach the server.");
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <UserPlus size={16} />
        Invite user
      </Button>

      {open ? (
        <Drawer
          title="Invite a teammate"
          subtitle="Users"
          onClose={close}
          footer={
            inviteLink ? (
              <div className="flex justify-end">
                <Button size="sm" onClick={close}>
                  Done
                </Button>
              </div>
            ) : (
              <div className="flex justify-end gap-2">
                <Button variant="secondary" size="sm" onClick={close} disabled={pending}>
                  Cancel
                </Button>
                <Button
                  size="sm"
                  form="invite-user"
                  type="submit"
                  disabled={pending || !email.trim()}
                >
                  {pending ? <Loader2 size={16} className="animate-spin" /> : null}
                  Send invitation
                </Button>
              </div>
            )
          }
        >
          <form id="invite-user" onSubmit={onSubmit} className="space-y-5">
            <div>
              <label
                htmlFor="invite-email"
                className="mb-1 block text-[12px] font-medium text-[var(--text-secondary)]"
              >
                Email address
              </label>
              <input
                id="invite-email"
                type="email"
                autoFocus
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="teammate@company.com"
                className="h-10 w-full rounded-[var(--radius-md)] border bg-[var(--bg-surface)] px-3 text-[13px]"
              />
              <p className="mt-1 text-[11px] text-[var(--text-tertiary)]">
                They receive a link to set their name and password. The link expires in 7 days.
              </p>
            </div>

            <fieldset>
              <legend className="mb-1.5 text-[12px] font-medium text-[var(--text-secondary)]">
                Roles
              </legend>
              <div className="flex flex-wrap gap-x-4 gap-y-2">
                {roles.map((role) => (
                  <label key={role.id} className="flex items-center gap-1.5 text-[13px]">
                    <input
                      type="checkbox"
                      checked={roleIds.includes(role.id)}
                      onChange={() => setRoleIds((current) => toggle(current, role.id))}
                    />
                    {role.name}
                  </label>
                ))}
              </div>
            </fieldset>

            {teams.length > 0 ? (
              <fieldset>
                <legend className="mb-1.5 text-[12px] font-medium text-[var(--text-secondary)]">
                  Teams (optional)
                </legend>
                <div className="flex flex-wrap gap-x-4 gap-y-2">
                  {teams.map((team) => (
                    <label key={team.id} className="flex items-center gap-1.5 text-[13px]">
                      <input
                        type="checkbox"
                        checked={teamIds.includes(team.id)}
                        onChange={() => setTeamIds((current) => toggle(current, team.id))}
                      />
                      {team.name}
                    </label>
                  ))}
                </div>
              </fieldset>
            ) : null}

            {inviteLink ? (
              <div className="rounded-[var(--radius-md)] border border-[var(--success-600)] bg-[var(--bg-subtle)] p-3 text-[12px]">
                <p className="font-medium text-[var(--success-600)]">Invitation created</p>
                <p className="mt-1 text-[var(--text-secondary)]">
                  Local development mode: open the invite link to test acceptance.
                </p>
                <a
                  href={inviteLink}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1 block break-all font-medium text-[var(--primary-600)] hover:underline"
                >
                  {inviteLink}
                </a>
              </div>
            ) : null}

            {error ? (
              <p role="alert" className="text-[13px] text-[var(--danger-600)]">
                {error}
              </p>
            ) : null}
          </form>
        </Drawer>
      ) : null}
    </>
  );
}
