import { ActivityIndicator, Alert, Pressable, ScrollView, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import Ionicons from "@expo/vector-icons/Ionicons";
import { formatDate, formatRating } from "@waselni/shared/format";
import { REVIEW_ASPECTS } from "@waselni/shared/validation";
import { AppText, Avatar, Badge, Button, Card, EmptyState, SectionTitle } from "../../../components/ui";
import UserSafetyMenu from "../../../components/UserSafetyMenu";
import { useAuth } from "../../../lib/auth";
import { mediaUrl } from "../../../lib/media";
import { api } from "../../../lib/session";
import { spacing, useTheme } from "../../../theme";

// الملف العام لأي مستخدم (سائق أو راكب): تقييمات وموثوقية ومتابعة وبلاغ/حظر.
export default function PublicProfile() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { user: viewer } = useAuth();
  const queryClient = useQueryClient();

  const query = useQuery({ queryKey: ["user", id], queryFn: () => api.get(`/api/users/${id}`) });

  const follow = useMutation({
    mutationFn: () =>
      query.data.following
        ? api.del(`/api/favorites?kind=driver&id=${id}`)
        : api.post("/api/favorites", { kind: "driver", id }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["user", id] });
      queryClient.invalidateQueries({ queryKey: ["favorites"] });
    },
    onError: (error) => Alert.alert(error.message),
  });

  if (query.isPending) return <ActivityIndicator color={colors.brand} style={{ marginTop: spacing.xxl }} />;
  if (query.isError) {
    return (
      <EmptyState icon="person-outline" title={query.error.message}>
        <Button title={t("common.retry")} variant="secondary" onPress={() => query.refetch()} />
      </EmptyState>
    );
  }

  const { user, reviews, reviewsCount, tripsAsPassenger, reliability, passengerReliability, ratingBreakdown, following } = query.data;
  const isSelf = viewer?._id === user._id;
  const rate = reliability?.cancellationRate;
  const passengerRate = passengerReliability?.cancellationRate;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxl }}
    >
      <Card style={{ alignItems: "center", gap: spacing.sm }}>
        <Avatar uri={mediaUrl(user.profileImage)} size={96} />
        <AppText weight="bold" size={22} center>
          {user.name}
        </AppText>
        {Boolean(user.city) && (
          <AppText muted size={14}>
            {user.city}
          </AppText>
        )}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
          <Ionicons name="star" size={16} color={colors.warning} />
          <AppText weight="semibold">{formatRating(user.rating)}</AppText>
          <AppText muted size={14}>
            · {t("ride.reviewsCount", { count: reviewsCount })}
          </AppText>
        </View>

        <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: spacing.xs }}>
          {user.isVerifiedDriver && <Badge tone="green" icon="shield-checkmark-outline" label={t("trust.verifiedDriver")} />}
          {user.phoneVerified && <Badge tone="brand" icon="call-outline" label={t("trust.phoneVerified")} />}
          {user.createdAt && <Badge icon="calendar-outline" label={t("trust.since", { date: formatDate(user.createdAt) })} />}
        </View>

        {Boolean(user.bio) && (
          <AppText center muted style={{ marginTop: spacing.xs }}>
            {user.bio}
          </AppText>
        )}

        <View style={{ flexDirection: "row", gap: spacing.sm, alignSelf: "stretch", marginTop: spacing.sm }}>
          {isSelf ? (
            <Button title={t("publicProfile.edit")} icon="create-outline" onPress={() => router.push("/account/edit")} style={{ flex: 1 }} />
          ) : (
            <>
              <Button
                title={following ? t("ride.following") : t("ride.follow")}
                icon={following ? "heart" : "heart-outline"}
                variant={following ? "secondary" : "primary"}
                onPress={() => follow.mutate()}
                loading={follow.isPending}
                style={{ flex: 1 }}
              />
              <View style={{ justifyContent: "center" }}>
                <UserSafetyMenu userId={user._id} name={user.name} />
              </View>
            </>
          )}
        </View>
      </Card>

      <View style={{ flexDirection: "row", gap: spacing.sm }}>
        <Stat value={user.totalRides || 0} label={t("publicProfile.asDriver")} />
        <Stat value={tripsAsPassenger || 0} label={t("publicProfile.asPassenger")} />
        <Stat
          value={
            rate !== null && rate !== undefined
              ? `${rate}٪`
              : reliability?.ridesWithPassengers > 0
                ? `${reliability.cancelledRides}/${reliability.ridesWithPassengers}`
                : "—"
          }
          label={t("publicProfile.cancelRate")}
          hint={rate === null || rate === undefined ? t(reliability?.ridesWithPassengers > 0 ? "publicProfile.cancelFew" : "publicProfile.cancelNone") : ""}
          tone={rate >= 20 ? colors.danger : undefined}
        />
      </View>
      {passengerRate !== null && passengerRate !== undefined && (
        <Card style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
          <Ionicons name="close-circle-outline" size={20} color={passengerRate > 25 ? colors.danger : colors.muted} />
          <AppText style={{ flex: 1 }}>
            {t("publicProfile.passengerCancel", {
              cancelled: passengerReliability.cancelledBookings,
              total: passengerReliability.bookings,
              rate: passengerRate,
            })}
          </AppText>
        </Card>
      )}

      {ratingBreakdown?.some((item) => item.count > 0) && (
        <Card>
          <SectionTitle>{t("publicProfile.details")}</SectionTitle>
          {ratingBreakdown.map((item) => (
            <View key={item.aspect} style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
              <AppText style={{ flex: 1 }}>{REVIEW_ASPECTS[item.aspect] || item.aspect}</AppText>
              <Ionicons name="star" size={13} color={colors.warning} />
              <AppText weight="medium">{item.average ? item.average.toFixed(1) : "—"}</AppText>
            </View>
          ))}
        </Card>
      )}

      <Card>
        <SectionTitle>{t("publicProfile.reviews")}</SectionTitle>
        {reviews.length === 0 ? (
          <AppText muted>{t("publicProfile.noReviews")}</AppText>
        ) : (
          reviews.map((review) => (
            <View key={review._id} style={{ gap: 2 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
                <Pressable
                  onPress={() => review.reviewer?._id && router.push({ pathname: "/users/[id]", params: { id: review.reviewer._id } })}
                  style={{ flex: 1 }}
                >
                  <AppText weight="medium">{review.reviewer?.name}</AppText>
                </Pressable>
                <Ionicons name="star" size={13} color={colors.warning} />
                <AppText size={14}>{review.rating}</AppText>
              </View>
              {Boolean(review.ride) && (
                <AppText muted size={12}>
                  {review.ride.from} ← {review.ride.to}
                </AppText>
              )}
              {Boolean(review.comment) && <AppText muted>{review.comment}</AppText>}
            </View>
          ))
        )}
      </Card>
    </ScrollView>
  );
}

function Stat({ value, label, tone, hint = "" }) {
  const { colors } = useTheme();
  return (
    <View
      style={{
        flex: 1,
        alignItems: "center",
        gap: 2,
        paddingVertical: spacing.md,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: colors.line,
        backgroundColor: colors.surface,
      }}
    >
      <AppText weight="bold" size={20} color={tone || colors.brand}>
        {value}
      </AppText>
      <AppText muted size={12} center>
        {label}
      </AppText>
      {Boolean(hint) && (
        <AppText muted size={11} center>
          {hint}
        </AppText>
      )}
    </View>
  );
}
