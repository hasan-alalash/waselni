// تأكيد البريد الإلكتروني موقوف مؤقتاً: الحساب الجديد يدخل التطبيق مباشرة.
// لإعادة تفعيله ضع NEXT_PUBLIC_REQUIRE_EMAIL_VERIFICATION=true في متغيرات
// البيئة ثم أعد تشغيل الخادم (المتغير يُقرأ في الخادم والمتصفح معاً).
export const EMAIL_VERIFICATION_REQUIRED =
  process.env.NEXT_PUBLIC_REQUIRE_EMAIL_VERIFICATION === "true";
