"use client";

import posthog from "posthog-js";

// أحداث الاستخدام إلى PostHog. لا يحدث شيء دون NEXT_PUBLIC_POSTHOG_KEY.
// الخصائص أرقام وأنواع فقط؛ لا نصوص يكتبها المستخدم ولا بيانات تعرّفه.
const enabled = Boolean(process.env.NEXT_PUBLIC_POSTHOG_KEY);

export function track(event, properties = {}) {
  if (!enabled) return;

  try {
    posthog.capture(event, properties);
  } catch {
    // الإحصائيات لا يجب أن تعطل أي إجراء.
  }
}

// يربط الأحداث بالحساب عبر معرّفه فقط، ويفصلها عند تسجيل الخروج.
export function identifyUser(user) {
  if (!enabled) return;

  try {
    if (user?._id) {
      posthog.identify(user._id, { role: user.role || "user" });
    } else if (posthog._isIdentified?.()) {
      posthog.reset();
    }
  } catch {
    // تجاهل.
  }
}
