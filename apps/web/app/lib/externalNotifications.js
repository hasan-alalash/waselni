import { isEmailDeliveryConfigured, sendEmail } from "@/app/lib/mailer";

// قنوات الهاتف: واتساب (الأساس، عبر Twilio) ثم الرسائل النصية كاحتياط.
// كلاهما يستخدم حساب Twilio نفسه؛ واتساب يحتاج TWILIO_WHATSAPP_FROM إضافة إليه.
function twilioConfigured() {
  return Boolean(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN);
}

export function whatsappConfigured() {
  return twilioConfigured() && Boolean(process.env.TWILIO_WHATSAPP_FROM);
}

export function smsConfigured() {
  return twilioConfigured() && Boolean(process.env.TWILIO_FROM_PHONE);
}

export function phoneMessagingConfigured() {
  return whatsappConfigured() || smsConfigured();
}

function whatsappAddress(value) {
  return value.startsWith("whatsapp:") ? value : `whatsapp:${value}`;
}

async function postToTwilio(fields, label) {
  const credentials = Buffer.from(
    `${process.env.TWILIO_ACCOUNT_SID}:${process.env.TWILIO_AUTH_TOKEN}`,
  ).toString("base64");

  try {
    const response = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${process.env.TWILIO_ACCOUNT_SID}/Messages.json`,
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${credentials}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams(fields),
      },
    );

    if (!response.ok) {
      // نص خطأ Twilio يشرح السبب (رقم غير منضم للتجربة، قالب غير معتمد...).
      const detail = await response.text().catch(() => "");
      throw new Error(`Twilio HTTP ${response.status} ${detail.slice(0, 300)}`);
    }

    return true;
  } catch (error) {
    console.error(`[notifications] تعذر إرسال ${label}:`, error.message);
    return false;
  }
}

function sendSms({ phone, message }) {
  return postToTwilio(
    { To: phone, From: process.env.TWILIO_FROM_PHONE, Body: message },
    "الرسالة النصية",
  );
}

/**
 * رسالة واتساب. المراسلة التي يبدؤها النشاط التجاري (رمز التوثيق، بلاغ الطوارئ)
 * تتطلب في الإنتاج قالباً معتمداً من واتساب: يُمرَّر معرّفه في template.sid
 * ومتغيراته في template.variables ({ 1: "..." }). بدون قالب يُرسل النص الحر،
 * وهو يعمل في بيئة التجربة (sandbox) أو خلال 24 ساعة من آخر رسالة من المستلم.
 */
export function sendWhatsApp({ phone, message, template }) {
  const fields = {
    To: whatsappAddress(phone),
    From: whatsappAddress(process.env.TWILIO_WHATSAPP_FROM),
  };

  if (template?.sid) {
    fields.ContentSid = template.sid;
    fields.ContentVariables = JSON.stringify(template.variables || {});
  } else {
    fields.Body = message;
  }

  return postToTwilio(fields, "رسالة واتساب");
}

// يرسل إلى الهاتف بأفضل قناة متاحة: واتساب ثم SMS إن فشل أو لم يُضبط.
export async function sendToPhone({ phone, message, whatsappTemplate }) {
  if (whatsappConfigured()) {
    if (await sendWhatsApp({ phone, message, template: whatsappTemplate })) {
      return true;
    }
  }

  if (smsConfigured()) {
    return sendSms({ phone, message });
  }

  return false;
}

// إشعارات اختيارية عن الحجوزات: تُرسل فقط عبر القنوات المضبوطة.
export async function sendExternalNotification({
  email,
  phone,
  subject,
  message,
  whatsappTemplate,
}) {
  const tasks = [];

  if (email && isEmailDeliveryConfigured()) {
    tasks.push(sendEmail({ to: email, subject, text: message }));
  }

  if (phone && phoneMessagingConfigured()) {
    tasks.push(sendToPhone({ phone, message, whatsappTemplate }));
  }

  const results = await Promise.all(tasks);
  return results.filter(Boolean).length;
}
