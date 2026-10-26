import { after } from "next/server";
import {
  checkPushReceipts,
  deliverPush,
  recordNotifications,
} from "@/app/lib/push";
import { channels, isRealtimeEnabled, publish } from "@/app/lib/realtime";

// الإرسال الجماعي (كالإعلانات) لا يُنشر على القنوات الشخصية؛ يكفيه Push والقائمة.
const MAX_REALTIME_RECIPIENTS = 50;

/**
 * المدخل الوحيد لإنشاء الإشعارات. يحفظ الإشعار داخل التطبيق فوراً، ثم يرسل
 * Push إلى أجهزة المستلمين بعد الرد داخل after() حسب تفضيلاتهم.
 *
 * notify(recipients, { type, ride, message, inApp })
 * - recipients: معرّف واحد أو مصفوفة (تُزال المكررات).
 * - inApp: false يرسل Push فقط دون حفظ إشعار جديد.
 */
export async function notify(recipients, payload) {
  const { recipientIds, notificationIds } = await recordNotifications(
    recipients,
    payload,
  );

  if (recipientIds.length === 0) return;

  after(async () => {
    // قناة user:<id> تحدّث عدّاد الإشعارات في التطبيق فوراً.
    if (
      isRealtimeEnabled() &&
      recipientIds.length <= MAX_REALTIME_RECIPIENTS
    ) {
      await Promise.all(
        recipientIds.map((id) =>
          publish(channels.user(id), "notification", {
            type: payload.type,
            rideId: payload.ride ? payload.ride.toString() : null,
          }),
        ),
      );
    }

    try {
      await deliverPush(recipientIds, payload, { notificationIds });
      await checkPushReceipts();
    } catch (error) {
      console.error("تعذر إرسال إشعارات Push", error);
    }
  });
}
