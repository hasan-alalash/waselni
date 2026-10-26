import Link from "next/link";

export const metadata = {
  title: "الصفحة غير موجودة | وصلني",
};

export default function NotFound() {
  return (
    <main className="page-auth">
      <div className="card card-pad w-full max-w-md space-y-4 text-center">
        <p className="text-5xl font-extrabold text-brand">404</p>
        <h1 className="page-title">الصفحة غير موجودة</h1>
        <p className="text-sm text-muted">
          الرابط الذي فتحته غير صحيح أو أن الصفحة حُذفت.
        </p>
        <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Link href="/" className="btn btn-primary">
            الصفحة الرئيسية
          </Link>
          <Link href="/rides" className="btn btn-secondary">
            البحث عن رحلة
          </Link>
        </div>
      </div>
    </main>
  );
}
