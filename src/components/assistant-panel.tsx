"use client";

import { Check, Loader2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import {
  citationLabel,
  costLabel,
  readSseStream,
  type Citation,
  type ProjectFacts,
} from "@/lib/assistant";

type Draft = {
  title: string;
  description: string;
  acceptance_criteria: string[];
  estimate_points: number | null;
  priority: string;
};

type StoredDraft = { action_id: string; expires_at: string; draft: Draft };

type ProjectOption = { id: string; key: string; name: string };

type Problem = { code?: string; detail?: string };

const PRIORITIES = ["LOW", "MEDIUM", "HIGH", "URGENT"] as const;

/**
 * The assistant itself, hosted in the Neat AI drawer (`P3-T05`..`T07`).
 *
 * Ask (streamed, grounded, with sources and computed facts), summarise the week, and draft an item
 * for review. The assistant never writes: only `Create item` creates, through the user's own
 * session.
 */
export function AssistantPanel({
  defaultProjectId,
  canDraft = false,
}: {
  defaultProjectId?: string | null;
  canDraft?: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [citations, setCitations] = useState<Citation[]>([]);
  const [facts, setFacts] = useState<ProjectFacts | null>(null);
  const [cost, setCost] = useState<number | undefined>(undefined);
  const [busy, setBusy] = useState<"ask" | "summary" | "draft" | "confirm" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [stored, setStored] = useState<StoredDraft | null>(null);
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [projectId, setProjectId] = useState<string>(defaultProjectId ?? "");
  const answerRef = useRef("");

  // The drawer has no board context, so the draft picker learns the projects itself.
  useEffect(() => {
    if (!canDraft || defaultProjectId) return;
    let cancelled = false;
    void fetch("/api/session/projects")
      .then(async (response) => (response.ok ? response.json() : null))
      .then((payload: { data?: ProjectOption[] } | null) => {
        if (cancelled || !payload?.data) return;
        setProjects(payload.data);
        setProjectId((current) => current || (payload.data?.[0]?.id ?? ""));
      })
      .catch(() => null);
    return () => {
      cancelled = true;
    };
  }, [canDraft, defaultProjectId]);

  const settle = useCallback((detail: string | undefined, fallback: string) => {
    setError(detail || fallback);
  }, []);

  async function ask(event: React.FormEvent) {
    event.preventDefault();
    const text = question.trim();
    if (!text || busy) return;
    setBusy("ask");
    setError(null);
    setAnswer("");
    setCitations([]);
    setFacts(null);
    setCost(undefined);
    answerRef.current = "";

    const response = await fetch("/api/session/ai/ask/stream", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: text }),
    }).catch(() => null);

    if (!response?.ok) {
      const problem = response ? ((await response.json().catch(() => ({}))) as Problem) : {};
      settle(problem.detail, "The assistant is not available right now.");
      setBusy(null);
      return;
    }

    await readSseStream(response.body, (streamEvent) => {
      if (streamEvent.type === "meta") setCitations(streamEvent.citations);
      if (streamEvent.type === "token") {
        answerRef.current += streamEvent.text;
        setAnswer(answerRef.current);
      }
      if (streamEvent.type === "done") {
        setAnswer(streamEvent.payload.answer);
        setCitations(streamEvent.payload.citations ?? []);
        setCost(streamEvent.payload.usage?.cost_micros);
        setFacts(streamEvent.payload.facts ?? null);
      }
      if (streamEvent.type === "error") {
        settle(streamEvent.detail, "The assistant could not answer.");
      }
    }).catch(() => settle(undefined, "The answer was interrupted."));

    setBusy(null);
  }

  async function summarise() {
    if (busy) return;
    setBusy("summary");
    setError(null);
    setCitations([]);
    setFacts(null);
    const response = await fetch("/api/session/ai/summaries/work", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    }).catch(() => null);
    setBusy(null);
    if (!response?.ok) {
      const problem = response ? ((await response.json().catch(() => ({}))) as Problem) : {};
      settle(problem.detail, "The summary could not be generated.");
      return;
    }
    const payload = (await response.json()) as {
      data: { answer: string; entries: number; usage: { cost_micros: number } };
    };
    setAnswer(payload.data.answer);
    setCost(payload.data.usage?.cost_micros);
    if (payload.data.entries === 0) toast.info("No logged time in the last week.");
  }

  async function draft(event: React.FormEvent) {
    event.preventDefault();
    const brief = question.trim();
    if (!brief || busy) return;
    if (!projectId) {
      settle(undefined, "Choose a project before drafting an item.");
      return;
    }
    setBusy("draft");
    setError(null);
    const response = await fetch("/api/session/ai/drafts/backlog-item", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ brief, project_id: projectId }),
    }).catch(() => null);
    setBusy(null);
    if (!response?.ok) {
      const problem = response ? ((await response.json().catch(() => ({}))) as Problem) : {};
      settle(problem.detail, "The draft could not be created.");
      return;
    }
    const payload = (await response.json()) as { data: StoredDraft };
    setStored(payload.data);
  }

  async function confirm() {
    if (!stored || busy) return;
    setBusy("confirm");
    setError(null);
    const response = await fetch(`/api/session/ai/actions/${stored.action_id}/confirm`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ project_id: projectId || undefined }),
    }).catch(() => null);
    setBusy(null);
    if (!response?.ok) {
      const problem = response ? ((await response.json().catch(() => ({}))) as Problem) : {};
      settle(problem.detail, "The item could not be created.");
      return;
    }
    const payload = (await response.json()) as { data: { item: { key?: string } } };
    toast.success(
      payload.data.item?.key ? `${payload.data.item.key} created` : "Item created",
      "Review it on the board or backlog.",
    );
    setStored(null);
    setQuestion("");
    router.refresh();
  }

  async function discard() {
    if (!stored) return;
    await fetch(`/api/session/ai/actions/${stored.action_id}/discard`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    }).catch(() => null);
    setStored(null);
  }

  function editDraft(patch: Partial<Draft>) {
    setStored((current) =>
      current ? { ...current, draft: { ...current.draft, ...patch } } : current,
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <form onSubmit={ask} className="flex flex-col gap-2">
        <label className="sr-only" htmlFor="assistant-question">
          Your question
        </label>
        <textarea
          id="assistant-question"
          autoFocus
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          rows={3}
          maxLength={8000}
          placeholder="What is blocking AUTH-12? Who worked most on FlowX last week?"
          className="w-full resize-y rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-[14px] outline-none focus:border-[var(--primary-500)]"
        />
        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" disabled={busy !== null || !question.trim()}>
            {busy === "ask" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            Ask
          </Button>
          <Button type="button" variant="secondary" onClick={summarise} disabled={busy !== null}>
            {busy === "summary" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            Summarise my week
          </Button>
          {canDraft ? (
            <Button
              type="button"
              variant="secondary"
              onClick={draft}
              disabled={busy !== null || !question.trim() || !projectId}
            >
              {busy === "draft" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Draft an item
            </Button>
          ) : null}
        </div>
        {canDraft && projects.length > 0 && !defaultProjectId ? (
          <label className="flex items-center gap-2 text-[12px] text-[var(--text-secondary)]">
            Project for the draft
            <select
              value={projectId}
              onChange={(event) => setProjectId(event.target.value)}
              className="min-w-0 flex-1 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-subtle)] px-2 py-1 text-[12px]"
            >
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.key} · {project.name}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        {cost !== undefined ? (
          <span className="text-[12px] text-[var(--text-tertiary)]">Cost {costLabel(cost)}</span>
        ) : null}
      </form>

      {error ? (
        <p role="alert" className="text-[13px] text-[var(--danger-600)]">
          {error}
        </p>
      ) : null}

      {answer ? (
        <article className="rounded-[var(--radius-md)] bg-[var(--bg-subtle)] p-3">
          <p className="whitespace-pre-wrap text-[14px] leading-relaxed">{answer}</p>
          {facts && facts.users.length > 0 ? (
            <table className="mt-3 w-full text-[12px]">
              <caption className="text-left text-[var(--text-tertiary)]">
                {facts.project_name} · {facts.from} to {facts.to} · {facts.total_hours}h total
              </caption>
              <thead>
                <tr className="text-left text-[var(--text-tertiary)]">
                  <th className="py-1 font-medium">Person</th>
                  <th className="py-1 text-right font-medium">Hours</th>
                  <th className="py-1 text-right font-medium">Entries</th>
                </tr>
              </thead>
              <tbody>
                {facts.users.map((user) => (
                  <tr key={user.user_id}>
                    <td className="py-0.5">{user.full_name ?? user.user_id}</td>
                    <td className="py-0.5 text-right">{user.hours}</td>
                    <td className="py-0.5 text-right">{user.entries}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : null}
          {citations.length > 0 ? (
            <ul className="mt-3 flex flex-wrap gap-2" aria-label="Sources">
              {citations.map((citation) => (
                <li
                  key={citation.document_id}
                  title={`${citation.source} · ${citation.permission} · score ${citation.score}`}
                  className="rounded-[var(--radius-sm)] border border-[var(--border)] px-2 py-1 text-[12px] text-[var(--text-secondary)]"
                >
                  {citationLabel(citation)}
                </li>
              ))}
            </ul>
          ) : null}
        </article>
      ) : null}

      {stored ? (
        <div className="rounded-[var(--radius-md)] border border-[var(--primary-200)] p-3">
          <h3 className="text-[13px] font-semibold">Draft item — review before creating</h3>
          <label className="mt-2 block text-[12px] text-[var(--text-secondary)]" htmlFor="draft-title">
            Title
          </label>
          <input
            id="draft-title"
            value={stored.draft.title}
            onChange={(event) => editDraft({ title: event.target.value })}
            className="w-full rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-subtle)] px-2 py-1 text-[14px]"
          />
          <label
            className="mt-2 block text-[12px] text-[var(--text-secondary)]"
            htmlFor="draft-description"
          >
            Description
          </label>
          <textarea
            id="draft-description"
            value={stored.draft.description}
            onChange={(event) => editDraft({ description: event.target.value })}
            rows={4}
            className="w-full rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-subtle)] px-2 py-1 text-[13px]"
          />
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <label className="text-[12px] text-[var(--text-secondary)]" htmlFor="draft-priority">
              Priority
            </label>
            <select
              id="draft-priority"
              value={stored.draft.priority}
              onChange={(event) => editDraft({ priority: event.target.value })}
              className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-subtle)] px-2 py-1 text-[13px]"
            >
              {PRIORITIES.map((priority) => (
                <option key={priority} value={priority}>
                  {priority}
                </option>
              ))}
            </select>
            <label className="text-[12px] text-[var(--text-secondary)]" htmlFor="draft-estimate">
              Estimate
            </label>
            <input
              id="draft-estimate"
              type="number"
              min={0}
              max={1000}
              step={0.5}
              value={stored.draft.estimate_points ?? ""}
              onChange={(event) =>
                editDraft({
                  estimate_points: event.target.value ? Number(event.target.value) : null,
                })
              }
              className="w-20 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-subtle)] px-2 py-1 text-[13px]"
            />
          </div>
          {stored.draft.acceptance_criteria.length > 0 ? (
            <ul className="mt-2 list-disc pl-5 text-[12px] text-[var(--text-secondary)]">
              {stored.draft.acceptance_criteria.map((criterion) => (
                <li key={criterion}>{criterion}</li>
              ))}
            </ul>
          ) : null}
          <div className="mt-3 flex gap-2">
            <Button type="button" onClick={confirm} disabled={busy !== null}>
              {busy === "confirm" ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Check className="mr-2 h-4 w-4" />
              )}
              Create item
            </Button>
            <Button type="button" variant="secondary" onClick={discard} disabled={busy !== null}>
              <X className="mr-2 h-4 w-4" />
              Discard
            </Button>
          </div>
          <p className="mt-2 text-[12px] text-[var(--text-tertiary)]">
            Nothing is written until you create it. This draft expires in one hour.
          </p>
        </div>
      ) : null}
    </div>
  );
}
