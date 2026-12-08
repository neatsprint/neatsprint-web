import Image from "next/image";
import Link from "next/link";

import { LegalFooter } from "@/components/legal-footer";

export default function LegalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[var(--bg-subtle)]">
      <header className="border-b bg-[var(--bg-surface)]">
        <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-4 px-4 py-4">
          <Link href="/" className="flex items-center gap-2">
            <Image
              src="/brand/neatsprint-icon.png"
              alt=""
              width={32}
              height={32}
              className="size-8 rounded-[var(--radius-md)]"
            />
            <span className="text-[15px] font-semibold tracking-tight">NeatSprint</span>
          </Link>
          <Link
            href="/login"
            className="text-[13px] font-medium text-[var(--primary-600)] hover:underline"
          >
            Back to sign in
          </Link>
        </div>
      </header>
      <main className="mx-auto w-full max-w-3xl px-4 py-8">
        {children}
        <LegalFooter />
      </main>
    </div>
  );
}
