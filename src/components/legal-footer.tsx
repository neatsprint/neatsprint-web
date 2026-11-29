import Link from "next/link";

const links = [
  { href: "/legal/terms", label: "Terms" },
  { href: "/legal/privacy", label: "Privacy" },
  { href: "/legal/dpa", label: "DPA" },
];

export function LegalFooter() {
  return (
    <footer className="mt-10 border-t pt-4 text-[12px] text-[var(--text-tertiary)]">
      <nav aria-label="Legal" className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {links.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className="hover:text-[var(--text-primary)] hover:underline"
          >
            {link.label}
          </Link>
        ))}
        <span className="ml-auto">NeatSprint - Plan the work. Prove the work. Respect the person.</span>
      </nav>
    </footer>
  );
}
