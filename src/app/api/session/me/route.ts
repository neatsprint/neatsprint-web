import { NextResponse } from "next/server";

import { gatewayFetch, getAccessToken, getProfile } from "@/lib/session";

export async function GET() {
  const profile = await getProfile();
  if (!profile) {
    return NextResponse.json({ code: "unauthenticated" }, { status: 401 });
  }
  return NextResponse.json({ data: profile });
}

export async function PATCH(request: Request) {
  const token = await getAccessToken();
  if (!token) {
    return NextResponse.json({ code: "unauthenticated" }, { status: 401 });
  }
  const body = await request.text();
  const upstream = await gatewayFetch("/auth/me", { method: "PATCH", body }, token);
  const payload = await upstream.json().catch(() => ({}));
  return NextResponse.json(payload, { status: upstream.status });
}
