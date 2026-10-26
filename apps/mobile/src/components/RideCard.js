import { Pressable, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useTranslation } from "react-i18next";
import { formatDay, formatPrice, formatRating, formatTime } from "@waselni/shared/format";
import { AppText, Avatar, Badge } from "./ui";
import { mediaUrl } from "../lib/media";
import { radius, spacing, useTheme } from "../theme";

// بطاقة رحلة في نتائج البحث وفي القوائم.
export default function RideCard({ ride, onPress }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const driver = ride.driver || {};
  const seats = ride.availableSeats;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        {
          backgroundColor: colors.surface,
          borderColor: colors.line,
          borderWidth: 1,
          borderRadius: radius.lg,
          padding: spacing.lg,
          gap: spacing.md,
          opacity: pressed ? 0.9 : 1,
        },
      ]}
    >
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: spacing.md }}>
        <View style={{ flex: 1, gap: 2 }}>
          <AppText weight="bold" size={18}>
            {formatTime(ride.date)}
          </AppText>
          <AppText muted size={13}>
            {formatDay(ride.date)}
          </AppText>
        </View>
        <AppText weight="bold" size={18} color={colors.brand}>
          {formatPrice(ride.price)}
        </AppText>
      </View>

      <View style={{ gap: spacing.xs }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
          <Ionicons name="ellipse-outline" size={12} color={colors.brand} />
          <AppText weight="semibold" style={{ flex: 1 }}>
            {ride.from}
          </AppText>
        </View>
        {ride.stops?.length > 0 && (
          <AppText muted size={13} style={{ paddingStart: 20 }}>
            {t("rides.via", { stops: ride.stops.join("، ") })}
          </AppText>
        )}
        <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
          <Ionicons name="location" size={12} color={colors.danger} />
          <AppText weight="semibold" style={{ flex: 1 }}>
            {ride.to}
          </AppText>
        </View>
      </View>

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
        <Badge
          tone={seats > 0 ? "green" : "amber"}
          icon="people-outline"
          label={seats > 0 ? t("rides.seatsLeft", { count: seats }) : t("rides.full")}
        />
        {ride.bookingMode === "automatic" && <Badge tone="brand" icon="flash-outline" label={t("rides.instant")} />}
        {ride.womenOnly && <Badge tone="pink" icon="woman-outline" label={t("rides.womenOnly")} />}
      </View>

      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: spacing.md }}>
        <Avatar uri={mediaUrl(driver.profileImage)} size={32} />
        <AppText weight="medium" style={{ flex: 1 }} numberOfLines={1}>
          {driver.name}
        </AppText>
        {driver.isVerifiedDriver && <Ionicons name="shield-checkmark" size={16} color={colors.success} />}
        <Ionicons name="star" size={14} color={colors.warning} />
        <AppText size={14}>{formatRating(driver.rating)}</AppText>
      </View>
    </Pressable>
  );
}
