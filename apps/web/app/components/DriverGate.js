import Link from "next/link";
import Icon from "./Icon";
import { PageHeader } from "./ui";

const TEXT = {
  none: {
    title: "وثّق رخصة قيادتك أولاً",
    text: "لحماية الركاب، لا ينشر الرحلات إلا السائق الموثّق. أرسل صورة رخصتك مرة واحدة، وتراجعها الإدارة عادةً خلال وقت قصير.",
    action: "وثّق رخصتي الآن",
  },
  pending: {
    title: "طلب توثيقك قيد المراجعة",
    text: "وصلنا طلبك وتراجعه الإدارة الآن. ستتمكن من نشر الرحلات فور الموافقة، وسيصلك إشعار.",
    action: "عرض حالة الطلب",
  },
  rejected: {
    title: "تعذر توثيق رخصتك",
    text: "لم توافق الإدارة على الطلب السابق. راجع الملاحظة وأعد إرسال صورة واضحة للرخصة.",
    action: "إعادة إرسال الطلب",
  },
};

/** يحل محل نموذج النشر لمن لم توثَّق رخصته (الخادم يرفض نشره أيضاً). */
export default function DriverGate({ user }) {
  const status = user?.driverVerification?.status || "none";
  const copy = TEXT[status] || TEXT.none;
  const note = status === "rejected" ? user?.driverVerification?.note : "";

  return (
    <main className="page page-narrow">
      <PageHeader title="رحلة جديدة" />
      <section className="card card-pad mt-4 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-amber-100 text-amber-700">
          <Icon name="shield" size={32} />
        </div>
        <h2 className="mt-4 text-xl font-extrabold">{copy.title}</h2>
        <p className="mx-auto mt-2 max-w-md text-muted">{copy.text}</p>
        {note && <p className="alert alert-warning mt-3">{note}</p>}
        <ol className="mx-auto mt-5 max-w-sm space-y-2 text-start text-sm">
          <li>١. صوّر رخصة القيادة بوضوح</li>
          <li>٢. تراجعها الإدارة وتوافق عليها</li>
          <li>٣. تنشر رحلاتك وتظهر بشارة «سائق موثّق»</li>
        </ol>
        <Link href="/driver-verification" className="btn btn-primary mt-6">
          {copy.action}
        </Link>
      </section>
    </main>
  );
}
