import { useEffect } from "react";
import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { AppText } from "./ui";
import { spacing, useTheme } from "../theme";

/**
 * شريط التبويبات: خمس خانات متساوية، في الوسط زر «انشر» بارز. التبويب النشط له
 * حبة ناعمة خلف الأيقونة تنمو بحركة هادئة، والأيقونة ترتد قليلاً عند الاختيار.
 */
export default function AppTabBar({ state, descriptors, navigation }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();

  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "flex-end",
        paddingTop: spacing.sm,
        paddingBottom: Math.max(insets.bottom, spacing.sm) + 2,
        paddingHorizontal: spacing.sm,
        backgroundColor: colors.surface,
        borderTopWidth: 1,
        borderTopColor: colors.line,
        elevation: 14,
        shadowColor: "#0c2461",
        shadowOpacity: 0.08,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: -3 },
      }}
    >
      {state.routes.map((route, index) => {
        const { options } = descriptors[route.key];
        const focused = state.index === index;
        const label = options.title || route.name;

        if (route.name === "publish") {
          return <PublishTab key={route.key} label={label} onPress={() => router.push("/rides/new")} />;
        }

        function onPress() {
          const event = navigation.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
          if (!focused && !event.defaultPrevented) navigation.navigate(route.name, route.params);
        }

        return (
          <TabItem
            key={route.key}
            label={label}
            focused={focused}
            badge={options.tabBarBadge}
            onPress={onPress}
            renderIcon={(color) => options.tabBarIcon?.({ focused, color, size: 24 })}
          />
        );
      })}
    </View>
  );
}

function TabItem({ label, focused, badge, onPress, renderIcon }) {
  const { colors } = useTheme();
  const active = useSharedValue(focused ? 1 : 0);
  const bounce = useSharedValue(1);

  useEffect(() => {
    active.value = withTiming(focused ? 1 : 0, { duration: 240 });
    if (focused) {
      bounce.value = 0.82;
      bounce.value = withSpring(1, { damping: 8, stiffness: 220 });
    }
  }, [focused, active, bounce]);

  const pill = useAnimatedStyle(() => ({
    opacity: active.value,
    transform: [{ scaleX: 0.5 + active.value * 0.5 }],
  }));
  const icon = useAnimatedStyle(() => ({ transform: [{ scale: bounce.value }] }));
  const color = focused ? colors.brand : colors.muted;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={label}
      style={{ flex: 1, alignItems: "center", gap: 2, paddingVertical: 2 }}
    >
      <View style={{ width: 60, height: 32, alignItems: "center", justifyContent: "center" }}>
        <Animated.View
          style={[
            { position: "absolute", width: 60, height: 32, borderRadius: 16, backgroundColor: colors.softBrand },
            pill,
          ]}
        />
        <Animated.View style={icon}>{renderIcon(color)}</Animated.View>
        {badge ? (
          <View
            style={{
              position: "absolute",
              top: -2,
              end: 4,
              minWidth: 18,
              height: 18,
              borderRadius: 9,
              paddingHorizontal: 4,
              backgroundColor: colors.danger,
              alignItems: "center",
              justifyContent: "center",
              borderWidth: 2,
              borderColor: colors.surface,
            }}
          >
            <AppText weight="bold" size={10} color="#fff" style={{ lineHeight: 14 }}>
              {badge}
            </AppText>
          </View>
        ) : null}
      </View>
      <AppText weight={focused ? "semibold" : "medium"} size={11} color={color} style={{ lineHeight: 16 }} numberOfLines={1}>
        {label}
      </AppText>
    </Pressable>
  );
}

// زر النشر المرتفع في منتصف الشريط. ينبض نبضة واحدة عند ظهور الشريط ليلفت النظر.
function PublishTab({ label, onPress }) {
  const { colors } = useTheme();
  const press = useSharedValue(1);
  const intro = useSharedValue(0);

  useEffect(() => {
    intro.value = withSpring(1, { damping: 7, stiffness: 120 });
  }, [intro]);

  const style = useAnimatedStyle(() => ({ transform: [{ scale: press.value * (0.6 + intro.value * 0.4) }] }));

  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => (press.value = withTiming(0.92, { duration: 90 }))}
      onPressOut={() => (press.value = withSpring(1, { damping: 10, stiffness: 240 }))}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={{ flex: 1, alignItems: "center", gap: 2, paddingVertical: 2 }}
    >
      <Animated.View
        style={[
          {
            width: 54,
            height: 54,
            marginTop: -26,
            borderRadius: 27,
            backgroundColor: colors.accent,
            alignItems: "center",
            justifyContent: "center",
            borderWidth: 4,
            borderColor: colors.surface,
            elevation: 8,
            shadowColor: colors.accent,
            shadowOpacity: 0.45,
            shadowRadius: 10,
            shadowOffset: { width: 0, height: 4 },
          },
          style,
        ]}
      >
        <Ionicons name="add" size={32} color="#1b1304" />
      </Animated.View>
      <AppText weight="semibold" size={11} color={colors.accentText} style={{ lineHeight: 16 }}>
        {label}
      </AppText>
    </Pressable>
  );
}
