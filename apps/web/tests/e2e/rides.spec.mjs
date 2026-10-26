import { expect, test } from "@playwright/test";

const ride = {
  _id: "507f1f77bcf86cd799439011",
  from: "حلب",
  to: "دمشق",
  date: "2026-12-01T10:00:00.000Z",
  status: "active",
  seats: 3,
  availableSeats: 3,
  price: 150,
  carType: "Sedan",
  carModel: "Toyota Corolla",
  carColor: "أبيض",
  stops: [],
  fromLocation: { lat: 36.2, lng: 37.13 },
  toLocation: { lat: 33.51, lng: 36.29 },
  driver: { _id: "507f1f77bcf86cd799439012", name: "سائق تجريبي", rating: 4.8 },
};

test.beforeEach(async ({ page }) => {
  await page.route("**/api/rides?**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ rides: [ride] }),
    }),
  );
  await page.route(`**/api/rides/${ride._id}`, (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ ride }),
    }),
  );
});

test("searches rides and renders a result card", async ({ page }) => {
  await page.goto("/rides");
  await page.getByPlaceholder("مدينة أو حي الانطلاق").fill("حلب");
  await page.getByPlaceholder("مدينة أو حي الوصول").fill("دمشق");
  await page.getByRole("button", { name: "بحث عن الرحلات" }).click();
  const card = page.locator(`a[href="/rides/${ride._id}"]`);
  await expect(card).toBeVisible();
  await expect(card.getByText("150 ل.س")).toBeVisible();
  // البحث بمسار كامل يعرض «أبلغني عند توفر رحلة» تحت النتائج.
  await expect(page.getByRole("button", { name: "أبلغني" })).toBeVisible();
});

test("submits a booking from ride details", async ({ page }) => {
  await page.route("**/api/bookings", (route) => {
    if (route.request().method() === "POST") {
      return route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({ message: "تم إرسال طلب الحجز بنجاح" }),
      });
    }
    return route.continue();
  });

  await page.goto(`/rides/${ride._id}`);
  await page.getByRole("button", { name: "حجز مقعد" }).first().click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "تأكيد الحجز" })
    .click();
  await expect(page.getByText("تم إرسال طلب الحجز بنجاح")).toBeVisible();
});
