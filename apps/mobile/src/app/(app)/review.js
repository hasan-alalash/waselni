import { useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { REVIEW_ASPECTS } from "@waselni/shared/validation";
import { AppText, Banner, Button, EmptyState, Field } from "../../components/ui";
import StarInput from "../../components/StarInput";
import { api } from "../../lib/session";
import { spacing, useTheme } from "../../theme";
import KeyboardScroll from "../../components/KeyboardScroll";

/**
 * تقييم بعد اكتمال الرحلة. asPassenger=1: الراكب يقيّم السائق، ويضيف
 * تفاصيل (الوقت، القيادة، النظافة). وإلا السائق يقيّم راكباً.
 */
export default function Review() {
  const router = useRouter();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const params = useLocalSearchParams();
  const rideId = String(params.rideId || "");
  const userId = String(params.userId || "");
  const asPassenger = params.asPassenger === "1";
  const [rating, setRating] = useState(0);
  const [details, setDetails] = useState({});
  const [comment, setComment] = useState("");

  const existing = useQuery({
    queryKey: ["has-reviewed", rideId, userId],
    queryFn: () => api.get(`/api/reviews?rideId=${rideId}&reviewedUserId=${userId}`),
  });

  const submit = useMutation({
    mutationFn: () =>
      api.post("/api/reviews", {
        rideId,
        reviewedUserId: userId,
        rating,
        comment: comment.trim(),
        ...(asPassenger && Object.keys(details).length ? { details } : {}),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["has-reviewed", rideId, userId] });
      queryClient.invalidateQueries({ queryKey: ["reviews-pending"] });
      queryClient.invalidateQueries({ queryKey: ["user", userId] });
      router.back();
    },
  });

  if (existing.isPending) return <ActivityIndicator color={colors.brand} style={{ flex: 1 }} />;
  if (existing.data?.hasReviewed) {
    return <EmptyState icon="checkmark-circle-outline" title={t("review.done")} />;
  }

  return (
    <KeyboardScroll style={{ backgroundColor: colors.background }} contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}>
      <AppText weight="bold" size={18}>
        {t("review.heading", { name: params.name || "" })}
      </AppText>
      <StarInput label={t("review.overall")} value={rating} onChange={setRating} size={38} />

      {asPassenger && (
        <View style={{ gap: spacing.md }}>
          <AppText muted>{t("review.detailsHint")}</AppText>
          {Object.entries(REVIEW_ASPECTS).map(([key, label]) => (
            <StarInput
              key={key}
              label={label}
              value={details[key] || 0}
              size={26}
              onChange={(value) => setDetails((current) => ({ ...current, [key]: value }))}
            />
          ))}
        </View>
      )}

      <Field
        label={t("review.comment")}
        value={comment}
        onChangeText={setComment}
        placeholder={t("review.commentPlaceholder")}
        multiline
        maxLength={1000}
      />
      <Banner message={submit.isError ? submit.error.message : ""} />
      <Button title={t("review.submit")} onPress={() => submit.mutate()} loading={submit.isPending} disabled={rating < 1} />
    </KeyboardScroll>
  );
}
