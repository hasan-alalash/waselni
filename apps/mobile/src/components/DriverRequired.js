import { View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import Ionicons from "@expo/vector-icons/Ionicons";
import { AppText, Banner, Button, Card } from "./ui";
import KeyboardScroll from "./KeyboardScroll";
import { spacing, useTheme } from "../theme";

const STEPS = ["driverGate.step1", "driverGate.step2", "driverGate.step3"];

/**
 * تظهر بدل شاشة نشر الرحلة لمن لم توثَّق رخصته: شرح الخطوات وزر يفتح التوثيق.
 * status: none | pending | rejected (approved لا تصل إلى هنا). الخادم يرفض النشر
 * أيضاً (DRIVER_NOT_VERIFIED)، فهذه واجهة لا حماية.
 */
export default function DriverRequired({ status = "none", note = "" }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const pending = status === "pending";

  return (
    <KeyboardScroll
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg, paddingTop: spacing.xxl }}
    >
      <Animated.View entering={FadeInDown.duration(400)} style={{ alignItems: "center", gap: spacing.md }}>
        <View
          style={{
            width: 104,
            height: 104,
            borderRadius: 52,
            backgroundColor: colors.accentSoft,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Ionicons name={pending ? "time" : "shield-checkmark"} size={52} color={colors.accentText} />
        </View>
        <AppText weight="bold" size={24} center>
          {t(`driverGate.title_${status}`)}
        </AppText>
        <AppText muted center>
          {t(`driverGate.text_${status}`)}
        </AppText>
      </Animated.View>

      {status === "rejected" && Boolean(note) && <Banner type="warning" message={note} />}

      <Animated.View entering={FadeInDown.delay(150).duration(400)} style={{ gap: spacing.lg }}>
        <Card>
          {STEPS.map((key, index) => (
            <View key={key} style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
              <View
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 15,
                  backgroundColor: colors.softBrand,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <AppText weight="bold" color={colors.brand}>
                  {index + 1}
                </AppText>
              </View>
              <AppText style={{ flex: 1 }}>{t(key)}</AppText>
            </View>
          ))}
        </Card>

        <Button
          title={t(`driverGate.action_${status}`)}
          icon={pending ? "eye-outline" : "shield-checkmark-outline"}
          onPress={() => router.push("/account/driver")}
        />
        <Button title={t("common.back")} variant="ghost" onPress={() => router.back()} />
      </Animated.View>
    </KeyboardScroll>
  );
}
