import { Stack } from "expo-router";
import { useTranslation } from "react-i18next";
import { fonts, useTheme } from "../../theme";

// وضع الزائر: تصفح الرحلات بلا حساب. الحجز والنشر يطلبان تسجيل الدخول.
export default function GuestLayout() {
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
      <Stack.Screen name="browse" options={{ title: t("guest.title") }} />
      <Stack.Screen name="browse-results" options={{ title: t("results.title") }} />
      <Stack.Screen name="browse-ride" options={{ title: t("ride.title") }} />
    </Stack>
  );
}
