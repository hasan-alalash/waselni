import { useId } from "react";
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from "react-native-svg";

// علامة وصلني: مسار على شكل N من نقطة الانطلاق (أسفل اليسار) إلى نقطة الوصول (أعلى
// اليمين). نسخة من apps/web/app/icon.svg؛ يجب أن تبقى الأشكال مطابقة لها.
export const MARK_D = "M170 342 L170 200 L342 312 L342 170";
export const MARK_DOTS = [
  [170, 342],
  [342, 170],
];
export const MARK_STROKE = 38;
export const MARK_DOT_RADIUS = 40;
// طول الخط الكلي، لرسمه تدريجياً في حركة البداية.
export const MARK_LENGTH = 142 + Math.hypot(172, 112) + 142;
export const BRAND_BLUE = "#1747B8";

/**
 * variant "brand": مربع مدرّج الأزرق والشعار أبيض (أيقونة التطبيق).
 * variant "light": مربع أبيض والشعار أزرق، للاستعمال فوق خلفية زرقاء.
 */
export function BrandMark({ size = 64, variant = "brand" }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const light = variant === "light";
  const color = light ? BRAND_BLUE : "#fff";

  return (
    <Svg width={size} height={size} viewBox="0 0 512 512" accessibilityLabel="وصلني">
      <Defs>
        <LinearGradient id={`g${id}`} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#2F6FE4" />
          <Stop offset="1" stopColor="#0E3A9C" />
        </LinearGradient>
      </Defs>
      <Rect width="512" height="512" rx="116" fill={light ? "#fff" : `url(#g${id})`} />
      <Path d={MARK_D} fill="none" stroke={color} strokeWidth={MARK_STROKE} strokeLinecap="round" strokeLinejoin="round" />
      {MARK_DOTS.map(([x, y]) => (
        <Circle key={`${x}-${y}`} cx={x} cy={y} r={MARK_DOT_RADIUS} fill={color} />
      ))}
    </Svg>
  );
}
