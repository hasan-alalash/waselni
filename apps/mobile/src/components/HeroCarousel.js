import { useEffect, useRef, useState } from "react";
import { Image, Linking, Pressable, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { useTranslation } from "react-i18next";
import Ionicons from "@expo/vector-icons/Ionicons";
import { AppText, BrandMark } from "./ui";
import GradientFill from "./GradientFill";
import NotificationBell from "./NotificationBell";
import { useBanners } from "../lib/banners";
import { mediaUrl } from "../lib/media";
import { radius, spacing, useTheme } from "../theme";

const HEIGHT = 250;
const SWIPE_DISTANCE = 40;

// ألوان الشرائح، نفس مفاتيح BANNER_THEMES في حزمة shared (ولوحة الإدارة تعرض المعاينة بها).
const THEME_GRADIENTS = {
  blue: ["#0c2461", "#1747b8"],
  amber: ["#b45309", "#f59e0b"],
  green: ["#065f46", "#10b981"],
  purple: ["#4c1d95", "#7c3aed"],
  dark: ["#111827", "#374151"],
};

/**
 * الشريط الإعلاني أعلى الرئيسية: شريحة ترحيب وصلني أولاً ثم شرائح الإدارة (صور
 * وإعلانات شركات). تتبدل تلقائياً بالمدة التي تحددها الإدارة، وتتوقف أثناء لمسها،
 * ويمكن السحب أو الضغط على النقاط للتنقل. الجرس ثابت فوق كل الشرائح.
 */
export default function HeroCarousel({ guest = false, greeting }) {
  const { banners, intervalSeconds } = useBanners();
  const { colors } = useTheme();
  const slides = [{ _id: "welcome", kind: "welcome" }, ...banners];
  const count = slides.length;
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchStart = useRef(null);
  // قلّت الشرائح (إيقاف شريحة من الإدارة): الباقي على القسمة يمنع فهرساً لم يعد موجوداً.
  const active = index % count;
  const current = slides[active];

  // مؤقت واحد لكل شريحة؛ أي تنقل يدوي يعيد العدّ من الصفر.
  useEffect(() => {
    if (count < 2 || paused) return undefined;
    const timer = setTimeout(() => setIndex((value) => (value + 1) % count), intervalSeconds * 1000);
    return () => clearTimeout(timer);
  }, [count, paused, intervalSeconds, active]);

  function go(step) {
    setIndex(() => (active + step + count) % count);
  }

  function onTouchEnd(event) {
    const start = touchStart.current;
    touchStart.current = null;
    setPaused(false);
    if (start === null || count < 2) return;
    const dx = event.nativeEvent.pageX - start;
    // الواجهة من اليمين لليسار: السحب لليمين يكشف الشريحة التالية.
    if (dx > SWIPE_DISTANCE) go(1);
    else if (dx < -SWIPE_DISTANCE) go(-1);
  }

  return (
    <View
      style={{ height: HEIGHT, borderRadius: 24, overflow: "hidden", backgroundColor: colors.brand }}
      onTouchStart={(event) => {
        touchStart.current = event.nativeEvent.pageX;
        setPaused(true);
      }}
      onTouchEnd={onTouchEnd}
      onTouchCancel={() => {
        touchStart.current = null;
        setPaused(false);
      }}
    >
      <Animated.View key={current._id} entering={FadeIn.duration(450)} style={{ flex: 1 }}>
        {current.kind === "welcome" ? (
          <WelcomeSlide greeting={greeting} />
        ) : (
          <BannerSlide banner={current} />
        )}
      </Animated.View>

      {!guest && (
        <View style={{ position: "absolute", top: spacing.md, end: spacing.md }}>
          <NotificationBell light />
        </View>
      )}

      {count > 1 && (
        <View
          style={{
            position: "absolute",
            bottom: spacing.sm,
            alignSelf: "center",
            flexDirection: "row",
            gap: 6,
          }}
        >
          {slides.map((slide, position) => (
            <Pressable
              key={slide._id}
              onPress={() => setIndex(position)}
              hitSlop={{ top: 14, bottom: 14, left: 6, right: 6 }}
              accessibilityRole="button"
              accessibilityLabel={`${position + 1}`}
              style={{
                width: position === active ? 20 : 7,
                height: 7,
                borderRadius: 4,
                backgroundColor: position === active ? "#fff" : "rgba(255,255,255,0.45)",
              }}
            />
          ))}
        </View>
      )}
    </View>
  );
}

function WelcomeSlide({ greeting }) {
  const { t } = useTranslation();
  const { colors } = useTheme();

  return (
    <View style={{ flex: 1, gap: spacing.sm, padding: spacing.lg, paddingBottom: spacing.xl }}>
      <GradientFill from="#0c2461" to="#1747b8" />
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingEnd: 52 }}>
        <BrandMark size={36} variant="light" />
        <AppText weight="medium" size={14} color="#fff" style={{ flex: 1, opacity: 0.92 }} numberOfLines={1}>
          {greeting}
        </AppText>
      </View>
      <View
        style={{
          alignSelf: "flex-start",
          paddingHorizontal: spacing.md,
          paddingVertical: 2,
          borderRadius: 999,
          backgroundColor: "rgba(255,255,255,0.16)",
        }}
      >
        <AppText weight="semibold" size={12} color="#fff">
          {t("home.eyebrow")}
        </AppText>
      </View>
      <AppText weight="bold" size={26} color="#fff" style={{ lineHeight: 38 }}>
        {t("home.heroA")}{" "}
        <AppText weight="bold" size={26} color={colors.accent} style={{ lineHeight: 38 }}>
          {t("home.heroB")}
        </AppText>
      </AppText>
      <AppText color="#fff" size={14} style={{ opacity: 0.82 }} numberOfLines={2}>
        {t("home.heroText")}
      </AppText>
    </View>
  );
}

