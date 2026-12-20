import { NextResponse } from "next/server";

import { applySessionCookies } from "@/lib/auth-cookies";
import { isHttpsRequest } from "@/lib/cookie-names";
import { gatewayFetch } from "@/lib/session";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { id_token?: string };
  if (!body.id_token) {
    return NextResponse.json({ code: "validation_failed" }, { status: 422 });
  }
  const upstream = await gatewayFetch("/auth/social/google", {
    method: "POST",
    body: JSON.stringify({ id_token: body.id_token }),
  });
  const payload = await upstream.json().catch(() => ({}));
  if (!upstream.ok) return NextResponse.json(payload, { status: upstream.status });

  const response = NextResponse.json({ data: payload.data?.user ?? null });
  return applySessionCookies(
    response,
    {
      access_token: payload.data.access_token,
      refresh_token: payload.data.refresh_token,
    },
    { https: isHttpsRequest(new URL(request.url), request.headers) },
  );
}
