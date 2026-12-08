import { NextResponse } from "next/server";

import { gatewayFetch, getAccessToken } from "@/lib/session";

export async function GET(request: Request) {
  const token = await getAccessToken();
  if (!token) return NextResponse.json({ code: "unauthenticated" }, { status: 401 });
  const url = new URL(request.url);
  const status = url.searchParams.get("status") ?? "OPEN";
  const upstream = await gatewayFetch(
    `/chat/reports?status=${encodeURIComponent(status)}`,
    {},
    token,
  );
  const payload = await upstream.json().catch(() => ({}));
  return NextResponse.json(payload, { status: upstream.status });
}
