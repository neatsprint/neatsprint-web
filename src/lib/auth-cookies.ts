import type { NextResponse } from "next/server";

import {
  PREFIXED_ACCESS_COOKIE,
  PREFIXED_REFRESH_COOKIE,
  sessionCookieNames,
} from "@/lib/cookie-names";

const ACCESS_MAX_AGE = 60 * 15;
const REFRESH_MAX_AGE = 60 * 60 * 24 * 7;

export function applySessionCookies(
  response: NextResponse,
  tokens: { access_token: string; refresh_token: string },
  options: { https?: boolean } = {},
): NextResponse {
  const secure = process.env.NODE_ENV === "production" || options.https === true;
  const names = sessionCookieNames(options.https === true);
  response.cookies.set(names.access, tokens.access_token, {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: ACCESS_MAX_AGE,
  });
  response.cookies.set(names.refresh, tokens.refresh_token, {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: REFRESH_MAX_AGE,
  });
  return response;
}

export function clearSessionCookies(
  response: NextResponse,
  options: { https?: boolean } = {},
): NextResponse {
  const secure = process.env.NODE_ENV === "production" || options.https === true;
  for (const name of [
    sessionCookieNames(false).access,
    sessionCookieNames(false).refresh,
    PREFIXED_ACCESS_COOKIE,
    PREFIXED_REFRESH_COOKIE,
  ]) {
    response.cookies.set(name, "", {
      httpOnly: true,
      sameSite: "lax",
      secure,
      path: "/",
      maxAge: 0,
    });
  }
  return response;
}
