import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import Navbar from "./components/Navbar";
import { LocaleProvider } from "./components/LocaleProvider";
import UserProvider from "./components/UserProvider";
import BackButton from "./components/BackButton";
const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata = {
  title: "وصلني | مشاركة الرحلات",
  description: "ابحث عن رحلة أو شارك رحلتك مع أشخاص يسلكون نفس الطريق.",
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="ar"
      dir="rtl"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[var(--background)]">
        <LocaleProvider>
          <UserProvider>
            <Navbar />
            <BackButton />
            <div className="page-enter flex-1">{children}</div>
          </UserProvider>
        </LocaleProvider>
      </body>
    </html>
  );
}
