/**
 * Validate a `next` redirect target: same-origin relative paths only.
 * Anything absolute, protocol-relative, or containing a parent segment falls back.
 */
const ALLOWED = /^\/(?!\/)[A-Za-z0-9/_?=&%.,+-]*$/;

export function safeNextPath(raw: string | null | undefined, fallback = "/"): string {
  if (!raw) return fallback;
  let candidate = raw.trim();
  try {
    candidate = decodeURIComponent(candidate);
  } catch {
    return fallback;
  }
  if (candidate.includes("\\") || candidate.startsWith("//")) return fallback;
  if (!ALLOWED.test(candidate)) return fallback;
  if (candidate.split("/").some((segment) => segment === ".." || segment === ".")) {
    return fallback;
  }
  return candidate;
}
