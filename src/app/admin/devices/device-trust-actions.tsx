"use client";

import { Loader2, ShieldCheck, ShieldOff } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

export function DeviceTrustActions({
  deviceId,
  deviceName,
  trustLevel,
}: {
  deviceId: string;
  deviceName: string;
  trustLevel: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const managed = trustLevel === "MANAGED";

  async function updateTrust(next: "MANAGED" | "STANDARD") {
    setPending(true);
    setError(null);
    const response = await fetch(
      `/api/session/monitor/admin/devices/${deviceId}/trust`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ trust_level: next }),
      },
    ).catch(() => null);
    setPending(false);
    if (!response?.ok) {
      const payload = response
        ? ((await response.json().catch(() => ({}))) as { detail?: string })
        : {};
      const message = payload.detail ?? "The device trust could not be updated.";
      setError(message);
      toast.error("Device not updated", message);
      return;
    }
    toast.success(
      next === "MANAGED" ? "Device approved" : "Managed trust revoked",
      `${deviceName} is now ${next === "MANAGED" ? "Managed" : "Standard"}.`,
    );
    router.refresh();
  }

  return (
    <div>
      <Button
        variant="secondary"
        size="sm"
        disabled={pending}
        onClick={() => void updateTrust(managed ? "STANDARD" : "MANAGED")}
      >
        {pending ? (
          <Loader2 size={14} className="animate-spin" />
        ) : managed ? (
          <ShieldOff size={14} />
        ) : (
          <ShieldCheck size={14} />
        )}
        {managed ? "Revoke managed trust" : "Approve as managed"}
      </Button>
      {error ? (
        <p role="alert" className="mt-1 text-[11px] text-[var(--danger-600)]">
          {error}
        </p>
      ) : null}
    </div>
  );
}
