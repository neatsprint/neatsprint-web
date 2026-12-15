import { NextResponse } from "next/server";

import { gatewayFetch, getAccessToken, getProfile } from "@/lib/session";

export async function GET() {
  const token = await getAccessToken();
  if (!token) return NextResponse.json({ code: "unauthenticated" }, { status: 401 });
  const profile = await getProfile();
  if (!profile) return NextResponse.json({ code: "unauthenticated" }, { status: 401 });

  const upstream = await gatewayFetch(`/iam/users/${profile.id}/avatar`, {}, token);
  if (!upstream.ok) {
    return new NextResponse(null, { status: upstream.status });
  }
  const body = await upstream.arrayBuffer();
  return new NextResponse(body, {
    status: 200,
    headers: {
      "Content-Type": upstream.headers.get("content-type") ?? "image/png",
      // The bytes change only after an upload; no-store keeps a fresh photo visible at once.
      "Cache-Control": "private, no-store",
    },
  });
}
