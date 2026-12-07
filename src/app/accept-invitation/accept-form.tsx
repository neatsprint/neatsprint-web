"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Turnstile } from "@/components/turnstile";

export function AcceptForm({ token, email }: { token: string; email: string }) {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (password !== confirm) {
      setError("The passwords do not match.");
      return;
    }
    setPending(true);
    try {
      const response = await fetch("/api/session/invitations/accept", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          full_name: fullName,
          password,
          captcha_token: captchaToken ?? undefined,
        }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(body.detail ?? "The invitation could not be accepted.");
        return;
      }
      router.push("/login");
    } catch {
      setError("Cannot reach the server.");
    } finally {
      setPending(false);
    }
  }

  if (!token) {
    return (
      <p className="text-[13px] text-[var(--danger-600)]">
        This invitation link is missing its token. Ask your admin to resend it.
      </p>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <p className="text-[13px] text-[var(--text-secondary)]">
        Joining as <strong>{email}</strong>
      </p>
      <div>
        <label className="text-[13px] font-medium" htmlFor="name">
          Full name
        </label>
        <input
          id="name"
          required
          value={fullName}
          onChange={(event) => setFullName(event.target.value)}
          className="mt-1 h-10 w-full rounded-[var(--radius-md)] border px-3"
        />
      </div>
      <div>
        <label className="text-[13px] font-medium" htmlFor="password">
          Password
        </label>
        <input
          id="password"
          type="password"
          required
          minLength={10}
          autoComplete="new-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className="mt-1 h-10 w-full rounded-[var(--radius-md)] border px-3"
        />
        <p className="mt-1 text-xs text-[var(--text-tertiary)]">
          At least 10 characters with upper, lower and a digit.
        </p>
      </div>
      <div>
        <label className="text-[13px] font-medium" htmlFor="confirm">
          Confirm password
        </label>
        <input
          id="confirm"
          type="password"
          required
          autoComplete="new-password"
          value={confirm}
          onChange={(event) => setConfirm(event.target.value)}
          className="mt-1 h-10 w-full rounded-[var(--radius-md)] border px-3"
        />
      </div>
      {error ? (
        <p role="alert" className="text-[13px] text-[var(--danger-600)]">
          {error}
        </p>
      ) : null}
      <Turnstile onToken={setCaptchaToken} />
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? <Loader2 size={16} className="animate-spin" /> : null}
        Join workspace
      </Button>
    </form>
  );
}
