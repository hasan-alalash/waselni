import { Tabs } from "expo-router";
import { useTranslation } from "react-i18next";
import Ionicons from "@expo/vector-icons/Ionicons";
import AppTabBar from "../../../components/AppTabBar";
import { useTheme } from "../../../theme";
import { useUnreadMessages } from "../../../lib/useNotifications";

// خمسة تبويبات، «انشر» في المنتصف. الإشعارات في جرس أعلى الشاشات لا في الشريط.
const TABS = [
  ["index", "tabs.home", "home"],
  ["bookings", "tabs.trips", "ticket"],
  ["publish", "tabs.publish", "add"],
  ["messages", "tabs.messages", "chatbubbles"],
  ["profile", "tabs.profile", "person-circle"],
];

export default function TabsLayout() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const unreadMessages = useUnreadMessages();
  const badges = { messages: unreadMessages };

  return (
    <Tabs
      tabBar={(props) => <AppTabBar {...props} />}
      screenOptions={{
        headerShown: false,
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
