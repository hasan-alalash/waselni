import { Tabs } from "expo-router";
import { useTranslation } from "react-i18next";
import Ionicons from "@expo/vector-icons/Ionicons";
import { fonts, useTheme } from "../../../theme";
import { useUnreadCount, useUnreadMessages } from "../../../lib/useNotifications";

const TABS = [
  ["index", "tabs.home", "search"],
  ["bookings", "tabs.bookings", "ticket"],
  ["messages", "tabs.messages", "chatbubbles"],
  ["notifications", "tabs.notifications", "notifications"],
  ["profile", "tabs.profile", "person-circle"],
];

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
        tabBarLabelStyle: { fontFamily: fonts.medium, fontSize: 12 },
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
          }}
        />
      ))}
    </Tabs>
  );
}
