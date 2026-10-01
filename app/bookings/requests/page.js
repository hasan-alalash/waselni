"use client";
import ReviewForm from "../ReviewForm";
import { useEffect, useState } from "react";
import Link from "next/link";
export default function BookingRequestsPage() {
  const [bookings, setBookings] = useState([]);
  const [error, setError] = useState("");

  async function getRequests() {
    try {
      setError("");

      const response = await fetch("/api/bookings/requests");

      const data = await response.json();

      if (response.ok) {
        setBookings(data.bookings);
      } else {
        setError(data.message);
      }
    } catch (error) {
      setError("حدث خطأ أثناء جلب طلبات الحجز");
    }
  }

  useEffect(() => {
    async function loadRequests() {
      try {
        const response = await fetch("/api/bookings/requests");

        const data = await response.json();

        if (response.ok) {
          setBookings(data.bookings);
        } else {
          setError(data.message);
        }
      } catch (error) {
        setError("حدث خطأ أثناء جلب طلبات الحجز");
      }
    }

    loadRequests();
  }, []);

  async function updateBooking(id, status) {
    setError("");

    const response = await fetch(`/api/bookings/${id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        status,
      }),
    });

    const data = await response.json();

    if (response.ok) {
      getRequests();
    } else {
      setError(data.message);
    }
  }

  function getStatusText(status) {
    const statuses = {
      pending: "قيد الانتظار",
      accepted: "تم القبول",
      waitlisted: "قائمة الانتظار",
      rejected: "مرفوض",
      cancelled: "ملغى",
      completed: "مكتمل",
    };

    return statuses[status] || status;
  }

  return (
    <main className="min-h-screen bg-gray-50 px-6 py-12">
      <div className="mx-auto max-w-5xl">
        <h1 className="text-3xl font-bold">طلبات الحجز</h1>

        {error && <p className="mt-6 text-red-600">{error}</p>}

        {bookings.length === 0 && !error && (
          <p className="mt-8 text-gray-500">لا توجد طلبات حجز حالياً.</p>
        )}

        <div className="mt-8 space-y-4">
          {bookings.map((booking) => (
            <div key={booking._id} className="rounded-2xl bg-white p-6 shadow">
              <h2 className="text-xl font-bold">
                {booking.ride.from} → {booking.ride.to}
              </h2>

              <p className="mt-2 text-sm text-gray-500">
                حالة الطلب: {getStatusText(booking.status)}
              </p>
              <div className="mt-4 space-y-2">
                <p>
                  <strong>الراكب:</strong>{" "}
                  <Link
                    href={`/users/${booking.passenger._id}`}
                    className="font-bold text-blue-600 hover:underline"
                  >
                    {booking.passenger.name}
                  </Link>
                </p>

                <p>
                  <strong>البريد الإلكتروني:</strong>{" "}
                  {booking.passenger.email || "مخفي حسب إعدادات الخصوصية"}
                </p>

                <p>
                  <strong>عدد المقاعد:</strong> {booking.seats}
                </p>

                <p>
                  <strong>تاريخ الرحلة:</strong>{" "}
                  {new Date(booking.ride.date).toLocaleString("ar")}
                </p>

                <p>
                  <strong>الحالة:</strong> {getStatusText(booking.status)}
                </p>
              </div>

              {["pending", "waitlisted"].includes(booking.status) && (
                <div className="mt-6 flex gap-3">
                  <button
                    onClick={() => updateBooking(booking._id, "accepted")}
                    className="rounded-lg bg-green-600 px-5 py-3 text-white"
                  >
                    قبول
                  </button>

                  <button
                    onClick={() => updateBooking(booking._id, "rejected")}
                    className="rounded-lg bg-red-600 px-5 py-3 text-white"
                  >
                    رفض
                  </button>
                </div>
              )}
              {["accepted", "completed"].includes(booking.status) && (
                <Link
                  href={`/bookings/${booking._id}/chat`}
                  className="mt-4 inline-block rounded-lg border px-5 py-3 font-bold"
                >
                  فتح المحادثة
                </Link>
              )}
              {booking.status === "completed" &&
                booking.ride.status === "completed" && (
                  <ReviewForm
                    rideId={booking.ride._id}
                    reviewedUserId={booking.passenger._id}
                    title="تقييم الراكب"
                    placeholder="اكتب تجربتك مع الراكب..."
                  />
                )}
              {booking.statusHistory?.length > 0 && (
                <details className="mt-5 rounded-lg bg-gray-50 p-4">
                  <summary className="cursor-pointer font-bold">
                    سجل حالة الحجز
                  </summary>
                  <ul className="mt-3 space-y-2 text-sm text-gray-600">
                    {booking.statusHistory.map((entry, index) => (
                      <li key={`${entry.changedAt}-${index}`}>
                        {getStatusText(entry.status)} -{" "}
                        {new Date(entry.changedAt).toLocaleString("ar")}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
