import { describe, expect, it } from "vitest";

import {
  citationLabel,
  costLabel,
  parseSseFrame,
  readSseStream,
  type AssistantEvent,
} from "@/lib/assistant";

const frame = (name: string, data: unknown) =>
  `event: ${name}\ndata: ${JSON.stringify(data)}\n\n`;

describe("parseSseFrame", () => {
  it("parses a token frame", () => {
    const event = parseSseFrame("event: token\ndata: {\"text\":\"hello\"}");
    expect(event).toEqual({ type: "token", text: "hello" });
  });

  it("parses a meta frame with citations", () => {
    const event = parseSseFrame(
      frame("meta", {
        prompt_version: "2",
        citations: [
          {
            index: 1,
            document_id: "doc-1",
            source: "task.item",
            source_id: "item-1",
            title: "AUTH-12",
            snippet: "blocked",
            score: 0.42,
            permission: "task:item:view",
          },
        ],
      }),
    );
    expect(event?.type).toBe("meta");
    if (event?.type === "meta") {
      expect(event.promptVersion).toBe("2");
      expect(event.citations[0]?.title).toBe("AUTH-12");
    }
  });

  it("parses an error frame", () => {
    const event = parseSseFrame(frame("error", { code: "ai_quota_exceeded", detail: "stop" }));
    expect(event).toEqual({ type: "error", code: "ai_quota_exceeded", detail: "stop" });
  });

  it("ignores keep-alives, unknown events and malformed data", () => {
    expect(parseSseFrame(": ping")).toBeNull();
    expect(parseSseFrame("event: token\ndata: not-json")).toBeNull();
    expect(parseSseFrame(frame("mystery", {}))?.type).toBe("unknown");
  });

  it("parses a done frame with usage and citations", () => {
    const event = parseSseFrame(
      frame("done", {
        answer: "It is blocked on IdP metadata [1].",
        citations: [],
        audit_id: "audit-1",
        usage: { prompt_tokens: 10, completion_tokens: 12, cost_micros: 75 },
      }),
    );
    if (event?.type !== "done") throw new Error("expected done");
    expect(event.payload.usage?.cost_micros).toBe(75);
    expect(event.payload.answer).toContain("IdP");
  });
});

describe("readSseStream", () => {
  function streamOf(chunks: string[]): ReadableStream<Uint8Array> {
    const encoder = new TextEncoder();
    return new ReadableStream({
      start(controller) {
        for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
        controller.close();
      },
    });
  }

  it("emits every event, including frames split across reads", async () => {
    const events: AssistantEvent[] = [];
    const body = streamOf([
      'event: token\ndata: {"text":"Hel',
      'lo"}\n\nevent: token\ndata: {"text":" there"}\n\n',
      'event: done\ndata: {"answer":"Hello there","citations":[]}\n\n',
    ]);
    await readSseStream(body, (event) => events.push(event));
    expect(events.map((event) => event.type)).toEqual(["token", "token", "done"]);
    const text = events
      .filter((event): event is Extract<AssistantEvent, { type: "token" }> => event.type === "token")
      .map((event) => event.text)
      .join("");
    expect(text).toBe("Hello there");
  });

  it("does nothing when there is no body", async () => {
    const events: AssistantEvent[] = [];
    await readSseStream(null, (event) => events.push(event));
    expect(events).toEqual([]);
  });

  it("drops an incomplete trailing frame rather than half-parsing it", async () => {
    const events: AssistantEvent[] = [];
    await readSseStream(streamOf(['event: token\ndata: {"text":"ok"}\n\nevent: token\ndata: {"te']), (event) =>
      events.push(event),
    );
    expect(events).toHaveLength(1);
  });
});

describe("labels", () => {
  it("formats cost from micro-dollars", () => {
    expect(costLabel(0)).toBe("free");
    expect(costLabel(undefined)).toBe("free");
    expect(costLabel(75)).toBe("$0.0001");
    expect(costLabel(1_500_000)).toBe("$1.5000");
  });

  it("labels a citation with its index and title", () => {
    expect(
      citationLabel({
        index: 2,
        document_id: "d",
        source: "task.item",
        source_id: "s",
        title: "AUTH-13 refresh loop",
        snippet: "",
        score: 0.3,
        permission: "task:item:view",
      }),
    ).toBe("[2] AUTH-13 refresh loop");
  });
});
