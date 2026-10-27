import { Alert, Image, View } from "react-native";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import Ionicons from "@expo/vector-icons/Ionicons";
import { AppText, Banner, Button, Card, Screen } from "../../../components/ui";
import { useAuth } from "../../../lib/auth";
import { signOutOfGoogle } from "../../../lib/google";
import { openWebPage } from "../../../lib/links";
import { API_URL, APP_VERSION } from "../../../lib/session";
import { spacing, useTheme } from "../../../theme";

// صورة الملف محفوظة كمسار نسبي (/uploads/...) على الخادم.
function avatarUri(path) {
  if (!path) return null;
  return path.startsWith("http") ? path : `${API_URL}${path}`;
}

export default function Profile() {
  const router = useRouter();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { user, signOut } = useAuth();
  const avatar = avatarUri(user?.profileImage);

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
      <View style={{ gap: spacing.lg }}>
        <AppText weight="bold" size={24}>
          {t("profile.title")}
        </AppText>

        <Card style={{ flexDirection: "row", alignItems: "center" }}>
          {avatar ? (
            <Image source={{ uri: avatar }} style={{ width: 56, height: 56, borderRadius: 28 }} />
          ) : (
            <Ionicons name="person-circle" size={56} color={colors.muted} />
          )}
          <View style={{ flex: 1 }}>
            <AppText weight="semibold" size={17}>
              {user?.name}
            </AppText>
            <AppText muted size={14} style={{ writingDirection: "ltr", textAlign: "right" }}>
              {user?.email}
            </AppText>
          </View>
        </Card>

        {user && !user.emailVerified && (
          <Card>
            <Banner type="warning" message={t("profile.emailNotVerified")} />
            <Button title={t("profile.verifyNow")} variant="secondary" onPress={() => router.push("/confirm-email")} />
          </Card>
        )}

        <Button title={t("myRides.title")} variant="secondary" icon="car-outline" onPress={() => router.push("/my-rides")} />
        <Button title={t("profile.requests")} variant="secondary" icon="mail-unread-outline" onPress={() => router.push("/requests")} />
        <Button title={t("profile.website")} variant="secondary" icon="globe-outline" onPress={() => openWebPage("/profile")} />
        <Button title={t("profile.signOut")} variant="danger" icon="log-out-outline" onPress={confirmSignOut} />

        <AppText muted size={13} center>
          {t("profile.version", { version: APP_VERSION })}
        </AppText>
      </View>
    </Screen>
  );
}
