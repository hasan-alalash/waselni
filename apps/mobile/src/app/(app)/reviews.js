import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import Ionicons from "@expo/vector-icons/Ionicons";
import { formatDay, formatRating } from "@waselni/shared/format";
import { AppText, Avatar, Badge, Button, Card, EmptyState, SectionTitle } from "../../components/ui";
import { ListEmpty } from "../../components/ListStates";
import { useAuth } from "../../lib/auth";
import { mediaUrl } from "../../lib/media";
import { api } from "../../lib/session";
import { spacing, useTheme } from "../../theme";

/**
 * مكان واحد للتقييمات: ما ينتظر تقييمك (رحلات اكتملت ولم تقيّم فيها)،
 * وما كتبه الآخرون عنك. التقييم يُفتح فقط بعد أن ينهي السائق الرحلة.
 */
export default function Reviews() {
  const router = useRouter();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { user } = useAuth();

  const pending = useQuery({ queryKey: ["reviews-pending"], queryFn: () => api.get("/api/reviews/pending") });
  const received = useQuery({
    queryKey: ["reviews-received", user?._id],
    queryFn: () => api.get(`/api/reviews?userId=${user._id}`, { auth: false }),
    enabled: Boolean(user?._id),
  });

  const waiting = pending.data?.pending || [];
  const reviews = received.data?.reviews || [];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxl }}
    >
      <Card style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
        <Ionicons name="star" size={30} color={colors.warning} />
        <View style={{ flex: 1 }}>
          <AppText weight="bold" size={22}>
            {formatRating(user?.rating)}
          </AppText>
          <AppText muted size={14}>
            {t("reviews.summary", { count: reviews.length })}
          </AppText>
        </View>
      </Card>

      <View style={{ gap: spacing.sm }}>
        <SectionTitle>{t("reviews.waitingTitle")}</SectionTitle>
        {pending.isPending || pending.isError ? (
          <ListEmpty query={pending} icon="star-outline" title="" />
        ) : waiting.length === 0 ? (
          <Card>
            <AppText muted>{t("reviews.waitingEmpty")}</AppText>
          </Card>
        ) : (
          waiting.map((item) => (
            <Card key={`${item.rideId}:${item.user._id}`}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
                <Avatar uri={mediaUrl(item.user.profileImage)} size={44} />
                <View style={{ flex: 1 }}>
                  <AppText weight="semibold">{item.user.name}</AppText>
                  <AppText muted size={13}>
                    {item.from} ← {item.to} · {formatDay(item.date)}
                  </AppText>
                </View>
                <Badge label={item.asPassenger ? t("reviews.driver") : t("reviews.passenger")} />
              </View>
              <Button
                title={t("reviews.rate")}
                icon="star-outline"
                onPress={() =>
                  router.push({
                    pathname: "/review",
                    params: {
                      rideId: item.rideId,
                      userId: item.user._id,
                      name: item.user.name,
                      ...(item.asPassenger ? { asPassenger: "1" } : {}),
                    },
                  })
                }
              />
            </Card>
          ))
        )}
      </View>

      <View style={{ gap: spacing.sm }}>
        <SectionTitle>{t("reviews.receivedTitle")}</SectionTitle>
        {received.isPending || received.isError ? (
          <ListEmpty query={received} icon="star-outline" title="" />
        ) : reviews.length === 0 ? (
          <EmptyState icon="star-outline" title={t("reviews.receivedEmpty")} text={t("reviews.receivedEmptyText")} />
        ) : (
          reviews.map((review) => (
            <Card key={review._id}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
                <AppText weight="medium" style={{ flex: 1 }}>
                  {review.reviewer?.name}
                </AppText>
                <Ionicons name="star" size={14} color={colors.warning} />
                <AppText weight="semibold">{review.rating}</AppText>
              </View>
              {review.comment ? <AppText>{review.comment}</AppText> : null}
              {review.ride && (
                <AppText muted size={13}>
                  {review.ride.from} ← {review.ride.to}
                </AppText>
              )}
            </Card>
          ))
        )}
      </View>
    </ScrollView>
  );
}
