"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { InlineAlert } from "@/components/ui/inline-alert";

type ErasureJob = {
  id: string;
  status: "PENDING" | "RUNNING" | "COMPLETED" | "FAILED";
  detail: string | null;
};

const TERMINAL = new Set(["COMPLETED", "FAILED"]);

export function PrivacyClient() {
  const router = useRouter();
  const [confirmation, setConfirmation] = useState("");
  const [erasing, setErasing] = useState(false);
  const [job, setJob] = useState<ErasureJob | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function poll(jobId: string) {
    for (let attempt = 0; attempt < 30; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 2000));
      const response = await fetch(`/api/session/privacy/erasure?id=${jobId}`);
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(body.detail ?? "Could not read the erasure status.");
        return;
      }
      const current = body.data as ErasureJob;
      setJob(current);
      if (TERMINAL.has(current.status)) {
        setErasing(false);
        if (current.status === "COMPLETED") {
          await fetch("/api/session/logout", { method: "POST" }).catch(() => null);
          router.push("/login?erased=1");
          router.refresh();
        }
        return;
      }
    }
    setErasing(false);
    setError("Erasure is still running. Check back later or contact privacy@neatsprint.com.");
  }

  async function requestErasure() {
    setError(null);
    if (confirmation.trim().toUpperCase() !== "ERASE") {
      setError('Type ERASE to confirm you understand this cannot be undone.');
      return;
    }
    setErasing(true);
    const response = await fetch("/api/session/privacy/erasure", { method: "POST" });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      setErasing(false);
      setError(body.detail ?? "The erasure request could not be created.");
      return;
    }
    const created = body.data as ErasureJob;
    setJob(created);
    if (TERMINAL.has(created.status)) {
      setErasing(false);
      return;
    }
    void poll(created.id);
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <section className="rounded-[var(--radius-lg)] border bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-e1)]">
        <h2 className="text-base font-semibold">Download my data</h2>
        <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
          A JSON export of your profile, sessions, time entries and screenshot metadata. It never
          includes capture images.
        </p>
        <Button
          className="mt-4"
          variant="secondary"
          onClick={() => window.location.assign("/api/session/privacy/export")}
        >
          Download JSON export
        </Button>
      </section>

      <section className="rounded-[var(--radius-lg)] border border-[var(--danger-600)]/30 bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-e1)]">
        <h2 className="text-base font-semibold text-[var(--danger-600)]">Erase my account</h2>
        <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
          We anonymise your identity, delete your credentials and sessions, and destroy your
          screenshots, heartbeats, monitoring sessions and devices. Anonymised work history stays
          in tenant reports. This cannot be undone.
        </p>
        <label className="mt-4 block text-[12px] font-medium" htmlFor="erase-confirm">
          Type ERASE to confirm
        </label>
        <input
          id="erase-confirm"
          value={confirmation}
          onChange={(event) => setConfirmation(event.target.value)}
          className="mt-1 h-9 w-full rounded-[var(--radius-md)] border bg-[var(--bg-surface)] px-2 text-[13px]"
          autoComplete="off"
        />
        <Button
          className="mt-3"
          variant="danger"
          disabled={erasing || confirmation.trim().toUpperCase() !== "ERASE"}
          onClick={() => void requestErasure()}
        >
          {erasing ? "Erasing..." : "Request erasure"}
        </Button>
        {job ? (
          <p className="mt-3 text-[12px] text-[var(--text-secondary)]">
            Request {job.id.slice(0, 8)}: <strong>{job.status}</strong>
            {job.detail ? ` - ${job.detail}` : ""}
          </p>
        ) : null}
      </section>

      {error ? (
        <div className="md:col-span-2">
          <InlineAlert>{error}</InlineAlert>
        </div>
      ) : null}

      <p className="text-[12px] text-[var(--text-tertiary)] md:col-span-2">
        Workspace owners must transfer ownership before erasing the only OWNER account. Requests
        are fulfilled immediately; see the{" "}
        <Link href="/legal/privacy" className="text-[var(--primary-600)] underline">
          Privacy Policy
        </Link>{" "}
        for the legal basis.
      </p>
    </div>
  );
}
