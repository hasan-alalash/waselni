import { useSyncExternalStore } from "react";
import { AppState } from "react-native";
import NetInfo from "@react-native-community/netinfo";
import { focusManager, onlineManager } from "@tanstack/react-query";

// حالة الشبكة من النظام: TanStack Query يوقف الطلبات بلا إنترنت ويعيد
// جلبها عند العودة، ويحدّث البيانات حين يعود المستخدم إلى التطبيق.
// null من isInternetReachable تعني «لم يُفحص بعد»، فتُعدّ متصلة.
onlineManager.setEventListener((setOnline) =>
  NetInfo.addEventListener((state) => {
    setOnline(state.isConnected !== false && state.isInternetReachable !== false);
  }),
);

AppState.addEventListener("change", (status) => {
  focusManager.setFocused(status === "active");
});

const subscribe = (listener) => onlineManager.subscribe(listener);
const isOnline = () => onlineManager.isOnline();

export function useIsOnline() {
  return useSyncExternalStore(subscribe, isOnline, isOnline);
}

export function onReconnect(listener) {
  return onlineManager.subscribe((online) => {
    if (online) listener();
  });
}
