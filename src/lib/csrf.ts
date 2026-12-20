const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export function isMutatingMethod(method: string): boolean {
  return MUTATING_METHODS.has(method.toUpperCase());
}

/**
 * CSRF check for cookie-authenticated BFF routes: a state-changing request must carry an
 * `Origin` (or, when absent, a `Referer`) whose host and protocol match the request origin.
 * Forwarded headers are honoured so TLS-terminating proxies work. Missing/opaque (`null`) or
 * cross-site sources are rejected.
 */
export function isSameOriginRequest(input: {
  url: URL | string;
  headers: Headers;
}): boolean {
  const source = input.headers.get("origin") ?? input.headers.get("referer");
  if (!source) return false;

  let sourceUrl: URL;
  try {
    sourceUrl = new URL(source);
  } catch {
    return false;
  }
  if (sourceUrl.protocol !== "http:" && sourceUrl.protocol !== "https:") return false;

  const requestUrl = typeof input.url === "string" ? new URL(input.url) : input.url;
  const forwardedHost = input.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host = forwardedHost || input.headers.get("host") || requestUrl.host;
  const forwardedProto = input.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim()
    .toLowerCase();
  const protocol = forwardedProto || requestUrl.protocol.replace(":", "");
  return sourceUrl.host === host && sourceUrl.protocol === `${protocol}:`;
}
