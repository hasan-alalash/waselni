import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { AppText, BrandMark } from "./ui";
import KeyboardScroll from "./KeyboardScroll";
import { radius, spacing, useTheme } from "../theme";

/**
 * هيكل شاشات الدخول والتسجيل: شريط علوي بلون الهوية فيه الشعار والعنوان، وبطاقة
 * النموذج تتداخل معه من الأسفل، ثم تذييل (روابط التبديل بين الدخول والتسجيل).
 */
export default function AuthShell({ title, subtitle, children, footer, onBack }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();

  function goBack() {
    if (onBack) onBack();
    else if (router.canGoBack()) router.back();
    else router.replace("/welcome");
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <StatusBar style="light" />
      <KeyboardScroll
        contentContainerStyle={{ flexGrow: 1, paddingBottom: Math.max(insets.bottom, spacing.lg) }}
        bottomOffset={60}
      >
        <View
          style={{
            backgroundColor: colors.brand,
            paddingTop: insets.top + spacing.sm,
            paddingBottom: spacing.xxl + spacing.md,
            paddingHorizontal: spacing.lg,
            borderBottomLeftRadius: 32,
            borderBottomRightRadius: 32,
            gap: spacing.md,
          }}
        >
          <Pressable
            onPress={goBack}
            accessibilityRole="button"
            hitSlop={10}
            style={{
              width: 40,
              height: 40,
              borderRadius: 20,
              backgroundColor: "rgba(255,255,255,0.16)",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {/* الرجوع في الواجهة العربية نحو اليمين. */}
            <Ionicons name="arrow-forward" size={22} color={colors.onBrand} />
          </Pressable>
          <View style={{ alignItems: "center", gap: spacing.xs }}>
            <BrandMark size={60} />
            <AppText weight="bold" size={26} color={colors.onBrand} center>
              {title}
            </AppText>
            {Boolean(subtitle) && (
              <AppText size={14} color={colors.onBrand} center style={{ opacity: 0.85 }}>
                {subtitle}
              </AppText>
            )}
          </View>
        </View>

        <View
          style={{
            marginTop: -spacing.xl,
            marginHorizontal: spacing.lg,
            padding: spacing.lg,
            gap: spacing.lg,
            borderRadius: radius.lg,
            borderWidth: 1,
            borderColor: colors.line,
            backgroundColor: colors.surface,
            elevation: 3,
            shadowColor: "#0b2a63",
            shadowOpacity: 0.1,
            shadowRadius: 12,
            shadowOffset: { width: 0, height: 4 },
          }}
        >
          {children}
        </View>

        {Boolean(footer) && <View style={{ padding: spacing.lg, alignItems: "center", gap: spacing.sm }}>{footer}</View>}
      </KeyboardScroll>
    </View>
  );
}

// فاصل «أو» بين زر الدخول وزر Google.
export function OrDivider({ label }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
      <View style={{ flex: 1, height: 1, backgroundColor: colors.line }} />
      <AppText muted size={13}>
        {label}
      </AppText>
      <View style={{ flex: 1, height: 1, backgroundColor: colors.line }} />
    </View>
  );
}
