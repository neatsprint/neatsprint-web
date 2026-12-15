"use client";

import { useState } from "react";

import { initials } from "@/lib/user";
import { cn } from "@/lib/utils";

/**
 * A circular profile image with the initials fallback (UI_UX_DESIGN.md §5 Avatar).
 *
 * The image is served by the web app, not the gateway, so the browser never needs the API token.
 * A failed load falls back to initials instead of showing a broken image.
 */
export function Avatar({
  name,
  src,
  className,
  sizeClass = "size-8 text-[12px]",
}: {
  name: string;
  src?: string | null;
  className?: string;
  sizeClass?: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showImage = Boolean(src) && failedSrc !== src;

  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-grid shrink-0 place-items-center overflow-hidden rounded-full bg-[var(--primary-100)] font-semibold text-[var(--primary-700)]",
        sizeClass,
        className,
      )}
    >
      {showImage ? (
        // eslint-disable-next-line @next/next/no-img-element -- authenticated bytes from our own API
        <img
          src={src ?? undefined}
          alt=""
          className="size-full object-cover"
          onError={() => setFailedSrc(src ?? null)}
        />
      ) : (
        initials(name)
      )}
    </span>
  );
}
