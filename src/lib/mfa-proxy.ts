import { NextResponse } from "next/server";

import { gatewayFetch, getAccessToken } from "@/lib/session";

/** Proxy an authenticated MFA POST to the gateway (used by the BFF route handlers). */
export async function forwardMfaPost(path: string, request: Request) {
  const token = await getAccessToken();
  if (!token) return NextResponse.json({ code: "unauthenticated" }, { status: 401 });
  const body = await request.json().catch(() => ({}));
  const upstream = await gatewayFetch(
    path,
    { method: "POST", body: JSON.stringify(body) },
    token,
  );
  if (upstream.status === 204) {
    return new NextResponse(null, { status: 204 });
  }
  const payload = await upstream.json().catch(() => ({}));
  return NextResponse.json(payload, { status: upstream.status });
}
