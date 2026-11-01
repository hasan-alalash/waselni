import { forwardRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import { fonts, radius, spacing, useTheme } from "../theme";

export function AppText({
  weight = "regular",
  size = 15,
  color,
  muted = false,
  center = false,
  style,
  children,
  ...props
}) {
  const { colors } = useTheme();
  return (
    <Text
      {...props}
      style={[
        {
          fontFamily: fonts[weight],
          fontSize: size,
          // الخط العربي يحتاج ارتفاع سطر أكبر حتى لا تُقص النقاط والحركات.
          lineHeight: Math.round(size * 1.6),
          color: color || (muted ? colors.muted : colors.foreground),
          textAlign: center ? "center" : undefined,
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

export function Screen({ children, scroll = false, padded = true, edges = ["top", "bottom"], style }) {
  const { colors } = useTheme();
  const content = scroll ? (
    <ScrollView
      contentContainerStyle={[padded && styles.padded, { flexGrow: 1 }, style]}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[{ flex: 1 }, padded && styles.padded, style]}>{children}</View>
  );

  return (
    <SafeAreaView edges={edges} style={{ flex: 1, backgroundColor: colors.background }}>
      {content}
    </SafeAreaView>
  );
}

export function Card({ children, style }) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.line },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function Button({
  title,
  onPress,
  variant = "primary",
  loading = false,
  disabled = false,
  icon,
  style,
}) {
  const { colors } = useTheme();
  const palette = {
    primary: { bg: colors.brand, fg: colors.onBrand, border: colors.brand },
    secondary: { bg: colors.surface, fg: colors.foreground, border: colors.lineStrong },
    ghost: { bg: "transparent", fg: colors.brand, border: "transparent" },
    danger: { bg: colors.tintRed, fg: colors.textRed, border: colors.tintRed },
  }[variant];
  const inactive = disabled || loading;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive, busy: loading }}
      onPress={onPress}
      disabled={inactive}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: palette.bg,
          borderColor: palette.border,
          opacity: inactive ? 0.6 : pressed ? 0.85 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={palette.fg} />
      ) : (
        <>
          {icon && <Ionicons name={icon} size={20} color={palette.fg} />}
          <AppText weight="semibold" color={palette.fg}>
            {title}
          </AppText>
        </>
      )}
    </Pressable>
  );
}

/**
 * حقل إدخال بعنوان وخطأ. password يضيف زر إظهار كلمة المرور.
 * ltr للبريد والأرقام وكلمات المرور: تُكتب من اليسار حتى في واجهة عربية.
 */
export const Field = forwardRef(function Field(
  { label, error, hint, password = false, ltr = false, style, ...props },
  ref,
) {
  const { colors } = useTheme();
  const [hidden, setHidden] = useState(true);
  const [focused, setFocused] = useState(false);

  return (
    <View style={[{ gap: spacing.xs }, style]}>
      {label && (
        <AppText weight="medium" size={14}>
          {label}
        </AppText>
      )}
      <View
        style={[
          styles.fieldBox,
          {
            backgroundColor: colors.surface,
            borderColor: error ? colors.danger : focused ? colors.brand : colors.lineStrong,
          },
        ]}
      >
        <TextInput
          ref={ref}
          placeholderTextColor={colors.muted}
          secureTextEntry={password && hidden}
          autoCapitalize="none"
          {...props}
          onFocus={(event) => {
            setFocused(true);
            props.onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            props.onBlur?.(event);
          }}
          style={[
            styles.input,
            { color: colors.foreground, fontFamily: fonts.regular },
            ltr && { writingDirection: "ltr", textAlign: "left" },
            props.multiline && { minHeight: 80, textAlignVertical: "top" },
          ]}
        />
        {password && (
          <Pressable
            onPress={() => setHidden((value) => !value)}
            accessibilityRole="button"
            accessibilityLabel={hidden ? "إظهار كلمة المرور" : "إخفاء كلمة المرور"}
            hitSlop={8}
          >
            <Ionicons name={hidden ? "eye-outline" : "eye-off-outline"} size={20} color={colors.muted} />
          </Pressable>
        )}
      </View>
      {error ? (
        <AppText size={13} color={colors.danger}>
          {error}
        </AppText>
      ) : hint ? (
        <AppText size={13} muted>
          {hint}
        </AppText>
      ) : null}
    </View>
  );
});

