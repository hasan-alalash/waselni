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

test("chat connects to Ably when realtime is enabled", async ({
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

  let messageFetches = 0;
  await page.route(`**/api/bookings/${bookingId}/messages`, (route) => {
    messageFetches += 1;
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ messages: [] }),
    });
  });

  const requestedChannels = [];
  await page.route("**/api/realtime/token**", (route) => {
    requestedChannels.push(
      new URL(route.request().url()).searchParams.get("channels"),
    );
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        channels: [`user:${userId}`, `booking:${bookingId}`],
        tokenRequest: {
          keyName: "test.key",
          ttl: 3600000,
          capability: JSON.stringify({
            [`booking:${bookingId}`]: ["subscribe"],
          }),
          clientId: userId,
          timestamp: Date.now(),
          nonce: "nonce",
          mac: "mac",
        },
      }),
    });
  });

  // Ably يبادل طلب التوكن بتوكن عبر HTTPS ثم يفتح WebSocket. كلاهما وهمي
  // هنا؛ المهم أن CSP تسمح بهما وأن المكتبة تُحمَّل.
  const tokenExchanges = [];
  await page.route(/ably.*\/keys\/.*\/requestToken/, (route) => {
    tokenExchanges.push(route.request().url());
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({
        token: "fake-token",
        keyName: "test.key",
        issued: Date.now(),
        expires: Date.now() + 3600000,
        capability: JSON.stringify({
          [`booking:${bookingId}`]: ["subscribe"],
        }),
        clientId: userId,
      }),
    });
  });
  // يكفي من بروتوكول Ably: CONNECTED (4)، ثم ATTACHED (11) رداً على ATTACH (10)،
  // ثم MESSAGE (15) عند الطلب.
  const sockets = [];
  let attachedChannel = null;
  let server = null;
  await page.routeWebSocket(/ably/, (socket) => {
    sockets.push(socket.url());
    server = socket;
    socket.send(
      JSON.stringify({
        action: 4,
        connectionId: "c1",
        connectionKey: "k1",
        connectionDetails: {
          connectionKey: "k1",
          clientId: userId,
          maxMessageSize: 65536,
          connectionStateTtl: 120000,
          maxIdleInterval: 0,
        },
      }),
    );
    socket.onMessage((raw) => {
      const message = JSON.parse(raw);
      if (message.action === 10) {
        attachedChannel = message.channel;
        socket.send(
          JSON.stringify({ action: 11, channel: message.channel, flags: 0 }),
        );
      }
    });
  });
  const cspErrors = [];
  page.on("console", (message) => {
    if (/Content Security Policy/i.test(message.text())) {
      cspErrors.push(message.text());
    }
  });

  await page.goto(`/bookings/${bookingId}/chat`);

  await expect.poll(() => sockets.length).toBeGreaterThan(0);
  expect(tokenExchanges.length).toBeGreaterThan(0);
  expect(sockets[0]).toMatch(/^wss:\/\/[^/]*ably/);
  expect(requestedChannels[0]).toBe(`booking:${bookingId}`);
  expect(cspErrors).toEqual([]);

  // حدث «رسالة جديدة» يجعل المحادثة تجلب الرسائل فوراً بدل انتظار الاستطلاع.
  await expect.poll(() => attachedChannel).toBe(`booking:${bookingId}`);
  // جلب إعادة الاتصال (تغيّر connected) يجب أن ينتهي قبل العدّ.
  await page.waitForTimeout(1000);
  const before = messageFetches;
  server.send(
    JSON.stringify({
      action: 15,
      channel: `booking:${bookingId}`,
      id: "msg1",
      connectionSerial: 0,
      timestamp: Date.now(),
      messages: [{ id: "msg1:0", name: "message", data: { id: "m1" } }],
    }),
  );
  await expect
    .poll(() => messageFetches, { timeout: 3000 })
    .toBeGreaterThan(before);
});
