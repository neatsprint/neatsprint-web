import { NextResponse } from "next/server";

import { applySessionCookies } from "@/lib/auth-cookies";
import { isHttpsRequest } from "@/lib/cookie-names";
import { gatewayFetch } from "@/lib/session";

type MfaBody = {
  mfa_token?: string;
  code?: string;
  recovery_code?: string;
};

type MfaData = {
  access_token?: string;
  refresh_token?: string;
  user?: unknown;
};

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as MfaBody;
  if (!body.mfa_token || (!body.code && !body.recovery_code)) {
    return NextResponse.json({ code: "validation_failed" }, { status: 422 });
  }

  const upstream = await gatewayFetch("/auth/login/mfa", {
    method: "POST",
    body: JSON.stringify({
      mfa_token: body.mfa_token,
      code: body.code,
      recovery_code: body.recovery_code,
    }),
  });
  const payload = await upstream.json().catch(() => ({}));
  if (!upstream.ok) {
    return NextResponse.json(payload, { status: upstream.status });
  }

  const data = (payload.data ?? {}) as MfaData;
  if (!data.access_token || !data.refresh_token) {
    return NextResponse.json({ code: "invalid_response" }, { status: 502 });
  }
  const response = NextResponse.json(
    { data: data.user ?? null },
    { headers: { "Cache-Control": "no-store" } },
  );
  return applySessionCookies(
    response,
    {
      access_token: data.access_token,
      refresh_token: data.refresh_token,
    },
    { https: isHttpsRequest(new URL(request.url), request.headers) },
  );
}
