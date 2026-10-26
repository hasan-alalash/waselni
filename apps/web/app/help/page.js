import Link from "next/link";
import Icon from "@/app/components/Icon";
import { PageHeader } from "@/app/components/ui";
import { SUPPORT_EMAIL } from "@/app/lib/siteInfo";
import ContactForm from "./ContactForm";

export const metadata = {
  title: "المساعدة | وصلني",
  description: "أسئلة شائعة عن الحجز والسفر والسلامة في وصلني، والتواصل مع الدعم.",
};

const faqGroups = [
  {
    title: "للركاب",
    items: [
      [
        "كيف أحجز رحلة؟",
        "ابحث عن مدينتي الانطلاق والوصول، افتح الرحلة المناسبة، اختر عدد المقاعد واضغط «حجز مقعد». في رحلات «الحجز الفوري» يُقبل حجزك مباشرة، وفي غيرها ينتظر موافقة السائق.",
      ],
      [
        "لم أجد رحلة على طريقي، ماذا أفعل؟",
        "اضغط «أبلغني» تحت نتائج البحث، وسيصلك إشعار فور نشر سائق رحلة على هذا المسار. تدير تنبيهاتك من صفحة «تنبيهات الرحلات».",
      ],
      [
        "كيف أدفع؟",
        "حالياً تدفع المبلغ المعلن نقداً للسائق عند الركوب. لا تدفع أي مبلغ مسبقاً لأي شخص خارج التطبيق.",
      ],
      [
        "هل يمكنني سؤال السائق قبل الحجز؟",
        "نعم، من قسم «اسأل السائق» في صفحة الرحلة. تظهر الإجابات لكل الزوار لتفيد غيرك أيضاً.",
      ],
      [
        "كيف ألغي حجزي؟",
        "من «حجوزاتي» اضغط «إلغاء الحجز» واختر السبب. يصل السبب للسائق ويعود مقعدك متاحاً.",
      ],
    ],
  },
  {
    title: "للسائقين",
    items: [
      [
        "كيف أنشر رحلة؟",
        "اضغط «انشر رحلة»، حدّد الانطلاق والوجهة والموعد وعدد المقاعد والسعر. يقترح التطبيق سعراً بحسب الرحلات المشابهة.",
      ],
      [
        "ما فائدة توثيق السائق؟",
        "بعد مراجعة رخصتك تظهر شارة «رخصة موثّقة» على رحلاتك، ويستطيع الركاب تصفية البحث بالسائقين الموثّقين فقط.",
      ],
      [
        "ماذا يحدث إن ألغيت رحلة؟",
        "يُبلَّغ الركاب الحاجزون بالإلغاء وسببه. إلغاء رحلة فيها حجوزات يدخل في «نسبة الإلغاء» الظاهرة على ملفك.",
      ],
    ],
  },
  {
    title: "السلامة والحساب",
    items: [
      [
        "ما هو زر الطوارئ SOS؟",
        "يظهر أثناء الرحلة للسائق والركاب المقبولين. يتصل بالطوارئ 112، ويرسل موقعك لإدارة وصلني ولجهة الطوارئ التي تحددها في ملفك الشخصي.",
      ],
      [
        "كيف أشارك رحلتي مع عائلتي؟",
        "من صفحة الرحلة بعد قبول حجزك اضغط «إنشاء رابط تتبع» وأرسله. يفتح دون حساب، وينتهي بعد الرحلة، ويمكنك إيقافه متى شئت.",
      ],
      [
        "كيف أبلّغ عن مستخدم أو أحظره؟",
        "افتح ملفه الشخصي واضغط «إبلاغ» أو «حظر». الحظر يمنع الحجز والمراسلة في الاتجاهين.",
      ],
      [
        "كيف أوثّق رقم هاتفي؟",
        "من الملف الشخصي احفظ رقمك ثم اضغط «أرسل رمز التوثيق» وأدخل الرمز الذي يصلك برسالة نصية.",
      ],
      [
        "كيف أحذف حسابي؟",
        "من الملف الشخصي ← «حذف حسابي». يُحذف الحساب وكل بياناته فوراً.",
      ],
    ],
  },
];

export default function HelpPage() {
  return (
    <main className="page page-medium">
      <PageHeader
        title="المساعدة"
        subtitle="إجابات سريعة عن أكثر الأسئلة شيوعاً، أو راسلنا مباشرة."
      />

      <a
        href="tel:112"
        className="alert alert-error mt-5 flex items-center gap-3 font-bold"
      >
        <Icon name="sos" size={20} />
        في حالة خطر الآن، اتصل بالطوارئ 112
      </a>

      {faqGroups.map((group) => (
        <section key={group.title} className="mt-5">
          <h2 className="section-title">{group.title}</h2>
          <div className="card mt-2 divide-y divide-line">
            {group.items.map(([question, answer]) => (
              <details key={question} className="group px-4 py-3">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-bold">
                  {question}
                  <Icon
                    name="chevronDown"
                    size={18}
                    className="text-slate-400 transition-transform group-open:rotate-180"
                  />
                </summary>
                <p className="mt-2 leading-7 text-slate-700">{answer}</p>
              </details>
            ))}
          </div>
        </section>
      ))}

      <section id="contact" className="mt-6 scroll-mt-24">
        <h2 className="section-title">تواصل مع الدعم</h2>
        <p className="mb-3 mt-1 text-sm text-muted">
          نرد عادة خلال يومي عمل
          {SUPPORT_EMAIL && (
            <>
              ، أو اكتب مباشرة إلى{" "}
              <a href={`mailto:${SUPPORT_EMAIL}`} className="link" dir="ltr">
                {SUPPORT_EMAIL}
              </a>
            </>
          )}
          .
        </p>
        <ContactForm />
      </section>

      <nav className="mt-6 flex flex-wrap gap-x-4 gap-y-2 text-sm">
        <Link href="/privacy" className="link">
          سياسة الخصوصية
        </Link>
        <Link href="/terms" className="link">
          شروط الاستخدام
        </Link>
        <Link href="/account-deletion" className="link">
          حذف الحساب
        </Link>
      </nav>
    </main>
  );
}
