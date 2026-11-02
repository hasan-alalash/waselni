import { useState } from "react";
import { FlatList, Linking, Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { bookingStatusLabels, formatDateTime, formatPrice } from "@waselni/shared/format";
import { PASSENGER_CANCEL_REASONS, cancelReasonLabel } from "@waselni/shared/cancelReasons";
import { AppText, Avatar, Badge, Button, IconButton, Screen } from "../../../components/ui";
import CancelSheet from "../../../components/CancelSheet";
import TripsSwitcher from "../../../components/TripsSwitcher";
import TabHeader from "../../../components/TabHeader";
import { ListEmpty, ListFooter } from "../../../components/ListStates";
import { useCursorList } from "../../../lib/useCursorList";
import { mediaUrl } from "../../../lib/media";
import { api } from "../../../lib/session";
import { STATUS_TONES } from "../../../lib/statusTone";
import { radius, spacing, useTheme } from "../../../theme";
import { RevealCell } from "../../../components/motion";

const CANCELLABLE = ["pending", "accepted", "waitlisted"];
// المحادثة متاحة بعد قبول الحجز (كما في الخادم).
const CHAT_STATUSES = ["accepted", "completed"];

export default function MyBookings() {
  const router = useRouter();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [cancelling, setCancelling] = useState(null);
  const list = useCursorList(["my-bookings"], "/api/bookings", "bookings");

  async function cancelBooking(reason) {
    await api.patch(`/api/bookings/${cancelling._id}`, { status: "cancelled", cancelReason: reason });
    setCancelling(null);
    queryClient.invalidateQueries({ queryKey: ["my-bookings"] });
    queryClient.invalidateQueries({ queryKey: ["ride"] });
  }

  return (
    <Screen padded={false} edges={["top"]}>
      <TabHeader title={t("bookings.title")} style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.lg }} />
      <View style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.md }}>
        <TripsSwitcher active="bookings" />
      </View>
      <FlatList
        CellRendererComponent={RevealCell}
        data={list.items}
        keyExtractor={(booking) => booking._id}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, flexGrow: 1 }}
        renderItem={({ item }) => (
          <BookingCard
            booking={item}
            onOpenRide={() => item.ride && router.push({ pathname: "/rides/[id]", params: { id: item.ride._id } })}
            onCancel={() => setCancelling(item)}
            onChat={() =>
              router.push({
                pathname: "/chat/[bookingId]",
                params: {
                  bookingId: item._id,
                  userId: item.ride?.driver?._id || "",
                  name: item.ride?.driver?.name || "",
                  image: item.ride?.driver?.profileImage || "",
                  route: item.ride ? `${item.ride.from} ← ${item.ride.to}` : "",
                },
              })
            }
            onRate={() =>
              router.push({
                pathname: "/review",
                params: { rideId: item.ride._id, userId: item.ride.driver?._id, name: item.ride.driver?.name, asPassenger: "1" },
              })
            }
          />
        )}
        onEndReached={list.loadMore}
        onEndReachedThreshold={0.5}
        refreshing={list.isRefetching && !list.isFetchingNextPage}
        onRefresh={() => list.refetch()}
        ListEmptyComponent={
          <ListEmpty query={list} icon="ticket-outline" title={t("bookings.empty")} text={t("bookings.emptyText")}>
            <Button title={t("search.button")} onPress={() => router.navigate("/")} />
          </ListEmpty>
        }
        ListFooterComponent={<ListFooter query={list} />}
      />
      <CancelSheet
        visible={Boolean(cancelling)}
        title={t("bookings.cancelTitle")}
        reasons={PASSENGER_CANCEL_REASONS}
        onClose={() => setCancelling(null)}
        onConfirm={cancelBooking}
      />
    </Screen>
  );
}

function BookingCard({ booking, onOpenRide, onCancel, onRate, onChat }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const ride = booking.ride;
  const driver = ride?.driver;

  return (
    <View style={{ backgroundColor: colors.surface, borderColor: colors.line, borderWidth: 1, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md }}>
      <Pressable onPress={onOpenRide} disabled={!ride} style={{ gap: spacing.xs }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
          <AppText weight="bold" size={17} style={{ flex: 1 }}>
            {ride ? `${ride.from} ← ${ride.to}` : t("bookings.rideDeleted")}
          </AppText>
          <Badge tone={STATUS_TONES[booking.status] || "neutral"} label={bookingStatusLabels[booking.status]} />
        </View>
        {ride && (
          <AppText muted size={14}>
            {formatDateTime(ride.date)} · {t("bookings.seats", { count: booking.seats })} · {formatPrice(ride.price * booking.seats)}
          </AppText>
        )}
      </Pressable>

      {booking.status === "cancelled" && booking.cancelReason && (
        <AppText muted size={13}>
          {t("bookings.cancelledBecause", { reason: cancelReasonLabel(booking.cancelReason) || booking.cancelReason.note })}
        </AppText>
      )}

      {driver && (
        <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
          <Avatar uri={mediaUrl(driver.profileImage)} size={32} />
          <AppText weight="medium" style={{ flex: 1 }}>
            {driver.name}
          </AppText>
          {driver.phone ? (
            <IconButton icon="call-outline" label={t("bookings.call")} onPress={() => Linking.openURL(`tel:${driver.phone}`)} />
          ) : null}
          {driver.email ? (
            <IconButton icon="mail-outline" label={t("bookings.email")} onPress={() => Linking.openURL(`mailto:${driver.email}`)} />
          ) : null}
        </View>
      )}

      {booking.status === "pending" && <AppText muted size={13}>{t("bookings.pendingHint")}</AppText>}
      {booking.status === "waitlisted" && <AppText muted size={13}>{t("bookings.waitlistHint")}</AppText>}

      {CHAT_STATUSES.includes(booking.status) && ride && (
        <Button title={t("bookings.chat")} icon="chatbubbles-outline" variant="secondary" onPress={onChat} />
      )}

      <View style={{ flexDirection: "row", gap: spacing.sm }}>
        {CANCELLABLE.includes(booking.status) && (
          <Button title={t("bookings.cancel")} variant="danger" onPress={onCancel} style={{ flex: 1 }} />
        )}
        {booking.status === "completed" && driver && (
          <Button title={t("bookings.rate")} icon="star-outline" variant="secondary" onPress={onRate} style={{ flex: 1 }} />
        )}
      </View>
    </View>
  );
}
