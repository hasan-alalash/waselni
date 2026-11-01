import * as SecureStore from "expo-secure-store";
import Constants from "expo-constants";
import { Platform } from "react-native";
import { createApiClient } from "./apiClient";
import { xhrFetch } from "./xhrFetch";

// عنوان الخادم من apps/mobile/.env.local (EXPO_PUBLIC_API_URL). في التطوير
// يكون عنوان الحاسوب على الشبكة المحلية، مثل http://192.168.1.10:3000.
export const API_URL = (process.env.EXPO_PUBLIC_API_URL || "").replace(/\/+$/, "");

const REFRESH_TOKEN_KEY = "waselni.refreshToken";

// توكن التجديد في SecureStore (مشفّر بمفتاح النظام). توكن الوصول في الذاكرة فقط.
const tokenStore = {
  getRefreshToken: () => SecureStore.getItemAsync(REFRESH_TOKEN_KEY),
  setRefreshToken: (token) => SecureStore.setItemAsync(REFRESH_TOKEN_KEY, token),
  clear: () => SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY),
};

const sessionEndedListeners = new Set();

export function onSessionEnded(listener) {
  sessionEndedListeners.add(listener);
  return () => sessionEndedListeners.delete(listener);
}

export const api = createApiClient({
  baseUrl: API_URL,
  tokenStore,
  formFetchImpl: xhrFetch,
  onSessionEnded: (code) => sessionEndedListeners.forEach((listener) => listener(code)),
});

// نسخة التطبيق من app.json (في Expo Go تعيد مكتبات النسخة الأصلية نسخة Expo Go نفسها).
export const APP_VERSION = Constants.expoConfig?.version || "1.0.0";

// تظهر في «الأجهزة المسجّلة» على الموقع.
export function clientInfo() {
  return {
    deviceName: (Constants.deviceName || "").slice(0, 80),
    platform: Platform.OS === "android" || Platform.OS === "ios" ? Platform.OS : "other",
    appVersion: APP_VERSION,
  };
}
