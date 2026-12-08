import { NextResponse } from "next/server";

import { gatewayFetch, getAccessToken } from "@/lib/session";

const CLIENTS = ["WEB", "DESKTOP", "MOBILE"] as const;

export async function POST(request: Request) {
  const token = await getAccessToken();
  if (!token) return NextResponse.json({ code: "unauthenticated" }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as { client?: unknown };
  const client = CLIENTS.find((value) => value === body.client) ?? "WEB";
  const upstream = await gatewayFetch(
    "/chat/tickets",
    { method: "POST", body: JSON.stringify({ client }) },
    token,
  );
  const payload = await upstream.json().catch(() => ({}));
  return NextResponse.json(payload, { status: upstream.status });
}
