import { Share, View } from "react-native";
import Animated, { FadeInDown, ZoomIn } from "react-native-reanimated";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import Ionicons from "@expo/vector-icons/Ionicons";
import { formatDay, formatPrice, formatTime } from "@waselni/shared/format";
import { AppText, Badge, Button, Card } from "./ui";
import GradientFill from "./GradientFill";
import KeyboardScroll from "./KeyboardScroll";
import { API_URL } from "../lib/session";
import { spacing, useTheme } from "../theme";

/**
 * شاشة النجاح بعد نشر رحلة (أو حفظ تعديلها): تأكيد واضح، ملخص الرحلة، وما
 * يمكن فعله بعدها. تحل محل Alert العادي الذي كان يغطي تفاصيل الرحلة.
 */
export default function RidePublished({ ride, count = 1, edited = false, onView, onHome }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  function share() {
    const text = `${t("share.message", { from: ride.from, to: ride.to })} · ${formatDay(ride.date)} ${formatTime(ride.date)}`;
    Share.share({ message: `${text}\n${API_URL}/rides/${ride._id}` }).catch(() => {});
  }

  const title = edited ? t("published.editedTitle") : count > 1 ? t("published.titleMany", { count }) : t("published.title");
  const subtitle = edited ? t("published.editedText") : t("published.text");

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <StatusBar style="light" />
      <KeyboardScroll contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, spacing.lg) + spacing.lg }}>
        <View
          style={{
            overflow: "hidden",
            alignItems: "center",
            gap: spacing.sm,
            paddingTop: insets.top + spacing.xxl,
            paddingBottom: spacing.xxl + spacing.lg,
            paddingHorizontal: spacing.lg,
            borderBottomLeftRadius: 40,
            borderBottomRightRadius: 40,
          }}
        >
          <GradientFill from="#0c2461" to="#1747b8" />
          <Animated.View
            entering={ZoomIn.springify().damping(12)}
            style={{
              width: 108,
              height: 108,
              borderRadius: 54,
              backgroundColor: "rgba(255,255,255,0.16)",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <View
              style={{
                width: 76,
                height: 76,
                borderRadius: 38,
                backgroundColor: colors.success,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Ionicons name="checkmark" size={46} color="#fff" />
            </View>
          </Animated.View>
          <Animated.View entering={FadeInDown.delay(150).duration(400)} style={{ alignItems: "center", gap: spacing.xs }}>
            <AppText weight="bold" size={26} color="#fff" center>
              {title}
            </AppText>
            <AppText color="#fff" center style={{ opacity: 0.85 }}>
              {subtitle}
            </AppText>
          </Animated.View>
        </View>

        <Animated.View
          entering={FadeInDown.delay(300).duration(450)}
          style={{ paddingHorizontal: spacing.lg, marginTop: -spacing.xl, gap: spacing.lg }}
        >
          <Card>
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <View style={{ flex: 1 }}>
                <AppText weight="bold" size={22}>
                  {formatTime(ride.date)}
                </AppText>
                <AppText muted size={14}>
                  {formatDay(ride.date)}
                </AppText>
              </View>
              <AppText weight="bold" size={22} color={colors.brand}>
                {formatPrice(ride.price)}
              </AppText>
            </View>

            <View style={{ flexDirection: "row", gap: spacing.md }}>
              <View style={{ alignItems: "center", paddingTop: 6 }}>
                <View style={{ width: 12, height: 12, borderRadius: 6, borderWidth: 3, borderColor: colors.brand }} />
                <View style={{ width: 2, flex: 1, minHeight: 26, backgroundColor: colors.lineStrong }} />
                <Ionicons name="location" size={18} color={colors.danger} />
              </View>
              <View style={{ flex: 1, justifyContent: "space-between", gap: spacing.md }}>
                <AppText weight="semibold" size={16}>
                  {ride.from}
                </AppText>
                <AppText weight="semibold" size={16}>
                  {ride.to}
                </AppText>
              </View>
            </View>

            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
              <Badge tone="green" icon="people-outline" label={t("rides.seatsLeft", { count: ride.availableSeats ?? ride.seats })} />
              {ride.bookingMode === "automatic" && <Badge tone="brand" icon="flash-outline" label={t("rides.instant")} />}
              {ride.womenOnly && <Badge tone="pink" icon="woman-outline" label={t("rides.womenOnly")} />}
            </View>
          </Card>

          {!edited && (
            <Card style={{ flexDirection: "row", alignItems: "flex-start", gap: spacing.md }}>
              <Ionicons name="notifications-outline" size={22} color={colors.brand} style={{ marginTop: 2 }} />
              <View style={{ flex: 1, gap: 2 }}>
                <AppText weight="semibold">{t("published.nextTitle")}</AppText>
                <AppText muted size={14}>
                  {t("published.nextText")}
                </AppText>
              </View>
            </Card>
          )}

          <View style={{ gap: spacing.sm }}>
            <Button title={t("published.view")} icon="car-outline" onPress={onView} />
            <Button title={t("published.share")} icon="share-social-outline" variant="secondary" onPress={share} />
            <Button title={t("published.home")} variant="ghost" onPress={onHome} />
          </View>
        </Animated.View>
      </KeyboardScroll>
    </View>
  );
}
