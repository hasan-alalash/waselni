import Link from "next/link";
import { BrandMark } from "@/app/components/BrandLogo";

export const metadata = {
  title: "لا يوجد اتصال | وصلني",
};

// تُخزَّن مسبقاً في public/sw.js وتظهر عند فتح أي صفحة بلا إنترنت.
export default function OfflinePage() {
  return (
    <main className="page-auth">
      <div className="card card-pad w-full max-w-md text-center">
        <BrandMark size={64} className="mx-auto" />
        <h1 className="page-title mt-4">لا يوجد اتصال بالإنترنت</h1>
        <p className="page-subtitle">
          تحقق من اتصالك ثم أعد المحاولة. رحلاتك وحجوزاتك محفوظة وستظهر عند
          عودة الاتصال.
        </p>
        <Link href="/" className="btn btn-primary btn-lg btn-block mt-5">
          إعادة المحاولة
        </Link>
      </div>
    </main>
  );
}
