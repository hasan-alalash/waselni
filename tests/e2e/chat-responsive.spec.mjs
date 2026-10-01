import jwt from "jsonwebtoken";
import { expect, test } from "@playwright/test";

const bookingId = "507f1f77bcf86cd799439011";

test("accepted booking opens the secure chat", async ({ page, context }) => {
  const token = jwt.sign(
    { id: "507f1f77bcf86cd799439012" },
    process.env.JWT_SECRET || "e2e-test-secret",
  );
  await context.addCookies([
    { name: "token", value: token, domain: "localhost", path: "/" },
  ]);

  await page.route(`**/api/bookings/${bookingId}/messages`, async (route) => {
    if (route.request().method() === "GET") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ messages: [] }),
      });
    }
    return route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify({
        message: { _id: "m1", body: "مرحبا", sender: { name: "سائق" } },
      }),
    });
  });

  await page.goto(`/bookings/${bookingId}/chat`);
  await page.getByPlaceholder("اكتب رسالة...").fill("مرحبا");
  await page.getByRole("button", { name: "إرسال" }).click();
  await expect(page.getByText("مرحبا")).toBeVisible();
});

test("mobile home has no horizontal overflow", async ({ page }) => {
  await page.goto("/");
  const dimensions = await page.evaluate(() => ({
    width: document.documentElement.scrollWidth,
    viewport: window.innerWidth,
  }));
  expect(dimensions.width).toBeLessThanOrEqual(dimensions.viewport + 1);
});
