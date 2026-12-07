import crypto from "node:crypto";

import { expect, test } from "@playwright/test";

const OWNER = { email: "owner@acme-labs.com", password: "NeatSprint!2026" };

async function signIn(page: import("@playwright/test").Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(OWNER.email);
  await page.getByLabel("Password").fill(OWNER.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/$/);
}

test.describe("critical journeys", () => {
  test("owner signs in, opens the AUTH backlog and creates an item", async ({ page }) => {
    await signIn(page);
    await page.goto("/admin/users");
    await expect(page.getByRole("heading", { name: "Users" })).toBeVisible();

    await page.goto("/projects");
    await expect(page.getByRole("heading", { name: "Projects" })).toBeVisible();

    const project = page.locator("section", { hasText: "Authentication" }).first();
    await project.getByRole("link", { name: "Backlog" }).click();
    await expect(page).toHaveURL(/\/projects\/[^/]+\/backlog/);
    await expect(
      page.getByRole("heading", { name: "Authentication backlog" }),
    ).toBeVisible();

    const title = `E2E item ${Date.now()}`;
    await page.getByRole("button", { name: "New item" }).click();
    await page.getByLabel("Title").fill(title);
    await page.getByRole("button", { name: "Create item" }).click();

    await expect(page.getByText(title, { exact: true })).toBeVisible({
      timeout: 20_000,
    });
  });

  test("owner opens the board and signs out", async ({ page }) => {
    await signIn(page);

    await page.goto("/projects");
    const project = page.locator("section", { hasText: "Authentication" }).first();
    await project.getByRole("link", { name: "Board" }).click();
    await expect(page).toHaveURL(/\/projects\/[^/]+\/board/);
    await expect(
      page.getByRole("heading", { name: "Authentication", exact: true }),
    ).toBeVisible();

    await page.getByRole("button", { name: /Account menu/ }).click();
    await page.getByRole("menuitem", { name: /Sign out/i }).click();
    await expect(page).toHaveURL(/\/login/);
  });

  test("invalid credentials are rejected", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Email").fill("owner@acme-labs.com");
    await page.getByLabel("Password").fill("wrong-password");
    await page.getByRole("button", { name: "Sign in" }).click();

    await expect(page.getByRole("alert")).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  test("legal pages are reachable from the login footer", async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("link", { name: "Privacy", exact: true }).click();

    await expect(page).toHaveURL(/\/legal\/privacy/);
    await expect(
      page.getByRole("heading", { name: "NeatSprint Privacy Policy" }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: "DPA" })).toBeVisible();
  });

  test("privacy page offers data export and erasure", async ({ page }) => {
    await signIn(page);
    await page.goto("/me/privacy");

    await expect(page.getByRole("heading", { name: "Privacy & data" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Download JSON export" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Request erasure" })).toBeDisabled();
  });

  test("desktop device link is approved from the browser", async ({ page, request }) => {
    const { publicKey } = crypto.generateKeyPairSync("ed25519");
    const der = publicKey.export({ type: "spki", format: "der" }) as Buffer;
    const verifier = crypto.randomBytes(48).toString("base64url");
    const challenge = crypto.createHash("sha256").update(verifier).digest("base64url");

    const started = await request.post(
      "http://localhost:8000/api/v1/auth/device-link/start",
      {
        data: {
          device_name: "E2E-WORKSTATION",
          platform: "WINDOWS",
          public_key: der.subarray(-32).toString("base64"),
          code_challenge: challenge,
          agent_version: "0.1.0",
        },
      },
    );
    expect(started.ok()).toBeTruthy();
    const { user_code: userCode } = (await started.json()).data;

    await signIn(page);
    await page.goto(`/device?code=${userCode}`);
    await expect(
      page.getByRole("heading", { name: "Sign in your desktop agent" }),
    ).toBeVisible();
    await expect(page.getByText("E2E-WORKSTATION")).toBeVisible();

    await page.getByLabel("I started this from my NeatSprint desktop app.").check();
    await page.getByRole("button", { name: "Approve and sign in device" }).click();
    await expect(page.getByRole("heading", { name: "Device approved" })).toBeVisible();
  });

  test("an invalid invitation explains what to do", async ({ page }) => {
    await page.goto("/accept-invitation?token=not-a-real-token");
    await expect(
      page.getByRole("heading", { name: "This invitation is not valid" }),
    ).toBeVisible();
  });

  test("archiving a project asks before it happens", async ({ page }) => {
    await signIn(page);
    await page.goto("/projects");
    const project = page.locator("section", { hasText: "Authentication" }).first();
    await project.getByRole("link", { name: "Settings" }).click();
    await expect(page.getByRole("heading", { name: "Project settings" })).toBeVisible();

    await page.getByRole("button", { name: "Archive project" }).click();
    const dialog = page.getByRole("dialog", { name: /Archive/ });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).toHaveCount(0);
  });

  test("a member's sidebar hides admin and monitoring", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Email").fill("member@acme-labs.com");
    await page.getByLabel("Password").fill(OWNER.password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/$/);

    const sidebar = page.getByRole("navigation", { name: "Main" });
    await expect(sidebar.getByRole("link", { name: "Projects" })).toBeVisible();
    await expect(sidebar.getByRole("link", { name: "Timesheet" })).toBeVisible();
    await expect(sidebar.getByRole("link", { name: "Monitoring" })).toHaveCount(0);
    await expect(sidebar.getByRole("link", { name: "Audit" })).toHaveCount(0);
    await expect(sidebar.getByRole("link", { name: "Roles" })).toHaveCount(0);
  });

  test("the board drawer edits and shows history", async ({ page }) => {
    await signIn(page);
    await page.goto("/projects");
    const project = page.locator("section", { hasText: "Authentication" }).first();
    await project.getByRole("link", { name: "Board" }).click();
    await expect(page).toHaveURL(/\/projects\/[^/]+\/board/);

    await page.getByRole("button", { name: /AUTH-1 / }).first().click();
    const drawer = page.getByRole("dialog");
    await expect(drawer.getByLabel("Title")).toBeVisible();
    await expect(drawer.getByLabel("Status")).toBeVisible();

    await drawer.getByRole("tab", { name: "History" }).click();
    await expect(
      drawer.getByText(/No changes recorded yet|assignee|status|priority/i).first(),
    ).toBeVisible();
  });

  test("create actions open the right-aligned drawers", async ({ page }) => {
    await signIn(page);

    await page.goto("/projects");
    await page.getByRole("button", { name: "New project" }).click();
    let dialog = page.getByRole("dialog", { name: "New project" });
    await expect(dialog.getByLabel("Name")).toBeVisible();
    await expect(dialog.getByLabel("Key")).toBeVisible();
    await expect(dialog.getByLabel("Description (optional)")).toBeVisible();
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).toHaveCount(0);

    await page.goto("/teams");
    await page.getByRole("button", { name: "Create team" }).click();
    dialog = page.getByRole("dialog", { name: "Create team" });
    await expect(dialog.getByLabel("Team name")).toBeVisible();
    await expect(dialog.getByLabel("Team lead")).toBeVisible();
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).toHaveCount(0);

    await page.goto("/admin/users");
    await page.getByRole("button", { name: "Invite user" }).click();
    dialog = page.getByRole("dialog", { name: "Invite a teammate" });
    await expect(dialog.getByLabel("Email address")).toBeVisible();
    await expect(dialog.getByText("Roles", { exact: true })).toBeVisible();
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).toHaveCount(0);
  });
});
