"use client";

import { Github, Loader2, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast";

export type GithubLink = {
  id: string;
  project_id: string;
  repository: string;
  auto_done_on_merge: boolean;
  webhook_url: string;
  created_at: string;
};

type OneTime = { secret: string; webhook_url: string; repository: string };

export function ProjectGithub({
  projectId,
  links,
  canEdit,
}: {
  projectId: string;
  links: GithubLink[];
  canEdit: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const [repository, setRepository] = useState("");
  const [autoDone, setAutoDone] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [oneTime, setOneTime] = useState<OneTime | null>(null);
  const [removing, setRemoving] = useState<GithubLink | null>(null);

  async function add(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setPending("add");
    const response = await fetch(`/api/session/projects/${projectId}/github`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        repository: repository.trim(),
        auto_done_on_merge: autoDone,
      }),
    }).catch(() => null);
    setPending(null);
    if (!response?.ok) {
      const payload = response
        ? ((await response.json().catch(() => ({}))) as { detail?: string })
        : {};
      setError(payload.detail ?? "The repository could not be linked.");
      return;
    }
    const payload = (await response.json()) as { data: GithubLink & { secret: string } };
    setOneTime({
      secret: payload.data.secret,
      webhook_url: payload.data.webhook_url,
      repository: payload.data.repository,
    });
    setRepository("");
    setAutoDone(false);
    toast.success("Repository linked", payload.data.repository);
    router.refresh();
  }

  async function toggle(link: GithubLink) {
    setPending(`toggle-${link.id}`);
    const response = await fetch(
      `/api/session/projects/${projectId}/github/${link.id}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ auto_done_on_merge: !link.auto_done_on_merge }),
      },
    ).catch(() => null);
    setPending(null);
    if (!response?.ok) {
      toast.error("Setting not saved", "Check your permissions and try again.");
      return;
    }
    router.refresh();
  }

  async function remove(link: GithubLink) {
    setPending(`remove-${link.id}`);
    const response = await fetch(
      `/api/session/projects/${projectId}/github/${link.id}`,
      { method: "DELETE" },
    ).catch(() => null);
    setPending(null);
    setRemoving(null);
    if (!response?.ok) {
      toast.error("Repository not removed", "Check your permissions and try again.");
      return;
    }
    toast.success("Repository removed", link.repository);
    router.refresh();
  }

  return (
    <section className="mt-4 max-w-2xl rounded-[var(--radius-lg)] border bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-e1)]">
      <h2 className="flex items-center gap-2 text-base font-semibold">
        <Github size={18} />
        GitHub
      </h2>
      <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
        Link a repository so commits and pull requests that mention an item key
        (<code>{`PROJ-123`}</code>) appear on the item.
      </p>

      {oneTime ? (
        <div className="mt-4 rounded-[var(--radius-md)] border border-[var(--warning-500)] bg-[var(--bg-subtle)] p-3 text-[13px]">
          <p className="font-medium">Webhook for {oneTime.repository}</p>
          <p className="mt-1 text-[var(--text-secondary)]">
            Add this in GitHub → Settings → Webhooks. Payload URL and secret are shown once:
          </p>
          <code className="mono mt-2 block break-all text-[12px]">{oneTime.webhook_url}</code>
          <code className="mono mt-1 block break-all text-[12px]">{oneTime.secret}</code>
          <div className="mt-2 flex gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                void navigator.clipboard?.writeText(
                  `${oneTime.webhook_url}\n${oneTime.secret}`,
                );
                toast.success("Webhook details copied");
              }}
            >
              Copy webhook and secret
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setOneTime(null)}>
              I saved them
            </Button>
          </div>
        </div>
      ) : null}

      {links.length === 0 ? (
        <p className="mt-3 text-[13px] text-[var(--text-tertiary)]">
          No repositories linked yet.
        </p>
      ) : (
        <ul className="mt-3 space-y-2">
          {links.map((link) => (
            <li
              key={link.id}
              className="rounded-[var(--radius-md)] border p-3 text-[13px]"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium">{link.repository}</span>
                {canEdit ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setRemoving(link)}
                    disabled={pending !== null}
                  >
                    <Trash2 size={14} />
                    Remove
                  </Button>
                ) : null}
              </div>
              <code className="mono mt-1 block break-all text-[11px] text-[var(--text-tertiary)]">
                {link.webhook_url}
              </code>
              <label className="mt-2 flex items-center gap-2 text-[12px] text-[var(--text-secondary)]">
                <input
                  type="checkbox"
                  checked={link.auto_done_on_merge}
                  onChange={() => void toggle(link)}
                  disabled={!canEdit || pending !== null}
                />
                Move linked items to Done when a PR merges
                {pending === `toggle-${link.id}` ? (
                  <Loader2 size={12} className="animate-spin" />
                ) : null}
              </label>
            </li>
          ))}
        </ul>
      )}

      {canEdit ? (
        <form onSubmit={add} className="mt-4 border-t pt-4">
          <label className="block text-[12px] font-medium text-[var(--text-secondary)]">
            Repository
            <input
              value={repository}
              onChange={(event) => setRepository(event.target.value)}
              placeholder="acme/shop"
              className="mt-1 h-10 w-full rounded-[var(--radius-md)] border px-3 text-[13px]"
            />
          </label>
          <label className="mt-2 flex items-center gap-2 text-[12px] text-[var(--text-secondary)]">
            <input
              type="checkbox"
              checked={autoDone}
              onChange={(event) => setAutoDone(event.target.checked)}
            />
            Move item to Done when its PR merges
          </label>
          {error ? (
            <p role="alert" className="mt-2 text-[13px] text-[var(--danger-600)]">
              {error}
            </p>
          ) : null}
          <Button
            type="submit"
            className="mt-3"
            disabled={pending !== null || !repository.trim()}
          >
            {pending === "add" ? <Loader2 size={16} className="animate-spin" /> : null}
            Link repository
          </Button>
        </form>
      ) : null}

      {removing ? (
        <ConfirmDialog
          title={`Remove ${removing.repository}?`}
          body="GitHub stop sending events to NeatSprint for this repository. Existing linked commits and PRs stay on their items."
          confirmLabel="Remove repository"
          pending={pending === `remove-${removing.id}`}
          onConfirm={() => void remove(removing)}
          onCancel={() => setRemoving(null)}
        />
      ) : null}
    </section>
  );
}
