import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { AppText, Banner, BrandMark, Card, Screen } from "../../../components/ui";
import { useAuth } from "../../../lib/auth";
import { spacing } from "../../../theme";

export default function Home() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const firstName = (user?.name || "").split(" ")[0];

  return (
    <Screen scroll edges={["top"]}>
      <View style={{ gap: spacing.lg }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
          <BrandMark size={44} />
          <View style={{ flex: 1 }}>
            <AppText weight="bold" size={22}>
              {t("home.greeting", { name: firstName })}
            </AppText>
            <AppText muted>{t("home.subtitle")}</AppText>
          </View>
        </View>
        <Card>
          <Banner type="info" message={t("home.searchSoon")} />
        </Card>
      </View>
    </Screen>
  );
}
