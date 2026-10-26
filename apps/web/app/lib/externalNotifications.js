import { isEmailDeliveryConfigured, sendEmail } from "@/app/lib/mailer";

async function sendSms({ phone, message }) {
  const credentials = Buffer.from(
    `${process.env.TWILIO_ACCOUNT_SID}:${process.env.TWILIO_AUTH_TOKEN}`,
  ).toString("base64");
  const body = new URLSearchParams({
    To: phone,
    From: process.env.TWILIO_FROM_PHONE,
    Body: message,
  });

  try {
    const response = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${process.env.TWILIO_ACCOUNT_SID}/Messages.json`,
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${credentials}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body,
      },
    );

    if (!response.ok) {
      throw new Error(`Twilio HTTP ${response.status}`);
    }

    return true;
  } catch (error) {
    console.error("[notifications] تعذر إرسال الرسالة النصية:", error.message);
    return false;
  }
}

// إشعارات اختيارية عن الحجوزات: تُرسل فقط عبر القنوات المضبوطة.
export async function sendExternalNotification({
  email,
  phone,
  subject,
  message,
}) {
  const tasks = [];

  if (email && isEmailDeliveryConfigured()) {
    tasks.push(sendEmail({ to: email, subject, text: message }));
  }

  if (
    phone &&
    process.env.TWILIO_ACCOUNT_SID &&
    process.env.TWILIO_AUTH_TOKEN &&
    process.env.TWILIO_FROM_PHONE
  ) {
    tasks.push(sendSms({ phone, message }));
  }

  const results = await Promise.all(tasks);
  return results.filter(Boolean).length;
}
