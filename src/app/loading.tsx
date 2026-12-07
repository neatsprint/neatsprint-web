import { AppShell } from "@/components/app-shell";
import { PageSkeleton } from "@/components/ui/page-skeleton";

/**
 * Route-level Suspense fallback (UI_UX_DESIGN §11, IMP-UX-06): every server route
 * paints the shell plus a skeleton instead of a blank page while the gateway
 * round-trips finish.
 */
export default function Loading() {
  return (
    <AppShell>
      <PageSkeleton rows={3} />
    </AppShell>
  );
}
