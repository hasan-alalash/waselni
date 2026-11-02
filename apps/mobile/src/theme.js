import { useColorScheme } from "react-native";

// ألوان الموقع نفسها (apps/web/app/globals.css). عند تغيير لون هناك يُغيَّر هنا.
const light = {
  background: "#f6f8fc",
  foreground: "#0e1a33",
  surface: "#ffffff",
  surface2: "#f2f5fb",
  muted: "#5a6785",
  line: "#e1e6f0",
  lineStrong: "#d5dce8",
  brand: "#1747b8",
  brandDark: "#0c2461",
  softBrand: "#e7edfb",
  brandText: "#0c2461",
  accent: "#f59e0b",
  accentText: "#b45309",
  accentSoft: "#fef3c7",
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
  background: "#0b1220",
  foreground: "#e8edf8",
  surface: "#131c30",
  surface2: "#18233a",
  muted: "#9aa7c0",
  line: "#243049",
  lineStrong: "#33405a",
  brand: "#5b8def",
  brandDark: "#3f72d8",
  softBrand: "#16264a",
  brandText: "#9cc0ff",
  accent: "#fbbf24",
  accentText: "#fcd34d",
  accentSoft: "#33280f",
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
