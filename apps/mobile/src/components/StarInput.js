import { Pressable, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { AppText } from "./ui";
import { spacing, useTheme } from "../theme";

// تقييم من 1 إلى 5 نجوم.
export default function StarInput({ label, value, onChange, size = 32 }) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: spacing.xs }}>
      {label && <AppText weight="medium">{label}</AppText>}
      <View style={{ flexDirection: "row", gap: spacing.xs }} accessibilityRole="adjustable" accessibilityValue={{ min: 0, max: 5, now: value }}>
        {[1, 2, 3, 4, 5].map((star) => (
          <Pressable key={star} onPress={() => onChange(star)} hitSlop={4} accessibilityLabel={`${star}`}>
            <Ionicons name={star <= value ? "star" : "star-outline"} size={size} color={star <= value ? colors.warning : colors.lineStrong} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}
