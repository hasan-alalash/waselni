import Link from "next/link";
import { LEGAL_UPDATED_AT, SUPPORT_EMAIL } from "@/app/lib/siteInfo";

// إطار مشترك لصفحات الخصوصية والشروط وحذف الحساب.
export default function LegalPage({ title, intro, children }) {
  return (
    <main className="page page-medium">
      <header>
        <h1 className="page-title">{title}</h1>
        <p className="page-subtitle">آخر تحديث: {LEGAL_UPDATED_AT}</p>
        {intro && <p className="mt-3 text-slate-700">{intro}</p>}
      </header>
      <div className="legal mt-5 space-y-4">{children}</div>
      <p className="mt-6 text-sm text-muted">
        لأي سؤال عن هذه الصفحة{" "}
        <Link href="/help#contact" className="link">
          راسل الدعم
        </Link>
        {SUPPORT_EMAIL && (
          <>
            {" "}
            أو اكتب إلى{" "}
            <a href={`mailto:${SUPPORT_EMAIL}`} className="link" dir="ltr">
              {SUPPORT_EMAIL}
            </a>
          </>
        )}
        .
      </p>
    </main>
  );
}

export function LegalSection({ title, children }) {
  return (
    <section className="card card-pad">
      <h2 className="section-title">{title}</h2>
      <div className="mt-2 space-y-2 leading-7 text-slate-700">{children}</div>
    </section>
  );
}
