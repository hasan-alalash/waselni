import { useEffect, useState } from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Path, Rect } from "react-native-svg";
import * as SplashScreen from "expo-splash-screen";
import { useTranslation } from "react-i18next";
import { AppText } from "./ui";
import { BRAND_BLUE, MARK_D, MARK_DOTS, MARK_DOT_RADIUS, MARK_LENGTH, MARK_STROKE } from "./brand";

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const SIZE = 120; // يطابق imageWidth في إعداد شاشة البداية الأصلية فلا يقفز الشعار عند التسليم
const MIN_VISIBLE_MS = 1800;
const FADE_MS = 380;

/**
 * شاشة فتح التطبيق المتحركة. الشاشة الأصلية تعرض المربع الأبيض ثابتاً، ثم يتسلم هذا
 * المكوّن في المكان نفسه: يرسم مسار الشعار، وتظهر النقطتان، ثم الاسم والشعار اللفظي.
 * تبقى ما لا يقل عن MIN_VISIBLE_MS وحتى يجهز التطبيق (ready)، ثم تتلاشى.
 */
export default function AnimatedSplash({ ready }) {
  const { t } = useTranslation();
  const { height } = useWindowDimensions();
  const [mounted, setMounted] = useState(true);
  const [minElapsed, setMinElapsed] = useState(false);

  const draw = useSharedValue(0);
  const startDot = useSharedValue(1);
  const endDot = useSharedValue(0);
  const ring = useSharedValue(0);
  const name = useSharedValue(0);
  const tagline = useSharedValue(0);
  const fade = useSharedValue(1);

  useEffect(() => {
    draw.value = withDelay(150, withTiming(1, { duration: 850, easing: Easing.out(Easing.cubic) }));
    endDot.value = withDelay(900, withSpring(1, { damping: 9, stiffness: 160 }));
    ring.value = withDelay(950, withTiming(1, { duration: 900, easing: Easing.out(Easing.quad) }));
    name.value = withDelay(750, withTiming(1, { duration: 520, easing: Easing.out(Easing.cubic) }));
    tagline.value = withDelay(1050, withTiming(1, { duration: 520, easing: Easing.out(Easing.cubic) }));
    const timer = setTimeout(() => setMinElapsed(true), MIN_VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [draw, endDot, ring, name, tagline, startDot]);

  useEffect(() => {
    if (!ready || !minElapsed) return undefined;
    fade.value = withTiming(0, { duration: FADE_MS });
    const timer = setTimeout(() => setMounted(false), FADE_MS + 40);
    return () => clearTimeout(timer);
  }, [ready, minElapsed, fade]);

  const pathProps = useAnimatedProps(() => ({
    strokeDashoffset: MARK_LENGTH * (1 - draw.value),
  }));
  const startProps = useAnimatedProps(() => ({ r: MARK_DOT_RADIUS * startDot.value }));
  const endProps = useAnimatedProps(() => ({ r: MARK_DOT_RADIUS * endDot.value }));

  const ringStyle = useAnimatedStyle(() => ({
    opacity: 0.35 * (1 - ring.value),
    transform: [{ scale: 1 + ring.value * 0.9 }],
  }));
  const nameStyle = useAnimatedStyle(() => ({
    opacity: name.value,
    transform: [{ translateY: (1 - name.value) * 14 }],
  }));
  const taglineStyle = useAnimatedStyle(() => ({
    opacity: tagline.value,
    transform: [{ translateY: (1 - tagline.value) * 10 }],
  }));
  const rootStyle = useAnimatedStyle(() => ({ opacity: fade.value }));

  if (!mounted) return null;

  return (
    <Animated.View
      pointerEvents="auto"
      style={[StyleSheet.absoluteFill, styles.root, rootStyle]}
      // الشاشة الأصلية تُخفى بعد أول رسم لهذه، فلا وميض بينهما.
      onLayout={() => SplashScreen.hideAsync().catch(() => {})}
    >
      <Animated.View style={[styles.ring, ringStyle]} />

      <View style={{ width: SIZE, height: SIZE }}>
        <Svg width={SIZE} height={SIZE} viewBox="0 0 512 512">
          <Rect width="512" height="512" rx="116" fill="#fff" />
          <AnimatedPath
            d={MARK_D}
            fill="none"
            stroke={BRAND_BLUE}
            strokeWidth={MARK_STROKE}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={[MARK_LENGTH, MARK_LENGTH]}
            animatedProps={pathProps}
          />
          <AnimatedCircle cx={MARK_DOTS[0][0]} cy={MARK_DOTS[0][1]} fill={BRAND_BLUE} animatedProps={startProps} />
          <AnimatedCircle cx={MARK_DOTS[1][0]} cy={MARK_DOTS[1][1]} fill={BRAND_BLUE} animatedProps={endProps} />
        </Svg>
      </View>

      <View style={[styles.texts, { top: height / 2 + SIZE / 2 + 22 }]}>
        <Animated.View style={nameStyle}>
          <AppText weight="bold" size={38} color="#fff" center>
            {t("common.appName")}
          </AppText>
        </Animated.View>
        <Animated.View style={taglineStyle}>
          <AppText size={15} color="#fff" center style={{ opacity: 0.88 }}>
            {t("welcome.tagline")}
          </AppText>
        </Animated.View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    backgroundColor: BRAND_BLUE,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 100,
  },
  ring: {
    position: "absolute",
    width: SIZE,
    height: SIZE,
    borderRadius: 40,
    borderWidth: 2,
    borderColor: "#fff",
  },
  texts: {
    position: "absolute",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 24,
  },
});
