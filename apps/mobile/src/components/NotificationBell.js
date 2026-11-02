import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import Ionicons from "@expo/vector-icons/Ionicons";
import { AppText } from "./ui";
import { useUnreadCount } from "../lib/useNotifications";
import { useTheme } from "../theme";

// جرس الإشعارات في أعلى الشاشات الرئيسية، وعليه عدد غير المقروء.
export default function NotificationBell({ light = false }) {
  const router = useRouter();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const unread = useUnreadCount();

  return (
    <Pressable
      onPress={() => router.push("/notifications")}
      accessibilityRole="button"
      accessibilityLabel={t("tabs.notifications")}
      hitSlop={8}
      style={({ pressed }) => ({
        width: 42,
        height: 42,
        borderRadius: 21,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: light ? "rgba(255,255,255,0.18)" : colors.surface,
        borderWidth: light ? 0 : 1,
        borderColor: colors.line,
        opacity: pressed ? 0.8 : 1,
      })}
    >
      <Ionicons name={unread > 0 ? "notifications" : "notifications-outline"} size={22} color={light ? "#fff" : colors.foreground} />
      {unread > 0 && (
        <View
          style={{
            position: "absolute",
            top: -2,
            end: -2,
            minWidth: 18,
            height: 18,
            borderRadius: 9,
            paddingHorizontal: 4,
            backgroundColor: colors.danger,
            alignItems: "center",
            justifyContent: "center",
            borderWidth: 2,
            borderColor: light ? colors.brand : colors.background,
          }}
        >
          <AppText weight="bold" size={10} color="#fff" style={{ lineHeight: 14 }}>
            {unread > 99 ? "99+" : unread}
          </AppText>
        </View>
      )}
    </Pressable>
  );
}
