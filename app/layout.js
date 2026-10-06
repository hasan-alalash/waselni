// الخط مستضاف محلياً من حزمة npm حتى لا يعتمد على تنزيله من Google Fonts.
import "@fontsource/ibm-plex-sans-arabic/400.css";
import "@fontsource/ibm-plex-sans-arabic/500.css";
import "@fontsource/ibm-plex-sans-arabic/600.css";
import "@fontsource/ibm-plex-sans-arabic/700.css";
import "./globals.css";
import Navbar from "./components/Navbar";
import { LocaleProvider } from "./components/LocaleProvider";
import UserProvider from "./components/UserProvider";
import BackButton from "./components/BackButton";
import MobileBottomNav from "./components/MobileBottomNav";
import SiteFooter from "./components/SiteFooter";
import ServiceWorkerRegister from "./components/ServiceWorkerRegister";
import UnreadProvider from "./components/UnreadProvider";

export const metadata = {
  title: "وصلني | مشاركة الرحلات",
  description: "ابحث عن رحلة أو شارك رحلتك مع أشخاص يسلكون نفس الطريق.",
  applicationName: "وصلني",
  appleWebApp: {
    capable: true,
    title: "وصلني",
    statusBarStyle: "default",
  },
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
      className="h-full antialiased"
      data-scroll-behavior="smooth"
    >
      <body className="flex min-h-full flex-col">
        <LocaleProvider>
          <UserProvider>
            <UnreadProvider>
              <Navbar />
              <BackButton />
              <div className="page-enter flex-1">{children}</div>
              <SiteFooter />
              <MobileBottomNav />
              <ServiceWorkerRegister />
            </UnreadProvider>
          </UserProvider>
        </LocaleProvider>
      </body>
    </html>
  );
}
