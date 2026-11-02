import { useState } from "react";
import { ActivityIndicator, Alert, Pressable, View } from "react-native";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import {
  bookingStatusLabels,
  formatDate,
  formatDateTime,
  formatDay,
  formatPrice,
  formatRating,
  formatTime,
} from "@waselni/shared/format";
import { REVIEW_ASPECTS } from "@waselni/shared/validation";
import { AppText, Avatar, Badge, Banner, Button, Card, EmptyState, Field, IconButton, SectionTitle, Stepper } from "../../../components/ui";
import RouteMap from "../../../components/RouteMap";
import UserSafetyMenu from "../../../components/UserSafetyMenu";
import { FamilyShare, LiveLocationCard, SharingCard, SosButton } from "../../../components/RideSafety";
import { useAuth } from "../../../lib/auth";
import { fetchRoute, hasCoordinates } from "../../../lib/geo";
import { mapsAvailable } from "../../../lib/maps";
import { useNow } from "../../../lib/useNow";
import { mediaUrl } from "../../../lib/media";
import { api } from "../../../lib/session";
import { spacing, useTheme } from "../../../theme";
import KeyboardScroll from "../../../components/KeyboardScroll";

const STATUS_TONES = { pending: "amber", waitlisted: "amber", accepted: "green" };

export default function RideDetails() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const params = useLocalSearchParams();
  const id = typeof params.id === "string" ? params.id : "";
  const requestedSeats = Math.max(1, Number(params.seats) || 1);

  const ride = useQuery({
    queryKey: ["ride", id],
    queryFn: () => api.get(`/api/rides/${id}`),
    enabled: /^[a-f\d]{24}$/i.test(id),
  });

  if (ride.isPending) {
    return <ActivityIndicator color={colors.brand} style={{ flex: 1 }} />;
  }

  if (ride.isError) {
    return (
      <EmptyState icon="alert-circle-outline" title={ride.error.message}>
        <Button title={t("common.retry")} variant="secondary" onPress={() => ride.refetch()} />
      </EmptyState>
    );
  }

  return <Details data={ride.data} initialSeats={requestedSeats} />;
}

function Details({ data, initialSeats }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { user } = useAuth();
  const { ride, reviews, reviewsCount, reliability, ratingBreakdown, viewerBooking, viewerFavorites } = data;
  const driver = ride.driver || {};
  const isDriver = user?._id === driver._id;
  const active = ride.status === "active";
  const accepted = viewerBooking?.status === "accepted";
  // زر الطوارئ يظهر قبل الانطلاق بساعة وطوال الرحلة، كما في الموقع.
  const now = useNow(60 * 1000);
  const inProgress = active && now >= new Date(ride.date).getTime() - SOS_LEAD_MS;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Stack.Screen
        options={{
          title: t("ride.title"),
          headerRight: () => <FavoriteToggle kind="ride" id={ride._id} active={viewerFavorites?.ride} rideId={ride._id} />,
        }}
      />
      <KeyboardScroll contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}>
        <RouteCard ride={ride} />
        {isDriver && active && <SharingCard ride={ride} />}
        {!isDriver && accepted && active && <LiveLocationCard ride={ride} />}
        <RideRouteMap ride={ride} />
        {(isDriver || accepted) && active && (
          <Card>
            <SectionTitle>{t("safety.title")}</SectionTitle>
            {inProgress && <SosButton ride={ride} />}
            <FamilyShare ride={ride} />
          </Card>
        )}
        <DriverCard
          driver={driver}
          reviewsCount={reviewsCount}
          reliability={reliability}
          ratingBreakdown={ratingBreakdown}
          following={viewerFavorites?.driver}
          rideId={ride._id}
          isSelf={isDriver}
        />
        <TripInfo ride={ride} />
        {reviews?.length > 0 && <Reviews reviews={reviews} />}
        <Questions rideId={ride._id} canAsk={!isDriver && ride.status === "active"} />
      </KeyboardScroll>
      <BookingBar ride={ride} viewerBooking={viewerBooking} isDriver={isDriver} initialSeats={initialSeats} />
    </View>
  );
}

const SOS_LEAD_MS = 60 * 60 * 1000;

