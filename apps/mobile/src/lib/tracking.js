import { useSyncExternalStore } from "react";
import { isRunningInExpoGo } from "expo";
import * as Location from "expo-location";
import * as SecureStore from "expo-secure-store";
import * as TaskManager from "expo-task-manager";
import { api } from "./session";
import { onReconnect } from "./network";
import { Notifications } from "./push";

// مشاركة السائق لموقعه المباشر عبر خدمة أمامية (Foreground Service) يبدؤها
// بنفسه: إشعار ظاهر طوال المشاركة، وتعمل والشاشة مقفلة، دون إذن الموقع في
// الخلفية (ACCESS_BACKGROUND_LOCATION). لا تعمل في Expo Go.
//
// يُستورد هذا الملف في التخطيط الجذر حتى تُعرَّف المهمة قبل أي شيء
// (شرط expo-task-manager).

export const TRACKING_TASK = "waselni-ride-location";
const STATE_KEY = "waselni.tracking";
// كل 5 ثوانٍ كالموقع؛ حد الخادم 40 تحديثاً في الدقيقة.
const SEND_INTERVAL_MS = 5000;
// توقف تلقائي إن نسي السائق إنهاء المشاركة.
const AUTO_STOP_AFTER_ARRIVAL_MS = 2 * 60 * 60 * 1000;
const AUTO_STOP_WITHOUT_ARRIVAL_MS = 12 * 60 * 60 * 1000;
// أخطاء تعني أن المشاركة لم تعد ممكنة لهذه الرحلة.
const FATAL_CODES = ["RIDE_NOT_ACTIVE", "FORBIDDEN", "NOT_FOUND", "TOO_EARLY", "UNAUTHENTICATED"];

export const trackingAvailable = !isRunningInExpoGo();

// الحالة: rideId المشارَك، status (idle | starting | sharing)، آخر إرسال،
// وهل ينتظر موقع إرساله بعد انقطاع الشبكة.
let state = { rideId: null, stopAt: 0, status: "idle", lastSentAt: null, waiting: false, error: "" };
let pending = null;
let sending = false;
const listeners = new Set();

function setState(changes) {
  state = { ...state, ...changes };
  listeners.forEach((listener) => listener());
}

async function save() {
  if (state.rideId) {
    await SecureStore.setItemAsync(STATE_KEY, JSON.stringify({ rideId: state.rideId, stopAt: state.stopAt }));
  } else {
    await SecureStore.deleteItemAsync(STATE_KEY);
  }
}

async function readSaved() {
  try {
    const saved = await SecureStore.getItemAsync(STATE_KEY);
    return saved ? JSON.parse(saved) : null;
  } catch {
    return null;
  }
}

// يرسل أحدث موقع فقط: المواقع الأقدم لا قيمة لها للتتبع المباشر.
async function flush() {
  if (sending || !pending || !state.rideId) return;
  sending = true;
  const { rideId } = state;
  const position = pending;
  pending = null;

  try {
    await api.post(`/api/rides/${rideId}/location`, position);
    setState({ lastSentAt: new Date(), waiting: false, error: "", status: "sharing" });
  } catch (error) {
    if (error.status === 0) {
      // لا شبكة: يبقى الموقع (أو أحدث منه) بانتظار العودة.
      pending ||= position;
      setState({ waiting: true });
    } else if (FATAL_CODES.includes(error.code)) {
      await stopTracking({ silent: true });
      setState({ error: error.message });
    } else {
      setState({ error: error.message });
    }
  } finally {
    sending = false;
  }
}

