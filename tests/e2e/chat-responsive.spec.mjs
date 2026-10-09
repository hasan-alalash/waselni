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

test("chat shows read receipts and sends quick replies optimistically", async ({
  page,
  context,
}) => {
  const userId = "507f1f77bcf86cd799439012";
  const token = jwt.sign(
    { id: userId },
    process.env.JWT_SECRET || "e2e-test-secret",
  );
  await context.addCookies([
    { name: "token", value: token, domain: "localhost", path: "/" },
  ]);

  await page.route("**/api/profile", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ user: { _id: userId, name: "راكب" } }),
    }),
  );

  let releasePost;
  const postGate = new Promise((resolve) => {
    releasePost = resolve;
  });

  await page.route(`**/api/bookings/${bookingId}/messages`, async (route) => {
    if (route.request().method() === "GET") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          messages: [
            {
              _id: "m0",
              body: "أهلاً",
              sender: { _id: userId, name: "راكب" },
              createdAt: "2026-10-01T10:00:00.000Z",
              readAt: "2026-10-01T10:01:00.000Z",
            },
          ],
        }),
      });
    }

    // الرد يتأخر حتى نتأكد أن الرسالة ظهرت قبله بحالة «جارٍ الإرسال…».
    await postGate;
    return route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify({
        message: {
          _id: "m1",
          body: "في الطريق",
          sender: userId,
          createdAt: "2026-10-01T10:02:00.000Z",
          readAt: null,
        },
      }),
    });
  });

  await page.goto(`/bookings/${bookingId}/chat`);
  await expect(page.getByLabel("مقروءة")).toBeVisible();

  await page
    .getByLabel("ردود سريعة")
    .getByRole("button", { name: "في الطريق" })
    .click();
  await expect(page.getByText("جارٍ الإرسال…")).toBeVisible();

  releasePost();
  await expect(page.getByText("جارٍ الإرسال…")).toHaveCount(0);
  await expect(page.getByLabel("أُرسلت")).toBeVisible();
});

test("mobile home has no horizontal overflow", async ({ page }) => {
  await page.goto("/");
  const dimensions = await page.evaluate(() => ({
    width: document.documentElement.scrollWidth,
    viewport: window.innerWidth,
  }));
  expect(dimensions.width).toBeLessThanOrEqual(dimensions.viewport + 1);
});
