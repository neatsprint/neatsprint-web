// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ToastProvider } from "@/components/ui/toast";

import { IdleNoteEditor, type IdleSegment } from "./timesheet-client";

const SEGMENT: IdleSegment = {
  id: "01a27400-0000-7000-8000-000000000001",
  entry_id: "01a27400-0000-7000-8000-000000000002",
  started_at: "2026-12-15T09:10:00+00:00",
  ended_at: "2026-12-15T09:20:00+00:00",
  idle_seconds: 600,
  comment: null,
  note: null,
  resolution: "IDLE",
  review_state: "PENDING",
  reviewed_by: null,
  reviewed_at: null,
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("IdleNoteEditor", () => {
  it("keeps focus and stays editable while the debounced save is in flight", async () => {
    let finish: ((value: Response) => void) | undefined;
    const fetchMock = vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          finish = resolve;
        }),
    );
    vi.stubGlobal("fetch", fetchMock);
    render(
      <ToastProvider>
        <IdleNoteEditor segment={SEGMENT} />
      </ToastProvider>,
    );
    const input = screen.getByPlaceholderText("Add a note") as HTMLInputElement;
    input.focus();
    fireEvent.change(input, { target: { value: "Lunch with the team" } });

    // Debounce is 700 ms; the save starts while the user has stopped typing.
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 800));
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(input.disabled).toBe(false);
    expect(document.activeElement).toBe(input);
    expect(screen.getByText("Saving…")).toBeTruthy();

    await act(async () => {
      finish?.(new Response(JSON.stringify({ data: {} }), { status: 200 }));
    });
    await waitFor(() => expect(screen.queryByText("Saving…")).toBeNull());
    expect(screen.getByPlaceholderText("Add a note")).toBeTruthy();
  });
});
