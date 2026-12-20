export const ACCESS_COOKIE = "ns_access";
export const REFRESH_COOKIE = "ns_refresh";
export const PREFIXED_ACCESS_COOKIE = "__Host-ns_access";
export const PREFIXED_REFRESH_COOKIE = "__Host-ns_refresh";

export type SessionCookieNames = {
  access: string;
  refresh: string;
};

/**
 * In production behind HTTPS the browser requires `__Host-` cookies (Secure, Path=/, no Domain).
 * Plain local HTTP development keeps the unprefixed names so the local stack works unchanged.
 */
export function sessionCookieNames(useHostPrefix: boolean): SessionCookieNames {
  return useHostPrefix
    ? { access: PREFIXED_ACCESS_COOKIE, refresh: PREFIXED_REFRESH_COOKIE }
    : { access: ACCESS_COOKIE, refresh: REFRESH_COOKIE };
}

/** True when the request arrived over HTTPS directly or via a TLS-terminating proxy. */
export function isHttpsRequest(url: URL, headers: Headers): boolean {
  const forwarded = headers.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
  if (forwarded) return forwarded === "https";
  return url.protocol === "https:";
}
