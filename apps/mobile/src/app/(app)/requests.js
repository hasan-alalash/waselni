import { useState } from "react";
import { Alert, FlatList, Linking, Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { bookingStatusLabels, formatDateTime, formatRating } from "@waselni/shared/format";
import { cancelReasonLabel } from "@waselni/shared/cancelReasons";
import { AppText, Avatar, Badge, Banner, Button, Chip, IconButton } from "../../components/ui";
import TripsSwitcher from "../../components/TripsSwitcher";
import { ListEmpty, ListFooter } from "../../components/ListStates";
import { useCursorList } from "../../lib/useCursorList";
import { mediaUrl } from "../../lib/media";
import { api } from "../../lib/session";
import { STATUS_TONES } from "../../lib/statusTone";
import { radius, spacing, useTheme } from "../../theme";
import { RevealCell } from "../../components/motion";

const FILTERS = ["open", "accepted", "all"];
const OPEN = ["pending", "waitlisted"];
const CHAT_STATUSES = ["accepted", "completed"];

// طلبات الحجز على رحلات السائق: قبول أو رفض، وبيانات التواصل بعد القبول.
export default function Requests() {
  const router = useRouter();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState("open");
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState("");
  const list = useCursorList(["requests"], "/api/bookings/requests", "bookings");

  const items = list.items.filter((booking) =>
    filter === "open" ? OPEN.includes(booking.status) : filter === "accepted" ? booking.status === "accepted" : true,
  );

  async function respond(booking, status) {
    setError("");
    setBusy(booking._id);
    try {
      await api.patch(`/api/bookings/${booking._id}`, { status });
      queryClient.invalidateQueries({ queryKey: ["requests"] });
      queryClient.invalidateQueries({ queryKey: ["ride", booking.ride?._id] });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(null);
    }
  }

  function confirmReject(booking) {
    Alert.alert(t("requests.rejectTitle"), t("requests.rejectText", { name: booking.passenger?.name }), [
      { text: t("common.cancel"), style: "cancel" },
      { text: t("requests.reject"), style: "destructive", onPress: () => respond(booking, "rejected") },
    ]);
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.md }}>
        <TripsSwitcher active="requests" />
      </View>
      <View style={{ flexDirection: "row", gap: spacing.sm, padding: spacing.lg, paddingBottom: 0 }}>
        {FILTERS.map((value) => (
          <Chip key={value} label={t(`requests.filter_${value}`)} selected={filter === value} onPress={() => setFilter(value)} />
        ))}
      </View>
      {error ? (
        <View style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.md }}>
          <Banner message={error} />
        </View>
      ) : null}
      <FlatList
        CellRendererComponent={RevealCell}
        data={items}
        keyExtractor={(booking) => booking._id}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, flexGrow: 1 }}
        onEndReached={list.loadMore}
        onEndReachedThreshold={0.5}
        refreshing={list.isRefetching && !list.isFetchingNextPage}
        onRefresh={() => list.refetch()}
        ListEmptyComponent={<ListEmpty query={list} icon="mail-unread-outline" title={t("requests.empty")} />}
        ListFooterComponent={<ListFooter query={list} />}
        renderItem={({ item }) => {
          const passenger = item.passenger || {};
          const ride = item.ride || {};
          return (
            <View style={{ backgroundColor: colors.surface, borderColor: colors.line, borderWidth: 1, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md }}>
              <AppText
                weight="semibold"
                onPress={() => router.push({ pathname: "/rides/[id]", params: { id: ride._id } })}
              >
                {ride.from} ← {ride.to} · {formatDateTime(ride.date)}
              </AppText>
              <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
                <Pressable
                  onPress={() => passenger._id && router.push({ pathname: "/users/[id]", params: { id: passenger._id } })}
                  accessibilityRole="button"
                  style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: spacing.sm }}
                >
                  <Avatar uri={mediaUrl(passenger.profileImage)} size={40} />
                <View style={{ flex: 1 }}>
                  <AppText weight="medium">{passenger.name}</AppText>
                  <AppText muted size={13}>
                    ★ {formatRating(passenger.rating)} · {t("bookings.seats", { count: item.seats })}
                  </AppText>
                </View>
                </Pressable>
                <Badge tone={STATUS_TONES[item.status] || "neutral"} label={bookingStatusLabels[item.status]} />
              </View>

              {item.status === "cancelled" && item.cancelReason && (
                <AppText muted size={13}>
                  {t("bookings.cancelledBecause", { reason: cancelReasonLabel(item.cancelReason) || item.cancelReason.note })}
                </AppText>
              )}

              {Boolean(passenger.phone || passenger.email || CHAT_STATUSES.includes(item.status)) && (
                <View style={{ flexDirection: "row", gap: spacing.sm }}>
                  {CHAT_STATUSES.includes(item.status) ? (
                    <IconButton
                      icon="chatbubbles-outline"
                      label={t("bookings.chat")}
                      onPress={() =>
                        router.push({
                          pathname: "/chat/[bookingId]",
                          params: {
                            bookingId: item._id,
                            userId: passenger._id || "",
                            name: passenger.name || "",
                            image: passenger.profileImage || "",
                            route: `${ride.from} ← ${ride.to}`,
                          },
                        })
                      }
                    />
                  ) : null}
                  {passenger.phone ? <IconButton icon="call-outline" label={t("bookings.call")} onPress={() => Linking.openURL(`tel:${passenger.phone}`)} /> : null}
                  {passenger.email ? <IconButton icon="mail-outline" label={t("bookings.email")} onPress={() => Linking.openURL(`mailto:${passenger.email}`)} /> : null}
                </View>
              )}

              {OPEN.includes(item.status) && (
                <View style={{ flexDirection: "row", gap: spacing.sm }}>
                  <Button title={t("requests.reject")} variant="secondary" onPress={() => confirmReject(item)} disabled={busy === item._id} style={{ flex: 1 }} />
                  <Button title={t("requests.accept")} onPress={() => respond(item, "accepted")} loading={busy === item._id} style={{ flex: 2 }} />
                </View>
              )}

              {item.status === "completed" && (
                <Button
                  title={t("bookings.ratePassenger")}
                  icon="star-outline"
                  variant="secondary"
                  onPress={() => router.push({ pathname: "/review", params: { rideId: ride._id, userId: passenger._id, name: passenger.name } })}
                />
              )}
            </View>
          );
        }}
      />
    </View>
  );
}