function BannerSlide({ banner }) {
  const { t } = useTranslation();
  const [from, to] = THEME_GRADIENTS[banner.theme] || THEME_GRADIENTS.blue;
  const image = mediaUrl(banner.imageUrl);
  const tappable = Boolean(banner.linkUrl);

  function open() {
    // الخادم يقبل https فقط، والتحقق هنا يحمي من أي قيمة قديمة.
    if (/^https:\/\//i.test(banner.linkUrl)) Linking.openURL(banner.linkUrl).catch(() => {});
  }

  return (
    <Pressable
      onPress={tappable ? open : undefined}
      disabled={!tappable}
      accessibilityRole={tappable ? "link" : undefined}
      accessibilityLabel={banner.title}
      style={{ flex: 1 }}
    >
      {image ? (
        <>
          <Image source={{ uri: image }} resizeMode="cover" style={{ position: "absolute", width: "100%", height: "100%" }} />
          <View style={{ position: "absolute", width: "100%", height: "100%", backgroundColor: "rgba(8,20,56,0.5)" }} />
        </>
      ) : (
        <GradientFill from={from} to={to} />
      )}

      <View style={{ flex: 1, justifyContent: "flex-end", gap: spacing.xs, padding: spacing.lg, paddingBottom: spacing.xl }}>
        {Boolean(banner.sponsor) && (
          <View
            style={{
              alignSelf: "flex-start",
              flexDirection: "row",
              alignItems: "center",
              gap: 4,
              paddingHorizontal: spacing.md,
              paddingVertical: 2,
              borderRadius: 999,
              backgroundColor: "rgba(255,255,255,0.22)",
            }}
          >
            <Ionicons name="megaphone-outline" size={13} color="#fff" />
            <AppText weight="semibold" size={12} color="#fff">
              {t("banners.ad", { name: banner.sponsor })}
            </AppText>
          </View>
        )}
        {Boolean(banner.title) && (
          <AppText weight="bold" size={26} color="#fff" style={{ lineHeight: 38 }} numberOfLines={2}>
            {banner.title}
          </AppText>
        )}
        {Boolean(banner.subtitle) && (
          <AppText size={14} color="#fff" style={{ opacity: 0.9 }} numberOfLines={2}>
            {banner.subtitle}
          </AppText>
        )}
        {tappable && Boolean(banner.ctaLabel) && (
          <View
            style={{
              alignSelf: "flex-start",
              marginTop: spacing.xs,
              paddingHorizontal: spacing.lg,
              paddingVertical: 6,
              borderRadius: radius.pill,
              backgroundColor: "#fff",
            }}
          >
            <AppText weight="bold" size={14} color="#0c2461">
              {banner.ctaLabel}
            </AppText>
          </View>
        )}
      </View>
    </Pressable>
  );
}
