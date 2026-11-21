import { useState } from "react";
import { ActivityIndicator, Alert, Pressable, Share, View } from "react-native";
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
import { DRIVER_CANCEL_REASONS } from "@waselni/shared/cancelReasons";
import { AppText, Avatar, Badge, Banner, Button, Card, EmptyState, Field, IconButton, SectionTitle, Stepper } from "./ui";
import RouteMap from "./RouteMap";
import CancelSheet from "./CancelSheet";
import UserSafetyMenu from "./UserSafetyMenu";
import { LiveLocationCard, SharingCard } from "./RideSafety";
import { stopTracking, useTrackingState } from "../lib/tracking";
import { RouteTimeline, SafetyCard, SummaryCard } from "./RideSections";
import { useAuth } from "../lib/auth";
import { fetchRoute, hasCoordinates } from "../lib/geo";
import { mapsAvailable } from "../lib/maps";
import { useNow } from "../lib/useNow";
import { mediaUrl } from "../lib/media";
import { API_URL, api } from "../lib/session";
import { spacing, useTheme } from "../theme";
import KeyboardScroll from "./KeyboardScroll";

const STATUS_TONES = { pending: "amber", waitlisted: "amber", accepted: "green" };

// guest: زائر بلا حساب. يرى التفاصيل فقط، والحجز والأسئلة والمفضلة تتطلب حساباً.
export default function RideDetailsScreen({ guest = false }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const params = useLocalSearchParams();
  const id = typeof params.id === "string" ? params.id : "";
  const requestedSeats = Math.max(1, Number(params.seats) || 1);

  const ride = useQuery({
    queryKey: ["ride", id],
    queryFn: () => api.get(`/api/rides/${id}`, guest ? { auth: false } : undefined),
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

  return <Details data={ride.data} initialSeats={requestedSeats} guest={guest} />;
}

function Details({ data, initialSeats, guest }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { user } = useAuth();
  const { ride, reviews, reviewsCount, reliability, ratingBreakdown, viewerBooking, viewerCompleted, viewerFavorites } = data;
  const driver = ride.driver || {};
  const isDriver = user?._id === driver._id;
  const active = ride.status === "active";
  const accepted = viewerBooking?.status === "accepted";
  // زر الطوارئ يظهر قبل الانطلاق بساعة وطوال الرحلة، كما في الموقع.
  const now = useNow(60 * 1000);
  const inProgress = active && now >= new Date(ride.date).getTime() - SOS_LEAD_MS;
  const route = useRideRoute(ride);

  function shareRide() {
    const text = `${t("share.message", { from: ride.from, to: ride.to })} · ${formatDay(ride.date)} ${formatTime(ride.date)}`;
    Share.share({ message: `${text}\n${API_URL}/rides/${ride._id}` }).catch(() => {});
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {/* الحفظ والمشاركة انتقلا من زاوية الشريط العلوي إلى شريط الحجز السفلي (في متناول الإبهام). */}
      <Stack.Screen options={{ title: t("ride.title") }} />
      <KeyboardScroll contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}>
        <RouteCard ride={ride} />
        {isDriver && active && <SharingCard ride={ride} />}
        {!isDriver && accepted && active && <LiveLocationCard ride={ride} />}
        <RideRouteMap ride={ride} route={route} />
        <DriverCard
          driver={driver}
          reviewsCount={reviewsCount}
          reliability={reliability}
          ratingBreakdown={ratingBreakdown}
          following={viewerFavorites?.driver}
          rideId={ride._id}
          isSelf={isDriver || guest}
          guest={guest}
        />
        <Questions rideId={ride._id} guest={guest} canAsk={!guest && !isDriver && ride.status === "active"} />
        <RouteTimeline ride={ride} route={route} />
        {reviews?.length > 0 && <Reviews reviews={reviews} />}
        <SummaryCard ride={ride} />
        <SafetyCard
          ride={ride}
          driver={driver}
          participant={(isDriver || accepted) && active}
          inProgress={inProgress}
          onShare={shareRide}
        />
      </KeyboardScroll>
      <BookingBar ride={ride} viewerBooking={viewerBooking} viewerCompleted={viewerCompleted} isDriver={isDriver} initialSeats={initialSeats} guest={guest} favorite={viewerFavorites?.ride} onShare={shareRide} />
    </View>
  );
}

const SOS_LEAD_MS = 60 * 60 * 1000;

// نقاط المسار إن كانت للرحلة إحداثيات (انطلاق ومحطات ووصول).
function ridePoints(ride) {
  if (!hasCoordinates(ride.fromLocation) || !hasCoordinates(ride.toLocation)) return [];
  return [
    { ...ride.fromLocation, kind: "from" },
    ...(ride.stopPoints || []).filter(hasCoordinates).map((stop) => ({ ...stop, kind: "stop" })),
    { ...ride.toLocation, kind: "to" },
  ];
}

// المسار الفعلي (مسافة ومدة وأقسام) للخريطة وللخط الزمني. لا إحداثيات: لا مسار.
function useRideRoute(ride) {
  const points = ridePoints(ride);
  const { data } = useQuery({
    queryKey: ["route", ride._id, points.map((point) => `${point.lat},${point.lng}`).join("|")],
    queryFn: () => fetchRoute(points),
    enabled: points.length >= 2,
    staleTime: Infinity,
  });
  return data || null;
}

// خريطة المسار (نسخة التطوير فقط، لا شيء في Expo Go).
function RideRouteMap({ ride, route }) {
  const points = ridePoints(ride);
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

function DriverCard({ driver, reviewsCount, reliability, ratingBreakdown, following, rideId, isSelf, guest }) {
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
        onPress={() => !guest && router.push({ pathname: "/users/[id]", params: { id: driver._id } })}
        disabled={guest}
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

function Questions({ rideId, canAsk, guest }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [text, setText] = useState("");

  const questions = useQuery({
    queryKey: ["ride-questions", rideId],
    queryFn: () => api.get(`/api/rides/${rideId}/questions`, guest ? { auth: false } : undefined),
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
// زر أيقونة بحجم لمس مريح (52dp) بجانب زر الحجز في الشريط السفلي.
const boxedStyle = (colors) => ({
  width: 52,
  height: 52,
  borderRadius: 14,
  borderWidth: 1,
  borderColor: colors.lineStrong,
  backgroundColor: colors.surface,
  alignItems: "center",
  justifyContent: "center",
});

function FavoriteToggle({ kind, id, active, rideId, label = false, boxed = false }) {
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
      style={boxed ? boxedStyle(colors) : undefined}
    >
      <Ionicons name={active ? "heart" : "heart-outline"} size={24} color={active ? colors.danger : colors.foreground} />
    </Pressable>
  );
}

// إدارة السائق لرحلته: إكمالها بعد موعدها، أو إلغاؤها بسبب يصل إلى الركاب.
// بدء الرحلة (مشاركة الموقع المباشر) في بطاقة SharingCard أعلى الشاشة.
function DriverActions({ ride }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [result, setResult] = useState(null);
  const tracking = useTrackingState();
  const departed = new Date(ride.date) <= new Date();

  function refreshAfterChange() {
    if (tracking.rideId === ride._id) stopTracking({ silent: true });
    queryClient.invalidateQueries({ queryKey: ["ride", ride._id] });
    queryClient.invalidateQueries({ queryKey: ["my-rides"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    queryClient.invalidateQueries({ queryKey: ["reviews-pending"] });
  }

  const complete = useMutation({
    mutationFn: () => api.patch(`/api/rides/${ride._id}`, { status: "completed" }),
    onSuccess: (data) => {
      setResult({ type: "success", message: data.message });
      refreshAfterChange();
    },
    onError: (error) => setResult({ type: "error", message: error.message }),
  });

  function confirmComplete() {
    setResult(null);
    Alert.alert(t("driverActions.completeTitle"), t("driverActions.completeText"), [
      { text: t("common.cancel"), style: "cancel" },
      { text: t("driverActions.complete"), onPress: () => complete.mutate() },
    ]);
  }

  async function cancelRide(reason) {
    const data = await api.patch(`/api/rides/${ride._id}`, { status: "cancelled", cancelReason: reason });
    setCancelOpen(false);
    setResult({ type: "success", message: data.message });
    refreshAfterChange();
  }

  return (
    <>
      {result && <Banner type={result.type} message={result.message} />}
      {!departed && <AppText muted size={13}>{t("driverActions.completeLater")}</AppText>}
      <View style={{ flexDirection: "row", gap: spacing.sm }}>
        <Button
          title={t("driverActions.complete")}
          icon="checkmark-done-outline"
          onPress={confirmComplete}
          loading={complete.isPending}
          disabled={!departed}
          style={{ flex: 1 }}
        />
        <Button
          title={t("driverActions.cancel")}
          icon="close-circle-outline"
          variant="danger"
          onPress={() => setCancelOpen(true)}
          style={{ flex: 1 }}
        />
      </View>
      <CancelSheet
        visible={cancelOpen}
        title={t("driverActions.cancelTitle")}
        reasons={DRIVER_CANCEL_REASONS}
        onClose={() => setCancelOpen(false)}
        onConfirm={cancelRide}
      />
    </>
  );
}

function BookingBar({ ride, viewerBooking, viewerCompleted, isDriver, initialSeats, guest, favorite, onShare }) {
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
  if (guest) {
    content = (
      <>
        <Banner type="info" message={t("guest.bookNeedsAccount")} />
        <Button title={t("welcome.signIn")} onPress={() => router.push("/login")} />
        <Button title={t("welcome.createAccount")} variant="secondary" onPress={() => router.push("/register")} />
      </>
    );
  } else if (isDriver) {
    content = (
      <>
        <Banner type="info" message={t("booking.ownRide")} />
        {ride.status === "completed" && (
          <Button title={t("reviews.ratePassengers")} icon="star-outline" onPress={() => router.push("/reviews")} />
        )}
        {ride.status === "active" && (
          <>
            <Button
              title={t("ride.edit")}
              icon="create-outline"
              variant="secondary"
              onPress={() => router.push({ pathname: "/rides/new", params: { edit: ride._id } })}
            />
            <DriverActions ride={ride} />
          </>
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
  } else if (viewerCompleted && ride.driver) {
    content = (
      <Button
        title={t("reviews.rateDriver")}
        icon="star-outline"
        onPress={() =>
          router.push({
            pathname: "/review",
            params: { rideId: ride._id, userId: ride.driver._id, name: ride.driver.name, asPassenger: "1" },
          })
        }
      />
    );
  } else if (ride.status !== "active" || departed) {
    content = <Banner type="warning" message={t("booking.unavailable")} />;
  } else {
    const full = ride.availableSeats < 1;
    content = (
      <>
        {!full && <Stepper label={t("booking.seats")} value={seats} onChange={setSeats} min={1} max={maxSeats} />}
        <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
          <FavoriteToggle kind="ride" id={ride._id} active={favorite} rideId={ride._id} boxed />
          <Pressable
            onPress={onShare}
            accessibilityRole="button"
            accessibilityLabel={t("safety.shareRide")}
            style={boxedStyle(colors)}
          >
            <Ionicons name="share-social-outline" size={22} color={colors.foreground} />
          </Pressable>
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
            style={{ flex: 1 }}
          />
        </View>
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
