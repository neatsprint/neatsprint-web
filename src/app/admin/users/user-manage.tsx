"use client";

import { KeyRound, Loader2, ShieldCheck, UserCheck, UserX } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Drawer } from "@/components/ui/drawer";
import { useToast } from "@/components/ui/toast";

type Role = { id: string; code: string; name: string };
type ManagedUser = {
  id: string;
  full_name: string;
  email: string;
  roles: string[];
  status: string;
};

type Confirm = "disable" | "enable" | "mfa" | null;

export function UserManage({
  user,
  roles,
  canManageRoles,
  canUpdateUsers,
  isSelf,
}: {
  user: ManagedUser;
  roles: Role[];
  canManageRoles: boolean;
  canUpdateUsers: boolean;
  isSelf: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<Confirm>(null);

  function start() {
    setSelected(roles.filter((role) => user.roles.includes(role.code)).map((role) => role.id));
    setError(null);
    setOpen(true);
  }

  function close() {
    if (pending) return;
    setOpen(false);
    setConfirm(null);
  }

  function toggle(roleId: string) {
    setSelected((current) =>
      current.includes(roleId)
        ? current.filter((value) => value !== roleId)
        : [...current, roleId],
    );
  }

  async function saveRoles() {
    if (selected.length === 0) {
      setError("Choose at least one role.");
      return;
    }
    setPending("roles");
    setError(null);
    const response = await fetch(`/api/session/iam/users/${user.id}/roles`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role_ids: selected }),
    }).catch(() => null);
    setPending(null);
    if (!response?.ok) {
      const payload = response
        ? ((await response.json().catch(() => ({}))) as { detail?: string })
        : {};
      setError(payload.detail ?? "The roles could not be saved.");
      return;
    }
    toast.success("Roles updated", user.full_name);
    setOpen(false);
    router.refresh();
  }

  async function setStatus(status: "ACTIVE" | "DISABLED") {
    setPending("status");
    setError(null);
    const response = await fetch(`/api/session/iam/users/${user.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    }).catch(() => null);
    setPending(null);
    setConfirm(null);
    if (!response?.ok) {
      const payload = response
        ? ((await response.json().catch(() => ({}))) as { detail?: string })
        : {};
      setError(payload.detail ?? "The account could not be updated.");
      return;
    }
    toast.success(
      status === "DISABLED" ? "Account deactivated" : "Account reactivated",
      user.full_name,
    );
    setOpen(false);
    router.refresh();
  }

  async function resetMfa() {
    setPending("mfa");
    setError(null);
    const response = await fetch(`/api/session/iam/users/${user.id}/mfa/reset`, {
      method: "POST",
    }).catch(() => null);
    setPending(null);
    setConfirm(null);
    if (!response?.ok) {
      const payload = response
        ? ((await response.json().catch(() => ({}))) as { detail?: string })
        : {};
      setError(payload.detail ?? "Multi-factor could not be reset.");
      return;
    }
    toast.success("Multi-factor reset", `${user.full_name} must set it up again.`);
    setOpen(false);
    router.refresh();
  }

  return (
    <>
      <Button variant="secondary" size="sm" onClick={start}>
        Manage
      </Button>

      {open ? (
        <Drawer
          title={`Manage ${user.full_name}`}
          subtitle={user.email}
          onClose={close}
          footer={
            canManageRoles ? (
              <div className="flex justify-end gap-2">
                <Button variant="secondary" size="sm" onClick={close} disabled={pending !== null}>
                  Cancel
                </Button>
                <Button
                  size="sm"
                  onClick={() => void saveRoles()}
                  disabled={pending !== null || selected.length === 0}
                >
                  {pending === "roles" ? <Loader2 size={16} className="animate-spin" /> : null}
                  Save roles
                </Button>
              </div>
            ) : (
              <div className="flex justify-end">
                <Button variant="secondary" size="sm" onClick={close} disabled={pending !== null}>
                  Close
                </Button>
              </div>
            )
          }
        >
          <div className="space-y-6">
            {error ? (
              <p role="alert" className="text-[13px] text-[var(--danger-600)]">
                {error}
              </p>
            ) : null}

            <section>
              <h3 className="text-[13px] font-semibold">Roles</h3>
              <p className="mt-0.5 text-[12px] text-[var(--text-secondary)]">
                Effective permissions are additive across roles. Only an owner can grant OWNER.
              </p>
              {canManageRoles ? (
                <div className="mt-3 space-y-2">
                  {roles.map((role) => (
                    <label
                      key={role.id}
                      className="flex items-start gap-2 rounded-[var(--radius-md)] border p-2"
                    >
                      <input
                        type="checkbox"
                        checked={selected.includes(role.id)}
                        onChange={() => toggle(role.id)}
                        className="mt-0.5"
                      />
                      <span>
                        <span className="text-[13px] font-medium">{role.code}</span>
                        <span className="ml-2 text-[12px] text-[var(--text-secondary)]">
                          {role.name}
                        </span>
                      </span>
                    </label>
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-[12px] text-[var(--text-tertiary)]">
                  You need <code>core:role:manage</code> to edit roles.
                </p>
              )}
            </section>

            {canUpdateUsers ? (
              <>
                <section className="border-t pt-4">
                  <h3 className="text-[13px] font-semibold">Account</h3>
                  <p className="mt-0.5 text-[12px] text-[var(--text-secondary)]">
                    Status: <span className="font-medium">{user.status}</span>
                    {user.status === "DISABLED"
                      ? ". Reactivating restores access at the next sign-in."
                      : ". Deactivating signs them out of every session immediately."}
                  </p>
                  {isSelf ? (
                    <p className="mt-2 text-[12px] text-[var(--text-tertiary)]">
                      You cannot deactivate your own account.
                    </p>
                  ) : (
                    <Button
                      variant={user.status === "DISABLED" ? "secondary" : "danger"}
                      size="sm"
                      className="mt-3"
                      onClick={() =>
                        setConfirm(user.status === "DISABLED" ? "enable" : "disable")
                      }
                      disabled={pending !== null}
                    >
                      {user.status === "DISABLED" ? <UserCheck size={14} /> : <UserX size={14} />}
                      {user.status === "DISABLED" ? "Reactivate account" : "Deactivate account"}
                    </Button>
                  )}
                </section>

                <section className="border-t pt-4">
                  <h3 className="flex items-center gap-1.5 text-[13px] font-semibold">
                    <ShieldCheck size={14} />
                    Multi-factor authentication
                  </h3>
                  <p className="mt-0.5 text-[12px] text-[var(--text-secondary)]">
                    Reset if the user lost their authenticator. Their codes stop working and they
                    re-enrol at the next sign-in. Verify their identity first.
                  </p>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="mt-3"
                    onClick={() => setConfirm("mfa")}
                    disabled={pending !== null}
                  >
                    <KeyRound size={14} />
                    Reset MFA
                  </Button>
                </section>
              </>
            ) : null}
          </div>
        </Drawer>
      ) : null}

      {confirm ? (
        <ConfirmDialog
          title={
            confirm === "disable"
              ? `Deactivate ${user.full_name}?`
              : confirm === "enable"
                ? `Reactivate ${user.full_name}?`
                : `Reset multi-factor for ${user.full_name}?`
          }
          body={
            confirm === "disable"
              ? "They are signed out of every session immediately and cannot sign in until reactivated."
              : confirm === "enable"
                ? "They will be able to sign in again with their existing credentials."
                : "Their authenticator and recovery codes stop working immediately. They will be asked to set up multi-factor again."
          }
          confirmLabel={
            confirm === "disable"
              ? "Deactivate account"
              : confirm === "enable"
                ? "Reactivate account"
                : "Reset multi-factor"
          }
          pending={pending !== null}
          onConfirm={() => {
            if (confirm === "mfa") void resetMfa();
            else void setStatus(confirm === "enable" ? "ACTIVE" : "DISABLED");
          }}
          onCancel={() => setConfirm(null)}
        />
      ) : null}
    </>
  );
}
