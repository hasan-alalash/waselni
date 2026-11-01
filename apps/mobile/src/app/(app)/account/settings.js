import { Pressable, ScrollView, Switch, View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import Ionicons from "@expo/vector-icons/Ionicons";
import { NOTIFICATION_CATEGORIES } from "@waselni/shared/notificationPrefs";
import { AppText, Banner, Card, SectionTitle } from "../../../components/ui";
import { openWebPage } from "../../../lib/links";
import { api } from "../../../lib/session";
import { spacing, useTheme } from "../../../theme";

// تفضيلات إشعارات الهاتف، كلمة المرور، الصفحات القانونية وحذف الحساب.
export default function Settings() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();
  const prefs = useQuery({ queryKey: ["notification-prefs"], queryFn: () => api.get("/api/profile/notifications") });

  const update = useMutation({
    mutationFn: (change) => api.patch("/api/profile/notifications", change),
    // يظهر التبديل فوراً ثم يُصحَّح إن رفضه الخادم.
    onMutate: async (change) => {
      await queryClient.cancelQueries({ queryKey: ["notification-prefs"] });
      const previous = queryClient.getQueryData(["notification-prefs"]);
      queryClient.setQueryData(["notification-prefs"], (data) => ({ ...data, prefs: { ...data?.prefs, ...change } }));
      return { previous };
    },
    onError: (_error, _change, context) => queryClient.setQueryData(["notification-prefs"], context?.previous),
    onSuccess: (data) => queryClient.setQueryData(["notification-prefs"], { prefs: data.prefs }),
  });

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxl }}
    >
      <Card>
        <SectionTitle>{t("settings.notifications")}</SectionTitle>
        <AppText muted size={13}>
          {t("settings.notificationsHint")}
        </AppText>
        {prefs.isError && <Banner message={prefs.error.message} />}
        {Object.keys(NOTIFICATION_CATEGORIES).map((key) => (
          <View key={key} style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
            <AppText style={{ flex: 1 }}>{t(`settings.cat_${key}`)}</AppText>
            <Switch
              value={prefs.data?.prefs?.[key] !== false}
              disabled={!prefs.data}
              onValueChange={(value) => update.mutate({ [key]: value })}
              trackColor={{ true: colors.brand, false: colors.lineStrong }}
              thumbColor={colors.surface}
            />
          </View>
        ))}
        {update.isError && <Banner message={update.error.message} />}
        <AppText muted size={12}>
          {t("settings.alwaysOn")}
        </AppText>
      </Card>

      <Card style={{ gap: 0, paddingVertical: spacing.xs }}>
        <Row icon="key-outline" label={t("settings.password")} onPress={() => router.push("/account/password")} />
        <Row icon="help-buoy-outline" label={t("settings.help")} onPress={() => openWebPage("/help")} />
        <Row icon="document-text-outline" label={t("settings.terms")} onPress={() => openWebPage("/terms")} />
        <Row icon="lock-closed-outline" label={t("settings.privacy")} onPress={() => openWebPage("/privacy")} />
      </Card>

      <Card style={{ gap: 0, paddingVertical: spacing.xs }}>
        <Row icon="trash-outline" label={t("settings.deleteAccount")} danger onPress={() => router.push("/account/delete")} />
      </Card>
    </ScrollView>
  );
}

function Row({ icon, label, onPress, danger = false }) {
  const { colors } = useTheme();
  const color = danger ? colors.danger : colors.foreground;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.md,
        paddingVertical: spacing.md,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Ionicons name={icon} size={22} color={danger ? colors.danger : colors.brand} />
      <AppText style={{ flex: 1 }} color={color}>
        {label}
      </AppText>
      <Ionicons name="chevron-back" size={18} color={colors.muted} />
    </Pressable>
  );
}
