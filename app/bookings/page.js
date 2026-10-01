"use client";

import { useEffect, useState } from "react";
import ReviewForm from "./ReviewForm";
import Link from "next/link";
export default function BookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [error, setError] = useState("");

  async function getBookings() {
    try {
      setError("");

      const response = await fetch("/api/bookings");

      const data = await response.json();

      if (response.ok) {
        setBookings(data.bookings);
      } else {
        setError(data.message);
      }
    } catch (error) {
      setError("حدث خطأ أثناء جلب الحجوزات");
    }
  }

  useEffect(() => {
    async function loadBookings() {
      try {
        const response = await fetch("/api/bookings");

        const data = await response.json();

        if (response.ok) {
          setBookings(data.bookings);
        } else {
          setError(data.message);
        }
      } catch (error) {
        setError("حدث خطأ أثناء جلب الحجوزات");
      }
    }

    loadBookings();
  }, []);

  async function cancelBooking(id) {
    setError("");

    const response = await fetch(`/api/bookings/${id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        status: "cancelled",
      }),
    });

    const data = await response.json();

    if (response.ok) {
      getBookings();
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
        <h1 className="text-3xl font-bold">حجوزاتي</h1>

        {error && <p className="mt-6 text-red-600">{error}</p>}

        {bookings.length === 0 && !error && (
          <p className="mt-8 text-gray-500">لا توجد حجوزات حتى الآن.</p>
        )}

        <div className="mt-8 space-y-4">
          {bookings.map((booking) => (
            <div key={booking._id} className="rounded-2xl bg-white p-6 shadow">
              <h2 className="text-xl font-bold">
                {booking.ride.from} → {booking.ride.to}
              </h2>

              <div className="mt-4 space-y-2">
                <p>
                  <strong>السائق:</strong> {booking.ride.driver.name}
                </p>

                <p>
                  <strong>البريد الإلكتروني:</strong>{" "}
                  {booking.ride.driver.email || "مخفي حسب إعدادات الخصوصية"}
                </p>

                <p>
                  <strong>تاريخ الرحلة:</strong>{" "}
                  {new Date(booking.ride.date).toLocaleString("ar")}
                </p>

                <p>
                  <strong>عدد المقاعد:</strong> {booking.seats}
                </p>

                <p>
                  <strong>السعر للمقعد:</strong> {booking.ride.price}
                </p>

                <p>
                  <strong>إجمالي السعر:</strong>{" "}
                  {booking.ride.price * booking.seats}
                </p>

                <p>
                  <strong>حالة الحجز:</strong> {getStatusText(booking.status)}
                </p>
              </div>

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

              {["pending", "accepted"].includes(booking.status) && (
                <button
                  onClick={() => cancelBooking(booking._id)}
                  className="mt-6 rounded-lg bg-red-600 px-5 py-3 text-white"
                >
                  إلغاء الحجز
                </button>
              )}
              {booking.status === "completed" &&
                booking.ride.status === "completed" && (
                  <ReviewForm
                    rideId={booking.ride._id}
                    reviewedUserId={booking.ride.driver._id}
                    title="تقييم السائق"
                    placeholder="اكتب تجربتك مع السائق..."
                  />
                )}

              {["accepted", "completed"].includes(booking.status) && (
                <Link
                  href={`/bookings/${booking._id}/chat`}
                  className="mt-4 inline-block rounded-lg border px-5 py-3 font-bold"
                >
                  فتح المحادثة
                </Link>
              )}

              {booking.status === "accepted" &&
                booking.ride.status === "completed" && (
                  <ReviewForm
                    rideId={booking.ride._id}
                    reviewedUserId={booking.ride.driver._id}
                  />
                )}
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
