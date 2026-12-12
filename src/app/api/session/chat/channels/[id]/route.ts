import { NextResponse } from "next/server";

import { gatewayFetch, getAccessToken } from "@/lib/session";

/** Delete a chat channel (`chat:channel:manage` is enforced by the service). */
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const token = await getAccessToken();
  if (!token) return NextResponse.json({ code: "unauthenticated" }, { status: 401 });
  const { id } = await params;
  const upstream = await gatewayFetch(`/chat/channels/${id}`, { method: "DELETE" }, token);
  if (upstream.status === 204) {
    return new NextResponse(null, { status: 204 });
  }
  const payload = await upstream.json().catch(() => ({}));
  return NextResponse.json(payload, { status: upstream.status });
}
