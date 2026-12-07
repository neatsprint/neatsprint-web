import { forwardMfaPost } from "@/lib/mfa-proxy";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return forwardMfaPost(`/iam/users/${id}/mfa/reset`, request);
}
