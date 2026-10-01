import ChatBox from "../../ChatBox";

export default async function BookingChatPage({ params }) {
  const { id } = await params;

  return (
    <main className="min-h-screen bg-gray-50 px-4 py-8 sm:px-6 sm:py-12">
      <div className="mx-auto max-w-2xl">
        <h1 className="text-3xl font-bold">محادثة الرحلة</h1>
        <p className="mt-2 text-gray-600">تواصل بأمان دون كشف رقم الهاتف.</p>
        <ChatBox bookingId={id} />
      </div>
    </main>
  );
}
