import { NextResponse } from "next/server";

import { gatewayFetch, getAccessToken } from "@/lib/session";

export async function POST(request: Request) {
  const token = await getAccessToken();
  if (!token) {
    return NextResponse.json({ code: "unauthenticated" }, { status: 401 });
  }
  const body = await request.text();
  const upstream = await gatewayFetch("/auth/me/password", { method: "POST", body }, token);
  if (upstream.status === 204) {
    return new NextResponse(null, { status: 204 });
  }
  const payload = await upstream.json().catch(() => ({}));
  return NextResponse.json(payload, { status: upstream.status });
}
