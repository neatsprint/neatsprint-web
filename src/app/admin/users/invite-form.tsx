"use client";

import { Loader2, UserPlus } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

type Role = { id: string; code: string; name: string };
type Team = { id: string; name: string };

export function InviteForm({ roles, teams }: { roles: Role[]; teams: Team[] }) {
  const toast = useToast();
  const defaultRole = roles.find((role) => role.code === "MEMBER")?.id ?? roles[0]?.id;
  const [email, setEmail] = useState("");
  const [roleIds, setRoleIds] = useState<string[]>(defaultRole ? [defaultRole] : []);
  const [teamIds, setTeamIds] = useState<string[]>([]);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function toggle(list: string[], id: string): string[] {
    return list.includes(id) ? list.filter((value) => value !== id) : [...list, id];
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setMessage(null);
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
      setMessage(
        token
          ? `Invitation created. Dev link: /accept-invitation?token=${token}`
          : `Invitation sent to ${email}.`,
      );
      toast.success("Invitation sent", email);
      setEmail("");
      setTeamIds([]);
    } catch {
      setError("Cannot reach the server.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
        <input
          type="email"
          required
          placeholder="teammate@company.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="h-10 rounded-[var(--radius-md)] border bg-[var(--bg-surface)] px-3 outline-none"
          aria-label="Email address"
        />
        <Button type="submit" disabled={pending}>
          {pending ? <Loader2 size={16} className="animate-spin" /> : <UserPlus size={16} />}
          Invite
        </Button>
      </div>

      <fieldset>
        <legend className="mb-1 text-[12px] font-medium text-[var(--text-secondary)]">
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
          <legend className="mb-1 text-[12px] font-medium text-[var(--text-secondary)]">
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

      {message ? (
        <p className="break-all text-[13px] text-[var(--success-600)]">{message}</p>
      ) : null}
      {error ? (
        <p role="alert" className="text-[13px] text-[var(--danger-600)]">
          {error}
        </p>
      ) : null}
    </form>
  );
}
