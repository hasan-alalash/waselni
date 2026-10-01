import { expect, test } from "@playwright/test";

test("pages are served with security headers", async ({ request }) => {
  const response = await request.get("/");
  const headers = response.headers();

  expect(headers["content-security-policy"]).toContain(
    "frame-ancestors 'none'",
  );
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["x-frame-options"]).toBe("DENY");
  expect(headers["x-powered-by"]).toBeUndefined();
});

for (const path of ["/", "/rides?from=a", "/login", "/register"]) {
  test(`content security policy does not block ${path}`, async ({ page }) => {
    const violations = [];
    page.on("console", (message) => {
      if (message.text().includes("Content Security Policy")) {
        violations.push(message.text());
      }
    });

    await page.goto(path);
    await page.waitForLoadState("networkidle");

    expect(violations).toEqual([]);
  });
}

test("unknown routes render the Arabic not-found page", async ({ page }) => {
  const response = await page.goto("/no-such-page");

  expect(response.status()).toBe(404);
  await expect(page.getByText("الصفحة غير موجودة")).toBeVisible();
});
