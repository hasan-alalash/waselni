import { useState } from "react";
import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import Ionicons from "@expo/vector-icons/Ionicons";
import { formatDay } from "@waselni/shared/format";
import { AppText, Banner, BrandMark, Button, Card, Chip, Screen, Stepper } from "../../../components/ui";
import PlaceInput from "../../../components/PlaceInput";
import { useAuth } from "../../../lib/auth";
import { upcomingDays } from "../../../lib/dates";
import { spacing, useTheme } from "../../../theme";
import KeyboardScroll from "../../../components/KeyboardScroll";

const DAYS = upcomingDays(10);

function dayLabel(index, date, t) {
  if (index === 0) return t("search.today");
  if (index === 1) return t("search.tomorrow");
  return formatDay(date).split("،")[0] + " " + date.getDate();
}

export default function Search() {
  const router = useRouter();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { user } = useAuth();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [date, setDate] = useState("");
  const [seats, setSeats] = useState(1);
  const [error, setError] = useState("");
  const firstName = (user?.name || "").split(" ")[0];

  function search() {
    if (!from.trim() && !to.trim()) {
      setError(t("search.needPlace"));
      return;
    }
    setError("");
    router.push({
      pathname: "/rides/results",
      params: { from: from.trim(), to: to.trim(), date, seats: String(seats) },
    });
  }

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
          <PlaceInput label={t("search.from")} value={from} onChange={setFrom} placeholder={t("search.fromPlaceholder")} icon="ellipse-outline" />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("search.swap")}
            onPress={() => {
              setFrom(to);
              setTo(from);
            }}
            hitSlop={8}
            style={{ alignSelf: "center", padding: spacing.xs, borderRadius: 20, backgroundColor: colors.softBrand }}
          >
            <Ionicons name="swap-vertical" size={20} color={colors.brand} />
          </Pressable>
          <PlaceInput label={t("search.to")} value={to} onChange={setTo} placeholder={t("search.toPlaceholder")} icon="location-outline" />

          <AppText weight="medium" size={14}>
            {t("search.when")}
          </AppText>
          <KeyboardScroll horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
            <Chip label={t("search.anyDay")} selected={!date} onPress={() => setDate("")} />
            {DAYS.map(({ key, date: day }, index) => (
              <Chip key={key} label={dayLabel(index, day, t)} selected={date === key} onPress={() => setDate(key)} />
            ))}
          </KeyboardScroll>

          <Stepper label={t("search.seats")} value={seats} onChange={setSeats} min={1} max={8} />

          <Banner message={error} />
          <Button title={t("search.button")} icon="search" onPress={search} />
        </Card>

        <Pressable
          accessibilityRole="button"
          onPress={() => router.push("/rides/new")}
          style={({ pressed }) => ({
            flexDirection: "row",
            alignItems: "center",
            gap: spacing.md,
            padding: spacing.lg,
            borderRadius: 16,
            borderWidth: 1,
            borderColor: colors.line,
            backgroundColor: colors.surface,
            opacity: pressed ? 0.85 : 1,
          })}
        >
          <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.softBrand, alignItems: "center", justifyContent: "center" }}>
            <Ionicons name="car-outline" size={24} color={colors.brand} />
          </View>
          <View style={{ flex: 1 }}>
            <AppText weight="bold">{t("create.newRide")}</AppText>
            <AppText muted size={13}>
              {t("create.newRideText")}
            </AppText>
          </View>
          <Ionicons name="chevron-back" size={20} color={colors.muted} />
        </Pressable>
      </View>
    </Screen>
  );
}
