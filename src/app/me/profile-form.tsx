"use client";

import { Loader2, Save } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { InlineAlert } from "@/components/ui/inline-alert";
import { useToast } from "@/components/ui/toast";

type Problem = {
  detail?: string;
  message?: string;
  errors?: { message?: string }[];
};

export function ProfileForm({
  firstName: initialFirst,
  lastName: initialLast,
}: {
  firstName: string;
  lastName: string;
}) {
  const toast = useToast();
  const router = useRouter();
  const [firstName, setFirstName] = useState(initialFirst);
  const [lastName, setLastName] = useState(initialLast);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!firstName.trim()) {
      setError("Enter a first name.");
      return;
    }
    setPending(true);
    setError(null);
    const response = await fetch("/api/session/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ first_name: firstName, last_name: lastName }),
    }).catch(() => null);
    setPending(false);
    if (!response) {
      setError("Your name could not be saved. Check your connection and try again.");
      return;
    }
    if (!response.ok) {
      const payload = (await response.json().catch(() => ({}))) as Problem;
      setError(
        payload.errors?.[0]?.message ??
          payload.detail ??
          payload.message ??
          "Your name could not be saved. Try again.",
      );
      return;
    }
    const payload = (await response.json().catch(() => ({}))) as {
      data?: { first_name?: string; last_name?: string };
    };
    if (payload.data?.first_name !== undefined) {
      setFirstName(payload.data.first_name);
      setLastName(payload.data.last_name ?? "");
    }
    window.dispatchEvent(new Event("ns:profile-updated"));
    router.refresh();
    toast.success("Name updated");
  }

  return (
    <form onSubmit={(event) => void save(event)} className="mt-5 border-t pt-4">
      <h2 className="text-[13px] font-semibold">Name</h2>
      <p className="mt-0.5 text-[12px] text-[var(--text-tertiary)]">
        This is how your name appears across the workspace.
      </p>
      {error ? <InlineAlert>{error}</InlineAlert> : null}
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="text-[13px] font-medium" htmlFor="profile-first-name">
          First name
          <input
            id="profile-first-name"
            name="first_name"
            autoComplete="given-name"
            maxLength={80}
            value={firstName}
            onChange={(event) => setFirstName(event.target.value)}
            className="mt-1 block h-10 w-full rounded-[var(--radius-md)] border px-3 font-normal"
          />
        </label>
        <label className="text-[13px] font-medium" htmlFor="profile-last-name">
          Last name
          <input
            id="profile-last-name"
            name="last_name"
            autoComplete="family-name"
            maxLength={80}
            value={lastName}
            onChange={(event) => setLastName(event.target.value)}
            className="mt-1 block h-10 w-full rounded-[var(--radius-md)] border px-3 font-normal"
          />
        </label>
      </div>
      <Button type="submit" className="mt-3" disabled={pending || !firstName.trim()}>
        {pending ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
        Save name
      </Button>
    </form>
  );
}
