export async function sendExternalNotification({
  email,
  phone,
  subject,
  message,
}) {
  const tasks = [];

  if (
    email &&
    process.env.RESEND_API_KEY &&
    process.env.NOTIFICATION_FROM_EMAIL
  ) {
    tasks.push(
      fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: process.env.NOTIFICATION_FROM_EMAIL,
          to: [email],
          subject,
          text: message,
        }),
      }),
    );
  }

  if (
    phone &&
    process.env.TWILIO_ACCOUNT_SID &&
    process.env.TWILIO_AUTH_TOKEN &&
    process.env.TWILIO_FROM_PHONE
  ) {
    const credentials = Buffer.from(
      `${process.env.TWILIO_ACCOUNT_SID}:${process.env.TWILIO_AUTH_TOKEN}`,
    ).toString("base64");
    const body = new URLSearchParams({
      To: phone,
      From: process.env.TWILIO_FROM_PHONE,
      Body: message,
    });

    tasks.push(
      fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${process.env.TWILIO_ACCOUNT_SID}/Messages.json`,
        {
          method: "POST",
          headers: {
            Authorization: `Basic ${credentials}`,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body,
        },
      ),
    );
  }

  const results = await Promise.allSettled(tasks);
  let delivered = 0;

  for (const result of results) {
    if (result.status === "fulfilled" && result.value.ok) {
      delivered += 1;
    } else {
      console.error(
        "[notifications] تعذر إرسال إشعار خارجي:",
        result.status === "fulfilled"
          ? `HTTP ${result.value.status}`
          : result.reason?.message || result.reason,
      );
    }
  }

  return delivered;
}

export function isEmailDeliveryConfigured() {
  return Boolean(
    process.env.RESEND_API_KEY && process.env.NOTIFICATION_FROM_EMAIL,
  );
}