// اختيار واحد من خيارات قليلة (مثل الجنس). options: [[value, label], ...]
export function Segmented({ label, options, value, onChange, error, hint }) {
  const { colors } = useTheme();

  return (
    <View style={{ gap: spacing.xs }}>
      {label && (
        <AppText weight="medium" size={14}>
          {label}
        </AppText>
      )}
      <View
        accessibilityRole="radiogroup"
        style={[
          styles.segmented,
          { backgroundColor: colors.surface2, borderColor: error ? colors.danger : colors.line },
        ]}
      >
        {options.map(([optionValue, optionLabel]) => {
          const selected = optionValue === value;
          return (
            <Pressable
              key={optionValue}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              onPress={() => onChange(optionValue)}
              style={[
                styles.segment,
                selected && { backgroundColor: colors.surface, borderColor: colors.brand },
              ]}
            >
              <AppText weight={selected ? "semibold" : "regular"} color={selected ? colors.brand : colors.foreground}>
                {optionLabel}
              </AppText>
            </Pressable>
          );
        })}
      </View>
      {error ? (
        <AppText size={13} color={colors.danger}>
          {error}
        </AppText>
      ) : hint ? (
        <AppText size={13} muted>
          {hint}
        </AppText>
      ) : null}
    </View>
  );
}

export function Chip({ label, selected = false, onPress, icon }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[
        styles.chip,
        {
          backgroundColor: selected ? colors.softBrand : colors.surface,
          borderColor: selected ? colors.brand : colors.lineStrong,
        },
      ]}
    >
      {icon && <Ionicons name={icon} size={16} color={selected ? colors.brand : colors.muted} />}
      <AppText size={14} weight={selected ? "semibold" : "regular"} color={selected ? colors.brand : colors.foreground}>
        {label}
      </AppText>
    </Pressable>
  );
}

// عدّاد بزرين (عدد المقاعد).
export function Stepper({ value, onChange, min = 1, max = 8, label }) {
  const { colors } = useTheme();
  const button = (icon, next, disabled, a11y) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      disabled={disabled}
      onPress={() => onChange(next)}
      hitSlop={6}
      style={[styles.stepperButton, { borderColor: colors.lineStrong, opacity: disabled ? 0.4 : 1 }]}
    >
      <Ionicons name={icon} size={20} color={colors.foreground} />
    </Pressable>
  );

  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
      {label && <AppText style={{ flex: 1 }}>{label}</AppText>}
      {button("remove", value - 1, value <= min, "إنقاص")}
      <AppText weight="bold" size={18} style={{ minWidth: 24, textAlign: "center" }}>
        {value}
      </AppText>
      {button("add", value + 1, value >= max, "زيادة")}
    </View>
  );
}

export function Badge({ label, tone = "neutral", icon }) {
  const { colors } = useTheme();
  const [bg, fg] = {
    neutral: [colors.surface2, colors.muted],
    brand: [colors.softBrand, colors.brandText],
    green: [colors.tintGreen, colors.textGreen],
    amber: [colors.tintAmber, colors.textAmber],
    red: [colors.tintRed, colors.textRed],
    pink: [colors.tintPink, colors.textPink],
  }[tone];

  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      {icon && <Ionicons name={icon} size={13} color={fg} />}
      <AppText size={12} weight="medium" color={fg} style={{ lineHeight: 18 }}>
        {label}
      </AppText>
    </View>
  );
}

export function Avatar({ uri, size = 44 }) {
  const { colors } = useTheme();
  if (!uri) return <Ionicons name="person-circle" size={size} color={colors.muted} />;
  return <Image source={{ uri }} style={{ width: size, height: size, borderRadius: size / 2 }} />;
}

