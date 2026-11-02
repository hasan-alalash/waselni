import { Alert } from "react-native";
import * as SecureStore from "expo-secure-store";

// تشخيص مؤقت لنسخ المعاينة: يحفظ آخر خطأ JavaScript غير ملتقَط قبل أن يغلق التطبيق،
// ويعرضه مرة واحدة عند الفتح التالي، لنعرف سبب الإغلاق دون كابل أو سجلات.
const KEY = "waselni.lastCrash";

export function installCrashLog() {
  const utils = globalThis.ErrorUtils;
  if (!utils?.setGlobalHandler) return;
  const previous = utils.getGlobalHandler?.();
  utils.setGlobalHandler((error, isFatal) => {
    const text = `${isFatal ? "fatal" : "error"}: ${error?.message || error}\n${String(error?.stack || "").slice(0, 600)}`;
    SecureStore.setItemAsync(KEY, text.slice(0, 1800)).catch(() => {});
    previous?.(error, isFatal);
  });
}

export async function showLastCrash() {
  try {
    const text = await SecureStore.getItemAsync(KEY);
    if (!text) return;
    await SecureStore.deleteItemAsync(KEY);
    Alert.alert("خطأ سابق (للمطوّر)", text);
  } catch {
    // لا يهم.
  }
}
