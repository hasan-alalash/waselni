import { useEffect } from "react";
import { useRouter } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./session";
import { useAuth } from "./auth";
import { useRealtimeChannel } from "./realtime";
import { Notifications, notificationHref, registerForPush } from "./push";

// عدد الإشعارات غير المقروءة لشارة التبويب.
export function useUnreadCount() {
  const { data } = useQuery({
    queryKey: ["notifications-count"],
    queryFn: () => api.get("/api/notifications?count=1"),
    refetchInterval: 60 * 1000,
  });
  return data?.unreadCount || 0;
}

// عدد الرسائل غير المقروءة لشارة تبويب المحادثات.
export function useUnreadMessages() {
  const { data } = useQuery({
    queryKey: ["messages-count"],
    queryFn: () => api.get("/api/messages?count=1"),
    refetchInterval: 60 * 1000,
  });
  return data?.unreadCount || 0;
}

/**
 * قناة user:<id>: كل إشعار جديد (ومنه أول رسالة في محادثة) يحدّث العدّادات
 * والقوائم فوراً، دون انتظار الاستطلاع. يعمل في Expo Go أيضاً.
 */
export function useLiveUpdates() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  useRealtimeChannel(
    user ? `user:${user._id}` : null,
    (event, data) => {
      if (event !== "notification") return;
      if (data?.type === "announcement") queryClient.invalidateQueries({ queryKey: ["announcements"] });
      queryClient.invalidateQueries({ queryKey: ["notifications-count"] });
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      if (data?.type === "new-message") {
        queryClient.invalidateQueries({ queryKey: ["messages-count"] });
        queryClient.invalidateQueries({ queryKey: ["conversations"] });
      } else {
        queryClient.invalidateQueries({ queryKey: ["my-bookings"] });
        queryClient.invalidateQueries({ queryKey: ["requests"] });
      }
    },
    Boolean(user),
  );
}

/**
 * يُستدعى مرة في تخطيط المستخدم المسجّل:
 * - يسجّل الجهاز للإشعارات.
 * - يفتح شاشة الإشعار عند الضغط عليه، سواء كان التطبيق مفتوحاً أو في
 *   الخلفية أو مغلقاً تماماً (getLastNotificationResponse عند الفتح).
 * - يحدّث القوائم فور وصول إشعار والتطبيق مفتوح.
 */
export function useNotificationHandling() {
  const router = useRouter();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!Notifications) return undefined; // Expo Go
    registerForPush();

    function open(response) {
      const data = response?.notification?.request?.content?.data;
      if (!data) return;
      router.push(notificationHref(data));
      Notifications.clearLastNotificationResponse();
    }

    // التطبيق فُتح من إشعار وهو مغلق.
    const last = Notifications.getLastNotificationResponse();
    if (last) open(last);

    const tapped = Notifications.addNotificationResponseReceivedListener(open);
    const received = Notifications.addNotificationReceivedListener(() => {
      queryClient.invalidateQueries({ queryKey: ["announcements"] });
      queryClient.invalidateQueries({ queryKey: ["notifications-count"] });
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      queryClient.invalidateQueries({ queryKey: ["my-bookings"] });
      queryClient.invalidateQueries({ queryKey: ["requests"] });
      queryClient.invalidateQueries({ queryKey: ["messages-count"] });
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
    });

    return () => {
      tapped.remove();
      received.remove();
    };
  }, [router, queryClient]);
}
