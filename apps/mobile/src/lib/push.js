import { Platform } from "react-native";
import Constants, { ExecutionEnvironment } from "expo-constants";
import { isRunningInExpoGo } from "expo";
import { api, APP_VERSION } from "./session";

// إشعارات Push عبر Expo. لا تعمل في Expo Go على أندرويد (تحتاج نسخة تطوير)،
// ولا بلا projectId من EAS (يُضاف إلى app.json بأمر eas init).

const isExpoGo = isRunningInExpoGo() || Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

// المكتبة ترمي خطأً بمجرد استيرادها في Expo Go (وحداتها الأصلية غير موجودة)،
// فلا تُحمَّل هناك أصلاً، ويحمي try أي بيئة أخرى تنقصها الوحدات.
function loadNotifications() {
  if (isExpoGo) return null;
  try {
    return require("expo-notifications");
  } catch {
    return null;
  }
}
export const Notifications = loadNotifications();
const projectId =
  Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId ?? null;

let registeredToken = null;

export function isPushSupported() {
  return Boolean(Notifications) && Boolean(projectId);
}

// الإشعار يظهر حتى والتطبيق مفتوح.
Notifications?.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/**
 * يطلب الإذن ويسجّل توكن الجهاز على الخادم (/api/devices). يُستدعى بعد كل دخول.
 * يعيد التوكن أو null (غير مدعوم، أو رفض المستخدم الإذن). لا يرمي.
 */
export async function registerForPush() {
  if (!isPushSupported()) return null;

  try {
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("default", {
        name: "وصلني",
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: "#1747b8",
      });
    }

    let { status } = await Notifications.getPermissionsAsync();
    if (status !== "granted") {
      ({ status } = await Notifications.requestPermissionsAsync());
    }
    if (status !== "granted") return null;

    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
    await api.post("/api/devices", {
      token,
      platform: Platform.OS === "android" ? "android" : "ios",
      appVersion: APP_VERSION,
    });
    registeredToken = token;
    return token;
  } catch (error) {
    console.warn("[push]", error?.message || error);
    return null;
  }
}

// قبل تسجيل الخروج (يحتاج الجلسة): يوقف إشعارات هذا الجهاز على الخادم.
export async function unregisterPush() {
  if (!registeredToken) return;
  const token = registeredToken;
  registeredToken = null;
  await api.del("/api/devices", { token }).catch(() => {});
}

/**
 * الشاشة التي يفتحها الإشعار حسب نوعه (data من الخادم: type, rideId).
 * يعيد href لـ Expo Router.
 */
export function notificationHref({ type, rideId } = {}) {
  switch (type) {
    case "booking-created":
      return "/requests";
    case "booking-status":
      return "/bookings";
    case "new-message":
      return "/messages";
    case "announcement":
      return "/";
    case "review-request":
      return "/reviews";
    case "ride-updated":
    case "ride-cancelled":
    case "ride-tracking":
    case "ride-alert":
    case "favorite-driver":
    case "ride-question":
      return rideId ? { pathname: "/rides/[id]", params: { id: rideId } } : "/notifications";
    default:
      return "/notifications";
  }
}
