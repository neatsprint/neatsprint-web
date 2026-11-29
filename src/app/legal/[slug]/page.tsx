import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { marked } from "marked";

import { isLegalSlug, legalDocuments, type LegalSlug } from "@/content/legal";

export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(legalDocuments).map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  if (!isLegalSlug(slug)) return { title: "Legal - NeatSprint" };
  const document = legalDocuments[slug];
  return {
    title: `${document.title} - NeatSprint`,
    description: document.summary,
  };
}

export default async function LegalPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (!isLegalSlug(slug)) notFound();
  const document = legalDocuments[slug as LegalSlug];
  const html = await marked.parse(document.markdown);

  return (
    <article className="rounded-[var(--radius-xl)] border bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-e1)] md:p-10">
      <p className="text-[12px] uppercase tracking-[0.08em] text-[var(--text-tertiary)]">
        Legal · updated {document.updated}
      </p>
      <div className="legal-doc mt-2" dangerouslySetInnerHTML={{ __html: html }} />
    </article>
  );
}
