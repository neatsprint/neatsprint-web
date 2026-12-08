"use client";

import { ArrowRight, Loader2, LockKeyhole, Mail, ShieldCheck } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { GoogleLogin } from "@/components/google-login";
import { LegalFooter } from "@/components/legal-footer";
import { Turnstile } from "@/components/turnstile";
import { googleErrorMessage } from "@/lib/google-error";
import { safeNextPath } from "@/lib/next-path";

export default function LoginPage() {
  // Demo credentials are a local-development convenience only; never ship them to a tenant.
  const showDemo =
    process.env.NODE_ENV === "development" ||
    process.env.NEXT_PUBLIC_DEMO_CREDENTIALS === "1";
  const [email, setEmail] = useState(showDemo ? "owner@acme-labs.com" : "");
  const [password, setPassword] = useState(showDemo ? "NeatSprint!2026" : "");
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [mfaToken, setMfaToken] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState("");
  const [useRecovery, setUseRecovery] = useState(false);
  const nextRef = useRef("/");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const target = safeNextPath(params.get("next"), "/");
    nextRef.current = target;
    // Carried across the Google Identity Services POST, which cannot read the query string.
    document.cookie = params.get("next")
      ? `ns_next=${encodeURIComponent(target)}; path=/; max-age=600; samesite=lax`
      : "ns_next=; path=/; max-age=0; samesite=lax";

    const message = googleErrorMessage(params.get("google_error"));
    if (message) setError(message);
  }, []);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      const response = await fetch("/api/session/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          password,
          captcha_token: captchaToken ?? undefined,
        }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(body.detail ?? "Sign in failed. Check your email and password.");
        return;
      }
      if (body.data?.mfa_required) {
        setMfaToken(body.data.mfa_token);
        setMfaCode("");
        return;
      }
      window.location.assign(nextRef.current);
    } catch {
      setError("Cannot reach the server. Try again.");
    } finally {
      setPending(false);
    }
  }

  async function onMfaSubmit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      const response = await fetch("/api/session/login/mfa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          useRecovery
            ? { mfa_token: mfaToken, recovery_code: mfaCode }
            : { mfa_token: mfaToken, code: mfaCode },
        ),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(body.detail ?? "That code is not valid. Try again.");
        return;
      }
      window.location.assign(nextRef.current);
    } catch {
      setError("Cannot reach the server. Try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="hidden flex-col justify-between bg-[var(--bg-inverse)] p-10 text-[var(--text-inverse)] lg:flex">
        <div className="flex items-center gap-4">
          <Image
            src="/brand/neatsprint-logo.png"
            alt=""
            width={640}
            height={640}
            priority
            className="size-[88px] shrink-0 rounded-[var(--radius-lg)]"
          />
          <div>
            <p className="text-[46px] font-semibold leading-[1.05] tracking-tight">NeatSprint</p>
            <p className="mt-2 text-[11px] uppercase tracking-[0.18em] text-[var(--text-tertiary)]">
              AI-powered enterprise agile
            </p>
          </div>
        </div>
        <div className="max-w-md">
          <p className="text-3xl font-semibold leading-tight">
            Plan the work. Prove the work. Respect the person.
          </p>
          <p className="mt-4 text-sm text-[var(--text-secondary)]">
            Screenshots pause when your timer stops, and you can delete them before your team
            ever sees them.
          </p>
        </div>
        <p className="text-xs text-[var(--text-tertiary)]">
          {showDemo ? "Local development build" : null}
        </p>
      </div>

      <div className="flex flex-col items-center justify-center p-6">
        {mfaToken ? (
          <form
            onSubmit={onMfaSubmit}
            className="w-full max-w-sm rounded-[var(--radius-xl)] border bg-[var(--bg-surface)] p-8 shadow-[var(--shadow-e2)]"
          >
            <div className="flex items-center gap-2 text-[var(--primary-600)]">
              <ShieldCheck size={20} />
              <span className="text-[12px] font-semibold uppercase tracking-[0.08em]">
                Two-factor authentication
              </span>
            </div>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight">
              Confirm it’s you
            </h1>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              {useRecovery
                ? "Enter one of the recovery codes you saved when you set up multi-factor."
                : "Enter the 6-digit code from your authenticator app."}
            </p>

            <label className="mt-6 block text-[13px] font-medium" htmlFor="mfa-code">
              {useRecovery ? "Recovery code" : "Authentication code"}
            </label>
            <div className="mt-1 flex items-center gap-2 rounded-[var(--radius-md)] border px-3">
              {useRecovery ? (
                <Mail size={16} className="text-[var(--text-tertiary)]" />
              ) : (
                <LockKeyhole size={16} className="text-[var(--text-tertiary)]" />
              )}
              <input
                id="mfa-code"
                type="text"
                inputMode={useRecovery ? "text" : "numeric"}
                autoComplete="one-time-code"
                autoFocus
                required
                maxLength={useRecovery ? 16 : 8}
                value={mfaCode}
                onChange={(event) => setMfaCode(event.target.value)}
                className="h-10 w-full bg-transparent outline-none tracking-[0.2em]"
              />
            </div>

            {error ? (
              <p role="alert" className="mt-3 text-[13px] text-[var(--danger-600)]">
                {error}
              </p>
            ) : null}

            <Button type="submit" className="mt-6 w-full" disabled={pending}>
              {pending ? <Loader2 size={16} className="animate-spin" /> : null}
              Verify
              <ArrowRight size={16} />
            </Button>

            <div className="mt-4 flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={() => {
                  setUseRecovery((current) => !current);
                  setMfaCode("");
                  setError(null);
                }}
                className="text-[var(--primary-600)] hover:text-[var(--primary-700)]"
              >
                {useRecovery ? "Use an authenticator code" : "Use a recovery code"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMfaToken(null);
                  setMfaCode("");
                  setError(null);
                }}
                className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                Back to sign in
              </button>
            </div>
            <p className="mt-4 text-center text-[11px] text-[var(--text-tertiary)]">
              Lost your device? Contact your workspace administrator.
            </p>
          </form>
        ) : (
          <form
            onSubmit={onSubmit}
            className="w-full max-w-sm rounded-[var(--radius-xl)] border bg-[var(--bg-surface)] p-8 shadow-[var(--shadow-e2)]"
          >
            <h1 className="text-2xl font-semibold tracking-tight">Welcome back</h1>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Sign in to your workspace.
            </p>

            <div className="mt-6">
              <GoogleLogin />
            </div>

            <div className="my-4 flex items-center gap-3 text-[11px] uppercase tracking-[0.08em] text-[var(--text-tertiary)]">
              <span className="h-px flex-1 bg-[var(--border-default)]" />
              or email
              <span className="h-px flex-1 bg-[var(--border-default)]" />
            </div>

            <label className="mt-2 block text-[13px] font-medium" htmlFor="email">
              Email
            </label>
            <div className="mt-1 flex items-center gap-2 rounded-[var(--radius-md)] border px-3">
              <Mail size={16} className="text-[var(--text-tertiary)]" />
              <input
                id="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="h-10 w-full bg-transparent outline-none"
              />
            </div>

            <label className="mt-4 block text-[13px] font-medium" htmlFor="password">
              Password
            </label>
            <div className="mt-1 flex items-center gap-2 rounded-[var(--radius-md)] border px-3">
              <LockKeyhole size={16} className="text-[var(--text-tertiary)]" />
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="h-10 w-full bg-transparent outline-none"
              />
            </div>

            {error ? (
              <p role="alert" className="mt-3 text-[13px] text-[var(--danger-600)]">
                {error}
              </p>
            ) : null}

            <div className="mt-4">
              <Turnstile onToken={setCaptchaToken} />
            </div>

            <Button type="submit" className="mt-6 w-full" disabled={pending}>
              {pending ? <Loader2 size={16} className="animate-spin" /> : null}
              Sign in
              <ArrowRight size={16} />
            </Button>

            <p className="mt-4 text-center text-xs text-[var(--text-tertiary)]">
              {showDemo ? "Demo: owner@acme-labs.com · NeatSprint!2026" : null}
            </p>
            <p className="mt-2 text-center text-xs">
              <a
                href="/forgot-password"
                className="text-[var(--primary-600)] hover:text-[var(--primary-700)]"
              >
                Forgot password?
              </a>
            </p>
          </form>
        )}
        <div className="mt-6 max-w-sm px-2 text-center">
          <LegalFooter />
        </div>
      </div>
    </div>
  );
}
