import ChatBox from "../../ChatBox";

export default async function BookingChatPage({ params }) {
  const { id } = await params;

  return (
    // ارتفاع ثابت بحجم الشاشة حتى يبقى حقل الكتابة ظاهراً والرسائل تتمرر داخله.
    <main className="page page-narrow flex h-[calc(100dvh-7.5rem)] flex-col pb-3 sm:h-[calc(100dvh-8.5rem)] sm:pb-6">
      <div className="mb-3">
        <h1 className="page-title">محادثة الرحلة</h1>
        <p className="page-subtitle">تواصل بأمان دون كشف رقم الهاتف.</p>
      </div>
      <ChatBox bookingId={id} />
    </main>
  );
}
