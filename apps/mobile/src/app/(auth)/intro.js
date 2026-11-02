import { useState } from "react";
import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import Ionicons from "@expo/vector-icons/Ionicons";
import { AppText, BrandMark, Button } from "../../components/ui";
import { markIntroSeen } from "../../lib/intro";
import { radius, spacing, useTheme } from "../../theme";

const ICONS = ["search", "shield-checkmark", "car"];

// جولة تعريفية من ثلاث شاشات تظهر عند أول فتح للتطبيق.
export default function Intro() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [index, setIndex] = useState(0);
  const slides = t("intro.slides", { returnObjects: true });
  const last = index === slides.length - 1;
  const slide = slides[index];

  async function finish() {
    await markIntroSeen();
    router.replace("/welcome");
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <StatusBar style="light" />

      <View
        style={{
          flex: 1.1,
          backgroundColor: colors.brand,
          borderBottomLeftRadius: 40,
          borderBottomRightRadius: 40,
          paddingTop: insets.top + spacing.sm,
          paddingHorizontal: spacing.lg,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <BrandMark size={36} />
          {!last && (
            <Pressable onPress={finish} hitSlop={12} accessibilityRole="button">
              <AppText weight="medium" color={colors.onBrand}>
                {t("intro.skip")}
              </AppText>
            </Pressable>
          )}
        </View>

        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <View
            style={{
              width: 190,
              height: 190,
              borderRadius: 95,
              backgroundColor: "rgba(255,255,255,0.14)",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <View
              style={{
                width: 130,
                height: 130,
                borderRadius: 65,
                backgroundColor: colors.surface,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Ionicons name={ICONS[index]} size={64} color={colors.brand} />
            </View>
          </View>
        </View>
      </View>

      <View style={{ flex: 1, paddingHorizontal: spacing.xl, paddingBottom: Math.max(insets.bottom, spacing.lg), gap: spacing.lg }}>
        <View style={{ flex: 1, justifyContent: "center", gap: spacing.md }}>
          <AppText weight="bold" size={26} center>
            {slide.title}
          </AppText>
          <AppText muted center size={16}>
            {slide.text}
          </AppText>
        </View>

        <View style={{ flexDirection: "row", justifyContent: "center", gap: spacing.sm }}>
          {slides.map((_, position) => (
            <View
              key={position}
              style={{
                width: position === index ? 26 : 8,
                height: 8,
                borderRadius: radius.pill,
                backgroundColor: position === index ? colors.brand : colors.lineStrong,
              }}
            />
          ))}
        </View>

        <Button title={last ? t("intro.start") : t("intro.next")} onPress={last ? finish : () => setIndex(index + 1)} />
      </View>
    </View>
  );
}
