import { useEffect } from "react";
import { View } from "react-native";
import Animated, {
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { radius, spacing, useTheme } from "../theme";

// حركات هادئة مشتركة: دخول تدريجي للعناصر، وضغط ناعم، وهياكل تحميل نابضة.

/** ظهور من الأسفل مع تلاشٍ. index يرتّب التأخير بين العناصر المتتالية (حتى 8). */
export function Reveal({ index = 0, children, style }) {
  return (
    <Animated.View entering={FadeInDown.duration(380).delay(Math.min(index, 8) * 60)} style={style}>
      {children}
    </Animated.View>
  );
}

/** خلية FlatList تظهر بحركة دخول متدرجة: CellRendererComponent={RevealCell}. */
export function RevealCell({ index, style, children, ...props }) {
  return (
    <Animated.View {...props} style={style} entering={FadeInDown.duration(360).delay(Math.min(index, 8) * 55)}>
      {children}
    </Animated.View>
  );
}

/** تأثير ضغط: يصغّر العنصر قليلاً ثم يرتد. يعيد { animatedStyle, handlers }. */
export function usePressScale(to = 0.97) {
  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const handlers = {
    onPressIn: () => {
      scale.set(withTiming(to, { duration: 90 }));
    },
    onPressOut: () => {
      scale.set(withSpring(1, { damping: 12, stiffness: 260 }));
    },
  };
  return { animatedStyle, handlers };
}

function SkeletonBlock({ style }) {
  const { colors } = useTheme();
  const pulse = useSharedValue(0.45);

  useEffect(() => {
    pulse.value = withRepeat(withSequence(withTiming(1, { duration: 700 }), withTiming(0.45, { duration: 700 })), -1);
  }, [pulse]);

  const animated = useAnimatedStyle(() => ({ opacity: pulse.value }));
  return <Animated.View style={[{ backgroundColor: colors.line, borderRadius: radius.sm }, style, animated]} />;
}

/** هياكل تحميل بدل الدوّار: بطاقات رمادية نابضة بشكل البطاقة المنتظرة. */
export function SkeletonList({ count = 3 }) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: spacing.md }}>
      {Array.from({ length: count }, (_, index) => (
        <View
          key={index}
          style={{
            gap: spacing.sm,
            padding: spacing.lg,
            borderRadius: radius.lg,
            borderWidth: 1,
            borderColor: colors.line,
            backgroundColor: colors.surface,
          }}
        >
          <SkeletonBlock style={{ width: "60%", height: 18 }} />
          <SkeletonBlock style={{ width: "90%", height: 14 }} />
          <SkeletonBlock style={{ width: "40%", height: 14 }} />
        </View>
      ))}
    </View>
  );
}
