import Link from "next/link";
import LegalPage, { LegalSection } from "@/app/components/LegalPage";
import { BACKUP_RETENTION_DAYS, SITE_NAME } from "@/app/lib/siteInfo";

export const metadata = {
  title: "حذف الحساب | وصلني",
  description: "كيف تحذف حسابك في وصلني وكل بياناتك، وما الذي يُحذف.",
};

// صفحة عامة لا تحتاج تسجيل دخول: Google Play يطلب رابطاً يشرح طريقة الحذف
// ويتيح طلبه حتى لمن حذف التطبيق أو لا يستطيع الدخول.
export default function AccountDeletionPage() {
  return (
    <LegalPage
      title={`حذف حسابك في ${SITE_NAME}`}
      intro="يمكنك حذف حسابك وكل بياناتك في أي وقت، دون الحاجة لمراسلة أحد."
    >
      <LegalSection title="من داخل التطبيق">
        <ol className="list-decimal space-y-1 ps-5">
          <li>سجّل الدخول.</li>
          <li>
            افتح{" "}
            <Link href="/profile" className="link">
              الملف الشخصي
            </Link>{" "}
            ثم «حذف حسابي».
          </li>
          <li>
            اكتب «حذف حسابي» للتأكيد، ثم كلمة مرورك أو الرمز الذي يصل إلى بريدك
            (إن كنت تدخل عبر Google أو Apple).
          </li>
        </ol>
        <Link href="/profile/delete" className="btn btn-danger mt-3">
          اذهب إلى حذف حسابي
        </Link>
      </LegalSection>

      <LegalSection title="إن لم تستطع الدخول">
        <p>
          أرسل طلب حذف من{" "}
          <Link href="/help#contact" className="link">
            نموذج التواصل
          </Link>{" "}
          واختر «حذف الحساب أو البيانات»، من البريد نفسه المسجّل في حسابك.
          نتحقق أن الطلب من صاحب الحساب ثم نحذفه خلال 7 أيام.
        </p>
      </LegalSection>

      <LegalSection title="ما الذي يُحذف">
        <ul>
          <li>حسابك وبيانات ملفك الشخصي وصورتك.</li>
          <li>رخصة القيادة وبيانات التوثيق.</li>
          <li>
            رحلاتك كسائق (ويُبلَّغ الركاب الحاجزون بإلغائها) وحجوزاتك كراكب
            (وتعود مقاعدها للسائق).
          </li>
          <li>المحادثات والأسئلة والتقييمات التي كتبتها أو كُتبت عنك.</li>
          <li>
            تنبيهات الرحلات والمفضلة وروابط التتبع وطلبات الطوارئ ورسائل الدعم
            والبلاغات المرتبطة بك.
          </li>
        </ul>
        <p>
          يتم الحذف فوراً ولا يمكن التراجع عنه. تبقى نسخ في النسخ الاحتياطية
          المشفّرة حتى {BACKUP_RETENTION_DAYS} يوماً ثم تُستبدل تلقائياً.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
