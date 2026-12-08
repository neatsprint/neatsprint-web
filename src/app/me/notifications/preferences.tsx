"use client";

import { Bell, Loader2, Mail, Monitor } from "lucide-react";
import { useState } from "react";

import { useToast } from "@/components/ui/toast";

export type NotificationPreference = {
  type: string;
  label: string;
  description: string;
  in_app: boolean;
  email: boolean;
};

export function NotificationPreferences({
  initial,
}: {
  initial: NotificationPreference[];
}) {
  const toast = useToast();
  const [preferences, setPreferences] = useState(initial);
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function update(
    preference: NotificationPreference,
    channel: "in_app" | "email",
  ) {
    const next = {
      ...preference,
      in_app: channel === "in_app" ? !preference.in_app : preference.in_app,
      email: channel === "email" ? !preference.email : preference.email,
    };
    setPreferences((current) =>
      current.map((row) => (row.type === preference.type ? next : row)),
    );
    setPending(`${preference.type}:${channel}`);
    setError(null);
    const response = await fetch(
      `/api/session/iam/notification-preferences/${encodeURIComponent(preference.type)}`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ in_app: next.in_app, email: next.email }),
      },
    ).catch(() => null);
    setPending(null);
    if (!response?.ok) {
      setPreferences((current) =>
        current.map((row) => (row.type === preference.type ? preference : row)),
      );
      setError("That preference could not be saved. Try again.");
      return;
    }
    toast.success("Preference saved", preference.label);
  }

  return (
    <div className="max-w-2xl">
      {error ? (
        <p role="alert" className="mb-4 text-[13px] text-[var(--danger-600)]">
          {error}
        </p>
      ) : null}

      <section className="rounded-[var(--radius-lg)] border bg-[var(--bg-surface)] shadow-[var(--shadow-e1)]">
        <header className="border-b px-5 py-4">
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <Bell size={18} />
            Work notifications
          </h2>
          <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
            Choose how NeatSprint tells you about activity that involves you.
          </p>
        </header>
        <ul className="divide-y">
          {preferences.map((preference) => (
            <li key={preference.type} className="px-5 py-4">
              <p className="text-[13px] font-medium">{preference.label}</p>
              <p className="mt-0.5 text-[12px] text-[var(--text-secondary)]">
                {preference.description}
              </p>
              <div className="mt-3 flex flex-wrap gap-4">
                <label className="flex items-center gap-2 text-[12px]">
                  <input
                    type="checkbox"
                    checked={preference.in_app}
                    onChange={() => void update(preference, "in_app")}
                    disabled={pending !== null}
                  />
                  <Monitor size={14} />
                  In-app
                  {pending === `${preference.type}:in_app` ? (
                    <Loader2 size={12} className="animate-spin" />
                  ) : null}
                </label>
                <label className="flex items-center gap-2 text-[12px]">
                  <input
                    type="checkbox"
                    checked={preference.email}
                    onChange={() => void update(preference, "email")}
                    disabled={pending !== null}
                  />
                  <Mail size={14} />
                  Email
                  {pending === `${preference.type}:email` ? (
                    <Loader2 size={12} className="animate-spin" />
                  ) : null}
                </label>
              </div>
            </li>
          ))}
          {preferences.length === 0 ? (
            <li className="px-5 py-8 text-center text-[13px] text-[var(--text-secondary)]">
              There are no configurable notifications yet.
            </li>
          ) : null}
        </ul>
      </section>

      <div className="mt-4 space-y-2 text-[12px] text-[var(--text-secondary)]">
        <p>
          Security email (password resets, invitations and new device approvals) is always sent
          and cannot be turned off here.
        </p>
        <p>
          Push notifications arrive when you sign in to the mobile app; this page covers in-app
          and email delivery.
        </p>
      </div>
    </div>
  );
}
