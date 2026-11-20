import { Alert, Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import Ionicons from "@expo/vector-icons/Ionicons";
import { formatRating } from "@waselni/shared/format";
import { AppText, Avatar, Badge, Banner, Button, Card, Screen } from "../../../components/ui";
import { useAuth } from "../../../lib/auth";
import { signOutOfGoogle } from "../../../lib/google";
import TabHeader from "../../../components/TabHeader";
import { openWebPage } from "../../../lib/links";
import { mediaUrl } from "../../../lib/media";
import { APP_VERSION } from "../../../lib/session";
import { spacing, useTheme } from "../../../theme";
import Animated, { FadeInDown } from "react-native-reanimated";

const DRIVER_TONES = { none: "neutral", pending: "amber", approved: "green", rejected: "red" };

export default function Profile() {
  const router = useRouter();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { user, signOut } = useAuth();
  const driverStatus = user?.driverVerification?.status || "none";

  function confirmSignOut() {
    Alert.alert(t("profile.signOut"), t("profile.signOutConfirm"), [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("profile.signOut"),
        style: "destructive",
        onPress: async () => {
          await signOutOfGoogle();
          await signOut();
        },
      },
    ]);
  }

  return (
    <Screen scroll edges={["top"]}>
      <Animated.View entering={FadeInDown.duration(450)} style={{ gap: spacing.lg }}>
        <TabHeader title={t("profile.title")} />

        <Pressable onPress={() => router.push("/account/edit")} accessibilityRole="button">
          <Card style={{ flexDirection: "row", alignItems: "center" }}>
            <Avatar uri={mediaUrl(user?.profileImage)} size={60} />
            <View style={{ flex: 1, gap: 2 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
                <AppText weight="semibold" size={17} numberOfLines={1} style={{ flexShrink: 1 }}>
                  {user?.name}
                </AppText>
                {user?.isVerifiedDriver && <Ionicons name="shield-checkmark" size={18} color={colors.success} />}
              </View>
              <AppText muted size={14} numberOfLines={1} style={{ writingDirection: "ltr", textAlign: "right" }}>
                {user?.email}
              </AppText>
              {user?.totalRides > 0 && (
                <AppText muted size={13}>
                  ★ {formatRating(user.rating)} · {t("trust.rides", { count: user.totalRides })}
                </AppText>
              )}
            </View>
            <Ionicons name="chevron-back" size={20} color={colors.muted} />
          </Card>
        </Pressable>

        {user && !user.emailVerified && (
          <Card>
            <Banner type="warning" message={t("profile.emailNotVerified")} />
            <Button title={t("profile.verifyNow")} variant="secondary" onPress={() => router.push("/confirm-email")} />
          </Card>
        )}

        <Card style={{ gap: 0, paddingVertical: spacing.xs }}>
          <Row icon="grid-outline" label={t("dashboard.title")} onPress={() => router.push("/dashboard")} />
          <Row icon="id-card-outline" label={t("dashboard.myProfile")} onPress={() => user?._id && router.push({ pathname: "/users/[id]", params: { id: user._id } })} />
          <Row icon="person-outline" label={t("account.editTitle")} onPress={() => router.push("/account/edit")} />
          <Row
            icon="shield-checkmark-outline"
            label={t("driver.title")}
            badge={<Badge tone={DRIVER_TONES[driverStatus]} label={t(`driver.status_${driverStatus}`)} />}
            onPress={() => router.push("/account/driver")}
          />
          <Row icon="car-outline" label={t("myRides.title")} onPress={() => router.push("/my-rides")} />
          <Row icon="mail-unread-outline" label={t("profile.requests")} onPress={() => router.push("/requests")} />
          <Row icon="star-outline" label={t("reviews.title")} onPress={() => router.push("/reviews")} />
          <Row icon="bookmark-outline" label={t("saved.title")} onPress={() => router.push("/account/saved")} />
          <Row icon="settings-outline" label={t("settings.title")} onPress={() => router.push("/account/settings")} />
          <Row icon="help-circle-outline" label={t("help.title")} onPress={() => router.push("/help")} last />
        </Card>

        <Button title={t("profile.website")} variant="secondary" icon="globe-outline" onPress={() => openWebPage("/profile")} />
        <Button title={t("profile.signOut")} variant="danger" icon="log-out-outline" onPress={confirmSignOut} />

        <AppText muted size={13} center>
          {t("profile.version", { version: APP_VERSION })}
        </AppText>
      </Animated.View>
    </Screen>
  );
}

function Row({ icon, label, badge, onPress, last = false }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.md,
        paddingVertical: spacing.md,
        borderBottomWidth: last ? 0 : 1,
        borderColor: colors.line,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Ionicons name={icon} size={22} color={colors.brand} />
      <AppText style={{ flex: 1 }}>{label}</AppText>
      {badge}
      <Ionicons name="chevron-back" size={18} color={colors.muted} />
    </Pressable>
  );
}
