import { Pressable, View } from "react-native";
import { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import Ionicons from "@expo/vector-icons/Ionicons";
import { formatDate, formatDateTime } from "@waselni/shared/format";
import { AppText } from "./ui";
import { radius, spacing, useTheme } from "../theme";

function pick(options) {
  return new Promise((resolve) => {
    DateTimePickerAndroid.open({
      ...options,
      onChange: (event, value) => resolve(event.type === "set" ? value : null),
    });
  });
}

/**
 * حقل تاريخ (ووقت) بمنتقي أندرويد: اليوم ثم الساعة.
 * value: Date أو null. mode: "datetime" أو "date". clearable يضيف زر مسح.
 */
export default function DateTimeField({
  label,
  value,
  onChange,
  mode = "datetime",
  minimumDate,
  placeholder,
  error,
  clearable = false,
}) {
  const { colors } = useTheme();

  async function open() {
    const base = value || minimumDate || new Date();
    const day = await pick({ value: base, mode: "date", minimumDate });
    if (!day) return;
    if (mode === "date") {
      onChange(new Date(day.getFullYear(), day.getMonth(), day.getDate()));
      return;
    }
    const time = await pick({ value: base, mode: "time", is24Hour: false });
    if (!time) return;
    onChange(new Date(day.getFullYear(), day.getMonth(), day.getDate(), time.getHours(), time.getMinutes()));
  }

  const text = value ? (mode === "date" ? formatDate(value) : formatDateTime(value)) : placeholder;

  return (
    <View style={{ gap: spacing.xs }}>
      {Boolean(label) && (
        <AppText weight="medium" size={14}>
          {label}
        </AppText>
      )}
      <Pressable
        onPress={open}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={{
          minHeight: 50,
          borderWidth: 1,
          borderRadius: radius.md,
          borderColor: error ? colors.danger : colors.lineStrong,
          backgroundColor: colors.surface,
          paddingHorizontal: spacing.md,
          flexDirection: "row",
          alignItems: "center",
          gap: spacing.sm,
        }}
      >
        <Ionicons name={mode === "date" ? "calendar-outline" : "time-outline"} size={20} color={colors.muted} />
        <AppText style={{ flex: 1 }} muted={!value}>
          {text}
        </AppText>
        {clearable && value ? (
          <Pressable onPress={() => onChange(null)} hitSlop={8} accessibilityRole="button" accessibilityLabel="مسح">
            <Ionicons name="close-circle" size={20} color={colors.muted} />
          </Pressable>
        ) : null}
      </Pressable>
      {error ? (
        <AppText size={13} color={colors.danger}>
          {error}
        </AppText>
      ) : null}
    </View>
  );
}
