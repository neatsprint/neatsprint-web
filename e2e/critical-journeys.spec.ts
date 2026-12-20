import crypto from "node:crypto";

import { expect, test } from "@playwright/test";

const OWNER = { email: "owner@acme-labs.com", password: "NeatSprint!2026" };
const MEMBER = { email: "member@acme-labs.com", password: "NeatSprint!2026" };
const API = "http://localhost:8000/api/v1";

async function apiLogin(
  request: import("@playwright/test").APIRequestContext,
  email: string,
) {
  const response = await request.post(`${API}/auth/login`, {
    data: { email, password: OWNER.password },
  });
  expect(response.ok()).toBeTruthy();
  return (await response.json()).data as {
    access_token: string;
    user: { id: string };
  };
}

async function signIn(page: import("@playwright/test").Page, user = OWNER) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password").fill(user.password);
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

  test("top bar avatar matches the Neat AI control and opens Profile", async ({ page }) => {
    await signIn(page);

    const ai = await page.getByRole("button", { name: "Neat AI" }).boundingBox();
    const avatar = await page.getByRole("button", { name: /Account menu for/ }).boundingBox();
    expect(avatar?.height).toBeCloseTo(ai?.height ?? 0, 1);
    expect(avatar?.width).toBeCloseTo(avatar?.height ?? 0, 1);

    await page.getByRole("button", { name: /Account menu for/ }).click();
    await page.getByRole("menuitem", { name: "Profile" }).click();
    await expect(page).toHaveURL(/\/me$/);
    await expect(page.getByRole("heading", { name: "Profile", exact: true })).toBeVisible();
  });

  test("create actions open the right-aligned drawers", async ({ page }) => {
    await signIn(page);

    await page.goto("/projects");
    await page.getByRole("button", { name: "New project" }).click();
    let dialog = page.getByRole("dialog", { name: "New project" });
    await expect(dialog.getByLabel("Name")).toBeVisible();
    await expect(dialog.getByLabel("Key")).toBeVisible();
    await expect(dialog.getByLabel("Start date")).toBeVisible();
    await expect(dialog.getByLabel("End date")).toBeVisible();
    await expect(dialog.getByText("Teams", { exact: true })).toBeVisible();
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

  test("owner creates a project from the drawer", async ({ page }) => {
    await signIn(page);
    await page.goto("/projects");

    const suffix = Date.now().toString(36).slice(-5).toUpperCase();
    const key = `E2E${suffix}`;
    const name = `E2E project ${suffix}`;

    await page.getByRole("button", { name: "New project" }).click();
    const dialog = page.getByRole("dialog", { name: "New project" });
    await dialog.getByLabel("Name").fill(name);
    await dialog.getByLabel("Key").fill(key);
    await dialog.getByRole("button", { name: "Create project" }).click();

    await expect(page.getByText("Project created")).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole("heading", { name, exact: true })).toBeVisible({
      timeout: 20_000,
    });
  });

  test("a supervisor approves a per-segment idle period", async ({ page, request }) => {
    const member = await apiLogin(request, MEMBER.email);
    const auth = { Authorization: `Bearer ${member.access_token}` };
    const clientId = crypto.randomUUID();
    const marker = `E2E idle ${Date.now()}`;
    const day = new Date();
    day.setHours(12, 0, 0, 0);
    const at = (hours: number, minutes: number) => {
      const value = new Date(day);
      value.setHours(hours, minutes, 0, 0);
      return value.toISOString();
    };
    const date = day.toLocaleDateString("en-CA");

    const created = await request.post(`${API}/work/sync`, {
      headers: auth,
      data: {
        entries: [
          {
            client_id: clientId,
            started_at: at(12, 0),
            ended_at: at(17, 0),
            duration_seconds: 18000,
            idle_seconds: 1380,
            idle_note: "IDLE at 13:10; IDLE at 14:11",
            idle_segments: [
              { started_at: at(13, 10), ended_at: at(13, 22), idle_seconds: 720 },
              { started_at: at(14, 11), ended_at: at(14, 22), idle_seconds: 660 },
            ],
            comment: marker,
            source: "TIMER",
          },
        ],
      },
    });
    expect(created.ok()).toBeTruthy();

    let entryId = "";
    try {
      const entries = await request.get(
        `${API}/work/entries?from=${date}&to=${date}`,
        { headers: auth },
      );
      const entry = (await entries.json()).data.find(
        (item: { client_id: string }) => item.client_id === clientId,
      );
      entryId = entry.id;
      expect(entry.idle_segments).toHaveLength(2);
      const note = `${marker} note`;
      const patched = await request.patch(`${API}/work/idle/${entry.idle_segments[0].id}`, {
        headers: auth,
        data: { note },
      });
      expect(patched.ok()).toBeTruthy();

      await signIn(page);
      await page.goto(`/timesheet?user=${member.user.id}`);
      const segment = page.getByText(note, { exact: true }).locator("..");
      await expect(segment.getByText(/idle · IDLE at/)).toBeVisible();
      await expect(segment.getByText("Pending")).toBeVisible();
      await segment.getByRole("button", { name: "Approve" }).click();
      await expect(segment.getByText("Approved")).toBeVisible({ timeout: 15_000 });

      const locked = await request.patch(`${API}/work/idle/${entry.idle_segments[0].id}`, {
        headers: auth,
        data: { note: "should not save" },
      });
      expect(locked.status()).toBe(409);
      expect((await locked.json()).code).toBe("idle_note_locked");

      // The owner sees the approved note read-only, with no editor.
      await page.getByRole("button", { name: /Account menu/ }).click();
      await page.getByRole("menuitem", { name: /Sign out/i }).click();
      await expect(page).toHaveURL(/\/login/);
      await page.getByLabel("Email").fill(MEMBER.email);
      await page.getByLabel("Password").fill(MEMBER.password);
      await page.getByRole("button", { name: "Sign in" }).click();
      await expect(page).toHaveURL(/\/$/);
      await page.goto("/timesheet");
      const lockedNote = page.getByText(note, { exact: false }).first();
      await expect(lockedNote).toBeVisible();
      await expect(lockedNote.getByText("locked after approval")).toBeVisible();
      await expect(lockedNote.locator("..").getByRole("textbox")).toHaveCount(0);
    } finally {
      if (entryId) {
        await request.delete(`${API}/work/entries/${entryId}`, { headers: auth });
      }
    }
  });

  test("the board drawer edits and deletes a comment", async ({ page }) => {
    await signIn(page);
    await page.goto("/projects");
    const project = page.locator("section", { hasText: "Authentication" }).first();
    await project.getByRole("link", { name: "Board" }).click();
    await expect(page).toHaveURL(/\/projects\/[^/]+\/board/);

    await page.getByRole("button", { name: /AUTH-1 / }).first().click();
    const drawer = page.getByRole("dialog");
    await drawer.getByRole("tab", { name: "Comments" }).click();

    const text = `E2E comment ${Date.now()}`;
    await drawer.getByPlaceholder("Add a comment").fill(text);
    await drawer.getByRole("button", { name: "Post" }).click();
    const comment = drawer.getByText(text, { exact: true }).locator("..");
    await expect(comment).toBeVisible();

    await comment.getByRole("button", { name: "Edit" }).click();
    const edited = `${text} edited`;
    await drawer.locator("textarea").fill(edited);
    await drawer.getByRole("button", { name: "Save" }).click();
    await expect(drawer.getByText(edited, { exact: true })).toBeVisible();
    await expect(drawer.getByText(/· edited/).first()).toBeVisible();

    const updated = drawer.getByText(edited, { exact: true }).locator("..");
    await updated.getByRole("button", { name: "Delete" }).click();
    await page
      .getByRole("dialog", { name: /Delete this comment/ })
      .getByRole("button", { name: "Delete comment" })
      .click();
    await expect(drawer.getByText(edited, { exact: true })).toHaveCount(0);
  });

  test("admin resends and revokes a pending invitation", async ({ page }) => {
    await signIn(page);
    await page.goto("/admin/users");
    await expect(page.getByRole("heading", { name: "Users" })).toBeVisible();

    const email = `e2e.invite.${Date.now()}@acme-labs.com`;
    await page.getByRole("button", { name: "Invite user" }).click();
    const inviteDrawer = page.getByRole("dialog", { name: "Invite a teammate" });
    await inviteDrawer.getByLabel("Email address").fill(email);
    await inviteDrawer.getByRole("button", { name: "Send invitation" }).click();
    await inviteDrawer.getByRole("button", { name: "Done" }).click();

    const row = page.getByRole("row", { name: new RegExp(email.replace(/[.]/g, "\\.")) });
    await expect(row).toBeVisible({ timeout: 15_000 });

    await row.getByRole("button", { name: "Resend" }).click();
    await expect(row).toBeVisible();

    await row.getByRole("button", { name: "Revoke" }).click();
    await page
      .getByRole("dialog", { name: /Revoke the invitation/ })
      .getByRole("button", { name: "Revoke invitation" })
      .click();
    await expect(row).toHaveCount(0);
  });

  test("admin manages a user's roles and account", async ({ page }) => {
    await signIn(page);
    await page.goto("/admin/users");
    const row = page.getByRole("row", { name: /Victor Viewer/ });
    await row.getByRole("button", { name: "Manage" }).click();
    const drawer = page.getByRole("dialog", { name: /Manage Victor Viewer/ });
    await expect(drawer.getByText("Roles", { exact: true })).toBeVisible();
    await expect(drawer.getByText("Multi-factor authentication")).toBeVisible();
    await expect(drawer.getByText("VIEWER", { exact: true })).toBeVisible();
    await expect(drawer.getByRole("button", { name: "Deactivate account" })).toBeVisible();
    await drawer.getByRole("button", { name: "Cancel" }).click();
    await expect(drawer).toHaveCount(0);
  });

  test("project settings links a GitHub repository", async ({ page }) => {
    await signIn(page);
    await page.goto("/projects");
    const project = page.locator("section", { hasText: "Authentication" }).first();
    await project.getByRole("link", { name: "Settings" }).click();
    await expect(page.getByRole("heading", { name: "Project settings" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "GitHub" })).toBeVisible();

    const repository = `e2e/gh-${Date.now()}`;
    await page.getByLabel("Repository").fill(repository);
    await page.getByRole("button", { name: "Link repository" }).click();
    await expect(page.getByText(`Webhook for ${repository}`)).toBeVisible();
    await expect(page.getByText(/\/api\/v1\/tasks\/github\/webhook\//).first()).toBeVisible();
    await page.getByRole("button", { name: "I saved them" }).click();
    const linked = page.getByRole("listitem").filter({ hasText: repository });
    await expect(linked).toBeVisible();

    await linked.getByRole("button", { name: "Remove" }).click();
    await page
      .getByRole("dialog", { name: /Remove e2e\/gh-/ })
      .getByRole("button", { name: "Remove repository" })
      .click();
    await expect(page.getByRole("listitem").filter({ hasText: repository })).toHaveCount(0);
  });

  test("the board drawer shows linked GitHub work", async ({ page }) => {
    await signIn(page);
    await page.goto("/projects");
    const project = page.locator("section", { hasText: "Authentication" }).first();
    await project.getByRole("link", { name: "Board" }).click();
    await page.getByRole("button", { name: /AUTH-1 / }).first().click();
    const drawer = page.getByRole("dialog");
    await drawer.getByRole("tab", { name: "Links" }).click();
    await expect(
      drawer.getByText(/No commits or pull requests linked yet|Pull request #|Commit /).first(),
    ).toBeVisible();
  });

  test("admin creates and revokes an API key", async ({ page }) => {
    await signIn(page);
    await page.goto("/admin/integrations");
    await expect(page.getByRole("heading", { name: "Integrations" })).toBeVisible();

    const name = `E2E key ${Date.now()}`;
    await page.getByRole("button", { name: "New API key" }).click();
    const drawer = page.getByRole("dialog", { name: "New API key" });
    await drawer.getByLabel("Name").fill(name);
    await drawer.getByRole("button", { name: "Create key" }).click();
    await expect(drawer.getByText(/Copy the key for/)).toBeVisible();
    await expect(drawer.getByText(/ns_live_/).first()).toBeVisible();
    await drawer.locator("footer").getByRole("button", { name: "Close" }).click();

    const row = page.getByRole("row", { name: new RegExp(name) });
    await expect(row).toBeVisible({ timeout: 15_000 });
    await row.getByRole("button", { name: "Revoke" }).click();
    await page
      .getByRole("dialog", { name: /Revoke E2E key/ })
      .getByRole("button", { name: "Revoke key" })
      .click();
    await expect(row.getByText("REVOKED")).toBeVisible({ timeout: 15_000 });
  });

  test("admin creates, tests and removes a webhook", async ({ page }) => {
    await signIn(page);
    await page.goto("/admin/integrations");

    const name = `E2E hook ${Date.now()}`;
    await page.getByRole("button", { name: "New webhook" }).click();
    const drawer = page.getByRole("dialog", { name: "New webhook" });
    await drawer.getByLabel("Name").fill(name);
    await drawer.getByLabel("Endpoint URL").fill("https://example.invalid/neatsprint");
    await drawer.getByRole("button", { name: "Create webhook" }).click();
    await expect(drawer.getByText(/Signing secret for/)).toBeVisible();
    await drawer.locator("footer").getByRole("button", { name: "Close" }).click();

    const item = page.locator("li", { hasText: name }).first();
    await expect(item).toBeVisible({ timeout: 15_000 });
    await item.getByRole("button", { name: "Test" }).click();
    await item.getByRole("button", { name: "Log" }).click();
    const log = page.getByRole("dialog", { name: /Deliveries for/ });
    await expect(log.getByText("webhook.test")).toBeVisible({ timeout: 15_000 });
    await log.locator("footer").getByRole("button", { name: "Close" }).click();

    await item.getByRole("button", { name: "Remove" }).click();
    await page
      .getByRole("dialog", { name: /Remove E2E hook/ })
      .getByRole("button", { name: "Remove webhook" })
      .click();
    await expect(page.locator("li", { hasText: name })).toHaveCount(0);
  });

  test("chat posts a message that reaches another member live", async ({ page, browser }) => {
    await signIn(page);
    await page.goto("/chat");
    await expect(page.getByRole("heading", { name: "Chat", exact: true })).toBeVisible();

    const channel = `e2e-chat-${Date.now()}`;
    await page.getByLabel("New channel").fill(channel);
    await page.getByLabel("Team").selectOption({ label: "Backend Squad" });
    await page.getByRole("button", { name: "Create", exact: true }).click();
    await expect(page.getByRole("heading", { name: new RegExp(channel) })).toBeVisible({
      timeout: 15_000,
    });

    const memberContext = await browser.newContext();
    const memberPage = await memberContext.newPage();
    try {
      await signIn(memberPage, MEMBER);
      await memberPage.goto("/chat");
      await memberPage.getByRole("button", { name: new RegExp(channel) }).click();
      await expect(
        memberPage.getByRole("heading", { name: new RegExp(channel) }),
      ).toBeVisible({ timeout: 15_000 });
      await expect(memberPage.getByText(/^\d+ online$/)).toBeVisible({ timeout: 15_000 });
      await expect(page.getByText(/^\d+ online$/)).toBeVisible({ timeout: 15_000 });

      // Presence carries the client each connection came from (P2-T05).
      await page.getByText(/^\d+ online$/).click();
      const me = page.locator("li", { hasText: "(you)" });
      await expect(me).toBeVisible();
      await expect(me.getByLabel("Web")).toBeVisible();

      const text = `live hello ${Date.now()}`;
      await page.getByPlaceholder("Write a message").fill(text);
      await page.getByRole("button", { name: "Send" }).click();
      await expect(page.getByText(text, { exact: true })).toBeVisible();
      await expect(memberPage.getByText(text, { exact: true })).toBeVisible({
        timeout: 15_000,
      });
    } finally {
      await memberContext.close();
    }
  });

  test("a member reports a message and a moderator deletes it", async ({ page, browser }) => {
    await signIn(page);
    await page.goto("/chat");
    const channel = `e2e-mod-${Date.now()}`;
    await page.getByLabel("New channel").fill(channel);
    await page.getByLabel("Team").selectOption({ label: "Backend Squad" });
    await page.getByRole("button", { name: "Create", exact: true }).click();
    await expect(page.getByRole("heading", { name: new RegExp(channel) })).toBeVisible({
      timeout: 15_000,
    });

    const target = `report target ${Date.now()}`;
    await page.getByPlaceholder("Write a message").fill(target);
    await page.getByRole("button", { name: "Send" }).click();
    await expect(page.getByText(target, { exact: true })).toBeVisible();

    const memberContext = await browser.newContext();
    const memberPage = await memberContext.newPage();
    try {
      await signIn(memberPage, MEMBER);
      await memberPage.goto("/chat");
      await memberPage.getByRole("button", { name: new RegExp(channel) }).click();
      await expect(memberPage.getByText(target, { exact: true })).toBeVisible({
        timeout: 15_000,
      });

      const message = memberPage.locator("article", { hasText: target }).first();
      await message.getByRole("button", { name: "Report" }).click();
      const reportDrawer = memberPage.getByRole("dialog", { name: "Report a message" });
      await reportDrawer.getByLabel("Reason").selectOption("ABUSE");
      await reportDrawer.getByLabel("Details (optional)").fill("Please remove this");
      await reportDrawer.getByRole("button", { name: "Send report" }).click();
      await expect(reportDrawer).toHaveCount(0);

      await page.getByRole("button", { name: /Reports/ }).click();
      const queue = page.getByRole("dialog", { name: "Report queue" });
      await expect(queue.getByText("Please remove this")).toBeVisible({ timeout: 15_000 });
      await queue.getByRole("button", { name: "Delete message" }).click();
      await expect(queue.getByText("No open reports. The workspace is tidy.")).toBeVisible({
        timeout: 15_000,
      });
      await expect(memberPage.getByText("Message deleted").first()).toBeVisible({
        timeout: 15_000,
      });
    } finally {
      await memberContext.close();
    }
  });

  test("daily scrum posts one update and stores the reminder", async ({ page, browser }) => {
    await signIn(page);
    await page.goto("/chat");
    const channel = `e2e-scrum-${Date.now()}`;
    await page.getByLabel("New channel").fill(channel);
    await page.getByLabel("Team").selectOption({ label: "Backend Squad" });
    await page.getByRole("button", { name: "Create", exact: true }).click();
    await expect(page.getByRole("heading", { name: new RegExp(channel) })).toBeVisible({
      timeout: 15_000,
    });

    await page
      .locator("section")
      .getByRole("button", { name: "Daily scrum", exact: true })
      .click();
    const scrum = page.getByRole("dialog", { name: "Daily scrum" });
    await scrum.getByLabel("Yesterday").fill("Wrote the scheduler");
    await scrum.getByLabel("Today").fill("Ship the drawer");
    await scrum.getByLabel("Blockers").fill("None");
    await scrum.getByRole("button", { name: "Post update" }).click();
    await expect(scrum).toHaveCount(0);
    await expect(page.getByText("Wrote the scheduler", { exact: true })).toBeVisible();
    await expect(page.getByText("Ship the drawer", { exact: true })).toBeVisible();

    const memberContext = await browser.newContext();
    const memberPage = await memberContext.newPage();
    try {
      await signIn(memberPage, MEMBER);
      await memberPage.goto("/chat");
      await memberPage.getByRole("button", { name: new RegExp(channel) }).click();
      await expect(memberPage.getByText("Wrote the scheduler", { exact: true })).toBeVisible({
        timeout: 15_000,
      });
    } finally {
      await memberContext.close();
    }

    await page.locator("section").getByRole("button", { name: "Reminder" }).click();
    const reminder = page.getByRole("dialog", { name: "Daily scrum reminder" });
    await reminder.getByLabel("Post a prompt each day").check();
    await reminder.getByLabel("Time (UTC)").fill("09:30");
    await reminder.getByRole("button", { name: "Save reminder" }).click();
    await expect(reminder).toHaveCount(0);
    await expect(page.getByText("Daily scrum prompt at 09:30 UTC")).toBeVisible();

    await page.reload();
    await page.getByRole("button", { name: new RegExp(channel) }).click();
    await expect(page.getByText("Daily scrum prompt at 09:30 UTC")).toBeVisible({
      timeout: 15_000,
    });

    await page.locator("section").getByRole("button", { name: "Reminder" }).click();
    const cleanup = page.getByRole("dialog", { name: "Daily scrum reminder" });
    await cleanup.getByLabel("Post a prompt each day").uncheck();
    await cleanup.getByRole("button", { name: "Save reminder" }).click();
    await expect(cleanup).toHaveCount(0);
  });

  test("notification preferences save and reload", async ({ page }) => {
    await signIn(page);
    await page.goto("/me/notifications");
    await expect(
      page.getByRole("heading", { name: "Notifications", exact: true }),
    ).toBeVisible();

    const row = page.locator("li", { hasText: "Work assigned to me" });
    const email = row.getByLabel("Email");
    await expect(email).toBeChecked();
    await email.uncheck();
    await expect(email).not.toBeChecked();

    await page.reload();
    const reloaded = page.locator("li", { hasText: "Work assigned to me" });
    await expect(reloaded.getByLabel("Email")).not.toBeChecked();
    await reloaded.getByLabel("Email").check();
    await expect(reloaded.getByLabel("Email")).toBeChecked();
  });

  test("owner creates a team, adds and removes a member", async ({ page }) => {
    await signIn(page);
    await page.goto("/teams");
    await expect(page.getByRole("heading", { name: "Teams" })).toBeVisible();

    const name = `E2E team ${Date.now()}`;
    await page.getByRole("button", { name: "Create team" }).click();
    const drawer = page.getByRole("dialog", { name: "Create team" });
    await drawer.getByLabel("Team name").fill(name);
    await drawer.getByRole("button", { name: "Create team" }).click();
    await expect(page.getByRole("heading", { name, exact: true })).toBeVisible({
      timeout: 15_000,
    });

    const card = page.locator("section", { hasText: name }).first();
    const picker = card.getByLabel(`Add a member to ${name}`);
    const option = picker.locator("option").nth(1);
    const memberName = ((await option.textContent()) ?? "").split(" (")[0] ?? "";
    expect(memberName.length).toBeGreaterThan(0);
    await picker.selectOption({ index: 1 });
    await card.getByRole("button", { name: "Add", exact: true }).click();
    await expect(card.getByText(memberName, { exact: true })).toBeVisible();
    await card.getByRole("button", { name: `Remove ${memberName} from ${name}` }).click();
    await expect(card.getByText(memberName, { exact: true })).toHaveCount(0);
  });

  test("owner logs and deletes a manual timesheet entry", async ({ page }) => {
    await signIn(page);
    await page.goto("/timesheet");
    await expect(page.getByRole("heading", { name: "Timesheet" })).toBeVisible();

    const marker = `E2E manual ${Date.now()}`;
    await page.getByRole("button", { name: "Log time" }).first().click();
    const drawer = page.getByRole("dialog", { name: "Log time" });
    const sprint = drawer.locator("select").first();
    if ((await sprint.locator("option").count()) > 1) {
      await sprint.selectOption({ index: 1 });
    }
    await drawer.getByLabel("Comment").fill(marker);
    await drawer.getByRole("button", { name: "Add entry" }).click();
    await expect(drawer).toHaveCount(0);
    await expect(page.getByText(marker, { exact: true }).first()).toBeVisible({
      timeout: 15_000,
    });

    const row = page.locator("article").filter({ hasText: marker }).first();
    await row.getByRole("button", { name: "Delete entry" }).click();
    await page
      .getByRole("dialog", { name: "Delete this time entry?" })
      .getByRole("button", { name: "Delete entry" })
      .click();
    await expect(page.getByText(marker, { exact: true })).toHaveCount(0, { timeout: 15_000 });
  });

  test("owner deletes a pending screenshot inside the privacy window", async ({
    page,
    request,
  }) => {
    const owner = await apiLogin(request, OWNER.email);
    const auth = { Authorization: `Bearer ${owner.access_token}` };
    const key = crypto.randomBytes(32).toString("base64");
    const deviceResponse = await request.post(`${API}/monitor/devices`, {
      headers: auth,
      data: {
        name: "E2E capture device",
        platform: "WINDOWS",
        public_key: key,
        agent_version: "0.1.0",
      },
    });
    expect(deviceResponse.ok()).toBeTruthy();
    const device = (await deviceResponse.json()).data as { id: string };

    const workResponse = await request.post(`${API}/work/start`, {
      headers: auth,
      data: { device_id: device.id },
    });
    expect(workResponse.ok()).toBeTruthy();
    const work = (await workResponse.json()).data as { id: string };
    let monitorId = "";

    try {
      const monitorResponse = await request.post(`${API}/monitor/sessions/start`, {
        headers: auth,
        data: {
          work_session_id: work.id,
          device_id: device.id,
          agent_version: "0.1.0",
          platform: "WINDOWS",
        },
      });
      expect(monitorResponse.ok()).toBeTruthy();
      monitorId = ((await monitorResponse.json()).data as { id: string }).id;

      // 1x1 transparent PNG.
      const png = Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
        "base64",
      );
      const upload = await request.post(`${API}/monitor/screenshots`, {
        headers: auth,
        multipart: {
          session_id: monitorId,
          device_id: device.id,
          captured_at: new Date().toISOString(),
          width: "1",
          height: "1",
          file: { name: "capture.png", mimeType: "image/png", buffer: png },
        },
      });
      expect(upload.ok()).toBeTruthy();

      await signIn(page);
      await page.goto("/me/screenshots");
      await expect(page.getByRole("heading", { name: "My screenshots" })).toBeVisible();
      const capture = page.locator("article").filter({ hasText: "Pending" }).first();
      await expect(capture).toBeVisible({ timeout: 15_000 });
      await capture.getByRole("button", { name: "Delete" }).click();
      await page
        .getByRole("dialog", { name: "Delete this screenshot?" })
        .getByRole("button", { name: "Delete permanently" })
        .click();
      await expect(capture).toHaveCount(0, { timeout: 15_000 });
    } finally {
      if (monitorId) {
        await request.post(`${API}/monitor/sessions/${monitorId}/stop`, { headers: auth });
      }
      await request.post(`${API}/work/stop`, { headers: auth, data: { elapsed_seconds: 1 } });
      await request.delete(`${API}/monitor/devices/${device.id}`, { headers: auth });
    }
  });

  test("owner views the report hub and time/monitoring reports", async ({ page }) => {
    await signIn(page);
    await page.goto("/reports");
    await expect(page.getByRole("heading", { name: "Reports", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: /Time report/ })).toBeVisible();
    await expect(page.getByRole("link", { name: /Monitoring summary/ })).toBeVisible();

    await page.getByRole("link", { name: /Time report/ }).click();
    await expect(page).toHaveURL(/\/reports\/time/);
    await expect(page.getByRole("heading", { name: "Time report" })).toBeVisible();
    await expect(page.getByText(/effective of .* tracked/)).toBeVisible();

    await page.goto("/reports/monitoring");
    await expect(page.getByRole("heading", { name: "Monitoring summary" })).toBeVisible();
  });
});
