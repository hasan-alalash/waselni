import { View } from "react-native";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import Ionicons from "@expo/vector-icons/Ionicons";
import { AppText, Banner, BrandMark, Button, Screen } from "../../components/ui";
import { useAuth } from "../../lib/auth";
import { spacing, useTheme } from "../../theme";

const POINTS = [
  ["search-outline", "welcome.point1"],
  ["shield-checkmark-outline", "welcome.point2"],
  ["navigate-outline", "welcome.point3"],
];

export default function Welcome() {
  const router = useRouter();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { notice, clearNotice } = useAuth();

  function go(path) {
    clearNotice();
    router.push(path);
  }

  return (
    <Screen scroll>
      <View style={{ flex: 1, justifyContent: "center", gap: spacing.xl }}>
        <View style={{ alignItems: "center", gap: spacing.md }}>
          <BrandMark size={88} />
          <AppText weight="bold" size={32}>
            {t("common.appName")}
          </AppText>
          <AppText muted center>
            {t("welcome.tagline")}
          </AppText>
        </View>

        <Banner type="info" message={notice} />

        <View style={{ gap: spacing.md }}>
          {POINTS.map(([icon, key]) => (
            <View key={key} style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
              <View
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 12,
                  backgroundColor: colors.softBrand,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Ionicons name={icon} size={22} color={colors.brand} />
              </View>
              <AppText style={{ flex: 1 }}>{t(key)}</AppText>
            </View>
          ))}
        </View>
      </View>

      <View style={{ gap: spacing.sm, marginTop: spacing.xl }}>
        <Button title={t("welcome.createAccount")} onPress={() => go("/register")} />
        <Button title={t("welcome.signIn")} variant="secondary" onPress={() => go("/login")} />
      </View>
    </Screen>
  );
}
