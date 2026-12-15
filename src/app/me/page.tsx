import Link from "next/link";
import { redirect } from "next/navigation";

import { AppShell } from "@/components/app-shell";
import { ProfileAvatar } from "@/app/me/profile-avatar";
import { ProfileForm } from "@/app/me/profile-form";
import { getProfile } from "@/lib/session";

export const dynamic = "force-dynamic";

function roleLabel(code: string): string {
  return code
    .toLowerCase()
    .split(/[_\s]+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

const LINKS = [
  { href: "/me/security", label: "Security", hint: "Password and two-factor" },
  { href: "/me/notifications", label: "Notifications", hint: "What reaches you, and where" },
  { href: "/me/privacy", label: "Privacy & data", hint: "Export or erase your data" },
] as const;

export default async function ProfilePage() {
  const profile = await getProfile();
  if (!profile) redirect("/login");
  const nameParts = profile.full_name.trim().split(/\s+/);
  const firstName = profile.first_name ?? nameParts[0] ?? "";
  const lastName = profile.last_name ?? nameParts.slice(1).join(" ");

  return (
    <AppShell>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Profile</h1>
        <p className="mt-1 text-[var(--text-secondary)]">
          Your name, sign-in email and the roles you hold in this workspace.
        </p>
      </div>

      <section className="max-w-2xl rounded-[var(--radius-lg)] border bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-e1)]">
        <ProfileAvatar
          name={profile.full_name}
          email={profile.email}
          hasAvatar={Boolean(profile.avatar_url)}
        />

        <ProfileForm firstName={firstName} lastName={lastName} />

        <dl className="mt-5 grid gap-4 text-[13px] sm:grid-cols-2">
          <div>
            <dt className="text-[12px] font-medium text-[var(--text-tertiary)]">Roles</dt>
            <dd className="mt-1 flex flex-wrap gap-1.5">
              {profile.roles.length ? (
                profile.roles.map((role) => (
                  <span
                    key={role}
                    className="rounded-full bg-[var(--bg-subtle)] px-2 py-0.5 text-[12px] text-[var(--text-secondary)]"
                  >
                    {roleLabel(role)}
                  </span>
                ))
              ) : (
                <span className="text-[var(--text-tertiary)]">No roles assigned</span>
              )}
            </dd>
          </div>
          <div>
            <dt className="text-[12px] font-medium text-[var(--text-tertiary)]">Account status</dt>
            <dd className="mt-1">{roleLabel(profile.status)}</dd>
          </div>
        </dl>

        <div className="mt-5 grid gap-2 border-t pt-4 sm:grid-cols-3">
          {LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="rounded-[var(--radius-md)] px-2 py-1.5 hover:bg-[var(--bg-subtle)]"
            >
              <span className="block text-[13px] font-medium text-[var(--primary-600)]">
                {link.label}
              </span>
              <span className="block text-[12px] text-[var(--text-tertiary)]">{link.hint}</span>
            </Link>
          ))}
        </div>
      </section>
    </AppShell>
  );
}
