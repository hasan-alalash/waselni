import { Linking, Pressable, View } from "react-native";
import { useTranslation } from "react-i18next";
import Ionicons from "@expo/vector-icons/Ionicons";
import { formatDay, formatTime } from "@waselni/shared/format";
import { AppText, Badge, Button, Card, SectionTitle } from "./ui";
import { FamilyShare, SosButton } from "./RideSafety";
import { formatDistance, formatDuration } from "../lib/geo";
import { spacing, useTheme } from "../theme";

// محطات الرحلة بأوقاتها. وقت المحطات تقديري من أزمنة أقسام الطريق إن توفرت.
function buildTimeline(ride, route, t) {
  const departure = new Date(ride.date).getTime();
  const stopPoints = ride.stopPoints || [];
  const legs = route?.legs || [];
  const canEstimateStops = stopPoints.length > 0 && legs.length === stopPoints.length + 1;
  const stopNames = stopPoints.length > 0 ? stopPoints.map((stop) => stop.name) : ride.stops || [];
  let elapsedSeconds = 0;

  const stops = stopNames.map((name, index) => {
    if (canEstimateStops) elapsedSeconds += legs[index].duration;
    return {
      kind: "mid",
      name,
      time: canEstimateStops ? departure + elapsedSeconds * 1000 : null,
      estimated: true,
      note: t("ride.stopNote"),
    };
  });

  const arrival = ride.expectedArrival
    ? new Date(ride.expectedArrival).getTime()
    : route
      ? departure + route.duration * 1000
      : null;

  return [
    { kind: "start", name: ride.from, time: departure, tag: t("ride.departureTag") },
    ...stops,
    { kind: "end", name: ride.to, time: arrival, estimated: !ride.expectedArrival, tag: t("ride.arrivalTag") },
  ];
}

/** تفاصيل المسار: خط زمني للانطلاق والمحطات والوصول مع المسافة والمدة. */
export function RouteTimeline({ ride, route }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const items = buildTimeline(ride, route, t);

  return (
    <Card>
      <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: spacing.sm }}>
        <View style={{ flex: 1 }}>
          <SectionTitle>{t("ride.timeline")}</SectionTitle>
        </View>
        {route && (
          <View style={{ flexDirection: "row", gap: spacing.xs }}>
            <Badge tone="brand" icon="navigate-outline" label={formatDistance(route.distance)} />
            <Badge tone="brand" icon="time-outline" label={formatDuration(route.duration)} />
          </View>
        )}
      </View>

      <View style={{ marginTop: spacing.sm }}>
        {items.map((item, index) => {
          const last = index === items.length - 1;
          const dot = item.kind === "end" ? colors.success : item.kind === "mid" ? colors.muted : colors.brand;
          return (
            <View key={`${item.name}-${index}`} style={{ flexDirection: "row", gap: spacing.md }}>
              <View style={{ alignItems: "center", width: 16 }}>
                <View
                  style={{
                    width: item.kind === "mid" ? 10 : 14,
                    height: item.kind === "mid" ? 10 : 14,
                    marginTop: 6,
                    borderRadius: 7,
                    backgroundColor: item.kind === "mid" ? colors.surface : dot,
                    borderWidth: 2,
                    borderColor: dot,
                  }}
                />
                {!last && <View style={{ flex: 1, width: 2, backgroundColor: colors.line, marginVertical: 2 }} />}
              </View>
              <View style={{ flex: 1, gap: 2, paddingBottom: last ? 0 : spacing.md }}>
                <AppText weight="bold" size={14} color={colors.brand}>
                  {item.time ? formatTime(item.time) : "—"}
                  {item.time && item.estimated ? <AppText muted size={12}> {t("ride.approx")}</AppText> : null}
                </AppText>
                <AppText weight={item.kind === "mid" ? "semibold" : "bold"}>{item.name}</AppText>
                {Boolean(item.note) && (
                  <AppText muted size={13}>
                    {item.note}
                  </AppText>
                )}
                {Boolean(item.tag) && (
                  <View style={{ flexDirection: "row" }}>
                    <Badge tone={item.kind === "end" ? "green" : "brand"} label={item.tag} />
                  </View>
                )}
              </View>
            </View>
          );
        })}
      </View>

      {ride.tripType === "round-trip" && Boolean(ride.returnDate) && (
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: spacing.sm,
            padding: spacing.md,
            borderRadius: 12,
            backgroundColor: colors.surface2,
          }}
        >
          <Ionicons name="calendar-outline" size={18} color={colors.muted} />
          <AppText size={14}>
            {t("ride.returnTrip", { day: formatDay(ride.returnDate), time: formatTime(ride.returnDate) })}
          </AppText>
        </View>
      )}
    </Card>
  );
}

