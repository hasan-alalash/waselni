"use client";

import Link from "next/link";
import PageSkeleton from "@/app/components/PageSkeleton";
import {
  Avatar,
  EmptyState,
  ErrorState,
  PageHeader,
} from "@/app/components/ui";
import { formatDateTime } from "@waselni/shared/format";
import { useApi } from "@/app/lib/useApi";

export default function MessagesPage() {
  const { data, error } = useApi("/api/messages");

  if (error) {
    return (
      <ErrorState
        message={error}
        action={{ href: "/login", label: "تسجيل الدخول" }}
      />
    );
  }

  if (!data) {
    return <PageSkeleton variant="cards" />;
  }

  return (
    <main className="page page-narrow">
      <PageHeader
        title="الرسائل"
        subtitle="محادثاتك مع السائقين والركاب في الحجوزات المقبولة."
      />

      {data.conversations.length === 0 ? (
        <div className="mt-5">
          <EmptyState
            icon="message"
            title="لا توجد محادثات بعد"
            text="تُفتح المحادثة مع السائق أو الراكب بعد قبول الحجز."
            action={{ href: "/rides", label: "ابحث عن رحلة" }}
          />
        </div>
      ) : (
        <ul className="mt-5 space-y-2">
          {data.conversations.map((conversation) => (
            <li key={conversation.bookingId}>
              <Link
                href={`/bookings/${conversation.bookingId}/chat`}
                className="card card-link flex items-center gap-3 p-4"
              >
                <Avatar
                  name={conversation.other.name}
                  src={conversation.other.profileImage}
                  size={48}
                />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate font-extrabold">
                      {conversation.other.name}
                    </span>
                    <span className="badge shrink-0">
                      {conversation.role === "driver" ? "راكب معك" : "السائق"}
                    </span>
                  </span>
                  <span className="block truncate text-sm text-muted">
                    {conversation.ride.from} ← {conversation.ride.to} ·{" "}
                    {formatDateTime(conversation.ride.date)}
                  </span>
                  <span
                    className={`mt-0.5 block truncate text-sm ${
                      conversation.unread > 0
                        ? "font-bold text-slate-900"
                        : "text-slate-600"
                    }`}
                  >
                    {conversation.lastMessage
                      ? `${conversation.lastMessage.mine ? "أنت: " : ""}${conversation.lastMessage.body}`
                      : "ابدأ المحادثة"}
                  </span>
                </span>
                {conversation.unread > 0 && (
                  <span
                    className="badge badge-red shrink-0"
                    aria-label={`${conversation.unread} رسائل غير مقروءة`}
                  >
                    {conversation.unread > 9 ? "9+" : conversation.unread}
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
