"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import RouteSummary from "@/app/components/RouteSummary";
import Toast from "@/app/components/Toast";
import PageSkeleton from "@/app/components/PageSkeleton";

const RideMap = dynamic(() => import("@/app/components/RideMap"), {
  ssr: false,
  loading: () => (
    <div className="loading-block">
      <span className="loading-spinner" aria-hidden="true" />
      <span>يتم تجهيز الخريطة</span>
    </div>
  ),
});

export default function RideDetailsPage({ params }) {
  const [ride, setRide] = useState(null);
  const [seats, setSeats] = useState(1);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    async function getRide() {
      try {
        const { id } = await params;

        const response = await fetch(`/api/rides/${id}`);

        const data = await response.json();

        if (response.ok) {
          setRide(data.ride);
        } else {
          setError(data.message);
        }
      } catch (error) {
        setError("حدث خطأ أثناء جلب الرحلة");
      }
    }

    getRide();
  }, [params]);

  async function handleBooking() {
    setMessage("");
    setError("");

    const response = await fetch("/api/bookings", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        rideId: ride._id,
        seats: Number(seats),
      }),
    });

    const data = await response.json();

    if (response.ok) {
      setMessage(data.message);
    } else {
      setError(data.message);
    }
  }

  if (error) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p className="text-red-600">{error}</p>
      </main>
    );
  }

  if (!ride) {
    return <PageSkeleton variant="detail" />;
  }

  return (
    <main className="min-h-screen bg-gray-50 px-6 py-12">
      <Toast
        message={error || message}
        type={error ? "error" : "success"}
        onClose={() => {
          setError("");
          setMessage("");
        }}
      />
      <div className="mx-auto max-w-3xl rounded-2xl bg-white p-8 shadow">
        <h1 className="text-3xl font-bold">
          {ride.from} → {ride.to}
        </h1>

        {ride.fromLocation && ride.toLocation ? (
          <section className="mt-6">
            <h2 className="mb-3 text-xl font-bold">خريطة الرحلة</h2>
            <RideMap from={ride.fromLocation} to={ride.toLocation} />
            <div className="mt-3">
              <RouteSummary from={ride.fromLocation} to={ride.toLocation} />
            </div>
          </section>
        ) : (
          <p className="mt-6 rounded-lg bg-amber-50 p-4 text-amber-700">
            لا تتوفر إحداثيات الخريطة لهذه الرحلة القديمة.
          </p>
        )}

        <div className="mt-8 space-y-4">
          <p>
            <strong>السائق:</strong>{" "}
            <Link
              href={`/users/${ride.driver._id}`}
              className="font-bold text-blue-600 hover:underline"
            >
              {ride.driver.name}
            </Link>
          </p>

          <p>
            <strong>تقييم السائق:</strong> {ride.driver.rating}
          </p>

          <p>
            <strong>التاريخ:</strong> {new Date(ride.date).toLocaleString("ar")}
          </p>

          {ride.expectedArrival && (
            <p>
              <strong>الوصول المتوقع:</strong>{" "}
              {new Date(ride.expectedArrival).toLocaleString("ar")}
            </p>
          )}

          {ride.tripType === "round-trip" && ride.returnDate && (
            <p>
              <strong>رحلة العودة:</strong>{" "}
              {new Date(ride.returnDate).toLocaleString("ar")}
            </p>
          )}

          <p>
            <strong>المقاعد المتاحة:</strong> {ride.availableSeats}
          </p>

          <p>
            <strong>السعر:</strong> {ride.price}
          </p>

          <div className="grid gap-3 rounded-xl bg-gray-50 p-4 sm:grid-cols-2">
            <p>
              <strong>الأمتعة:</strong> {ride.luggageLimit || 0}
            </p>
            <p>
              <strong>التدخين:</strong>{" "}
              {ride.allowsSmoking ? "مسموح" : "غير مسموح"}
            </p>
            <p>
              <strong>الحيوانات:</strong>{" "}
              {ride.allowsPets ? "مسموح" : "غير مسموح"}
            </p>
            <p>
              <strong>الموسيقى:</strong>{" "}
              {ride.allowsMusic ? "مسموحة" : "غير مسموحة"}
            </p>
            <p>
              <strong>نوع الرحلة:</strong>{" "}
              {ride.womenOnly ? "نسائية فقط" : "مشتركة"}
            </p>
          </div>
          <div className="rounded-xl bg-gray-50 p-4">
            <h2 className="text-lg font-bold">معلومات السيارة</h2>

            <div className="mt-3 space-y-2">
              <p>
                <strong>نوع السيارة:</strong> {ride.carType}
              </p>

              <p>
                <strong>موديل السيارة:</strong> {ride.carModel}
              </p>

              <p>
                <strong>لون السيارة:</strong> {ride.carColor}
              </p>
            </div>
          </div>

          <p>
            <strong>الملاحظات:</strong> {ride.notes || "لا توجد ملاحظات"}
          </p>

          <div>
            <strong>نقاط التوقف:</strong>

            {ride.stops.length > 0 ? (
              <ul className="mt-2 list-inside list-disc">
                {ride.stops.map((stop, index) => (
                  <li key={index}>{stop}</li>
                ))}
              </ul>
            ) : (
              <p className="mt-2">لا توجد نقاط توقف</p>
            )}
          </div>
        </div>
        <div className="mt-8 border-t pt-6">
          <h2 className="text-xl font-bold">حجز مقعد</h2>

          <div className="mt-4 flex items-center gap-4">
            <label>عدد المقاعد:</label>

            <input
              type="number"
              min="1"
              max={ride.availableSeats}
              value={seats}
              onChange={(e) => setSeats(e.target.value)}
              className="w-24 rounded-lg border p-3"
            />
          </div>

          <button
            onClick={handleBooking}
            className="mt-4 rounded-lg bg-black px-6 py-3 text-white"
          >
            حجز مقعد
          </button>
        </div>
      </div>
    </main>
  );
}
