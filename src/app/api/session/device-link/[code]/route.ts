import { NextResponse } from "next/server";

import { gatewayFetch, getAccessToken } from "@/lib/session";

export async function GET(
  _request: Request,
  context: { params: Promise<{ code: string }> },
) {
  const token = await getAccessToken();
  if (!token) return NextResponse.json({ code: "unauthenticated" }, { status: 401 });
  const { code } = await context.params;
  const upstream = await gatewayFetch(
    `/auth/device-link/codes/${encodeURIComponent(code)}`,
    {},
    token,
  );
  const payload = await upstream.json().catch(() => ({}));
  return NextResponse.json(payload, {
    status: upstream.status,
    headers: { "Cache-Control": "no-store" },
  });
}
