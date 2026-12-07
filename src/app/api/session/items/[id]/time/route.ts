import { NextResponse } from "next/server";

import { gatewayFetch, getAccessToken } from "@/lib/session";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const token = await getAccessToken();
  if (!token) return NextResponse.json({ code: "unauthenticated" }, { status: 401 });
  const { id } = await context.params;
  const query = new URL(request.url).searchParams;
  const today = new Date();
  const from =
    query.get("from") ??
    new Date(today.getTime() - 29 * 86_400_000).toISOString().slice(0, 10);
  const to = query.get("to") ?? today.toISOString().slice(0, 10);
  const upstream = await gatewayFetch(
    `/work/entries?item_id=${id}&from=${from}&to=${to}`,
    {},
    token,
  );
  const payload = await upstream.json().catch(() => ({}));
  return NextResponse.json(payload, { status: upstream.status });
}
