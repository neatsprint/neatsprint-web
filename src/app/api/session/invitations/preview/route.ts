import { NextResponse } from "next/server";

import { gatewayFetch } from "@/lib/session";

export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get("token") ?? "";
  const upstream = await gatewayFetch(
    `/iam/invitations/preview?token=${encodeURIComponent(token)}`,
  );
  const payload = await upstream.json().catch(() => ({}));
  return NextResponse.json(payload, { status: upstream.status });
}
