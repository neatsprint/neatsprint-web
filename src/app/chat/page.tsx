import { redirect } from "next/navigation";

import { ChatClient, type ChatChannel } from "@/app/chat/chat-client";
import { AppShell } from "@/components/app-shell";
import { gatewayFetch, getAccessToken, getProfile } from "@/lib/session";

export const dynamic = "force-dynamic";

type User = { id: string; full_name: string };
type Team = { id: string; name: string };

export default async function ChatPage() {
  const profile = await getProfile();
  if (!profile) redirect("/login");
  const token = await getAccessToken();
  const canManage = profile.permissions.includes("chat:channel:manage");
  const canSend = profile.permissions.includes("chat:message:send");
  const canModerate = profile.permissions.includes("chat:message:moderate");

  const [channelsResponse, usersResponse, teamsResponse] = await Promise.all([
    gatewayFetch("/chat/channels", {}, token),
    gatewayFetch("/iam/users?per_page=100", {}, token),
    canManage ? gatewayFetch("/teams", {}, token) : Promise.resolve(null),
  ]);
  if (channelsResponse.status === 401) redirect("/login");

  const channels: ChatChannel[] = channelsResponse.ok
    ? ((await channelsResponse.json()) as { data: ChatChannel[] }).data
    : [];
  const users: User[] = usersResponse?.ok
    ? ((await usersResponse.json()) as { data: User[] }).data
    : [];
  const teams: Team[] = teamsResponse?.ok
    ? ((await teamsResponse.json()) as { data: Team[] }).data
    : [];

  return (
    <AppShell>
      <header className="mb-4">
        <h1 className="text-2xl font-semibold tracking-tight">Chat</h1>
        <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
          Team channels with live messages, typing and presence.
        </p>
      </header>
      <ChatClient
        initialChannels={channels}
        users={users}
        teams={teams}
        canManage={canManage}
        canSend={canSend}
        canModerate={canModerate}
        currentUserId={profile.id}
      />
    </AppShell>
  );
}
