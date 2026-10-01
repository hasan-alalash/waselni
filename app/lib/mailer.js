function getSmtpConfig() {
  const { SMTP_HOST, SMTP_USER, SMTP_PASS } = process.env;

  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) {
    return null;
  }

  const port = Number(process.env.SMTP_PORT) || 587;

  return {
    host: SMTP_HOST,
    port,
    secure: port === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
    from: process.env.SMTP_FROM || SMTP_USER,
  };
}

function getResendConfig() {
  const { RESEND_API_KEY, NOTIFICATION_FROM_EMAIL } = process.env;

  if (!RESEND_API_KEY || !NOTIFICATION_FROM_EMAIL) {
    return null;
  }

  return { apiKey: RESEND_API_KEY, from: NOTIFICATION_FROM_EMAIL };
}

export function isEmailDeliveryConfigured() {
  return Boolean(getSmtpConfig() || getResendConfig());
}

// يعيد true عند تسليم الرسالة لمزوّد البريد. لا يرمي خطأً حتى لا يفشل الطلب
// الأصلي بسبب عطل في البريد.
export async function sendEmail({ to, subject, text }) {
  try {
    const smtp = getSmtpConfig();

    if (smtp) {
      const { default: nodemailer } = await import("nodemailer");
      const { from, ...transportOptions } = smtp;

      await nodemailer
        .createTransport(transportOptions)
        .sendMail({ from, to, subject, text });

      return true;
    }

    const resend = getResendConfig();

    if (resend) {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resend.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ from: resend.from, to: [to], subject, text }),
      });

      if (!response.ok) {
        throw new Error(`Resend HTTP ${response.status}`);
      }

      return true;
    }

    if (process.env.NODE_ENV === "production") {
      console.error(
        `[mailer] لم يُرسل البريد "${subject}": اضبط SMTP_* أو RESEND_API_KEY`,
      );
    } else {
      // في التطوير بدون مزوّد بريد تُطبع الرسالة في طرفية الخادم فقط.
      console.info(
        `\n[mailer] لا يوجد مزوّد بريد مضبوط. الرسالة إلى ${to}:\n${subject}\n${text}\n`,
      );
    }

    return false;
  } catch (error) {
    console.error(`[mailer] تعذر إرسال البريد "${subject}":`, error.message);
    return false;
  }
}
