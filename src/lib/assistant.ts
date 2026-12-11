/**
 * Client-side helpers for the assistant panel (`P3-T05`).
 *
 * The server-sent-events frame format is parsed here rather than in the component so the
 * awkward cases — a frame split across reads, a keep-alive, a `[DONE]`, an error event — are
 * unit-testable without a browser.
 */

export type Citation = {
  index: number;
  document_id: string;
  source: string;
  source_id: string;
  title: string;
  snippet: string;
  score: number;
  permission: string;
};

export type ProjectFacts = {
  project_id: string;
  project_name: string;
  from: string;
  to: string;
  total_hours: number;
  users: Array<{
    user_id: string;
    full_name: string | null;
    hours: number;
    entries: number;
  }>;
};

export type AssistantAnswer = {
  answer: string;
  citations: Citation[];
  facts?: ProjectFacts;
  audit_id: string;
  usage?: { prompt_tokens: number; completion_tokens: number; cost_micros: number };
  latency_ms?: number;
};

export type AssistantEvent =
  | { type: "meta"; citations: Citation[]; promptVersion: string }
  | { type: "token"; text: string }
  | { type: "done"; payload: AssistantAnswer }
  | { type: "error"; code: string; detail: string }
  | { type: "unknown" };

/** Parse one `event:`/`data:` frame; unknown or empty frames are ignored. */
export function parseSseFrame(frame: string): AssistantEvent | null {
  const lines = frame.split("\n");
  const name = lines.find((line) => line.startsWith("event:"))?.slice(6).trim() ?? "";
  const dataLine = lines.find((line) => line.startsWith("data:"));
  if (!dataLine) return null;
  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(dataLine.slice(5).trim()) as Record<string, unknown>;
  } catch {
    return null;
  }
  switch (name) {
    case "meta":
      return {
        type: "meta",
        citations: Array.isArray(payload.citations) ? (payload.citations as Citation[]) : [],
        promptVersion: String(payload.prompt_version ?? ""),
      };
    case "token":
      return { type: "token", text: String(payload.text ?? "") };
    case "done":
      return { type: "done", payload: payload as unknown as AssistantAnswer };
    case "error":
      return {
        type: "error",
        code: String(payload.code ?? "assistant_error"),
        detail: String(payload.detail ?? "The assistant could not answer."),
      };
    default:
      return { type: "unknown" };
  }
}

/**
 * Read an SSE body and call `onEvent` for each frame.
 *
 * Chunks arrive at arbitrary boundaries, so the buffer is only consumed up to the last complete
 * `\n\n`. Anything left over at the end is dropped rather than half-parsed.
 */
export async function readSseStream(
  body: ReadableStream<Uint8Array> | null,
  onEvent: (event: AssistantEvent) => void,
): Promise<void> {
  if (!body) return;
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let index = buffer.indexOf("\n\n");
      while (index !== -1) {
        const frame = buffer.slice(0, index);
        buffer = buffer.slice(index + 2);
        const event = parseSseFrame(frame);
        if (event) onEvent(event);
        index = buffer.indexOf("\n\n");
      }
    }
  } finally {
    reader.releaseLock();
  }
}

/** "1h 5m" / "12m" for entry durations and cost strings for the footer. */
export function costLabel(micros: number | undefined): string {
  if (!micros || micros <= 0) return "free";
  return `$${(micros / 1_000_000).toFixed(4)}`;
}

/** A short, stable label for a citation chip. */
export function citationLabel(citation: Citation): string {
  const title = citation.title.trim() || citation.source_id;
  return `[${citation.index}] ${title}`;
}
