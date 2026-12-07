import { forwardMfaPost } from "@/lib/mfa-proxy";

export async function POST(request: Request) {
  return forwardMfaPost("/iam/me/mfa/recovery-codes", request);
}
