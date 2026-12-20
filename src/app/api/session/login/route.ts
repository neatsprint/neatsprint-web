import { NextResponse } from "next/server";

import { applySessionCookies } from "@/lib/auth-cookies";
import { isHttpsRequest } from "@/lib/cookie-names";
import { gatewayFetch } from "@/lib/session";

type LoginBody = { email?: string; password?: string };

type LoginData = {
  access_token?: string;
  refresh_token?: string;
  user?: unknown;
  mfa_required?: boolean;
  mfa_token?: string;
  expires_in?: number;
};

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as LoginBody;
  if (!body.email || !body.password) {
    return NextResponse.json({ code: "validation_failed" }, { status: 422 });
  }

  const upstream = await gatewayFetch("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: body.email, password: body.password }),
  });
  const payload = await upstream.json().catch(() => ({}));

  if (!upstream.ok) {
    return NextResponse.json(payload, { status: upstream.status });
  }

  const data = (payload.data ?? {}) as LoginData;
  if (data.mfa_required) {
    return NextResponse.json(
      {
        data: {
          mfa_required: true,
          mfa_token: data.mfa_token,
          expires_in: data.expires_in,
        },
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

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
