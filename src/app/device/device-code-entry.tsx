"use client";

import { ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";

function normalise(raw: string): string {
  const cleaned = raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 8);
  return cleaned.length > 4 ? `${cleaned.slice(0, 4)}-${cleaned.slice(4)}` : cleaned;
}

export function DeviceCodeEntry() {
  const router = useRouter();
  const [code, setCode] = useState("");

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold">Sign in your desktop agent</h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Enter the code shown in your NeatSprint desktop app.
        </p>
      </div>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (code.length === 9) {
            router.push(`/device?code=${encodeURIComponent(code)}`);
          }
        }}
        className="space-y-3"
      >
        <label className="block text-[13px] font-medium" htmlFor="code">
          Code
        </label>
        <input
          id="code"
          value={code}
          onChange={(event) => setCode(normalise(event.target.value))}
          placeholder="K7NP-4Q9M"
          autoComplete="off"
          spellCheck={false}
          className="h-10 w-full rounded-[var(--radius-md)] border bg-[var(--bg-surface)] px-3 font-mono text-lg tracking-[0.2em] outline-none focus:border-[var(--primary-600)]"
        />
        <Button type="submit" className="w-full" disabled={code.length !== 9}>
          Look up code
          <ArrowRight size={16} />
        </Button>
      </form>
    </div>
  );
}
