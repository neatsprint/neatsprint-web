"use client";

import {
  BarChart3,
  Bell,
  Clock3,
  Eye,
  FolderKanban,
  KeyRound,
  LayoutDashboard,
  type LucideIcon,
  LogIn,
  MessageSquare,
  Settings,
  ShieldCheck,
  Sparkles,
  Timer,
  Users,
  Webhook,
} from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import { NeatAiDrawer } from "@/components/neat-ai-drawer";
import { NotificationBell } from "@/components/notification-bell";
import { LegalFooter } from "@/components/legal-footer";
import { GlobalSearch } from "@/components/global-search";
import { ThemeToggle } from "@/components/theme-toggle";
import { ToastProvider } from "@/components/ui/toast";
import { UserMenu } from "@/components/user-menu";
import { cn } from "@/lib/utils";

type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Any one of these permissions reveals the item; omitted means everyone. */
  requires?: string[];
};

const nav: Array<{ section: string; items: NavItem[] }> = [
  {
    section: "Work",
    items: [
      { label: "Dashboard", href: "/", icon: LayoutDashboard },
      {
        label: "Projects",
        href: "/projects",
        icon: FolderKanban,
        requires: ["task:project:view"],
      },
      { label: "Timesheet", href: "/timesheet", icon: Clock3, requires: ["work:log:view_own"] },
      {
        label: "Chat",
        href: "/chat",
        icon: MessageSquare,
        requires: ["chat:channel:view"],
      },
      {
        label: "My screenshots",
        href: "/me/screenshots",
        icon: ShieldCheck,
        requires: ["monitor:data:view_own"],
      },
      {
        label: "Transparency",
        href: "/me/transparency",
        icon: Eye,
        requires: ["report:transparency:view"],
      },
      { label: "Privacy & data", href: "/me/privacy", icon: ShieldCheck },
      { label: "Notifications", href: "/me/notifications", icon: Bell },
      { label: "Security", href: "/me/security", icon: KeyRound },
    ],
  },
  {
    section: "Team",
    items: [
      { label: "Teams", href: "/teams", icon: Users, requires: ["team:team:view"] },
      {
        label: "Monitoring",
        href: "/monitor",
        icon: Eye,
        requires: ["monitor:data:view_team", "monitor:data:view_all"],
      },
    ],
  },
  {
    section: "Insights",
    items: [
      {
        label: "Reports",
        href: "/reports",
        icon: BarChart3,
        requires: ["report:productivity:view", "report:agile:view", "report:monitoring:view"],
      },
    ],
  },
  {
    section: "Admin",
    items: [
      {
        label: "Users",
        href: "/admin/users",
        icon: Users,
        requires: ["core:user:read", "core:user:invite", "core:user:update"],
      },
      { label: "Roles", href: "/admin/roles", icon: ShieldCheck, requires: ["core:role:read"] },
      {
        label: "Integrations",
        href: "/admin/integrations",
        icon: Webhook,
        requires: ["core:apikey:manage", "core:webhook:manage"],
      },
      {
        label: "Settings",
        href: "/admin/settings",
        icon: Settings,
        requires: ["core:tenant:read"],
      },
      { label: "Audit", href: "/admin/audit", icon: ShieldCheck, requires: ["report:audit:view"] },
    ],
  },
];

const mobileNav: Array<{ label: string; href: string; requires?: string[] }> = [
  { label: "Projects", href: "/projects", requires: ["task:project:view"] },
  { label: "Timesheet", href: "/timesheet", requires: ["work:log:view_own"] },
  { label: "Screenshots", href: "/me/screenshots", requires: ["monitor:data:view_own"] },
  {
    label: "Reports",
    href: "/reports",
    requires: ["report:productivity:view", "report:agile:view", "report:monitoring:view"],
  },
  { label: "Teams", href: "/teams", requires: ["team:team:view"] },
  {
    label: "Monitoring",
    href: "/monitor",
    requires: ["monitor:data:view_team", "monitor:data:view_all"],
  },
];

function allowed(
  permissions: ReadonlySet<string>,
  item: { requires?: string[] },
): boolean {
  return !item.requires || item.requires.some((permission) => permissions.has(permission));
}

