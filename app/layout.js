import { Geist_Mono, IBM_Plex_Sans_Arabic } from "next/font/google";
import "./globals.css";
import Navbar from "./components/Navbar";
import { LocaleProvider } from "./components/LocaleProvider";
import UserProvider from "./components/UserProvider";
import BackButton from "./components/BackButton";
import MobileBottomNav from "./components/MobileBottomNav";
import SiteFooter from "./components/SiteFooter";

const arabicFont = IBM_Plex_Sans_Arabic({
  variable: "--font-arabic",
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata = {
  title: "وصلني | مشاركة الرحلات",
  description: "ابحث عن رحلة أو شارك رحلتك مع أشخاص يسلكون نفس الطريق.",
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#ffffff",
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="ar"
      dir="rtl"
      className={`${arabicFont.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <LocaleProvider>
          <UserProvider>
            <Navbar />
            <BackButton />
            <div className="page-enter flex-1">{children}</div>
            <SiteFooter />
            <MobileBottomNav />
          </UserProvider>
        </LocaleProvider>
      </body>
    </html>
  );
}
