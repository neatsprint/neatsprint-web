import { NextResponse } from "next/server";

import { gatewayFetch, getAccessToken } from "@/lib/session";

/**
 * BFF proxy for the AI service (`P3-T05`..`T07`).
 *
 * One catch-all route instead of eight: the browser never holds the access token, and an SSE
 * response is passed through as a stream rather than buffered into JSON.
 */
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ path: string[] }> };

async function forward(request: Request, context: Context): Promise<Response> {
  const token = await getAccessToken();
  if (!token) {
    return NextResponse.json({ code: "unauthenticated" }, { status: 401 });
  }
  const { path } = await context.params;
  const body = request.method === "GET" ? undefined : await request.text();
  const upstream = await gatewayFetch(
    `/ai/${path.join("/")}`,
    {
      method: request.method,
      body: body || undefined,
    },
    token,
  );

  const contentType = upstream.headers.get("content-type") ?? "";
  if (contentType.includes("text/event-stream")) {
    return new Response(upstream.body, {
      status: upstream.status,
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        "X-Accel-Buffering": "no",
      },
    });
  }
  const payload = await upstream.json().catch(() => ({}));
  return NextResponse.json(payload, { status: upstream.status });
}

export async function GET(request: Request, context: Context) {
  return forward(request, context);
}

export async function POST(request: Request, context: Context) {
  return forward(request, context);
}
