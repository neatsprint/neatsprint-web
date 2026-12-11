import { NextResponse } from "next/server";

import { gatewayFetch, getAccessToken } from "@/lib/session";

/** Project list for the assistant's draft picker (P3-T05/T07). */
export async function GET() {
  const token = await getAccessToken();
  if (!token) return NextResponse.json({ code: "unauthenticated" }, { status: 401 });
  const upstream = await gatewayFetch("/tasks/projects", {}, token);
  const payload = await upstream.json().catch(() => ({}));
  return NextResponse.json(payload, { status: upstream.status });
}
