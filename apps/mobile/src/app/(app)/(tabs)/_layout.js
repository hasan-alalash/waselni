import { Pressable, View } from "react-native";
import { Tabs, useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import Ionicons from "@expo/vector-icons/Ionicons";
import { AppText } from "../../../components/ui";
import { fonts, useTheme } from "../../../theme";
import { useUnreadCount, useUnreadMessages } from "../../../lib/useNotifications";

const TABS = [
  ["index", "tabs.home", "search"],
  ["bookings", "tabs.bookings", "ticket"],
  ["publish", "tabs.publish", "add"],
  ["messages", "tabs.messages", "chatbubbles"],
  ["notifications", "tabs.notifications", "notifications"],
  ["profile", "tabs.profile", "person-circle"],
];

// زر النشر بارز في منتصف الشريط ويفتح الشاشة فوق التبويبات.
function PublishButton({ label }) {
  const router = useRouter();
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => router.push("/rides/new")}
      style={{ flex: 1, alignItems: "center", justifyContent: "center" }}
    >
      <View
        style={{
          width: 48,
          height: 48,
          marginTop: -18,
          borderRadius: 24,
          backgroundColor: colors.brand,
          alignItems: "center",
          justifyContent: "center",
          borderWidth: 4,
          borderColor: colors.surface,
          elevation: 6,
          shadowColor: colors.brand,
          shadowOpacity: 0.35,
          shadowRadius: 8,
          shadowOffset: { width: 0, height: 3 },
        }}
      >
        <Ionicons name="add" size={28} color={colors.onBrand} />
      </View>
      <AppText weight="medium" size={11} color={colors.brand} style={{ lineHeight: 16 }}>
        {label}
      </AppText>
    </Pressable>
  );
}

export default function TabsLayout() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const unread = useUnreadCount();
  const unreadMessages = useUnreadMessages();
  const badges = { notifications: unread, messages: unreadMessages };

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.brand,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.line },
        tabBarLabelStyle: { fontFamily: fonts.medium, fontSize: 11 },
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      {TABS.map(([name, label, icon]) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title: t(label),
            tabBarBadge: badges[name] > 0 ? (badges[name] > 99 ? "99+" : badges[name]) : undefined,
            tabBarIcon: ({ color, focused, size }) => (
              <Ionicons name={focused ? icon : `${icon}-outline`} size={size} color={color} />
            ),
            ...(name === "publish" && { tabBarButton: () => <PublishButton label={t(label)} /> }),
          }}
        />
      ))}
    </Tabs>
  );
}
