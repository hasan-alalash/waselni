import "../i18n";
import { useEffect } from "react";
import { Linking, View } from "react-native";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import { useFonts } from "expo-font";
import { QueryClientProvider } from "@tanstack/react-query";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { useTranslation } from "react-i18next";
import "../lib/network";
import { installCrashLog, showLastCrash } from "../lib/crashLog";
// يعرّف مهمة التتبع في النطاق العام قبل أي شاشة (شرط expo-task-manager).
import "../lib/tracking";
import { queryClient } from "../lib/queryClient";
import { AuthProvider, useAuth } from "../lib/auth";
import { useAppConfig } from "../lib/version";
import { AppText, BrandMark, Button, Screen } from "../components/ui";
import AnimatedSplash from "../components/AnimatedSplash";
import { fontFiles, spacing, useTheme } from "../theme";

SplashScreen.preventAutoHideAsync().catch(() => {});
installCrashLog();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(fontFiles);

  useEffect(() => {
    showLastCrash();
  }, []);

  // الخط يُحمَّل قبل أي رسم حتى لا يظهر النص بخط النظام ثم يقفز.
  if (!fontsLoaded && !fontError) return null;

  return (
    <QueryClientProvider client={queryClient}>
      <KeyboardProvider>
        <AuthProvider>
          <StatusBar style="auto" />
          <RootNavigator />
        </AuthProvider>
      </KeyboardProvider>
    </QueryClientProvider>
  );
}

function RootNavigator() {
  const auth = useAuth();
  const { updateRequired, config } = useAppConfig();
  const { colors } = useTheme();

  // شاشة البداية المتحركة تغطي كل شيء حتى يجهز التطبيق، ثم تتلاشى.
  return (
    <>
      <Navigation auth={auth} updateRequired={updateRequired} config={config} colors={colors} />
      <AnimatedSplash ready={auth.status !== "loading"} />
    </>
  );
}

function Navigation({ auth, updateRequired, config, colors }) {
  if (auth.status === "loading") return null;
  if (updateRequired) return <UpdateRequired storeUrl={config?.storeUrl} />;
  if (auth.status === "offline") return <Offline onRetry={auth.retry} />;

  const signedIn = auth.status === "signedIn";

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(guest)" />
      </Stack.Protected>
    </Stack>
  );
}

function FullScreenMessage({ title, text, action }) {
  return (
    <Screen>
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.lg }}>
        <BrandMark size={72} />
        <AppText weight="bold" size={22} center>
          {title}
        </AppText>
        <AppText muted center>
          {text}
        </AppText>
        {action}
      </View>
    </Screen>
  );
}

function UpdateRequired({ storeUrl }) {
  const { t } = useTranslation();
  return (
    <FullScreenMessage
      title={t("update.title")}
      text={t("update.text")}
      action={
        storeUrl ? (
          <Button title={t("update.button")} onPress={() => Linking.openURL(storeUrl)} style={{ alignSelf: "stretch" }} />
        ) : null
      }
    />
  );
}

function Offline({ onRetry }) {
  const { t } = useTranslation();
  return (
    <FullScreenMessage
      title={t("offline.title")}
      text={t("offline.text")}
      action={<Button title={t("common.retry")} onPress={onRetry} style={{ alignSelf: "stretch" }} />}
    />
  );
}
