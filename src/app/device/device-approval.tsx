"use client";

import { Loader2 } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";

export type DeviceLinkInfo = {
  user_code: string;
  device_name: string;
  platform: string;
  agent_version: string | null;
  public_key_fingerprint: string;
  request_ip: string | null;
  requested_at: string;
  expires_in: number;
  status: string;
};

type Phase =
  | "idle"
  | "submitting"
  | "approved"
  | "denied"
  | "decided"
  | "expired"
  | "error";

const PLATFORM_LABEL: Record<string, string> = {
  WINDOWS: "Windows",
  MACOS: "macOS",
  LINUX: "Linux",
};

function ago(iso: string): string {
  const seconds = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (seconds < 60) return `${seconds} seconds ago`;
  return `${Math.round(seconds / 60)} minutes ago`;
}

export function DeviceApproval({
  code,
  account,
  tenant,
  device,
}: {
  code: string;
  account: string;
  tenant: string | null;
  device: DeviceLinkInfo;
}) {
  const [confirmed, setConfirmed] = useState(false);
  const [phase, setPhase] = useState<Phase>(
    device.status === "APPROVED" ? "decided" : device.status === "DENIED" ? "decided" : "idle",
  );
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (window.location.search) {
      window.history.replaceState({}, "", "/device");
    }
  }, []);

  async function decide(decision: "APPROVE" | "DENY") {
    setPhase("submitting");
    setMessage(null);
    try {
      const response = await fetch("/api/session/device-link/approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user_code: code, decision }),
      });
      const body = (await response.json().catch(() => ({}))) as {
        code?: string;
        detail?: string;
        data?: { status?: string };
      };
      if (response.status === 410) {
        setPhase("expired");
        return;
      }
      if (response.status === 409) {
        setPhase("decided");
        return;
      }
      if (!response.ok) {
        setPhase("error");
        setMessage(body.detail ?? "The sign-in request could not be completed.");
        return;
      }
      setPhase(decision === "APPROVE" ? "approved" : "denied");
    } catch {
      setPhase("error");
      setMessage("Cannot reach the server. Try again.");
    }
  }

  if (phase === "approved") {
    return (
      <div aria-live="polite" className="space-y-3">
        <h1 className="text-xl font-semibold">Device approved</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          You can close this tab and return to the NeatSprint desktop app.
        </p>
      </div>
    );
  }

  if (phase === "denied") {
    return (
      <div aria-live="polite" className="space-y-3">
        <h1 className="text-xl font-semibold">Sign-in request denied</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          If you did not start this request, your account remains secure.
        </p>
      </div>
    );
  }

  if (phase === "expired") {
    return (
      <div aria-live="polite" className="space-y-3">
        <h1 className="text-xl font-semibold">This code has expired</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Start a new sign-in from the desktop app.
        </p>
      </div>
    );
  }

  if (phase === "decided") {
    return (
      <div aria-live="polite" className="space-y-3">
        <h1 className="text-xl font-semibold">Request already handled</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          This sign-in request was already approved or denied. If the desktop app did not sign in,
          start a new request from the app.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold">Sign in your desktop agent</h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Confirm that the code and device below match what is shown in your NeatSprint desktop
          app.
        </p>
      </div>

      <div className="rounded-[var(--radius-lg)] border bg-[var(--bg-subtle)] p-4 text-[13px]">
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-[var(--text-tertiary)]">Code</span>
          <span className="font-mono text-lg tracking-[0.2em]">{device.user_code}</span>
        </div>
        <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2">
          <dt className="text-[var(--text-tertiary)]">Device</dt>
          <dd className="text-right font-medium">{device.device_name}</dd>
          <dt className="text-[var(--text-tertiary)]">Platform</dt>
          <dd className="text-right">{PLATFORM_LABEL[device.platform] ?? device.platform}</dd>
          {device.agent_version ? (
            <>
              <dt className="text-[var(--text-tertiary)]">Agent version</dt>
              <dd className="text-right">{device.agent_version}</dd>
            </>
          ) : null}
          <dt className="text-[var(--text-tertiary)]">Key fingerprint</dt>
          <dd className="text-right font-mono">{device.public_key_fingerprint}</dd>
          <dt className="text-[var(--text-tertiary)]">Requested from</dt>
          <dd className="text-right">{device.request_ip ?? "unknown address"}</dd>
          <dt className="text-[var(--text-tertiary)]">Requested</dt>
          <dd className="text-right">{ago(device.requested_at)}</dd>
          <dt className="text-[var(--text-tertiary)]">Signed in as</dt>
          <dd className="text-right">
            {account}
            {tenant ? <span className="block text-[var(--text-tertiary)]">{tenant}</span> : null}
          </dd>
        </dl>
      </div>

      <label className="flex items-start gap-2 text-[13px]">
        <input
          type="checkbox"
          className="mt-0.5"
          checked={confirmed}
          onChange={(event) => setConfirmed(event.target.checked)}
        />
        <span>I started this from my NeatSprint desktop app.</span>
      </label>

      {message ? (
        <p role="alert" className="text-[13px] text-[var(--danger-600)]">
          {message}
        </p>
      ) : null}

      <div className="flex gap-2">
        <Button
          type="button"
          className="flex-1"
          disabled={!confirmed || phase === "submitting"}
          onClick={() => void decide("APPROVE")}
        >
          {phase === "submitting" ? <Loader2 size={16} className="animate-spin" /> : null}
          Approve and sign in device
        </Button>
        <Button
          type="button"
          variant="secondary"
          disabled={phase === "submitting"}
          onClick={() => void decide("DENY")}
        >
          Deny
        </Button>
      </div>

      <p className="text-xs text-[var(--text-tertiary)]">
        NeatSprint will never call or email you to approve a device. If someone asked you to
        approve this code, deny it and report it.
      </p>
    </div>
  );
}