function SummaryRow({ icon, label, children, last, danger }) {
  const { colors } = useTheme();
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.sm,
        paddingVertical: spacing.sm,
        borderBottomWidth: last ? 0 : 1,
        borderColor: colors.line,
      }}
    >
      <Ionicons name={icon} size={18} color={colors.muted} />
      <AppText muted size={14} style={{ flex: 1 }}>
        {label}
      </AppText>
      <AppText weight="semibold" size={14} color={danger ? colors.danger : undefined} style={{ flexShrink: 1, textAlign: "left" }}>
        {children}
      </AppText>
    </View>
  );
}

/** ملخص الرحلة: التاريخ والمقاعد والمركبة والأمتعة والقواعد وطريقة تأكيد الحجز. */
export function SummaryCard({ ride }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const car = [ride.carType, ride.carModel].filter(Boolean).join(" ");
  const seats =
    ride.availableSeats < 1
      ? t("ride.seatsFull")
      : t("ride.seatsAvailable", { count: ride.availableSeats });

  return (
    <Card>
      <SectionTitle>{t("ride.summary")}</SectionTitle>
      <View>
        <SummaryRow icon="calendar-outline" label={t("ride.sumDate")}>
          {formatDay(ride.date)}
        </SummaryRow>
        <SummaryRow icon="people-outline" label={t("ride.sumSeats")} danger={ride.availableSeats <= 2}>
          {seats}
        </SummaryRow>
        <SummaryRow icon="car-sport-outline" label={t("ride.sumCar")}>
          {[car, ride.carColor].filter(Boolean).join(" · ")}
        </SummaryRow>
        <SummaryRow icon="briefcase-outline" label={t("ride.sumLuggage")}>
          {ride.luggageLimit > 0 ? t("ride.luggage", { count: ride.luggageLimit }) : t("ride.noLuggage")}
        </SummaryRow>
        <SummaryRow icon="flame-outline" label={t("ride.sumSmoking")}>
          {ride.allowsSmoking ? t("ride.allowed") : t("ride.notAllowed")}
        </SummaryRow>
        <SummaryRow icon="paw-outline" label={t("ride.sumPets")}>
          {ride.allowsPets ? t("ride.allowedF") : t("ride.notAllowedF")}
        </SummaryRow>
        <SummaryRow icon="musical-notes-outline" label={t("ride.sumMusic")}>
          {ride.allowsMusic ? t("ride.allowedF") : t("ride.notAllowedF")}
        </SummaryRow>
        <SummaryRow icon="checkmark-circle-outline" label={t("ride.sumConfirm")} last>
          {ride.bookingMode === "automatic" ? t("ride.confirmAuto") : t("ride.confirmManual")}
        </SummaryRow>
      </View>

      {Boolean(ride.notes) && (
        <View style={{ padding: spacing.md, borderRadius: 12, backgroundColor: colors.surface2 }}>
          <AppText size={14}>{ride.notes}</AppText>
        </View>
      )}
    </Card>
  );
}

/**
 * ميزات السلامة: ما يضمنه التطبيق في كل رحلة، وأدوات المشاركين (الطوارئ وتتبع
 * العائلة)، والاتصال بالطوارئ ومشاركة الرحلة لغيرهم.
 */
export function SafetyCard({ ride, driver, participant, inProgress, onShare }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const points = [
    driver.isVerifiedDriver ? t("safety.pointVerified") : t("safety.pointUnverified"),
    t("safety.pointTracking"),
    t("safety.pointChat"),
  ];

  return (
    <Card>
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
        <Ionicons name="shield-checkmark" size={20} color={colors.success} />
        <SectionTitle>{t("safety.features")}</SectionTitle>
      </View>

      <View style={{ gap: spacing.sm }}>
        {points.map((text) => (
          <View key={text} style={{ flexDirection: "row", alignItems: "flex-start", gap: spacing.sm }}>
            <Ionicons name="checkmark-circle" size={18} color={colors.success} style={{ marginTop: 3 }} />
            <AppText size={14} style={{ flex: 1 }}>
              {text}
            </AppText>
          </View>
        ))}
      </View>

      {participant && inProgress && <SosButton ride={ride} />}
      {participant && ride.status === "active" && <FamilyShare ride={ride} />}

      {!participant && <Button title={t("safety.shareRide")} icon="share-social-outline" variant="secondary" onPress={onShare} />}
      {!(participant && inProgress) && (
        <Pressable
          onPress={() => Linking.openURL("tel:112")}
          accessibilityRole="button"
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: spacing.sm,
            padding: spacing.md,
            borderRadius: 14,
            backgroundColor: colors.tintRed,
          }}
        >
          <Ionicons name="call" size={18} color={colors.textRed} />
          <AppText weight="semibold" color={colors.textRed}>
            {t("safety.callEmergency")}
          </AppText>
        </Pressable>
      )}
    </Card>
  );
}