function NavLink({ item }: { item: NavItem }) {
  const pathname = usePathname();
  const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
  const Icon = item.icon;

  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex items-center gap-3 rounded-[var(--radius-md)] px-3 py-2 transition-colors",
        active
          ? "bg-[var(--primary-100)] font-medium text-[var(--primary-700)]"
          : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]",
      )}
    >
      <Icon size={18} />
      <span>{item.label}</span>
    </Link>
  );
}

type ShellProfile = {
  full_name: string;
  email: string;
  roles: string[];
  permissions: string[];
};

type ShellTimer = {
  elapsed: number;
  key: string | null;
  paused: boolean;
  fetchedAt: number;
};

function formatElapsed(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const h = String(Math.floor(total / 3600)).padStart(2, "0");
  const m = String(Math.floor((total % 3600) / 60)).padStart(2, "0");
  const s = String(total % 60).padStart(2, "0");
  return `${h}:${m}:${s}`;
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [profile, setProfile] = useState<ShellProfile | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [timer, setTimer] = useState<ShellTimer | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [aiOpen, setAiOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const load = () =>
      fetch("/api/session/me")
        .then((response) => (response.ok ? response.json() : null))
        .then((payload: { data: ShellProfile } | null) => {
          if (!cancelled) setProfile(payload?.data ?? null);
        })
        .catch(() => {
          if (!cancelled) setProfile(null);
        })
        .finally(() => {
          if (!cancelled) setLoaded(true);
        });
    void load();
    const onProfileUpdated = () => void load();
    window.addEventListener("ns:profile-updated", onProfileUpdated);
    return () => {
      cancelled = true;
      window.removeEventListener("ns:profile-updated", onProfileUpdated);
    };
  }, []);

  useEffect(() => {
    const load = () =>
      fetch("/api/session/work/current")
        .then((response) => (response.ok ? response.json() : null))
        .then(
          (payload: {
            data: {
              elapsed_seconds?: number;
              item_key?: string | null;
              state?: string;
            } | null;
          } | null,
        ) =>
          setTimer(
            payload?.data
              ? {
                  elapsed: payload.data.elapsed_seconds ?? 0,
                  key: payload.data.item_key ?? null,
                  paused: payload.data.state === "PAUSED",
                  fetchedAt: Date.now(),
                }
              : null,
          ),
        )
        .catch(() => setTimer(null));
    void load();
    const interval = setInterval(load, 30_000);
    return () => clearInterval(interval);
  }, []);

  // Tick between the 30 s server snapshots so the pill reads like a clock.
  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 1_000);
    return () => clearInterval(tick);
  }, []);

  async function signOut() {
    await fetch("/api/session/logout", { method: "POST" }).catch(() => null);
    window.location.assign("/login");
  }

  const elapsed = timer ? timer.elapsed + (now - timer.fetchedAt) / 1000 : 0;
  const permissions = new Set(profile?.permissions ?? []);
  const visibleNav = nav
    .map((group) => ({ ...group, items: group.items.filter((item) => allowed(permissions, item)) }))
    .filter((group) => group.items.length > 0);

  return (
    <ToastProvider>
      <div className="flex min-h-screen">
      <a
        href="#main"
        className="sr-only z-50 rounded bg-[var(--primary-600)] px-3 py-2 text-white focus:not-sr-only focus:absolute focus:left-3 focus:top-3"
      >
        Skip to content
      </a>
      <aside className="hidden w-60 shrink-0 flex-col border-r bg-[var(--bg-surface)] md:flex">
        <div className="flex h-14 items-center gap-2 border-b px-5">
          <Image
            src="/brand/neatsprint-icon.png"
            alt=""
            width={28}
            height={28}
            className="size-7 shrink-0 rounded-[var(--radius-md)]"
          />
          <div className="flex min-w-0 flex-col">
            <span className="whitespace-nowrap text-[25px] font-semibold leading-none tracking-[-0.01em]">
              NeatSprint
            </span>
            {/* The wordmark is 25 px so its rendered width matches this 8 px tagline
                (UI_UX_DESIGN.md 2.1); justify-between keeps both edges aligned exactly. */}
            <span
              aria-label="AI-powered enterprise agile"
              className="mt-1.5 flex w-full justify-between whitespace-nowrap text-[8px] uppercase leading-none text-[var(--text-tertiary)]"
            >
              <span aria-hidden="true">AI-powered</span>
              <span aria-hidden="true">enterprise</span>
              <span aria-hidden="true">agile</span>
            </span>
          </div>
        </div>

        <nav aria-label="Main" className="flex-1 space-y-6 overflow-y-auto p-3">
          {visibleNav.map((group) => (
            <div key={group.section}>
              <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-tertiary)]">
                {group.section}
              </p>
              <div className="space-y-1">
                {group.items.map((item) => (
                  <NavLink key={item.label} item={item} />
                ))}
              </div>
            </div>
          ))}
        </nav>

        <div className="m-3 rounded-[var(--radius-lg)] border bg-[var(--bg-subtle)] p-3">
          <p className="flex items-center gap-2 text-[13px] font-medium">
            <ShieldCheck size={16} className="text-[var(--success-600)]" />
            Privacy is on your side
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Screenshots pause when your timer stops. Review and delete them anytime within the
            window.
          </p>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center gap-3 border-b bg-[var(--bg-surface)] px-4">
          <GlobalSearch />

          {timer ? (
            <Link
              href="/timesheet"
              aria-label={`${timer.paused ? "Timer paused" : "Timer running"}${
                timer.key ? `, task ${timer.key}` : ""
              }, ${formatElapsed(elapsed)}`}
              title={timer.paused ? "Timer paused — open the timesheet" : "Open the timesheet"}
              className="hidden items-center gap-2 rounded-full border px-3 py-1 text-[12px] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] sm:flex"
            >
              <span
                aria-hidden="true"
                className={
                  timer.paused
                    ? "size-2 rounded-full bg-[var(--text-tertiary)]"
                    : "size-2 rounded-full bg-[var(--warning-500)]"
                }
              />
              <span className="tabular">{formatElapsed(elapsed)}</span>
              {timer.key ? <span className="mono">{timer.key}</span> : null}
            </Link>
          ) : (
            <span className="hidden items-center gap-2 rounded-full border px-3 py-1 text-[12px] text-[var(--text-secondary)] sm:flex">
              <Timer size={14} />
              No timer running
            </span>
          )}

          <NotificationBell />

          <ThemeToggle />

          {profile ? (
            <div className="ml-auto flex items-center gap-4">
              <button
                type="button"
                onClick={() => setAiOpen(true)}
                aria-haspopup="dialog"
                aria-expanded={aiOpen}
                className="hidden h-8 items-center gap-1.5 rounded-full border bg-[var(--primary-100)] px-3.5 text-[12px] font-semibold text-[var(--primary-700)] shadow-sm transition-colors hover:bg-[var(--primary-600)] hover:text-white sm:flex"
                // Tailwind v4 treats an arbitrary border-colour as a width, so the accent border is
                // set inline where the token is unambiguous.
                style={{ borderColor: "var(--primary-600)" }}
              >
                <Sparkles size={14} />
                Neat AI
              </button>
              <UserMenu
                name={profile.full_name}
                email={profile.email}
                onSignOut={() => void signOut()}
              />
            </div>
          ) : loaded ? (
            <Link
              href="/login"
              className="ml-auto inline-flex items-center gap-1.5 rounded-[var(--radius-md)] px-2 py-1 text-[13px] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
            >
              <LogIn size={15} />
              Sign in
            </Link>
          ) : null}
        </header>

        <NeatAiDrawer
          open={aiOpen}
          onClose={() => setAiOpen(false)}
          canDraft={profile?.permissions?.includes("task:item:create") ?? false}
        />

        <main id="main" className="mx-auto w-full max-w-[1440px] flex-1 p-4 md:p-6">
          <nav
            aria-label="Mobile"
            className="mb-4 flex gap-1 overflow-x-auto border-b pb-2 text-[12px] md:hidden"
          >
            {mobileNav
              .filter((item) => allowed(permissions, item))
              .map((item) => {
                const active =
                  item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "shrink-0 rounded-[var(--radius-md)] px-2 py-1",
                      active
                        ? "bg-[var(--primary-100)] font-medium text-[var(--primary-700)]"
                        : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]",
                    )}
                  >
                    {item.label}
                  </Link>
                );
              })}
          </nav>
          {children}
          <LegalFooter />
        </main>
      </div>
      </div>
    </ToastProvider>
  );
}
