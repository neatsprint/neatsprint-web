import Link from "next/link";

import { AcceptForm } from "@/app/accept-invitation/accept-form";
import { gatewayFetch } from "@/lib/session";

export const metadata = { title: "Accept invitation" };

type Preview = {
  email: string;
  tenant_name: string | null;
  status: "VALID" | "EXPIRED" | "USED";
  expires_at: string;
};

function Card({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-md rounded-[var(--radius-xl)] border bg-[var(--bg-surface)] p-8 shadow-[var(--shadow-e2)]">
        {children}
      </div>
    </main>
  );
}

function Notice({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="space-y-3">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="text-sm text-[var(--text-secondary)]">{body}</p>
      {action}
    </div>
  );
}

export default async function AcceptInvitationPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const params = await searchParams;
  const token = params.token ?? "";

  if (!token) {
    return (
      <Card>
        <Notice
          title="This link is incomplete"
          body="The invitation token is missing. Open the link from your email again, or ask your admin to resend the invitation."
        />
      </Card>
    );
  }

  const response = await gatewayFetch(
    `/iam/invitations/preview?token=${encodeURIComponent(token)}`,
  );
  if (response.status === 404) {
    return (
      <Card>
        <Notice
          title="This invitation is not valid"
          body="The link may have been revoked. Ask your admin to send a new invitation."
        />
      </Card>
    );
  }
  if (!response.ok) {
    return (
      <Card>
        <Notice
          title="This invitation could not be loaded"
          body="Check your connection and open the link again, or ask your admin to resend the invitation."
        />
      </Card>
    );
  }

  const preview = ((await response.json()) as { data: Preview }).data;

  if (preview.status === "USED") {
    return (
      <Card>
        <Notice
          title="This invitation has already been accepted"
          body="Sign in with the email and password you set, or use Google if that account is linked."
          action={
            <Link href="/login" className="text-[13px] font-medium text-[var(--primary-600)]">
              Go to sign in
            </Link>
          }
        />
      </Card>
    );
  }

  if (preview.status === "EXPIRED") {
    return (
      <Card>
        <Notice
          title="This invitation has expired"
          body="Ask your admin to resend the invitation; the new link will work."
        />
      </Card>
    );
  }

  return (
    <Card>
      <p className="text-[12px] uppercase tracking-[0.08em] text-[var(--text-tertiary)]">
        Invitation
      </p>
      <h1 className="mt-1 text-2xl font-semibold tracking-tight">
        Join {preview.tenant_name ?? "your workspace"}
      </h1>
      <p className="mt-1 text-sm text-[var(--text-secondary)]">
        You were invited as <strong>{preview.email}</strong>. Set your name and password to
        activate the account.
      </p>
      <div className="mt-6">
        <AcceptForm token={token} email={preview.email} />
      </div>
    </Card>
  );
}