// خريطة المسار إن كانت للرحلة إحداثيات (نسخة التطوير فقط، لا شيء في Expo Go).
function RideRouteMap({ ride }) {
  const points = hasCoordinates(ride.fromLocation) && hasCoordinates(ride.toLocation)
    ? [
        { ...ride.fromLocation, kind: "from" },
        ...(ride.stopPoints || []).filter(hasCoordinates).map((stop) => ({ ...stop, kind: "stop" })),
        { ...ride.toLocation, kind: "to" },
      ]
    : [];
  const { data: route } = useQuery({
    queryKey: ["route", ride._id, points.map((point) => `${point.lat},${point.lng}`).join("|")],
    queryFn: () => fetchRoute(points),
    enabled: mapsAvailable && points.length >= 2,
    staleTime: Infinity,
  });
  if (!mapsAvailable || points.length < 2) return null;
  return <RouteMap points={points} positions={route?.positions} />;
}

function Row({ icon, children, color }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-start", gap: spacing.sm }}>
      <Ionicons name={icon} size={18} color={color || colors.muted} style={{ marginTop: 4 }} />
      <View style={{ flex: 1 }}>{children}</View>
    </View>
  );
}

function RouteCard({ ride }) {
  const { t } = useTranslation();
  const { colors } = useTheme();

  return (
    <Card>
      <View style={{ flexDirection: "row", alignItems: "flex-start" }}>
        <View style={{ flex: 1 }}>
          <AppText weight="bold" size={22}>
            {formatTime(ride.date)}
          </AppText>
          <AppText muted>{formatDay(ride.date)}</AppText>
        </View>
        <View style={{ alignItems: "flex-end" }}>
          <AppText weight="bold" size={22} color={colors.brand}>
            {formatPrice(ride.price)}
          </AppText>
          <AppText muted size={13}>
            {t("ride.perSeat")}
          </AppText>
        </View>
      </View>

      {ride.status !== "active" && (
        <Banner type="warning" message={ride.status === "cancelled" ? t("ride.cancelled") : t("ride.completed")} />
      )}

      <Row icon="ellipse-outline" color={colors.brand}>
        <AppText weight="semibold">{ride.from}</AppText>
      </Row>
      {ride.stops?.map((stop) => (
        <Row key={stop} icon="remove-outline">
          <AppText muted>{stop}</AppText>
        </Row>
      ))}
      <Row icon="location" color={colors.danger}>
        <AppText weight="semibold">{ride.to}</AppText>
        {Boolean(ride.expectedArrival) && (
          <AppText muted size={13}>
            {t("ride.arrival", { time: formatTime(ride.expectedArrival) })}
          </AppText>
        )}
      </Row>

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
        <Badge
          tone={ride.availableSeats > 0 ? "green" : "amber"}
          icon="people-outline"
          label={ride.availableSeats > 0 ? t("rides.seatsLeft", { count: ride.availableSeats }) : t("rides.full")}
        />
        {ride.bookingMode === "automatic" && <Badge tone="brand" icon="flash-outline" label={t("rides.instant")} />}
        {ride.womenOnly && <Badge tone="pink" icon="woman-outline" label={t("rides.womenOnly")} />}
        {ride.tripType === "round-trip" && (
          <Badge icon="repeat-outline" label={ride.returnDate ? t("ride.returnOn", { date: formatDateTime(ride.returnDate) }) : t("ride.roundTrip")} />
        )}
      </View>
    </Card>
  );
}

function DriverCard({ driver, reviewsCount, reliability, ratingBreakdown, following, rideId, isSelf }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const rate = reliability?.cancellationRate;

  return (
    <Card>
      <SectionTitle
        action={
          !isSelf && (
            <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
              <FavoriteToggle kind="driver" id={driver._id} active={following} rideId={rideId} label />
              <UserSafetyMenu userId={driver._id} name={driver.name} />
            </View>
          )
        }
      >
        {t("ride.driver")}
      </SectionTitle>
      <Pressable
        onPress={() => router.push({ pathname: "/users/[id]", params: { id: driver._id } })}
        accessibilityRole="button"
        style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}
      >
        <Avatar uri={mediaUrl(driver.profileImage)} size={52} />
        <View style={{ flex: 1, gap: 2 }}>
          <AppText weight="semibold" size={17}>
            {driver.name}
          </AppText>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            <Ionicons name="star" size={14} color={colors.warning} />
            <AppText size={14}>
              {formatRating(driver.rating)}
              {reviewsCount > 0 ? `  ·  ${t("ride.reviewsCount", { count: reviewsCount })}` : ""}
            </AppText>
          </View>
        </View>
      </Pressable>

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
        {driver.isVerifiedDriver && <Badge tone="green" icon="shield-checkmark-outline" label={t("trust.verifiedDriver")} />}
        {driver.phoneVerified && <Badge tone="brand" icon="call-outline" label={t("trust.phoneVerified")} />}
        {driver.totalRides > 0 && <Badge icon="car-outline" label={t("trust.rides", { count: driver.totalRides })} />}
        {driver.createdAt && <Badge icon="calendar-outline" label={t("trust.since", { date: formatDate(driver.createdAt) })} />}
        {rate !== null && rate !== undefined && (
          <Badge tone={rate >= 20 ? "red" : rate >= 10 ? "amber" : "green"} icon="close-circle-outline" label={t("trust.cancelRate", { rate })} />
        )}
      </View>

      {ratingBreakdown?.length > 0 && (
        <View style={{ gap: spacing.xs }}>
          {ratingBreakdown.map((item) => (
            <View key={item.aspect} style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
              <AppText size={14} style={{ flex: 1 }}>
                {REVIEW_ASPECTS[item.aspect] || item.aspect}
              </AppText>
              <Ionicons name="star" size={13} color={colors.warning} />
              <AppText size={14} weight="medium">
                {item.average ? item.average.toFixed(1) : "-"}
              </AppText>
            </View>
          ))}
        </View>
      )}
    </Card>
  );
}

