"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Turnstile } from "@/components/turnstile";

export function ResetForm({ token }: { token: string }) {
  const router = useRouter();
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
      const response = await fetch("/api/session/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          password,
          captcha_token: captchaToken ?? undefined,
        }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(body.detail ?? "The password could not be reset.");
        return;
      }
      router.push("/login?reset=1");
    } catch {
      setError("Cannot reach the server.");
    } finally {
      setPending(false);
    }
  }

  if (!token) {
    return (
      <p className="text-[13px] text-[var(--danger-600)]">
        This reset link is missing its token. Request a new one.
      </p>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <label className="block text-[13px] font-medium">
        New password
        <input
          type="password"
          required
          minLength={10}
          autoComplete="new-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className="mt-1 h-10 w-full rounded-[var(--radius-md)] border px-3 font-normal"
        />
        <span className="mt-1 block text-xs font-normal text-[var(--text-tertiary)]">
          At least 10 characters with upper, lower and a digit.
        </span>
      </label>
      <label className="block text-[13px] font-medium">
        Confirm password
        <input
          type="password"
          required
          autoComplete="new-password"
          value={confirm}
          onChange={(event) => setConfirm(event.target.value)}
          className="mt-1 h-10 w-full rounded-[var(--radius-md)] border px-3 font-normal"
        />
      </label>
      {error ? (
        <p role="alert" className="text-[13px] text-[var(--danger-600)]">
          {error}
        </p>
      ) : null}
      <Turnstile onToken={setCaptchaToken} />
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? <Loader2 size={16} className="animate-spin" /> : null}
        Set new password
      </Button>
    </form>
  );
}
