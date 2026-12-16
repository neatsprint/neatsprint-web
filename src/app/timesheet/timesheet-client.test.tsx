// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ToastProvider } from "@/components/ui/toast";

import { IdleNoteEditor, TimesheetClient, type IdleSegment } from "./timesheet-client";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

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

describe("TimesheetClient log-time drawer", () => {
  it("defaults the date of a new entry to today, not the start of the viewed week", () => {
    const weekStart = "2026-12-07";
    const days = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(`${weekStart}T00:00:00Z`);
      date.setUTCDate(date.getUTCDate() + index);
      return date.toISOString().slice(0, 10);
    });
    render(
      <ToastProvider>
        <TimesheetClient
          weekStart={weekStart}
          days={days}
          entries={[]}
          items={[]}
          sprints={[]}
          allowWithoutSprint
          currentUserId="user-1"
          canSelectUser={false}
          canReviewIdle={false}
          users={[]}
          selectedUserId="user-1"
          canWrite
          canExport={false}
        />
      </ToastProvider>,
    );

    fireEvent.click(screen.getAllByRole("button", { name: "Log time" })[0]!);

    const dateInput = screen.getByLabelText("Date") as HTMLInputElement;
    const today = new Date();
    const pad = (value: number) => String(value).padStart(2, "0");
    const expected = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
    expect(dateInput.value).toBe(expected);
    expect(dateInput.value).not.toBe(weekStart);
  });
});
