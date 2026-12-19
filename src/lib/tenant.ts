import "server-only";

import { resolveTimeZone } from "@/lib/dates";
import { gatewayFetch } from "@/lib/session";

/**
 * Tenant display timezone from Core settings. Server components cannot use the browser's
 * timezone, so timestamp rendering and date-range defaults use the workspace setting.
 */
export async function getTenantTimeZone(token: string | null): Promise<string> {
  if (!token) return "UTC";
  try {
    const response = await gatewayFetch("/core/tenants/current/settings", {}, token);
    if (!response.ok) return "UTC";
    const payload = (await response.json()) as { data?: { timezone?: string } };
    return resolveTimeZone(payload.data?.timezone);
  } catch {
    return "UTC";
  }
}