function TripInfo({ ride }) {
  const { t } = useTranslation();
  const prefs = [
    ["allowsSmoking", "flame-outline"],
    ["allowsPets", "paw-outline"],
    ["allowsMusic", "musical-notes-outline"],
  ];
  const car = [ride.carType, ride.carModel, ride.carColor].filter(Boolean).join(" · ");

  return (
    <Card>
      <SectionTitle>{t("ride.info")}</SectionTitle>
      {car ? (
        <Row icon="car-sport-outline">
          <AppText>{car}</AppText>
        </Row>
      ) : null}
      <Row icon="briefcase-outline">
        <AppText>{ride.luggageLimit > 0 ? t("ride.luggage", { count: ride.luggageLimit }) : t("ride.noLuggage")}</AppText>
      </Row>
      {prefs.map(([key, icon]) => (
        <Row key={key} icon={icon}>
          <AppText>{t(`ride.${key}_${ride[key] ? "yes" : "no"}`)}</AppText>
        </Row>
      ))}
      <Row icon={ride.bookingMode === "automatic" ? "flash-outline" : "hand-left-outline"}>
        <AppText>{ride.bookingMode === "automatic" ? t("ride.modeAutomatic") : t("ride.modeManual")}</AppText>
      </Row>
      {ride.notes ? (
        <Row icon="chatbox-ellipses-outline">
          <AppText>{ride.notes}</AppText>
        </Row>
      ) : null}
    </Card>
  );
}

