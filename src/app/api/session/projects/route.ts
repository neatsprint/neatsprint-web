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

export async function POST(request: Request) {
  const token = await getAccessToken();
  if (!token) return NextResponse.json({ code: "unauthenticated" }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as {
    name?: string;
    key?: string;
    description?: string | null;
    start_date?: string | null;
    end_date?: string | null;
  };
  if (!body.name || !body.key) {
    return NextResponse.json({ code: "validation_failed" }, { status: 422 });
  }
  const upstream = await gatewayFetch(
    "/tasks/projects",
    {
      method: "POST",
      body: JSON.stringify({
        name: body.name,
        key: body.key.toUpperCase(),
        description: body.description ?? null,
        start_date: body.start_date ?? null,
        end_date: body.end_date ?? null,
      }),
    },
    token,
  );
  const payload = await upstream.json().catch(() => ({}));
  return NextResponse.json(payload, { status: upstream.status });
}
