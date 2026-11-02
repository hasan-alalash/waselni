import { Stack } from "expo-router";
import { useTranslation } from "react-i18next";
import { fonts, useTheme } from "../../theme";

// الشاشة الأولى للزائر هي welcome (أول شاشة معلنة هنا).
export default function AuthLayout() {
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
      <Stack.Screen name="welcome" options={{ headerShown: false }} />
      <Stack.Screen name="intro" options={{ headerShown: false }} />
      <Stack.Screen name="login" options={{ headerShown: false }} />
      <Stack.Screen name="register" options={{ headerShown: false }} />
      <Stack.Screen name="verify-email" options={{ title: t("auth.verifyTitle") }} />
      <Stack.Screen name="forgot-password" options={{ title: t("auth.forgotTitle") }} />
    </Stack>
  );
}
