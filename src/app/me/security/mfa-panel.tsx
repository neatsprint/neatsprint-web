"use client";

import { Check, Copy, KeyRound, Loader2, ShieldCheck, ShieldOff } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import type { MfaStatus } from "@/app/me/security/page";
import { Button } from "@/components/ui/button";
import { InlineAlert } from "@/components/ui/inline-alert";
import { useToast } from "@/components/ui/toast";

type Enrolment = { secret: string; otpauth_url: string; qr_svg: string };

export function MfaPanel({ status, email }: { status: MfaStatus; email: string }) {
  const router = useRouter();
  const toast = useToast();
  const [enrolment, setEnrolment] = useState<Enrolment | null>(null);
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function call(path: string, body: Record<string, unknown>, action: string) {
    setPending(action);
    setError(null);
    const response = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).catch(() => null);
    setPending(null);
    if (!response?.ok) {
      const payload = response
        ? ((await response.json().catch(() => ({}))) as { detail?: string })
        : {};
      setError(payload.detail ?? "That did not work. Check the code and try again.");
      return null;
    }
    return response.json().catch(() => ({}));
  }

  async function startEnrolment() {
    const payload = await call("/api/session/iam/mfa/totp/start", {}, "start");
    if (payload?.data) {
      setEnrolment(payload.data as Enrolment);
      setRecoveryCodes(null);
      setPassword("");
      setCode("");
    }
  }

  async function confirmEnrolment() {
    const payload = await call("/api/session/iam/mfa/totp/confirm", { code }, "confirm");
    if (payload?.data?.recovery_codes) {
      setRecoveryCodes(payload.data.recovery_codes as string[]);
      setEnrolment(null);
      setCode("");
      toast.success("Multi-factor enabled", "Store the recovery codes somewhere safe.");
      router.refresh();
    }
  }

  async function regenerate() {
    const payload = await call(
      "/api/session/iam/mfa/recovery-codes",
      { password, code },
      "regenerate",
    );
    if (payload?.data?.recovery_codes) {
      setRecoveryCodes(payload.data.recovery_codes as string[]);
      setPassword("");
      setCode("");
      toast.success("Recovery codes regenerated");
      router.refresh();
    }
  }

  async function disable() {
    const response = await fetch("/api/session/iam/mfa/totp/disable", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password, code }),
    }).catch(() => null);
    if (!response?.ok) {
      const payload = response
        ? ((await response.json().catch(() => ({}))) as { detail?: string })
        : {};
      setError(payload.detail ?? "That did not work. Check the code and try again.");
      return;
    }
    setPassword("");
    setCode("");
    setRecoveryCodes(null);
    toast.success("Multi-factor disabled");
    router.refresh();
  }

  function copyCodes(codes: string[]) {
    void navigator.clipboard?.writeText(codes.join("\n"));
    toast.success("Recovery codes copied");
  }

  return (
    <div className="space-y-4">
      {status.required && !status.confirmed ? (
        <InlineAlert>
          Your role requires multi-factor authentication. Set it up before the enforcement
          deadline for your workspace.
        </InlineAlert>
      ) : null}

      <section className="rounded-[var(--radius-lg)] border bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-e1)]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span
              className={
                status.confirmed
                  ? "rounded-full bg-[var(--status-done)] p-2 text-[var(--status-done-fg)]"
                  : "rounded-full bg-[var(--bg-subtle)] p-2 text-[var(--text-secondary)]"
              }
            >
              {status.confirmed ? <ShieldCheck size={18} /> : <ShieldOff size={18} />}
            </span>
            <div>
              <h2 className="text-[15px] font-semibold">Authenticator app</h2>
              <p className="mt-0.5 text-[13px] text-[var(--text-secondary)]">
                {status.confirmed
                  ? `Enabled for ${email}. You will be asked for a code at sign-in.`
                  : "Not enabled. Use any TOTP app (1Password, Authy, Google Authenticator)."}
              </p>
            </div>
          </div>
          <span
            className={
              status.confirmed
                ? "rounded-full bg-[var(--status-done)] px-2 py-0.5 text-[11px] font-medium text-[var(--status-done-fg)]"
                : "rounded-full border px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]"
            }
          >
            {status.confirmed ? "Enabled" : "Not enabled"}
          </span>
        </div>

        {error ? (
          <p role="alert" className="mt-4 text-[13px] text-[var(--danger-600)]">
            {error}
          </p>
        ) : null}

        {!status.confirmed && !enrolment ? (
          <Button className="mt-5" onClick={() => void startEnrolment()} disabled={pending !== null}>
            {pending === "start" ? <Loader2 size={16} className="animate-spin" /> : <KeyRound size={16} />}
            Set up authenticator
          </Button>
        ) : null}

        {enrolment ? (
          <div className="mt-5 grid gap-5 md:grid-cols-[auto,1fr]">
            <div
              className="rounded-[var(--radius-md)] border bg-white p-3 [&>svg]:h-40 [&>svg]:w-40"
              // The SVG is generated by the IAM service from the new secret, not user input.
              dangerouslySetInnerHTML={{ __html: enrolment.qr_svg }}
            />
            <div>
              <p className="text-[13px] text-[var(--text-secondary)]">
                Scan the code, or enter this key manually:
              </p>
              <code className="mono mt-1 block break-all rounded-[var(--radius-sm)] bg-[var(--bg-subtle)] px-2 py-1 text-[12px]">
                {enrolment.secret}
              </code>
              <label className="mt-4 block text-[13px] font-medium" htmlFor="confirm-code">
                6-digit code
              </label>
              <input
                id="confirm-code"
                value={code}
                onChange={(event) => setCode(event.target.value)}
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={8}
                className="mt-1 h-10 w-40 rounded-[var(--radius-md)] border px-3 tracking-[0.2em]"
              />
              <div className="mt-3 flex gap-2">
                <Button onClick={() => void confirmEnrolment()} disabled={pending !== null || code.length < 6}>
                  {pending === "confirm" ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
                  Confirm and enable
                </Button>
                <Button variant="ghost" onClick={() => setEnrolment(null)} disabled={pending !== null}>
                  Cancel
                </Button>
              </div>
            </div>
          </div>
        ) : null}

        {status.confirmed ? (
          <div className="mt-5 border-t pt-4">
            <p className="text-[13px] text-[var(--text-secondary)]">
              {status.recovery_codes_remaining} recovery code
              {status.recovery_codes_remaining === 1 ? "" : "s"} remaining.
            </p>
            <div className="mt-3 grid gap-3 md:max-w-md">
              <label className="text-[13px] font-medium" htmlFor="manage-password">
                Password {status.confirmed ? "" : "(optional for social sign-in)"}
              </label>
              <input
                id="manage-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="h-10 rounded-[var(--radius-md)] border px-3"
              />
              <label className="text-[13px] font-medium" htmlFor="manage-code">
                Current 6-digit code
              </label>
              <input
                id="manage-code"
                value={code}
                onChange={(event) => setCode(event.target.value)}
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={8}
                className="h-10 w-40 rounded-[var(--radius-md)] border px-3 tracking-[0.2em]"
              />
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" onClick={() => void regenerate()} disabled={pending !== null || code.length < 6}>
                  Regenerate recovery codes
                </Button>
                <Button variant="danger" onClick={() => void disable()} disabled={pending !== null || code.length < 6}>
                  Disable multi-factor
                </Button>
              </div>
            </div>
          </div>
        ) : null}
      </section>

      {recoveryCodes ? (
        <section className="rounded-[var(--radius-lg)] border border-[var(--warning-500)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-e1)]">
          <h2 className="text-[15px] font-semibold">Save your recovery codes</h2>
          <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
            Each code works once if you lose your authenticator. This is the only time they are
            shown.
          </p>
          <div className="mono mt-3 grid grid-cols-2 gap-1 rounded-[var(--radius-md)] bg-[var(--bg-subtle)] p-3 text-[13px]">
            {recoveryCodes.map((value) => (
              <span key={value}>{value}</span>
            ))}
          </div>
          <div className="mt-3 flex gap-2">
            <Button variant="secondary" onClick={() => copyCodes(recoveryCodes)}>
              <Copy size={16} />
              Copy codes
            </Button>
            <Button variant="ghost" onClick={() => setRecoveryCodes(null)}>
              I saved them
            </Button>
          </div>
        </section>
      ) : null}
    </div>
  );
}
