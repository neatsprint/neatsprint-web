import { NextResponse } from "next/server";

import { gatewayFetch, getAccessToken } from "@/lib/session";

const DECISIONS = new Set(["APPROVE", "DENY"]);

function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  const host = request.headers.get("host");
  if (!host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite && fetchSite !== "same-origin") {
    return NextResponse.json({ code: "cross_origin" }, { status: 403 });
  }
  if (!sameOrigin(request)) {
    return NextResponse.json({ code: "cross_origin" }, { status: 403 });
  }

  const token = await getAccessToken();
  if (!token) return NextResponse.json({ code: "unauthenticated" }, { status: 401 });

  const body = (await request.json().catch(() => null)) as {
    user_code?: string;
    decision?: string;
  } | null;
  if (!body?.user_code || !body.decision || !DECISIONS.has(body.decision)) {
    return NextResponse.json({ code: "validation_failed" }, { status: 422 });
  }

  const upstream = await gatewayFetch(
    "/auth/device-link/approve",
    {
      method: "POST",
      body: JSON.stringify({ user_code: body.user_code, decision: body.decision }),
    },
    token,
  );
  const payload = await upstream.json().catch(() => ({}));
  return NextResponse.json(payload, { status: upstream.status });
}
