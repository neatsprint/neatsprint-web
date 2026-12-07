import Link from "next/link";
import { redirect } from "next/navigation";

import {
  TimesheetClient,
  type SheetSprint,
  type TimesheetEntry,
  type TimesheetUser,
} from "@/app/timesheet/timesheet-client";
import { AppShell } from "@/components/app-shell";
import { InlineAlert } from "@/components/ui/inline-alert";
import { gatewayFetch, getAccessToken, getProfile } from "@/lib/session";
import { addDays, mondayOf, weekDays } from "@/lib/week";

export const dynamic = "force-dynamic";

type Project = { id: string; key: string; name: string };
type BacklogItem = { id: string; key: string; title: string; sprint_id: string | null };
type SprintSummary = { id: string; name: string; state: string };
type SheetItem = {
  id: string;
  key: string;
  title: string;
  sprint_id: string | null;
  project_id: string;
  project_key: string;
  project_name: string;
};
type Team = { id: string; name: string; lead_id: string | null };
type TeamMember = { user_id: string; role_in_team: string };
type IamUser = { id: string; full_name: string; email: string; status: string };

async function userNames(token: string | null): Promise<Map<string, string>> {
  const response = await gatewayFetch("/iam/users", {}, token);
  if (!response.ok) return new Map();
  const payload = (await response.json()) as { data: IamUser[] };
  return new Map(payload.data.map((user) => [user.id, user.full_name]));
}

/**
 * People the viewer may switch between (ADR-025 §8.6). `work:log:view_all` sees the
 * tenant; `work:log:view_team` only the members of teams they belong to.
 */
async function selectablePeople(
  token: string | null,
  currentUserId: string,
  canViewAll: boolean,
  canViewTeam: boolean,
): Promise<TimesheetUser[]> {
  if (!canViewAll && !canViewTeam) return [{ id: currentUserId, name: "Me" }];
  const names = await userNames(token);

  const ids = new Set<string>([currentUserId]);
  if (canViewAll) {
    for (const id of names.keys()) ids.add(id);
  } else {
    const teamsResponse = await gatewayFetch("/teams", {}, token);
    const teams: Team[] = teamsResponse.ok
      ? ((await teamsResponse.json()) as { data: Team[] }).data
      : [];
    const memberships = await Promise.all(
      teams.map(async (team) => {
        const response = await gatewayFetch(`/teams/${team.id}/members`, {}, token);
        if (!response.ok) return [] as TeamMember[];
        return ((await response.json()) as { data: TeamMember[] }).data;
      }),
    );
    for (const members of memberships) {
      if (!members.some((member) => member.user_id === currentUserId)) continue;
      for (const member of members) ids.add(member.user_id);
    }
  }

  return [...ids]
    .map((id) => ({
      id,
      name: id === currentUserId ? "Me" : (names.get(id) ?? "Unknown user"),
    }))
    .sort((a, b) => {
      if (a.id === currentUserId) return -1;
      if (b.id === currentUserId) return 1;
      return a.name.localeCompare(b.name);
    });
}

export default async function TimesheetPage({
  searchParams,
}: {
  searchParams: Promise<{ week?: string; user?: string }>;
}) {
  const profile = await getProfile();
  if (!profile) redirect("/login");
  const token = await getAccessToken();
  const { week, user } = await searchParams;
  const parsed = week && /^\d{4}-\d{2}-\d{2}$/.test(week) ? new Date(`${week}T00:00:00Z`) : null;
  const start = mondayOf(parsed ?? new Date());
  const end = addDays(start, 6);
  const from = start.toISOString().slice(0, 10);
  const to = end.toISOString().slice(0, 10);

  const canViewAll = profile.permissions.includes("work:log:view_all");
  const canViewTeam = profile.permissions.includes("work:log:view_team");
  const canReviewIdle = profile.permissions.includes("work:idle:review");
  const canSelectUser = canViewAll || canViewTeam;

  const people = await selectablePeople(token, profile.id, canViewAll, canViewTeam);
  const selectedUserId =
    user && people.some((person) => person.id === user) ? user : profile.id;
  const viewingSelf = selectedUserId === profile.id;

  const [sheetResponse, projectsResponse, policyResponse] = await Promise.all([
    gatewayFetch(
      `/work/timesheet?from=${from}&to=${to}&user=${selectedUserId}`,
      {},
      token,
    ),
    gatewayFetch("/tasks/projects", {}, token),
    gatewayFetch("/work/policy", {}, token),
  ]);
  if (sheetResponse.status === 401) redirect("/login");

  const sheet = sheetResponse.ok
    ? ((await sheetResponse.json()) as {
        data: {
          entries: TimesheetEntry[];
          total_seconds: number;
          total_effective_seconds: number;
        };
      }).data
    : null;
  const entries: TimesheetEntry[] = sheet?.entries ?? [];
  const projects: Project[] = projectsResponse.ok
    ? ((await projectsResponse.json()) as { data: Project[] }).data
    : [];
  const allowWithoutSprint = policyResponse.ok
    ? ((await policyResponse.json()) as { data: { allow_time_without_sprint: boolean } }).data
        .allow_time_without_sprint
    : true;
  const backlogs = await Promise.all(
    projects.map(async (project) => {
      const response = await gatewayFetch(`/tasks/projects/${project.id}/backlog`, {}, token);
      if (!response.ok) return [] as SheetItem[];
      const payload = (await response.json()) as { data: BacklogItem[] };
      return payload.data.map((item) => ({
        ...item,
        project_id: project.id,
        project_key: project.key,
        project_name: project.name,
      }));
    }),
  );
  const items = backlogs.flat().sort((a, b) => a.key.localeCompare(b.key));
  const sprintLists = await Promise.all(
    projects.map(async (project) => {
      const response = await gatewayFetch(`/tasks/sprints?project_id=${project.id}`, {}, token);
      if (!response.ok) return [] as SheetSprint[];
      const payload = (await response.json()) as { data: SprintSummary[] };
      return payload.data
        .filter((sprint) => sprint.state !== "COMPLETED")
        .map((sprint) => ({
          id: sprint.id,
          name: sprint.name,
          state: sprint.state,
          project_key: project.key,
        }));
    }),
  );
  const sprints = sprintLists
    .flat()
    .sort((a, b) => Number(b.state === "ACTIVE") - Number(a.state === "ACTIVE"));
  const selectedName = people.find((person) => person.id === selectedUserId)?.name ?? "Me";

  return (
    <AppShell>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[13px] text-[var(--text-secondary)]">
            <Link href="/" className="hover:text-[var(--text-primary)]">
              Dashboard
            </Link>{" "}
            / My work
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">Timesheet</h1>
          <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
            {viewingSelf
              ? "Your tracked and manual time, Monday to Sunday."
              : `Time tracked by ${selectedName}, Monday to Sunday.`}
          </p>
        </div>
      </div>

      {!sheetResponse.ok ? (
        <InlineAlert>Timesheets could not be loaded. Try refreshing the page.</InlineAlert>
      ) : null}

      <TimesheetClient
        weekStart={from}
        days={weekDays(start).map((day) => day.toISOString().slice(0, 10))}
        entries={entries}
        items={items}
        sprints={sprints}
        allowWithoutSprint={allowWithoutSprint}
        currentUserId={profile.id}
        canSelectUser={canSelectUser}
        canReviewIdle={canReviewIdle}
        users={people}
        selectedUserId={selectedUserId}
        canWrite={viewingSelf && profile.permissions.includes("work:log:write")}
        canExport={viewingSelf && profile.permissions.includes("report:export")}
      />
    </AppShell>
  );
}
