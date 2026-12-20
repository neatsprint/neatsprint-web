import { NextResponse } from "next/server";

import { clearSessionCookies } from "@/lib/auth-cookies";
import { isHttpsRequest } from "@/lib/cookie-names";
import { gatewayFetch, getAccessToken } from "@/lib/session";

export async function POST(request: Request) {
  const token = await getAccessToken();
  if (token) {
    await gatewayFetch("/auth/logout", { method: "POST" }, token).catch(() => null);
  }
  const response = NextResponse.json({ ok: true });
  clearSessionCookies(response, {
    https: isHttpsRequest(new URL(request.url), request.headers),
  });
  return response;
}
