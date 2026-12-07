import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Circle,
  Clock3,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import Link from "next/link";

import { AppShell } from "@/components/app-shell";
import { AssignedItems } from "@/components/assigned-items";
import { Button } from "@/components/ui/button";
import { formatDate, parseDay } from "@/lib/dates";
import { gatewayFetch, getAccessToken, getProfile } from "@/lib/session";
import { formatDuration } from "@/lib/utils";

export const dynamic = "force-dynamic";

type Project = { id: string; key: string; name: string };
type Item = {
  id: string;
  key: string;
  title: string;
  status: string;
  assignee_id: string | null;
  estimate_points: number | null;
  sprint_id: string | null;
  project_id: string;
};
type Sprint = {
  id: string;
  project_id: string;
  name: string;
  state: string;
  goal: string | null;
  start_date: string | null;
  end_date: string | null;
  items: Item[];
};
type MyDay = {
  projects: Project[];
  sprints: Sprint[];
  assigned_items: Item[];
  completed_today: number;
};
type Today = {
  current: { state: string; elapsed_seconds: number } | null;
  total_seconds: number;
  idle_seconds: number;
};

export default async function DashboardPage() {
  const profile = await getProfile();
  const token = await getAccessToken();
  if (!profile || !token) {
    return (
      <AppShell>
        <p className="text-[13px] text-[var(--text-secondary)]">
          <Link href="/login" className="text-[var(--primary-600)]">
            Sign in
          </Link>{" "}
          to see your workspace.
        </p>
      </AppShell>
    );
  }

  const todayISO = new Date().toISOString().slice(0, 10);
  const canReports = profile.permissions.includes("report:productivity:view");

  // Three gateway calls: task aggregate, worklog totals, monitoring captures (UX-W-08).
  const [dayResponse, todayResponse, shotsResponse] = await Promise.all([
    gatewayFetch("/tasks/my-day", {}, token),
    gatewayFetch("/work/today", {}, token),
    gatewayFetch(`/monitor/screenshots/mine?from=${todayISO}&to=${todayISO}`, {}, token),
  ]);

  const myDay: MyDay = dayResponse.ok
    ? ((await dayResponse.json()) as { data: MyDay }).data
    : { projects: [], sprints: [], assigned_items: [], completed_today: 0 };
  const today: Today = todayResponse.ok
    ? ((await todayResponse.json()) as { data: Today }).data
    : { current: null, total_seconds: 0, idle_seconds: 0 };
  const shots = shotsResponse.ok
    ? ((await shotsResponse.json()) as { data: Array<{ state: string }> }).data
    : [];

  const { projects, sprints, assigned_items: assigned, completed_today: completedToday } = myDay;
  const current = today.current;
  const activeSprint = sprints[0] ?? null;
  const sprintItems = activeSprint?.items ?? [];
  const sprintDone = sprintItems.filter((item) => item.status === "DONE").length;
  const sprintTotal = sprintItems.length;
  const sprintPoints = sprintItems.reduce((sum, item) => sum + (item.estimate_points ?? 0), 0);
  const donePoints = sprintItems
    .filter((item) => item.status === "DONE")
    .reduce((sum, item) => sum + (item.estimate_points ?? 0), 0);

  const captures = shots.filter((shot) => shot.state !== "DELETED").length;
  const deletions = shots.filter((shot) => shot.state === "DELETED").length;

  const checklist = [
    { label: "Create your first project", done: projects.length > 0, href: "/projects" },
    {
      label: "Plan your first sprint",
      done: sprints.length > 0,
      href: projects[0] ? `/projects/${projects[0].id}/planning` : "/projects",
    },
  ];

  return (
    <AppShell>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[13px] text-[var(--text-secondary)]">Your workspace</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">
            Good to see you, {profile.full_name.split(" ")[0]}
          </h1>
          <p className="mt-1 max-w-2xl text-[var(--text-secondary)]">
            My day, sprint pulse and your privacy at a glance.
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/timesheet">
            <Button variant="secondary">
              <Clock3 size={16} />
              Log time
            </Button>
          </Link>
          {canReports ? (
            <Link href="/reports">
              <Button>
                <BarChart3 size={16} />
                Reports
                <ArrowRight size={16} />
              </Button>
            </Link>
          ) : null}
        </div>
      </div>

      {checklist.some((item) => !item.done) ? (
        <section className="mb-4 rounded-[var(--radius-lg)] border bg-[var(--bg-surface)] p-4 shadow-[var(--shadow-e1)]">
          <h2 className="flex items-center gap-2 text-[13px] font-semibold">
            <Sparkles size={16} className="text-[var(--primary-600)]" />
            Finish setup
          </h2>
          <ul className="mt-2 flex flex-wrap gap-4">
            {checklist.map((item) => (
              <li key={item.label} className="flex items-center gap-2 text-[13px]">
                {item.done ? (
                  <CheckCircle2 size={15} className="text-[var(--success-600)]" />
                ) : (
                  <Circle size={15} className="text-[var(--text-tertiary)]" />
                )}
                <Link href={item.href} className="hover:underline">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[12px] text-[var(--text-tertiary)]">
            <Link
              href="/device"
              className="font-medium text-[var(--primary-600)] hover:underline"
            >
              Install the desktop agent
            </Link>{" "}
            — then approve its sign-in here.
          </p>
        </section>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="rounded-[var(--radius-lg)] border bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-e1)]">
          <h2 className="text-base font-semibold">My day</h2>
          <div className="mt-3 rounded-[var(--radius-md)] border border-dashed p-4">
            {current ? (
              <>
                <p className="text-sm font-medium">
                  {current.state === "PAUSED" ? "Timer paused" : "Timer running"}
                </p>
                <p className="mt-1 text-xl font-semibold tabular">
                  {formatDuration(current.elapsed_seconds)}
                </p>
              </>
            ) : (
              <>
                <p className="text-sm font-medium">No timer running</p>
                <p className="mt-1 text-xs text-[var(--text-tertiary)]">
                  Start tracking from the desktop agent or log time manually.
                </p>
              </>
            )}
          </div>
          <p className="mt-3 text-xs text-[var(--text-tertiary)]">
            {formatDuration(today.total_seconds)} tracked today
            {today.idle_seconds > 0
              ? ` · ${formatDuration(today.idle_seconds)} idle`
              : ""}{" "}
            · {assigned.length} {assigned.length === 1 ? "assigned item" : "assigned items"}
          </p>
          <AssignedItems items={assigned} />
        </section>

        <section className="rounded-[var(--radius-lg)] border bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-e1)]">
          <h2 className="text-base font-semibold">Sprint pulse</h2>
          {activeSprint ? (
            <>
              <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
                <Link
                  href={`/projects/${activeSprint.project_id}/planning?sprint=${activeSprint.id}`}
                  className="hover:underline"
                >
                  {activeSprint.name}
                </Link>{" "}
                · {sprintDone}/{sprintTotal} items done
                {activeSprint.start_date && activeSprint.end_date
                  ? ` · ${formatDate(parseDay(activeSprint.start_date))} – ${formatDate(
                      parseDay(activeSprint.end_date),
                    )}`
                  : ""}
              </p>
              {activeSprint.goal ? (
                <p className="mt-1 text-[12px] text-[var(--text-tertiary)]">
                  Goal: {activeSprint.goal}
                </p>
              ) : null}
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                <div
                  className="h-full bg-[var(--primary-600)]"
                  style={{
                    width: `${sprintPoints ? Math.round((donePoints / sprintPoints) * 100) : 0}%`,
                  }}
                />
              </div>
              <p className="mt-2 text-[12px] text-[var(--text-tertiary)]">
                {donePoints} of {sprintPoints} points completed
              </p>
            </>
          ) : (
            <div className="mt-3 rounded-[var(--radius-md)] border border-dashed p-4">
              <p className="text-sm font-medium">No active sprint</p>
              <p className="mt-1 text-xs text-[var(--text-tertiary)]">
                Plan a sprint from a project to see progress here.
              </p>
            </div>
          )}
          {canReports ? (
            <p className="mt-3 text-[12px] text-[var(--text-tertiary)]">
              {completedToday} items completed today
            </p>
          ) : null}
        </section>

        <section className="rounded-[var(--radius-lg)] border bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-e1)]">
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <ShieldCheck size={18} className="text-[var(--success-600)]" />
            Privacy
          </h2>
          <p className="mt-2 text-[13px] text-[var(--text-secondary)]">
            {captures} captures today · {deletions} deleted by you
          </p>
          <p className="mt-1 text-[12px] text-[var(--text-tertiary)]">
            Screenshots pause when your timer stops. Review and delete them within the privacy
            window.
          </p>
          <Link
            href="/me/screenshots"
            className="mt-3 inline-flex text-[13px] font-medium text-[var(--primary-600)]"
          >
            Review my screenshots
          </Link>
        </section>
      </div>

      {canReports ? (
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {([
            ["/reports/time", "Time report", "Hours by day, project and person"],
            ["/reports/velocity", "Velocity & burndown", "Sprint delivery trend"],
            ["/reports/monitoring", "Monitoring summary", "Captures, deletions and activity"],
          ] as const).map(([href, title, description]) => (
            <Link
              key={href}
              href={href}
              className="rounded-[var(--radius-lg)] border bg-[var(--bg-surface)] p-4 shadow-[var(--shadow-e1)] transition-colors hover:bg-[var(--bg-subtle)]"
            >
              <p className="text-[13px] font-semibold">{title}</p>
              <p className="mt-1 text-[12px] text-[var(--text-secondary)]">{description}</p>
            </Link>
          ))}
        </div>
      ) : null}
    </AppShell>
  );
}