export function EmptyState({ icon = "search-outline", title, text, children }) {
  const { colors } = useTheme();
  return (
    <View style={{ alignItems: "center", gap: spacing.sm, paddingVertical: spacing.xxl, paddingHorizontal: spacing.lg }}>
      <View style={[styles.emptyIcon, { backgroundColor: colors.softBrand }]}>
        <Ionicons name={icon} size={30} color={colors.brand} />
      </View>
      <AppText weight="semibold" size={17} center>
        {title}
      </AppText>
      {Boolean(text) && (
        <AppText muted center>
          {text}
        </AppText>
      )}
      {children}
    </View>
  );
}

export function SectionTitle({ children, action }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
      <AppText weight="bold" size={17}>
        {children}
      </AppText>
      {action}
    </View>
  );
}

// زر دائري بأيقونة (اتصال، بريد، إجراء سريع).
export function IconButton({ icon, label, onPress, tone = "brand" }) {
  const { colors } = useTheme();
  const [bg, fg] = tone === "danger" ? [colors.tintRed, colors.textRed] : [colors.softBrand, colors.brand];
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: bg, alignItems: "center", justifyContent: "center" }}
    >
      <Ionicons name={icon} size={18} color={fg} />
    </Pressable>
  );
}

export function Banner({ type = "error", message }) {
  const { colors } = useTheme();
  if (!message) return null;
  const palette = {
    error: [colors.tintRed, colors.textRed, "alert-circle-outline"],
    success: [colors.tintGreen, colors.textGreen, "checkmark-circle-outline"],
    info: [colors.softBrand, colors.brandText, "information-circle-outline"],
    warning: [colors.tintAmber, colors.textAmber, "warning-outline"],
  }[type];

  return (
    <View
      accessibilityRole="alert"
      style={[styles.banner, { backgroundColor: palette[0] }]}
    >
      <Ionicons name={palette[2]} size={20} color={palette[1]} />
      <AppText size={14} color={palette[1]} style={{ flex: 1 }}>
        {message}
      </AppText>
    </View>
  );
}

// نسخة من علامة الموقع (apps/web/app/icon.svg). يجب أن تبقى مطابقة لها.
export function BrandMark({ size = 64 }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 512 512" accessibilityLabel="وصلني">
      <Defs>
        <LinearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#2a7cf0" />
          <Stop offset="1" stopColor="#0847a8" />
        </LinearGradient>
      </Defs>
      <Rect width="512" height="512" rx="116" fill="url(#bg)" />
      <Path
        d="M140 372 C 250 372, 230 318, 340 318"
        fill="none"
        stroke="#fff"
        strokeOpacity={0.7}
        strokeWidth={40}
        strokeLinecap="round"
      />
      <Circle cx="140" cy="372" r="44" fill="#fff" />
      <Circle cx="140" cy="372" r="18" fill="#0b5bd3" />
      <Path
        d="M360 330 C 360 330 284 250 284 194 A76 76 0 1 1 436 194 C 436 250 360 330 360 330 Z"
        fill="#fff"
      />
      <Circle cx="360" cy="194" r="30" fill="#0b5bd3" />
    </Svg>
  );
}

export function Loading({ message }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.center, { backgroundColor: colors.background }]}>
      <ActivityIndicator size="large" color={colors.brand} />
      {message && <AppText muted>{message}</AppText>}
    </View>
  );
}

const styles = StyleSheet.create({
  padded: { padding: spacing.lg },
  card: {
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  button: {
    minHeight: 50,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: spacing.lg,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
  },
  fieldBox: {
    minHeight: 50,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  input: { flex: 1, fontSize: 16, paddingVertical: spacing.sm },
  banner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.md },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    minHeight: 38,
  },
  stepperButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    alignSelf: "flex-start",
  },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  segmented: {
    flexDirection: "row",
    borderWidth: 1,
    borderRadius: radius.md,
    padding: 4,
    gap: 4,
  },
  segment: {
    flex: 1,
    minHeight: 42,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: "transparent",
    alignItems: "center",
    justifyContent: "center",
  },
});
