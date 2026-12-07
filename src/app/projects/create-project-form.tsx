"use client";

import { Loader2, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Drawer } from "@/components/ui/drawer";
import { useToast } from "@/components/ui/toast";

const KEY_PATTERN = /^[A-Z][A-Z0-9]{1,9}$/;

export function CreateProjectForm() {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [key, setKey] = useState("");
  const [description, setDescription] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function close() {
    if (pending) return;
    setOpen(false);
    setError(null);
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError("Give the project a name.");
      return;
    }
    if (!KEY_PATTERN.test(key)) {
      setError("The key must be 2–10 characters, start with a letter and use letters or digits.");
      return;
    }
    setPending(true);
    try {
      const response = await fetch("/api/session/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), key, description: description.trim() || null }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(body.detail ?? "The project could not be created.");
        return;
      }
      toast.success("Project created", `${key} · ${name.trim()}`);
      setOpen(false);
      setName("");
      setKey("");
      setDescription("");
      router.refresh();
    } catch {
      setError("Cannot reach the server.");
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus size={16} />
        New project
      </Button>

      {open ? (
        <Drawer
          title="New project"
          subtitle="Projects"
          onClose={close}
          footer={
            <div className="flex justify-end gap-2">
              <Button variant="secondary" size="sm" onClick={close} disabled={pending}>
                Cancel
              </Button>
              <Button
                size="sm"
                form="create-project"
                type="submit"
                disabled={pending || !name.trim() || !key}
              >
                {pending ? <Loader2 size={16} className="animate-spin" /> : null}
                Create project
              </Button>
            </div>
          }
        >
          <form id="create-project" onSubmit={onSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="project-name"
                className="mb-1 block text-[12px] font-medium text-[var(--text-secondary)]"
              >
                Name
              </label>
              <input
                id="project-name"
                autoFocus
                required
                maxLength={160}
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Authentication"
                className="h-10 w-full rounded-[var(--radius-md)] border bg-[var(--bg-surface)] px-3 text-[13px]"
              />
            </div>

            <div>
              <label
                htmlFor="project-key"
                className="mb-1 block text-[12px] font-medium text-[var(--text-secondary)]"
              >
                Key
              </label>
              <input
                id="project-key"
                required
                maxLength={10}
                value={key}
                onChange={(event) => setKey(event.target.value.toUpperCase())}
                placeholder="AUTH"
                className="mono h-10 w-40 rounded-[var(--radius-md)] border bg-[var(--bg-surface)] px-3 text-[13px] uppercase"
              />
              <p className="mt-1 text-[11px] text-[var(--text-tertiary)]">
                2–10 characters, starts with a letter; used as the item prefix (AUTH-1).
              </p>
            </div>

            <div>
              <label
                htmlFor="project-description"
                className="mb-1 block text-[12px] font-medium text-[var(--text-secondary)]"
              >
                Description (optional)
              </label>
              <textarea
                id="project-description"
                rows={4}
                maxLength={4000}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="What this project delivers…"
                className="w-full rounded-[var(--radius-md)] border bg-[var(--bg-surface)] px-3 py-2 text-[13px]"
              />
            </div>

            {error ? (
              <p role="alert" className="text-[13px] text-[var(--danger-600)]">
                {error}
              </p>
            ) : null}
          </form>
        </Drawer>
      ) : null}
    </>
  );
}
