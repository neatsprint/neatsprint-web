import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { clearSessionCookies } from "@/lib/auth-cookies";
import { isHttpsRequest, sessionCookieNames } from "@/lib/cookie-names";
import { isMutatingMethod, isSameOriginRequest } from "@/lib/csrf";

type TokenPair = { access_token: string; refresh_token: string };

type RefreshOutcome =
  | { kind: "ok"; tokens: TokenPair }
  | { kind: "invalid" }
  | { kind: "unavailable" };

/** Pages that never need a session; everything else is authenticated. */
const PUBLIC_PAGES = [
  /^\/login(?:\/|$)/,
  /^\/forgot-password(?:\/|$)/,
  /^\/reset-password(?:\/|$)/,
  /^\/accept-invitation(?:\/|$)/,
  /^\/legal(?:\/|$)/,
  /^\/design(?:\/|$)/,
];

/**
 * Refresh tokens are single-use and reuse revokes the whole session family, so two
 * parallel requests must never rotate the same token twice. In-flight refreshes are
 * shared, and the outcome is kept briefly so a request that raced the response still
 * receives the same rotated pair instead of replaying the old token against IAM.
 */
const REFRESH_GRACE_MS = 30_000;
const inflight = new Map<string, Promise<RefreshOutcome>>();
const recent = new Map<string, { at: number; outcome: RefreshOutcome }>();

function apiBase(): string {
  return (
    process.env.API_INTERNAL_URL ??
    process.env.NEXT_PUBLIC_API_BASE_URL ??
    "http://localhost:8000/api/v1"
  );
}

function accessTokenExpiring(token: string | undefined): boolean {
  if (!token) return true;
  try {
    const part = token.split(".")[1] ?? "";
    const base64 = part.replace(/-/g, "+").replace(/_/g, "/");
    const payload = JSON.parse(atob(base64)) as { exp?: number };
    if (!payload.exp) return true;
    return payload.exp * 1000 - Date.now() < 60_000;
  } catch {
    return true;
  }
}

/** Preserve the requested path so sign-in can return the user to it. */
function loginUrl(request: NextRequest): URL {
  const url = new URL("/login", request.url);
  const next = request.nextUrl.pathname + request.nextUrl.search;
  if (next && next !== "/") url.searchParams.set("next", next);
  return url;
}

function setSessionCookies(
  response: NextResponse,
  tokens: TokenPair,
  https: boolean,
): void {
  const secure = process.env.NODE_ENV === "production" || https;
  const names = sessionCookieNames(https);
  response.cookies.set(names.access, tokens.access_token, {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: 60 * 15,
  });
  response.cookies.set(names.refresh, tokens.refresh_token, {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

/** Replace the two session cookies on the downstream request, keeping any others. */
function withRefreshedCookies(
  request: NextRequest,
  tokens: TokenPair,
  https: boolean,
): Headers {
  const headers = new Headers(request.headers);
  const jar = new Map<string, string>();
  for (const cookie of request.cookies.getAll()) jar.set(cookie.name, cookie.value);
  const names = sessionCookieNames(https);
  const plain = sessionCookieNames(false);
  jar.delete(plain.access);
  jar.delete(plain.refresh);
  jar.set(names.access, tokens.access_token);
  jar.set(names.refresh, tokens.refresh_token);
  headers.set(
    "cookie",
    [...jar].map(([name, value]) => `${name}=${value}`).join("; "),
  );
  return headers;
}

async function requestRefresh(refresh: string): Promise<RefreshOutcome> {
  try {
    const response = await fetch(`${apiBase()}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: refresh }),
    });
    if (response.status === 401 || response.status === 403) return { kind: "invalid" };
    if (!response.ok) return { kind: "unavailable" };
    const body = (await response.json()) as {
      data?: { access_token?: string; refresh_token?: string };
    };
    const access = body.data?.access_token;
    const rotated = body.data?.refresh_token;
    if (!access || !rotated) return { kind: "unavailable" };
    return { kind: "ok", tokens: { access_token: access, refresh_token: rotated } };
  } catch {
    return { kind: "unavailable" };
  }
}

function prune(): void {
  const now = Date.now();
  for (const [token, entry] of recent) {
    if (now - entry.at >= REFRESH_GRACE_MS) recent.delete(token);
  }
  if (recent.size > 100) {
    for (const token of [...recent.keys()].slice(0, recent.size - 100)) recent.delete(token);
  }
}

function refreshTokens(refresh: string): Promise<RefreshOutcome> {
  const cached = recent.get(refresh);
  if (cached && Date.now() - cached.at < REFRESH_GRACE_MS) {
    return Promise.resolve(cached.outcome);
  }
  if (cached) recent.delete(refresh);

  const running = inflight.get(refresh);
  if (running) return running;

  const task = requestRefresh(refresh)
    .then((outcome) => {
      recent.set(refresh, { at: Date.now(), outcome });
      prune();
      return outcome;
    })
    .finally(() => inflight.delete(refresh));
  inflight.set(refresh, task);
  return task;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isApi = pathname.startsWith("/api/");

  // Cookie-authenticated BFF mutations must come from the same origin (Origin/Referer).
  if (
    isApi &&
    pathname.startsWith("/api/session/") &&
    isMutatingMethod(request.method) &&
    !isSameOriginRequest({ url: request.nextUrl, headers: request.headers })
  ) {
    return NextResponse.json(
      { code: "csrf_failed", detail: "Cross-site request blocked." },
      { status: 403 },
    );
  }

  if (!isApi && PUBLIC_PAGES.some((pattern) => pattern.test(pathname))) {
    return NextResponse.next();
  }

  const https = isHttpsRequest(request.nextUrl, request.headers);
  const names = sessionCookieNames(https);
  const plain = sessionCookieNames(false);
  const access =
    request.cookies.get(names.access)?.value ?? request.cookies.get(plain.access)?.value;
  const refresh =
    request.cookies.get(names.refresh)?.value ?? request.cookies.get(plain.refresh)?.value;

  if (!refresh) {
    return isApi ? NextResponse.next() : NextResponse.redirect(loginUrl(request));
  }
  if (!accessTokenExpiring(access)) {
    return NextResponse.next();
  }

  const outcome = await refreshTokens(refresh);

  if (outcome.kind === "ok") {
    const response = NextResponse.next({
      request: { headers: withRefreshedCookies(request, outcome.tokens, https) },
    });
    setSessionCookies(response, outcome.tokens, https);
    return response;
  }

  if (outcome.kind === "unavailable") {
    // A transient IAM or network failure must not end a session that is still valid.
    return isApi ? NextResponse.next() : NextResponse.redirect(loginUrl(request));
  }

  const response = isApi
    ? NextResponse.json({ code: "unauthenticated" }, { status: 401 })
    : NextResponse.redirect(loginUrl(request));
  clearSessionCookies(response, { https });
  return response;
}

export const config = {
  // Every route except built assets: the old matcher only refreshed /admin and /device,
  // so a normal page dropped the session as soon as the 15-minute access cookie expired.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.png|apple-icon.png|brand/).*)"],
};
