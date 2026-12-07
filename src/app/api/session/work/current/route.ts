import { NextResponse } from "next/server";

import { gatewayFetch, getAccessToken } from "@/lib/session";

type CurrentSession = {
  item_id?: string | null;
  state?: string;
  elapsed_seconds?: number;
};

type ItemSummary = { key?: string; title?: string; project_id?: string };

/**
 * The timer pill needs the task key next to the clock. The worklog session only carries
 * `item_id`, so enrich it here instead of teaching the worklog about task details.
 */
export async function GET() {
  const token = await getAccessToken();
  if (!token) return NextResponse.json({ code: "unauthenticated" }, { status: 401 });
  const upstream = await gatewayFetch("/work/current", {}, token);
  const payload = await upstream.json().catch(() => ({}));
  if (!upstream.ok) return NextResponse.json(payload, { status: upstream.status });

  const session = (payload as { data?: CurrentSession | null }).data;
  if (!session) return NextResponse.json(payload);

  let item: ItemSummary | null = null;
  if (session.item_id) {
    const itemResponse = await gatewayFetch(
      `/tasks/backlog/${session.item_id}`,
      {},
      token,
    ).catch(() => null);
    if (itemResponse?.ok) {
      const itemPayload = (await itemResponse.json().catch(() => ({}))) as {
        data?: ItemSummary;
      };
      item = itemPayload.data ?? null;
    }
  }

  return NextResponse.json({
    ...payload,
    data: {
      ...session,
      item_key: item?.key ?? null,
      item_title: item?.title ?? null,
      item_project_id: item?.project_id ?? null,
    },
  });
}
