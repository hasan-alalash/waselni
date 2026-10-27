import { useEffect } from "react";
import { Stack } from "expo-router";
import { useTranslation } from "react-i18next";
import { fonts, useTheme } from "../../theme";
import { useLiveUpdates, useNotificationHandling } from "../../lib/useNotifications";
import { restoreTracking } from "../../lib/tracking";

// شاشات المستخدم المسجّل: التبويبات، ثم الشاشات التي تُفتح فوقها.
export default function AppLayout() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  useNotificationHandling();
  useLiveUpdates();

  // مشاركة موقع بدأت قبل إعادة فتح التطبيق: تُستعاد حالتها أو تُنهى.
  useEffect(() => {
    restoreTracking();
  }, []);

  return (
    <Stack
      screenOptions={{
        headerShadowVisible: false,
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.foreground,
        headerTitleStyle: { fontFamily: fonts.semibold },
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="confirm-email" options={{ title: t("auth.verifyTitle") }} />
      <Stack.Screen name="rides/results" options={{ title: t("results.title") }} />
      <Stack.Screen name="rides/new" options={{ title: t("create.title") }} />
      <Stack.Screen name="rides/[id]" options={{ title: t("ride.title") }} />
      <Stack.Screen name="chat/[bookingId]" options={{ headerShown: false }} />
      <Stack.Screen name="my-rides" options={{ title: t("myRides.title") }} />
      <Stack.Screen name="requests" options={{ title: t("requests.title") }} />
      <Stack.Screen name="review" options={{ title: t("review.title"), presentation: "modal" }} />
    </Stack>
  );
}
