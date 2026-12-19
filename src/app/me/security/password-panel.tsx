"use client";

import { KeyRound, Loader2 } from "lucide-react";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { InlineAlert } from "@/components/ui/inline-alert";
import { useToast } from "@/components/ui/toast";

type Problem = {
  detail?: string;
  message?: string;
  errors?: { message?: string }[];
};

export function PasswordPanel({ hasPassword }: { hasPassword: boolean }) {
  const toast = useToast();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function closeForm() {
    setOpen(false);
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setError(null);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!currentPassword) {
      setError("Enter your current password.");
      return;
    }
    if (newPassword.length < 10) {
      setError("The new password must be at least 10 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("The new passwords do not match.");
      return;
    }
    setPending(true);
    setError(null);
    const response = await fetch("/api/session/me/password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        current_password: currentPassword,
        new_password: newPassword,
      }),
    }).catch(() => null);
    setPending(false);
    if (!response) {
      setError("The password could not be changed. Check your connection and try again.");
      return;
    }
    if (!response.ok) {
      const payload = (await response.json().catch(() => ({}))) as Problem;
      setError(
        payload.errors?.[0]?.message ??
          payload.detail ??
          payload.message ??
          "The password could not be changed. Check your current password and try again.",
      );
      return;
    }
    closeForm();
    toast.success("Password updated", "Your other sessions were signed out.");
  }

  return (
    <section className="rounded-[var(--radius-lg)] border bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-e1)]">
      <div className="flex items-start gap-3">
        <span className="rounded-full bg-[var(--bg-subtle)] p-2 text-[var(--text-secondary)]">
          <KeyRound size={18} />
        </span>
        <div>
          <h2 className="text-[15px] font-semibold">Password</h2>
          <p className="mt-0.5 text-[13px] text-[var(--text-secondary)]">
            Use at least 10 characters with uppercase, lowercase and a digit. Changing your password
            signs out your other sessions.
          </p>
        </div>
      </div>

      {!hasPassword ? (
        <p className="mt-4 text-[13px] text-[var(--text-secondary)]">
          Your account signs in with Google and has no password here. Use Forgot password on the
          sign-in page if you want to set one.
        </p>
      ) : !open ? (
        <div className="mt-4">
          <Button
            variant="secondary"
            onClick={() => {
              setError(null);
              setOpen(true);
            }}
            disabled={pending}
          >
            <KeyRound size={16} />
            Change password
          </Button>
        </div>
      ) : (
        <form onSubmit={(event) => void submit(event)} className="mt-4 grid gap-3 md:max-w-md">
          {error ? <InlineAlert>{error}</InlineAlert> : null}
          <label className="text-[13px] font-medium" htmlFor="current-password">
            Current password
            <input
              id="current-password"
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              className="mt-1 block h-10 w-full rounded-[var(--radius-md)] border px-3 font-normal"
            />
          </label>
          <label className="text-[13px] font-medium" htmlFor="new-password">
            New password
            <input
              id="new-password"
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              className="mt-1 block h-10 w-full rounded-[var(--radius-md)] border px-3 font-normal"
            />
          </label>
          <label className="text-[13px] font-medium" htmlFor="confirm-password">
            Confirm new password
            <input
              id="confirm-password"
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              className="mt-1 block h-10 w-full rounded-[var(--radius-md)] border px-3 font-normal"
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={pending}>
              {pending ? <Loader2 size={16} className="animate-spin" /> : <KeyRound size={16} />}
              Update password
            </Button>
            <Button variant="secondary" onClick={closeForm} disabled={pending}>
              Cancel
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}
