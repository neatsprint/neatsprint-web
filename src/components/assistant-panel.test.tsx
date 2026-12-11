// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AssistantPanel } from "./assistant-panel";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function streamResponse(chunks: string[]): Response {
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
  return new Response(body, {
    status: 200,
    headers: { "Content-Type": "text/event-stream" },
  });
}

const citation = {
  index: 1,
  document_id: "doc-1",
  source: "task.item",
  source_id: "item-1",
  title: "AUTH-12 SSO login fails",
  snippet: "blocked on IdP metadata",
  score: 0.42,
  permission: "task:item:view",
};

describe("AssistantPanel", () => {
  it("streams an answer and lists the sources it used", async () => {
    const fetchMock = vi.fn(async () =>
      streamResponse([
        `event: meta\ndata: ${JSON.stringify({ prompt_version: "2", citations: [citation] })}\n\n`,
        'event: token\ndata: {"text":"AUTH-12 is blocked on IdP metadata"}\n\n',
        `event: done\ndata: ${JSON.stringify({
          answer: "AUTH-12 is blocked on IdP metadata [1].",
          citations: [citation],
          audit_id: "audit-1",
          usage: { prompt_tokens: 10, completion_tokens: 8, cost_micros: 75 },
        })}\n\n`,
      ]),
    );
    vi.stubGlobal("fetch", fetchMock);

    render(<AssistantPanel defaultProjectId="project-1" canDraft={false} />);
    fireEvent.change(screen.getByLabelText("Your question"), {
      target: { value: "What is blocking AUTH-12?" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Ask" }));

    await waitFor(() =>
      expect(screen.getByText("AUTH-12 is blocked on IdP metadata [1].")).toBeTruthy(),
    );
    expect(screen.getByText("[1] AUTH-12 SSO login fails")).toBeTruthy();
    expect(screen.getByText("Cost $0.0001")).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/session/ai/ask/stream",
      expect.objectContaining({ method: "POST" }),
    );
  });

  it("shows the service message when the assistant is switched off", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(JSON.stringify({ code: "ai_disabled", detail: "Pilot paused" }), {
            status: 409,
            headers: { "Content-Type": "application/json" },
          }),
      ),
    );

    render(<AssistantPanel defaultProjectId="project-1" canDraft={false} />);
    fireEvent.change(screen.getByLabelText("Your question"), {
      target: { value: "Anything?" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Ask" }));

    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("Pilot paused"));
  });

  it("hides the draft action without the create permission", () => {
    render(<AssistantPanel defaultProjectId="project-1" canDraft={false} />);
    expect(screen.queryByRole("button", { name: /Draft an item/ })).toBeNull();
  });

  it("asks the user to review a draft before anything is created", async () => {
    const fetchMock = vi.fn(async () =>
      new Response(
        JSON.stringify({
          data: {
            action_id: "action-1",
            expires_at: "2026-12-11T12:00:00+00:00",
            draft: {
              title: "Add SSO retry",
              description: "Retry the IdP call",
              acceptance_criteria: ["retries twice"],
              estimate_points: 3,
              priority: "HIGH",
            },
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    render(<AssistantPanel defaultProjectId="project-1" canDraft />);
    fireEvent.change(screen.getByLabelText("Your question"), {
      target: { value: "Add retry to the SSO callback" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Draft an item/ }));

    await waitFor(() => expect(screen.getByText(/review before creating/i)).toBeTruthy());
    expect((screen.getByLabelText("Title") as HTMLInputElement).value).toBe("Add SSO retry");
    expect(screen.getByText("retries twice")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Create item/ })).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/session/ai/drafts/backlog-item",
      expect.objectContaining({ method: "POST" }),
    );
  });
});