function Reviews({ reviews }) {
  const { t } = useTranslation();
  const { colors } = useTheme();

  return (
    <Card>
      <SectionTitle>{t("ride.reviews")}</SectionTitle>
      {reviews.map((review) => (
        <View key={review._id} style={{ gap: 2 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
            <Avatar uri={mediaUrl(review.reviewer?.profileImage)} size={28} />
            <AppText weight="medium" style={{ flex: 1 }}>
              {review.reviewer?.name}
            </AppText>
            <Ionicons name="star" size={13} color={colors.warning} />
            <AppText size={14}>{review.rating}</AppText>
          </View>
          {review.comment ? <AppText muted>{review.comment}</AppText> : null}
        </View>
      ))}
    </Card>
  );
}

function Questions({ rideId, canAsk }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [text, setText] = useState("");

  const questions = useQuery({
    queryKey: ["ride-questions", rideId],
    queryFn: () => api.get(`/api/rides/${rideId}/questions`),
  });
  const ask = useMutation({
    mutationFn: () => api.post(`/api/rides/${rideId}/questions`, { question: text.trim() }),
    onSuccess: () => {
      setText("");
      queryClient.invalidateQueries({ queryKey: ["ride-questions", rideId] });
    },
  });
  const list = questions.data?.questions || [];

  return (
    <Card>
      <SectionTitle>{t("questions.title")}</SectionTitle>
      {list.length === 0 && <AppText muted>{t("questions.empty")}</AppText>}
      {list.map((item) => (
        <View key={item._id} style={{ gap: 2 }}>
          <AppText weight="medium">{item.question}</AppText>
          <AppText muted size={14}>
            {item.answer ? item.answer : t("questions.waiting")}
          </AppText>
        </View>
      ))}
      {canAsk && (
        <>
          <Field
            value={text}
            onChangeText={setText}
            placeholder={t("questions.placeholder")}
            multiline
            maxLength={500}
          />
          <Banner message={ask.isError ? ask.error.message : ""} />
          <Button
            title={t("questions.ask")}
            variant="secondary"
            loading={ask.isPending}
            disabled={text.trim().length < 3}
            onPress={() => ask.mutate()}
          />
        </>
      )}
    </Card>
  );
}

// المفضلة: kind = ride (حفظ الرحلة) أو driver (متابعة السائق).
function FavoriteToggle({ kind, id, active, rideId, label = false }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const toggle = useMutation({
    mutationFn: () =>
      active
        ? api.del(`/api/favorites?kind=${kind}&id=${id}`)
        : api.post("/api/favorites", { kind, id }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["ride", rideId] }),
    onError: (error) => Alert.alert(error.message),
  });

  if (label) {
    return (
      <Pressable onPress={() => toggle.mutate()} disabled={toggle.isPending} hitSlop={8}>
        <AppText weight="semibold" color={colors.brand}>
          {active ? t("ride.following") : t("ride.follow")}
        </AppText>
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={() => toggle.mutate()}
      disabled={toggle.isPending}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel={active ? t("ride.unsave") : t("ride.save")}
    >
      <Ionicons name={active ? "heart" : "heart-outline"} size={24} color={active ? colors.danger : colors.foreground} />
    </Pressable>
  );
}

function BookingBar({ ride, viewerBooking, isDriver, initialSeats }) {
  const router = useRouter();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const maxSeats = Math.max(1, ride.availableSeats);
  const [seats, setSeats] = useState(Math.min(initialSeats, maxSeats));
  const [result, setResult] = useState(null);
  const departed = new Date(ride.date) <= new Date();

  const book = useMutation({
    mutationFn: () => api.post("/api/bookings", { rideId: ride._id, seats }),
    onSuccess: (data) => {
      setResult({ type: "success", message: data.message });
      queryClient.invalidateQueries({ queryKey: ["ride", ride._id] });
      queryClient.invalidateQueries({ queryKey: ["my-bookings"] });
    },
    onError: (error) => {
      if (error.code === "EMAIL_NOT_VERIFIED") {
        Alert.alert(t("booking.verifyTitle"), error.message, [
          { text: t("common.cancel"), style: "cancel" },
          { text: t("profile.verifyNow"), onPress: () => router.push("/confirm-email") },
        ]);
        return;
      }
      setResult({ type: "error", message: error.message });
    },
  });

  function confirm() {
    setResult(null);
    const total = formatPrice(ride.price * seats);
    Alert.alert(
      t("booking.confirmTitle"),
      t("booking.confirmText", { seats, from: ride.from, to: ride.to, total }),
      [
        { text: t("common.cancel"), style: "cancel" },
        { text: t("booking.confirm"), onPress: () => book.mutate() },
      ],
    );
  }

  let content;
  if (isDriver) {
    content = (
      <>
        <Banner type="info" message={t("booking.ownRide")} />
        {ride.status === "active" && (
          <Button
            title={t("ride.edit")}
            icon="create-outline"
            variant="secondary"
            onPress={() => router.push({ pathname: "/rides/new", params: { edit: ride._id } })}
          />
        )}
      </>
    );
  } else if (viewerBooking) {
    content = (
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
        <AppText style={{ flex: 1 }}>{t("booking.youHave", { count: viewerBooking.seats })}</AppText>
        <Badge tone={STATUS_TONES[viewerBooking.status] || "neutral"} label={bookingStatusLabels[viewerBooking.status]} />
        {viewerBooking.status === "accepted" && (
          <IconButton
            icon="chatbubbles-outline"
            label={t("bookings.chat")}
            onPress={() =>
              router.push({
                pathname: "/chat/[bookingId]",
                params: {
                  bookingId: viewerBooking._id,
                  userId: ride.driver?._id || "",
                  name: ride.driver?.name || "",
                  image: ride.driver?.profileImage || "",
                  route: `${ride.from} ← ${ride.to}`,
                },
              })
            }
          />
        )}
      </View>
    );
  } else if (ride.status !== "active" || departed) {
    content = <Banner type="warning" message={t("booking.unavailable")} />;
  } else {
    const full = ride.availableSeats < 1;
    content = (
      <>
        {!full && <Stepper label={t("booking.seats")} value={seats} onChange={setSeats} min={1} max={maxSeats} />}
        <Button
          title={
            full
              ? ride.waitlistEnabled
                ? t("booking.joinWaitlist")
                : t("rides.full")
              : t("booking.book", { total: formatPrice(ride.price * seats) })
          }
          disabled={full && !ride.waitlistEnabled}
          loading={book.isPending}
          onPress={confirm}
        />
      </>
    );
  }

  return (
    <SafeAreaView edges={["bottom"]} style={{ backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.line }}>
      <View style={{ padding: spacing.lg, gap: spacing.sm }}>
        {result && <Banner type={result.type} message={result.message} />}
        {content}
      </View>
    </SafeAreaView>
  );
}
