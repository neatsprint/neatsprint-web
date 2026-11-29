import { NextResponse } from "next/server";

// RFC 7807 responses used by the gateway's Errors middleware. The gateway
// rewrites upstream failures and rate-limited requests into these pages, so the
// route stays dependency-free and side-effect free.

type Problem = { title: string; code: string; detail: string };

const RATE_LIMITED: Problem = {
  title: "Too many requests",
  code: "rate_limited",
  detail: "The request rate limit for this endpoint was exceeded. Retry after the delay in the Retry-After header.",
};

const DEPENDENCY_UNAVAILABLE: Problem = {
  title: "Service unavailable",
  code: "dependency_unavailable",
  detail: "A required service is unavailable. Please retry shortly.",
};

function lookup(status: number): Problem {
  if (status === 429) {
    return RATE_LIMITED;
  }
  if (status === 502) {
    return { ...DEPENDENCY_UNAVAILABLE, title: "Bad gateway" };
  }
  if (status === 504) {
    return { ...DEPENDENCY_UNAVAILABLE, title: "Gateway timeout" };
  }
  return DEPENDENCY_UNAVAILABLE;
}

function parseStatus(raw: string): number {
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isInteger(parsed)) {
    return 503;
  }
  if (parsed === 429 || (parsed >= 500 && parsed <= 599)) {
    return parsed;
  }
  return 503;
}

async function problem(
  _request: Request,
  context: { params: Promise<{ status: string }> },
): Promise<NextResponse> {
  const { status } = await context.params;
  const code = parseStatus(status);
  const entry = lookup(code);
  const headers: Record<string, string> = {
    "content-type": "application/problem+json",
    "cache-control": "no-store",
  };
  if (code === 429) {
    // The Errors middleware replaces the upstream headers, so the gateway's own
    // Retry-After is restated here. Rate-limit windows are one minute.
    headers["retry-after"] = "60";
  }

  return NextResponse.json(
    {
      type: `https://docs.neatsprint.com/errors/${entry.code}`,
      title: entry.title,
      status: code,
      code: entry.code,
      detail: entry.detail,
    },
    {
      status: code,
      headers,
    },
  );
}

export const GET = problem;
export const POST = problem;
export const PATCH = problem;
export const PUT = problem;
export const DELETE = problem;
