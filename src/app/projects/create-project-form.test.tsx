// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ToastProvider } from "@/components/ui/toast";

import { CreateProjectForm } from "./create-project-form";

const refresh = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh, push: vi.fn() }),
}));

const TEAMS = [
  { id: "t1", name: "Backend Squad" },
  { id: "t2", name: "Design Guild" },
];

function renderForm(canLinkTeams = true) {
  return render(
    <ToastProvider>
      <CreateProjectForm teams={TEAMS} canLinkTeams={canLinkTeams} />
    </ToastProvider>,
  );
}

function fillBasics() {
  fireEvent.click(screen.getByRole("button", { name: "New project" }));
  fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Payments" } });
  fireEvent.change(screen.getByLabelText("Key"), { target: { value: "PAY" } });
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  refresh.mockReset();
});

describe("CreateProjectForm", () => {
  it("creates the project with dates and then links the chosen teams", async () => {
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (url === "/api/session/projects/p9/teams") {
        return Promise.resolve({ ok: true, json: async () => ({ data: { team_ids: ["t1"] } }) });
      }
      return Promise.resolve({
        ok: true,
        json: async () => ({ data: { id: "p9", key: "PAY", name: "Payments" } }),
      });
    });
    vi.stubGlobal("fetch", fetchMock);
    renderForm();

    fillBasics();
    fireEvent.change(screen.getByLabelText("Start date"), {
      target: { value: "2026-02-02" },
    });
    fireEvent.change(screen.getByLabelText("End date"), { target: { value: "2026-04-30" } });
    fireEvent.click(screen.getByLabelText("Backend Squad"));
    fireEvent.click(screen.getByRole("button", { name: "Create project" }));

    await waitFor(() => expect(refresh).toHaveBeenCalled());

    const calls = fetchMock.mock.calls as [string, RequestInit][];
    const create = calls.find(([url]) => url === "/api/session/projects");
    expect(JSON.parse(String(create?.[1].body))).toEqual({
      name: "Payments",
      key: "PAY",
      description: null,
      start_date: "2026-02-02",
      end_date: "2026-04-30",
    });
    const link = calls.find(([url]) => url === "/api/session/projects/p9/teams");
    expect(link?.[1].method).toBe("PUT");
    expect(JSON.parse(String(link?.[1].body))).toEqual({ team_ids: ["t1"] });
  });

  it("rejects an end date before the start date without calling the API", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    renderForm();

    fillBasics();
    fireEvent.change(screen.getByLabelText("Start date"), {
      target: { value: "2026-05-01" },
    });
    fireEvent.change(screen.getByLabelText("End date"), { target: { value: "2026-04-01" } });
    fireEvent.click(screen.getByRole("button", { name: "Create project" }));

    expect(screen.getByRole("alert").textContent).toBe(
      "The end date must be on or after the start date.",
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("hides the team picker when the user cannot link teams", () => {
    renderForm(false);
    fireEvent.click(screen.getByRole("button", { name: "New project" }));
    expect(screen.queryByText("Backend Squad")).toBeNull();
    expect(screen.queryByText("Teams")).toBeNull();
  });
});
