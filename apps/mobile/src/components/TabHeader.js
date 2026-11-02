import { View } from "react-native";
import { AppText } from "./ui";
import NotificationBell from "./NotificationBell";
import { spacing } from "../theme";

// عنوان الشاشات الرئيسية (تبويبات) وبجانبه جرس الإشعارات.
export default function TabHeader({ title, style }) {
  return (
    <View style={[{ flexDirection: "row", alignItems: "center", gap: spacing.md }, style]}>
      <AppText weight="bold" size={26} style={{ flex: 1 }}>
        {title}
      </AppText>
      <NotificationBell />
    </View>
  );
}
