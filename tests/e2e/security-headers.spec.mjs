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

for (const path of [
  "/",
  "/rides?from=a",
  "/login",
  "/register",
  "/help",
  "/privacy",
]) {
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

// متطلبات Google Play: صفحات عامة تُفتح دون تسجيل دخول، ومرتبطة من التذييل.
for (const [path, heading] of [
  ["/privacy", "سياسة الخصوصية"],
  ["/terms", "شروط الاستخدام"],
  ["/account-deletion", "حذف حسابك في وصلني"],
  ["/help", "المساعدة"],
]) {
  test(`${path} is public`, async ({ page }) => {
    const response = await page.goto(path);

    expect(response.status()).toBe(200);
    await expect(
      page.getByRole("heading", { level: 1, name: heading }),
    ).toBeVisible();
    await expect(
      page.getByRole("navigation", { name: "روابط الموقع" }).getByRole("link", {
        name: "الخصوصية",
      }),
    ).toBeVisible();
  });
}

test("help contact form sends a support message as a guest", async ({ page }) => {
  await page.route("**/api/profile", (route) =>
    route.fulfill({ json: { user: null } }),
  );
  await page.route("**/api/support", (route) =>
    route.fulfill({
      status: 201,
      json: { message: "وصلتنا رسالتك، وسنرد على بريدك قريباً" },
    }),
  );

  await page.goto("/help");
  await page.getByLabel("الاسم").fill("سارة");
  await page.getByLabel("البريد الإلكتروني").fill("sara@example.com");
  await page.getByLabel("رسالتك").fill("لا أستطيع الدخول إلى حسابي منذ أمس");
  await page.getByRole("button", { name: "إرسال" }).click();
  await expect(page.getByText("وصلتنا رسالتك")).toBeVisible();
});
