import { useColorScheme } from "react-native";

// ألوان الموقع نفسها (apps/web/app/globals.css). عند تغيير لون هناك يُغيَّر هنا.
const light = {
  background: "#f4f6fb",
  foreground: "#101a33",
  surface: "#ffffff",
  surface2: "#f7f9fd",
  muted: "#5b6780",
  line: "#e3e8f1",
  lineStrong: "#d5dce8",
  brand: "#0b5bd3",
  brandDark: "#0847a8",
  softBrand: "#e8f0fe",
  brandText: "#08326f",
  onBrand: "#ffffff",
  success: "#0f9d6b",
  danger: "#d92d3a",
  warning: "#b7791f",
  tintGreen: "#e3f6ee",
  textGreen: "#0b7350",
  tintAmber: "#fdf3dc",
  textAmber: "#8a5a10",
  tintRed: "#fdecee",
  textRed: "#a31d28",
  tintPink: "#fce8f3",
  textPink: "#a51d6a",
};

const dark = {
  background: "#0d1322",
  foreground: "#e6ebf5",
  surface: "#151d2e",
  surface2: "#1a2336",
  muted: "#9aa6bd",
  line: "#263149",
  lineStrong: "#33405a",
  brand: "#3b82f6",
  brandDark: "#2563eb",
  softBrand: "#172a4d",
  brandText: "#9cc0ff",
  onBrand: "#ffffff",
  success: "#34d399",
  danger: "#f87171",
  warning: "#f3c56b",
  tintGreen: "#10302a",
  textGreen: "#6fe0b4",
  tintAmber: "#33280f",
  textAmber: "#f3c56b",
  tintRed: "#3a1a20",
  textRed: "#ff9aa3",
  tintPink: "#3a1730",
  textPink: "#ff9ad3",
};

// أندرويد لا يختار وزن الخط من fontWeight مع الخطوط المخصصة: لكل وزن ملف.
export const fonts = {
  regular: "IBMPlexSansArabic_400Regular",
  medium: "IBMPlexSansArabic_500Medium",
  semibold: "IBMPlexSansArabic_600SemiBold",
  bold: "IBMPlexSansArabic_700Bold",
};

export const fontFiles = {
  [fonts.regular]: require("@expo-google-fonts/ibm-plex-sans-arabic/400Regular/IBMPlexSansArabic_400Regular.ttf"),
  [fonts.medium]: require("@expo-google-fonts/ibm-plex-sans-arabic/500Medium/IBMPlexSansArabic_500Medium.ttf"),
  [fonts.semibold]: require("@expo-google-fonts/ibm-plex-sans-arabic/600SemiBold/IBMPlexSansArabic_600SemiBold.ttf"),
  [fonts.bold]: require("@expo-google-fonts/ibm-plex-sans-arabic/700Bold/IBMPlexSansArabic_700Bold.ttf"),
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };
export const radius = { sm: 10, md: 14, lg: 16, pill: 999 };

export function useTheme() {
  const scheme = useColorScheme();
  const colors = scheme === "dark" ? dark : light;
  return { colors, dark: scheme === "dark" };
}
