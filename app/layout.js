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
import ToastProvider from "./components/ToastProvider";
import AnnouncementBanner from "./components/AnnouncementBanner";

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
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#151d2e" },
  ],
};

// يُطبَّق الوضع المختار قبل رسم الصفحة، فلا تومض بيضاء ثم تصبح داكنة.
const themeScript = `try{var t=localStorage.getItem("waselni-theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }) {
  return (
    <html
      lang="ar"
      dir="rtl"
      className="h-full antialiased"
      data-scroll-behavior="smooth"
      // السكربت أدناه يضيف data-theme قبل التحميل، فلا يطابق ما رسمه الخادم.
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="flex min-h-full flex-col">
        <LocaleProvider>
          <ToastProvider>
            <UserProvider>
              <UnreadProvider>
                <Navbar />
                <AnnouncementBanner />
                <BackButton />
                <div className="page-enter flex-1">{children}</div>
                <SiteFooter />
                <MobileBottomNav />
                <ServiceWorkerRegister />
              </UnreadProvider>
            </UserProvider>
          </ToastProvider>
        </LocaleProvider>
      </body>
    </html>
  );
}
