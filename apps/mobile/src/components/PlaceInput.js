import { useState } from "react";
import { Pressable, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import Ionicons from "@expo/vector-icons/Ionicons";
import { AppText, Field } from "./ui";
import { api } from "../lib/session";
import { useDebounced } from "../lib/useDebounced";
import { formatRideCount } from "@waselni/shared/format";
import { radius, spacing, useTheme } from "../theme";

/**
 * حقل مكان مع اقتراحات من /api/places (أماكن لها رحلات، ثم المدن السورية).
 * الاقتراحات تظهر أثناء التركيز فقط، وتُطلب بعد توقف الكتابة.
 */
export default function PlaceInput({ label, value, onChange, placeholder, icon }) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  const query = useDebounced(value.trim(), 250);

  const { data } = useQuery({
    queryKey: ["places", query],
    queryFn: () => api.get(`/api/places?q=${encodeURIComponent(query)}`, { auth: false }),
    enabled: focused,
    staleTime: 60 * 1000,
  });
  const places = (data?.places || []).filter((place) => place.name !== value.trim());

  return (
    <View style={{ gap: spacing.xs }}>
      <Field
        label={label}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        onFocus={() => setFocused(true)}
        // التأخير يسمح بالضغط على اقتراح قبل أن تختفي القائمة.
        onBlur={() => setTimeout(() => setFocused(false), 150)}
        returnKeyType="done"
        maxLength={80}
      />
      {focused && places.length > 0 && (
        <View style={{ borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, backgroundColor: colors.surface }}>
          {places.slice(0, 6).map((place, index) => (
            <Pressable
              key={place.name}
              onPress={() => {
                onChange(place.name);
                setFocused(false);
              }}
              style={({ pressed }) => ({
                flexDirection: "row",
                alignItems: "center",
                gap: spacing.sm,
                padding: spacing.md,
                borderTopWidth: index ? 1 : 0,
                borderTopColor: colors.line,
                backgroundColor: pressed ? colors.surface2 : "transparent",
              })}
            >
              <Ionicons name={icon || "location-outline"} size={18} color={colors.muted} />
              <AppText style={{ flex: 1 }}>{place.name}</AppText>
              {place.rides > 0 && (
                <AppText size={12} muted>
                  {formatRideCount(place.rides)}
                </AppText>
              )}
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}
