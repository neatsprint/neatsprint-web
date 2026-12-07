import { NextResponse } from "next/server";

import { gatewayFetch } from "@/lib/session";

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const upstream = await gatewayFetch("/auth/reset-password", {
    method: "POST",
    body: JSON.stringify(body),
  });
  const payload = await upstream.json().catch(() => ({}));
  return NextResponse.json(payload, { status: upstream.status });
}
