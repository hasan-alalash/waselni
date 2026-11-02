import { useState } from "react";
import { Alert, Pressable, Switch, View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import Ionicons from "@expo/vector-icons/Ionicons";
import { formatDate, formatRating } from "@waselni/shared/format";
import { AppText, Avatar, Badge, Banner, Card, Chip } from "../../../components/ui";
import RideCard from "../../../components/RideCard";
import { ListEmpty } from "../../../components/ListStates";
import { mediaUrl } from "../../../lib/media";
import { api } from "../../../lib/session";
import { spacing, useTheme } from "../../../theme";
import KeyboardScroll from "../../../components/KeyboardScroll";

// المحفوظات: رحلات حفظتها، سائقون تتابعهم، وتنبيهات «أبلغني».
export default function Saved() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [tab, setTab] = useState("rides");
  const favorites = useQuery({ queryKey: ["favorites"], queryFn: () => api.get("/api/favorites") });
  const alerts = useQuery({ queryKey: ["ride-alerts"], queryFn: () => api.get("/api/ride-alerts") });

  return (
    <KeyboardScroll
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxl }}
    >
      <View style={{ flexDirection: "row", gap: spacing.sm }}>
        {["rides", "drivers", "alerts"].map((key) => (
          <Chip key={key} label={t(`saved.tab_${key}`)} selected={tab === key} onPress={() => setTab(key)} />
        ))}
      </View>

      {tab === "rides" && <SavedRides query={favorites} />}
      {tab === "drivers" && <FollowedDrivers query={favorites} />}
      {tab === "alerts" && <Alerts query={alerts} />}
    </KeyboardScroll>
  );
}

function SavedRides({ query }) {
  const { t } = useTranslation();
  const router = useRouter();
  const rides = query.data?.rides || [];
  if (rides.length === 0) {
    return <ListEmpty query={query} icon="bookmark-outline" title={t("saved.noRides")} text={t("saved.noRidesText")} />;
  }
  return (
    <View style={{ gap: spacing.md }}>
      {rides.map((ride) => (
        <RideCard key={ride._id} ride={ride} onPress={() => router.push({ pathname: "/rides/[id]", params: { id: ride._id } })} />
      ))}
    </View>
  );
}

function FollowedDrivers({ query }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const drivers = query.data?.drivers || [];

  const unfollow = useMutation({
    mutationFn: (id) => api.del(`/api/favorites?kind=driver&id=${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["favorites"] }),
  });

  if (drivers.length === 0) {
    return <ListEmpty query={query} icon="heart-outline" title={t("saved.noDrivers")} text={t("saved.noDriversText")} />;
  }
  return (
    <View style={{ gap: spacing.md }}>
      {drivers.map((driver) => (
        <Card key={driver._id} style={{ flexDirection: "row", alignItems: "center" }}>
          <Avatar uri={mediaUrl(driver.profileImage)} size={48} />
          <View style={{ flex: 1, gap: 2 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
              <AppText weight="semibold">{driver.name}</AppText>
              {driver.isVerifiedDriver && <Ionicons name="shield-checkmark" size={16} color={colors.success} />}
            </View>
            <AppText muted size={13}>
              ★ {formatRating(driver.rating)}
              {driver.city ? ` · ${driver.city}` : ""}
            </AppText>
            <AppText size={13} color={driver.upcomingRides ? colors.brand : colors.muted}>
              {t("saved.upcoming", { count: driver.upcomingRides || 0 })}
            </AppText>
          </View>
          <Pressable
            onPress={() => unfollow.mutate(driver._id)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={t("saved.unfollow")}
          >
            <Ionicons name="heart" size={24} color={colors.danger} />
          </Pressable>
        </Card>
      ))}
    </View>
  );
}

function Alerts({ query }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const alerts = query.data?.alerts || [];
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["ride-alerts"] });

  const toggle = useMutation({
    mutationFn: ({ id, active }) => api.patch(`/api/ride-alerts/${id}`, { active }),
    onSuccess: refresh,
  });
  const remove = useMutation({
    mutationFn: (id) => api.del(`/api/ride-alerts/${id}`),
    onSuccess: refresh,
  });

  function confirmRemove(alert) {
    Alert.alert(t("saved.deleteAlert"), `${alert.from} ← ${alert.to}`, [
      { text: t("common.cancel"), style: "cancel" },
      { text: t("saved.delete"), style: "destructive", onPress: () => remove.mutate(alert._id) },
    ]);
  }

  if (alerts.length === 0) {
    return <ListEmpty query={query} icon="notifications-outline" title={t("saved.noAlerts")} text={t("saved.noAlertsText")} />;
  }
  return (
    <View style={{ gap: spacing.md }}>
      <AppText muted size={13}>
        {t("saved.alertsHint")}
      </AppText>
      {(toggle.error || remove.error) && <Banner message={(toggle.error || remove.error).message} />}
      {alerts.map((alert) => (
        <Card key={alert._id}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
            <View style={{ flex: 1, gap: 2 }}>
              <AppText weight="semibold">
                {alert.from} ← {alert.to}
              </AppText>
              <AppText muted size={13}>
                {alert.dateStart ? formatDate(alert.dateStart) : t("search.anyDay")}
                {alert.womenOnly ? ` · ${t("rides.womenOnly")}` : ""}
              </AppText>
            </View>
            {alert.active && alert.availableNow > 0 && <Badge tone="green" label={t("saved.availableNow", { count: alert.availableNow })} />}
            <Switch
              value={alert.active}
              onValueChange={(active) => toggle.mutate({ id: alert._id, active })}
              trackColor={{ true: colors.brand, false: colors.lineStrong }}
              thumbColor={colors.surface}
            />
            <Pressable onPress={() => confirmRemove(alert)} hitSlop={8} accessibilityRole="button" accessibilityLabel={t("saved.delete")}>
              <Ionicons name="trash-outline" size={20} color={colors.danger} />
            </Pressable>
          </View>
        </Card>
      ))}
    </View>
  );
}
