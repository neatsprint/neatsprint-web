import { expect, test } from "@playwright/test";

const OWNER = { email: "owner@acme-labs.com", password: "NeatSprint!2026" };

async function signIn(page: import("@playwright/test").Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(OWNER.email);
  await page.getByLabel("Password").fill(OWNER.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/admin\/users/);
}

test.describe("critical journeys", () => {
  test("owner signs in, opens the AUTH backlog and creates an item", async ({ page }) => {
    await signIn(page);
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
});
