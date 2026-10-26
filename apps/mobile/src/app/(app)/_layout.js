import { Stack } from "expo-router";
import { useTranslation } from "react-i18next";
import { fonts, useTheme } from "../../theme";

// شاشات المستخدم المسجّل: التبويبات، ثم الشاشات التي تُفتح فوقها.
export default function AppLayout() {
  const { t } = useTranslation();
  const { colors } = useTheme();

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
      <Stack.Screen name="rides/[id]" options={{ title: t("ride.title") }} />
    </Stack>
  );
}
