"use client";

import { KeyRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast";

export function MfaResetButton({ userId, name }: { userId: string; name: string }) {
  const router = useRouter();
  const toast = useToast();
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);

  async function reset() {
    setPending(true);
    const response = await fetch(`/api/session/iam/users/${userId}/mfa/reset`, {
      method: "POST",
    }).catch(() => null);
    setPending(false);
    setConfirming(false);
    if (!response?.ok) {
      toast.error("Multi-factor not reset", "Check your permissions and try again.");
      return;
    }
    toast.success("Multi-factor reset", `${name} must set it up again at next sign-in.`);
    router.refresh();
  }

  return (
    <>
      <Button variant="ghost" size="sm" onClick={() => setConfirming(true)}>
        <KeyRound size={14} />
        Reset MFA
      </Button>
      {confirming ? (
        <ConfirmDialog
          title={`Reset multi-factor for ${name}?`}
          body="Their authenticator and recovery codes stop working immediately. They will be asked to set up multi-factor again, and you should verify their identity first."
          confirmLabel="Reset multi-factor"
          pending={pending}
          onConfirm={() => void reset()}
          onCancel={() => setConfirming(false)}
        />
      ) : null}
    </>
  );
}
