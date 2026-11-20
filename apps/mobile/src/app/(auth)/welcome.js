import { View } from "react-native";
import { Redirect, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import Ionicons from "@expo/vector-icons/Ionicons";
import { AppText, Banner, BrandMark, Button } from "../../components/ui";
import { useAuth } from "../../lib/auth";
import { useIntroSeen } from "../../lib/intro";
import { spacing, useTheme } from "../../theme";

const POINTS = [
  ["search-outline", "welcome.point1"],
  ["shield-checkmark-outline", "welcome.point2"],
  ["navigate-outline", "welcome.point3"],
];

export default function Welcome() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { notice, clearNotice } = useAuth();
  const introSeen = useIntroSeen();

  // أول فتح للتطبيق: الجولة التعريفية ثم هذه الشاشة.
  if (introSeen === null) return null;
  if (!introSeen) return <Redirect href="/intro" />;

  function go(path) {
    clearNotice();
    router.push(path);
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <StatusBar style="light" />

      <View
        style={{
          backgroundColor: colors.brand,
          borderBottomLeftRadius: 40,
          borderBottomRightRadius: 40,
          paddingTop: insets.top + spacing.xxl,
          paddingBottom: spacing.xxl,
          paddingHorizontal: spacing.lg,
          alignItems: "center",
          gap: spacing.sm,
        }}
      >
        <BrandMark size={88} />
        <AppText weight="bold" size={34} color={colors.onBrand}>
          {t("common.appName")}
        </AppText>
        <AppText color={colors.onBrand} center style={{ opacity: 0.9 }}>
          {t("welcome.tagline")}
        </AppText>
      </View>

      <View style={{ flex: 1, padding: spacing.lg, paddingBottom: Math.max(insets.bottom, spacing.lg), gap: spacing.lg }}>
        <Banner type="info" message={notice} />

        <View style={{ flex: 1, justifyContent: "center", gap: spacing.lg }}>
          {POINTS.map(([icon, key]) => (
            <View key={key} style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
              <View
                style={{
                  width: 46,
                  height: 46,
                  borderRadius: 14,
                  backgroundColor: colors.softBrand,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Ionicons name={icon} size={24} color={colors.brand} />
              </View>
              <AppText style={{ flex: 1 }}>{t(key)}</AppText>
            </View>
          ))}
        </View>

        <View style={{ gap: spacing.sm }}>
          <Button title={t("welcome.createAccount")} onPress={() => go("/register")} />
          <Button title={t("welcome.signIn")} variant="secondary" onPress={() => go("/login")} />
          <Button title={t("welcome.browseAsGuest")} variant="ghost" icon="search-outline" onPress={() => go("/browse")} />
        </View>
      </View>
    </View>
  );
}
