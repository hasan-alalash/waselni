import { ActivityIndicator, Pressable, ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import Ionicons from "@expo/vector-icons/Ionicons";
import { formatPrice, formatRating } from "@waselni/shared/format";
import { AppText, Button, Card, EmptyState, SectionTitle } from "../../components/ui";
import { useAuth } from "../../lib/auth";
import { api } from "../../lib/session";
import { radius, spacing, useTheme } from "../../theme";

const MONTHS = ["ك٢", "شباط", "آذار", "نيسان", "أيار", "حزيران", "تموز", "آب", "أيلول", "ت١", "ت٢", "ك١"];

// لوحة التحكم: نظرة سريعة على نشاط المستخدم كسائق وكراكب (مثل /dashboard في الموقع).
export default function Dashboard() {
  const router = useRouter();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { user } = useAuth();
  const query = useQuery({ queryKey: ["dashboard"], queryFn: () => api.get("/api/dashboard") });

  if (query.isPending) return <ActivityIndicator color={colors.brand} style={{ marginTop: spacing.xxl }} />;
  if (query.isError) {
    return (
      <EmptyState icon="cloud-offline-outline" title={query.error.message}>
        <Button title={t("common.retry")} variant="secondary" onPress={() => query.refetch()} />
      </EmptyState>
    );
  }

  const data = query.data;
  const insights = data.insights;
  const status = user?.driverVerification?.status || "none";

  const shortcuts = [
    ["search", t("dashboard.search"), () => router.navigate("/")],
    ["car", t("dashboard.myRides"), () => router.push("/my-rides")],
    ["ticket", t("dashboard.bookings"), () => router.navigate("/bookings")],
    ["bookmark", t("dashboard.saved"), () => router.push("/account/saved")],
    ["person", t("dashboard.editProfile"), () => router.push("/account/edit")],
    ["star", t("dashboard.myProfile"), () => router.push({ pathname: "/users/[id]", params: { id: data.user._id } })],
  ];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxl }}
    >
      <AppText weight="bold" size={22}>
        {t("dashboard.hello", { name: data.user.name })}
      </AppText>

      {data.pendingRequestsCount > 0 && (
        <Pressable
          onPress={() => router.push("/requests")}
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: spacing.md,
            padding: spacing.md,
            borderRadius: radius.md,
            backgroundColor: colors.softBrand,
          }}
        >
          <Ionicons name="mail-unread-outline" size={22} color={colors.brand} />
          <AppText weight="semibold" color={colors.brandText} style={{ flex: 1 }}>
            {t("dashboard.pending", { count: data.pendingRequestsCount })}
          </AppText>
          <Ionicons name="chevron-back" size={18} color={colors.brand} />
        </Pressable>
      )}

      <Pressable
        onPress={() => router.push("/rides/new")}
        style={({ pressed }) => ({
          flexDirection: "row",
          alignItems: "center",
          gap: spacing.md,
          padding: spacing.lg,
          borderRadius: radius.lg,
          backgroundColor: colors.brand,
          opacity: pressed ? 0.9 : 1,
        })}
      >
        <View
          style={{
            width: 48,
            height: 48,
            borderRadius: 16,
            backgroundColor: "rgba(255,255,255,0.18)",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Ionicons name="add" size={28} color={colors.onBrand} />
        </View>
        <View style={{ flex: 1 }}>
          <AppText weight="bold" size={17} color={colors.onBrand}>
            {t("dashboard.publish")}
          </AppText>
          <AppText size={13} color={colors.onBrand}>
            {t("dashboard.publishText")}
          </AppText>
        </View>
      </Pressable>

      <View style={{ flexDirection: "row", gap: spacing.sm }}>
        <Stat value={data.ridesCount} label={t("dashboard.rides")} onPress={() => router.push("/my-rides")} />
        <Stat value={data.bookingsCount} label={t("dashboard.bookingsCount")} onPress={() => router.navigate("/bookings")} />
        <Stat value={formatRating(data.user.rating)} label={t("dashboard.rating")} />
      </View>

      <SectionTitle>{t("dashboard.quick")}</SectionTitle>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
        {shortcuts.map(([icon, label, onPress]) => (
          <Pressable
            key={label}
            onPress={onPress}
            style={({ pressed }) => ({
              width: "48.5%",
              gap: spacing.sm,
              padding: spacing.md,
              borderRadius: radius.md,
              borderWidth: 1,
              borderColor: colors.line,
              backgroundColor: colors.surface,
              opacity: pressed ? 0.85 : 1,
            })}
          >
            <View
              style={{
                width: 38,
                height: 38,
                borderRadius: 12,
                backgroundColor: colors.softBrand,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Ionicons name={icon} size={20} color={colors.brand} />
            </View>
            <AppText weight="semibold">{label}</AppText>
          </Pressable>
        ))}
      </View>

      {insights && (
        <>
          <SectionTitle>{t("dashboard.activity")}</SectionTitle>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
            <Insight label={t("dashboard.completed")} value={insights.completedRides} />
            <Insight label={t("dashboard.passengers")} value={insights.passengers} />
            <Insight label={t("dashboard.earnings")} value={formatPrice(insights.earnings)} />
            <Insight label={t("dashboard.spending")} value={formatPrice(insights.spending)} />
          </View>
          <BarChart title={t("dashboard.chartRides")} data={insights.monthly} field="rides" />
          <BarChart title={t("dashboard.chartBookings")} data={insights.monthly} field="bookings" />
          <AppText muted size={12}>
            {t("dashboard.note")}
          </AppText>
        </>
      )}

      {status !== "approved" && (
        <Pressable onPress={() => router.push("/account/driver")}>
          <Card style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
            <Ionicons name="shield-checkmark-outline" size={26} color={colors.success} />
            <View style={{ flex: 1 }}>
              <AppText weight="bold">{t(`dashboard.verify_${status}`)}</AppText>
              <AppText muted size={13}>
                {t("dashboard.verifyText")}
              </AppText>
            </View>
          </Card>
        </Pressable>
      )}
    </ScrollView>
  );
}

function Stat({ value, label, onPress }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={{
        flex: 1,
        alignItems: "center",
        gap: 2,
        paddingVertical: spacing.md,
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: colors.line,
        backgroundColor: colors.surface,
      }}
    >
      <AppText weight="bold" size={22} color={colors.brand}>
        {value}
      </AppText>
      <AppText muted size={12} center>
        {label}
      </AppText>
    </Pressable>
  );
}

function Insight({ label, value }) {
  const { colors } = useTheme();
  return (
    <View
      style={{
        width: "48.5%",
        gap: 2,
        padding: spacing.md,
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: colors.line,
        backgroundColor: colors.surface,
      }}
    >
      <AppText muted size={12}>
        {label}
      </AppText>
      <AppText weight="bold" size={17} numberOfLines={1}>
        {value}
      </AppText>
    </View>
  );
}

// أعمدة بسيطة بلا مكتبة: ارتفاع كل عمود نسبة إلى أكبر قيمة.
function BarChart({ title, data, field }) {
  const { colors } = useTheme();
  const max = Math.max(1, ...data.map((item) => item[field] || 0));

  return (
    <Card>
      <AppText weight="semibold">{title}</AppText>
      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: spacing.sm, height: 120, marginTop: spacing.sm }}>
        {data.map((item) => {
          const value = item[field] || 0;
          return (
            <View key={item.key} style={{ flex: 1, alignItems: "center", justifyContent: "flex-end", height: "100%", gap: 4 }}>
              <AppText size={12} weight="medium">
                {value}
              </AppText>
              <View
                style={{
                  width: "70%",
                  height: Math.max(4, (value / max) * 80),
                  borderRadius: 6,
                  backgroundColor: value ? colors.brand : colors.line,
                }}
              />
              <AppText muted size={11}>
                {MONTHS[Number(item.key.slice(5, 7)) - 1]}
              </AppText>
            </View>
          );
        })}
      </View>
    </Card>
  );
}
