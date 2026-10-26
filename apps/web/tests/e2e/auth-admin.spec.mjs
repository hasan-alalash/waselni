import { expect, test } from "@playwright/test";

test("Google provider is exposed by Auth.js", async ({ request }) => {
  const response = await request.get("/api/auth/providers");
  expect(response.ok()).toBeTruthy();
  const providers = await response.json();
  expect(providers.google).toBeDefined();
  expect(providers.google.callbackUrl).toContain("/api/auth/callback/google");
});

test("anonymous users cannot reach the admin page", async ({ page }) => {
  await page.goto("/admin");
  await expect(page).not.toHaveURL(/\/admin/);
  await expect(page).toHaveURL(/\/login/);
});