if (trackingAvailable) {
  TaskManager.defineTask(TRACKING_TASK, async ({ data, error }) => {
    if (error) return;
    // أعاد أندرويد تشغيل JavaScript والخدمة ما زالت تعمل: تُقرأ الحالة المحفوظة،
    // وإن لم توجد فلا رحلة نشارك لها وتتوقف الخدمة.
    if (!state.rideId) {
      const saved = await readSaved();
      if (!saved?.rideId) {
        await Location.stopLocationUpdatesAsync(TRACKING_TASK).catch(() => {});
        return;
      }
      setState({ rideId: saved.rideId, stopAt: saved.stopAt || 0, status: "sharing" });
    }
    if (state.stopAt && Date.now() > state.stopAt) {
      await stopTracking();
      return;
    }
    const location = data?.locations?.[data.locations.length - 1];
    if (!location) return;
    const { latitude, longitude, heading, speed } = location.coords;
    pending = {
      lat: latitude,
      lng: longitude,
      ...(Number.isFinite(heading) && heading >= 0 ? { heading } : {}),
      ...(Number.isFinite(speed) && speed >= 0 ? { speed } : {}),
    };
    await flush();
  });

  onReconnect(() => flush());
}

/**
 * يبدأ المشاركة لرحلة. ride: { _id, date, expectedArrival }.
 * يرمي Error برسالة عربية إن رُفض الإذن.
 */
export async function startTracking(ride, messages) {
  if (!trackingAvailable) return;
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== "granted") throw new Error(messages.permission);
  // إشعار الخدمة يظهر على أندرويد 13+ فقط بإذن الإشعارات؛ المشاركة تعمل بدونه.
  await Notifications?.requestPermissionsAsync().catch(() => {});

  const end = ride.expectedArrival
    ? new Date(ride.expectedArrival).getTime() + AUTO_STOP_AFTER_ARRIVAL_MS
    : new Date(ride.date).getTime() + AUTO_STOP_WITHOUT_ARRIVAL_MS;

  // رحلة أخرى قيد المشاركة: تتوقف أولاً.
  if (state.rideId && state.rideId !== ride._id) await stopTracking();

  setState({ rideId: ride._id, stopAt: end, status: "starting", lastSentAt: null, waiting: false, error: "" });
  await save();

  await Location.startLocationUpdatesAsync(TRACKING_TASK, {
    accuracy: Location.Accuracy.High,
    timeInterval: SEND_INTERVAL_MS,
    distanceInterval: 0,
    pausesUpdatesAutomatically: false,
    foregroundService: {
      notificationTitle: messages.notificationTitle,
      notificationBody: messages.notificationBody,
      notificationColor: "#0b5bd3",
      // إغلاق التطبيق من قائمة التطبيقات يوقف المشاركة؛ قفل الشاشة لا يوقفها.
      killServiceOnDestroy: true,
    },
  });
}

export async function stopTracking({ silent = false } = {}) {
  const rideId = state.rideId;
  pending = null;
  setState({ rideId: null, stopAt: 0, status: "idle", lastSentAt: null, waiting: false });
  await save().catch(() => {});
  if (trackingAvailable && (await Location.hasStartedLocationUpdatesAsync(TRACKING_TASK).catch(() => false))) {
    await Location.stopLocationUpdatesAsync(TRACKING_TASK).catch(() => {});
  }
  if (rideId && !silent) {
    await api.del(`/api/rides/${rideId}/location`).catch(() => {});
  }
}

// عند فتح التطبيق: يستعيد حالة مشاركة ما زالت تعمل، أو يوقف بقايا مشاركة انتهت.
export async function restoreTracking() {
  if (!trackingAvailable) return;
  const parsed = await readSaved();
  const running = await Location.hasStartedLocationUpdatesAsync(TRACKING_TASK).catch(() => false);

  if (parsed?.rideId && running && (!parsed.stopAt || Date.now() < parsed.stopAt)) {
    setState({ rideId: parsed.rideId, stopAt: parsed.stopAt, status: "sharing" });
    return;
  }
  if (running || parsed?.rideId) {
    state = { ...state, rideId: parsed?.rideId || null };
    await stopTracking();
  }
}

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const getState = () => state;

export function useTrackingState() {
  return useSyncExternalStore(subscribe, getState, getState);
}
