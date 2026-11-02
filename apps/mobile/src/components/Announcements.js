import { useEffect, useState } from "react";
import { Image, Modal, Pressable, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { useTranslation } from "react-i18next";
import Ionicons from "@expo/vector-icons/Ionicons";
import { AppText, Button } from "./ui";
import { useAnnouncements } from "../lib/announcements";
import { radius, spacing, useTheme } from "../theme";

function levelStyle(level, colors) {
  return level === "warning"
    ? { bg: colors.tintAmber, fg: colors.textAmber, icon: "warning" }
    : { bg: colors.softBrand, fg: colors.brandText, icon: "megaphone" };
}

/** شريط الإعلانات الفعّالة، يُغلق كل إعلان على حدة (أعلى الرئيسية والإشعارات). */
export function AnnouncementBanners() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { visible, dismiss } = useAnnouncements();

  if (visible.length === 0) return null;

  return (
    <View style={{ gap: spacing.sm }}>
      {visible.map((item) => {
        const style = levelStyle(item.level, colors);
        return (
          <View
            key={item._id}
            accessibilityRole="alert"
            style={{
              flexDirection: "row",
              alignItems: "flex-start",
              gap: spacing.md,
              padding: spacing.md,
              borderRadius: radius.md,
              backgroundColor: style.bg,
            }}
          >
            <Ionicons name={style.icon} size={22} color={style.fg} style={{ marginTop: 2 }} />
            <View style={{ flex: 1, gap: 2 }}>
              <AppText weight="bold" color={style.fg}>
                {item.title}
              </AppText>
              {Boolean(item.body) && (
                <AppText size={14} color={style.fg}>
                  {item.body}
                </AppText>
              )}
            </View>
            <Pressable onPress={() => dismiss(item._id)} hitSlop={10} accessibilityRole="button" accessibilityLabel={t("announcements.close")}>
              <Ionicons name="close" size={20} color={style.fg} />
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}

/**
 * نافذة منبثقة للإعلان العاجل (مستوى «تنبيه»): تظهر فوق أي شاشة عند فتح التطبيق
 * حتى يضغط المستخدم «حسناً»، فلا يفوته. الإعلانات العادية تبقى شريطاً.
 */
export function AnnouncementPopup() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { visible, dismiss } = useAnnouncements();
  const urgent = visible.find((item) => item.level === "warning");

  if (!urgent) return null;
  const style = levelStyle(urgent.level, colors);

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={() => dismiss(urgent._id)}>
      <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.5)", alignItems: "center", justifyContent: "center", padding: spacing.xl }}>
        <View
          style={{
            alignSelf: "stretch",
            gap: spacing.md,
            padding: spacing.xl,
            borderRadius: radius.lg,
            backgroundColor: colors.surface,
            alignItems: "center",
          }}
        >
          <View
            style={{
              width: 64,
              height: 64,
              borderRadius: 32,
              backgroundColor: style.bg,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Ionicons name={style.icon} size={32} color={style.fg} />
          </View>
          <AppText weight="bold" size={20} center>
            {urgent.title}
          </AppText>
          {Boolean(urgent.body) && (
            <AppText muted center>
              {urgent.body}
            </AppText>
          )}
          <Button title={t("announcements.ok")} onPress={() => dismiss(urgent._id)} style={{ alignSelf: "stretch" }} />
        </View>
      </View>
    </Modal>
  );
}

const ROTATE_MS = 5000;

/**
 * شريحة الإعلانات أعلى الرئيسية: تتبدّل كل بضع ثوانٍ بين الإعلانات الفعّالة مع نقاط للتنقّل.
 * إن حمل الإعلان imageUrl (إعلان شركة أو صورة من التطبيق مستقبلاً) رُسمت الصورة خلفية للشريحة.
 */
export function AnnouncementCarousel() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { visible, dismiss } = useAnnouncements();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const opacity = useSharedValue(1);
  const count = visible.length;
  const current = visible[Math.min(index, count - 1)];

  useEffect(() => {
    if (count < 2 || paused) return undefined;
    const timer = setInterval(() => setIndex((value) => (value + 1) % count), ROTATE_MS);
    return () => clearInterval(timer);
  }, [count, paused]);

  useEffect(() => {
    opacity.set(0);
    opacity.set(withTiming(1, { duration: 380 }));
  }, [index, opacity]);

  const fade = useAnimatedStyle(() => ({ opacity: opacity.value }));

  if (!current) return null;
  const style = levelStyle(current.level, colors);
  const hasImage = Boolean(current.imageUrl);
  const fg = hasImage ? "#fff" : style.fg;

  return (
    <View style={{ gap: spacing.xs }}>
      <Pressable
        accessibilityRole="alert"
        onPressIn={() => setPaused(true)}
        onPressOut={() => setPaused(false)}
        style={{ minHeight: 84, borderRadius: radius.md, backgroundColor: style.bg, overflow: "hidden" }}
      >
        {hasImage && (
          <>
            <Image source={{ uri: current.imageUrl }} resizeMode="cover" style={{ position: "absolute", width: "100%", height: "100%" }} />
            <View style={{ position: "absolute", width: "100%", height: "100%", backgroundColor: "rgba(12,36,97,0.55)" }} />
          </>
        )}
        <Animated.View style={[{ flexDirection: "row", alignItems: "flex-start", gap: spacing.md, padding: spacing.md }, fade]}>
          <Ionicons name={style.icon} size={22} color={fg} style={{ marginTop: 2 }} />
          <View style={{ flex: 1, gap: 2 }}>
            <AppText weight="bold" color={fg} numberOfLines={2}>
              {current.title}
            </AppText>
            {Boolean(current.body) && (
              <AppText size={14} color={fg} numberOfLines={3}>
                {current.body}
              </AppText>
            )}
          </View>
          <Pressable onPress={() => dismiss(current._id)} hitSlop={10} accessibilityRole="button" accessibilityLabel={t("announcements.close")}>
            <Ionicons name="close" size={20} color={fg} />
          </Pressable>
        </Animated.View>
      </Pressable>
      {count > 1 && (
        <View style={{ flexDirection: "row", justifyContent: "center", gap: 6 }}>
          {visible.map((item, position) => (
            <View
              key={item._id}
              style={{
                width: position === index ? 18 : 6,
                height: 6,
                borderRadius: 3,
                backgroundColor: position === index ? colors.brand : colors.lineStrong,
              }}
            />
          ))}
        </View>
      )}
    </View>
  );
}
