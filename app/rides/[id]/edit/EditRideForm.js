"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function EditRideForm({ ride }) {
  const router = useRouter();

  const [form, setForm] = useState({
    from: ride.from || "",
    to: ride.to || "",
    date: new Date(ride.date).toISOString().slice(0, 16),
    expectedArrival: ride.expectedArrival
      ? new Date(ride.expectedArrival).toISOString().slice(0, 16)
      : "",
    tripType: ride.tripType || "one-way",
    returnDate: ride.returnDate
      ? new Date(ride.returnDate).toISOString().slice(0, 16)
      : "",
    seats: ride.seats || "",
    price: ride.price || "",
    luggageLimit: ride.luggageLimit || 0,
    carType: ride.carType || "",
    carModel: ride.carModel || "",
    carColor: ride.carColor || "",
    notes: ride.notes || "",
    stops: ride.stops?.join(", ") || "",
    allowsSmoking: ride.allowsSmoking || false,
    allowsPets: ride.allowsPets || false,
    allowsMusic: ride.allowsMusic !== false,
    womenOnly: ride.womenOnly || false,
    bookingMode: ride.bookingMode || "manual",
    waitlistEnabled: ride.waitlistEnabled !== false,
  });

  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  function handleChange(e) {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });
  }

  async function handleSubmit(e) {
    e.preventDefault();

    try {
      setSaving(true);
      setError("");

      const response = await fetch(`/api/rides/${ride._id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: form.from,
          to: form.to,
          date: form.date,
          expectedArrival: form.expectedArrival || null,
          tripType: form.tripType,
          returnDate: form.returnDate || null,
          seats: Number(form.seats),
          price: Number(form.price),
          luggageLimit: Number(form.luggageLimit),
          carType: form.carType,
          carModel: form.carModel,
          carColor: form.carColor,
          allowsSmoking: form.allowsSmoking,
          allowsPets: form.allowsPets,
          allowsMusic: form.allowsMusic,
          womenOnly: form.womenOnly,
          bookingMode: form.bookingMode,
          waitlistEnabled: form.waitlistEnabled,
          notes: form.notes,

          stops: form.stops
            .split(",")
            .map((stop) => stop.trim())
            .filter(Boolean),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.message);
        return;
      }

      router.push("/my-rides");
    } catch (error) {
      console.error(error);

      setError("حدث خطأ أثناء تعديل الرحلة");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="min-h-screen bg-gray-50 px-6 py-12">
      <div className="mx-auto max-w-2xl">
        <h1 className="text-3xl font-bold">تعديل الرحلة</h1>

        {error && <p className="mt-6 text-red-600">{error}</p>}

        <form
          onSubmit={handleSubmit}
          className="mt-8 space-y-5 rounded-2xl bg-white p-6 shadow"
        >
          <div>
            <label>من</label>

            <input
              name="from"
              value={form.from}
              onChange={handleChange}
              className="mt-2 w-full rounded-lg border p-3"
              required
            />
          </div>

          <div>
            <label>إلى</label>

            <input
              name="to"
              value={form.to}
              onChange={handleChange}
              className="mt-2 w-full rounded-lg border p-3"
              required
            />
          </div>

          <div>
            <label>التاريخ والوقت</label>

            <input
              type="datetime-local"
              name="date"
              value={form.date}
              onChange={handleChange}
              className="mt-2 w-full rounded-lg border p-3"
              required
            />
          </div>

          <div>
            <label>وقت الوصول المتوقع</label>
            <input
              type="datetime-local"
              name="expectedArrival"
              value={form.expectedArrival}
              onChange={handleChange}
              className="mt-2 w-full rounded-lg border p-3"
            />
          </div>

          <div className="rounded-xl border bg-gray-50 p-4">
            <label className="font-bold">نوع الرحلة</label>
            <select
              name="tripType"
              value={form.tripType}
              onChange={handleChange}
              className="mt-2 w-full rounded-lg border bg-white p-3"
            >
              <option value="one-way">ذهاب فقط</option>
              <option value="round-trip">ذهاب وإياب</option>
            </select>
            {form.tripType === "round-trip" && (
              <input
                type="datetime-local"
                name="returnDate"
                value={form.returnDate}
                onChange={handleChange}
                className="mt-3 w-full rounded-lg border p-3"
                required
              />
            )}
          </div>

          <div>
            <label>عدد المقاعد</label>

            <input
              type="number"
              name="seats"
              min="1"
              value={form.seats}
              onChange={handleChange}
              className="mt-2 w-full rounded-lg border p-3"
              required
            />
          </div>

          <div>
            <label>السعر للمقعد</label>

            <input
              type="number"
              name="price"
              min="0"
              value={form.price}
              onChange={handleChange}
              className="mt-2 w-full rounded-lg border p-3"
              required
            />
          </div>

          <div>
            <label>عدد الأمتعة المسموح بها</label>
            <input
              type="number"
              name="luggageLimit"
              min="0"
              value={form.luggageLimit}
              onChange={handleChange}
              className="mt-2 w-full rounded-lg border p-3"
            />
          </div>

          <div>
            <label>نوع السيارة</label>

            <input
              name="carType"
              value={form.carType}
              onChange={handleChange}
              className="mt-2 w-full rounded-lg border p-3"
              placeholder="مثال: Sedan"
              required
            />
          </div>

          <div>
            <label>موديل السيارة</label>

            <input
              name="carModel"
              value={form.carModel}
              onChange={handleChange}
              className="mt-2 w-full rounded-lg border p-3"
              placeholder="مثال: Toyota Corolla 2022"
              required
            />
          </div>

          <div>
            <label>لون السيارة</label>

            <input
              name="carColor"
              value={form.carColor}
              onChange={handleChange}
              className="mt-2 w-full rounded-lg border p-3"
              placeholder="مثال: أبيض"
              required
            />
          </div>

          <div>
            <label>الملاحظات</label>

            <textarea
              name="notes"
              value={form.notes}
              onChange={handleChange}
              rows="4"
              className="mt-2 w-full rounded-lg border p-3"
            />
          </div>

          <div className="grid gap-3 rounded-xl border bg-gray-50 p-4 sm:grid-cols-2">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.allowsSmoking}
                onChange={(event) =>
                  setForm({ ...form, allowsSmoking: event.target.checked })
                }
              />{" "}
              يسمح بالتدخين
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.allowsPets}
                onChange={(event) =>
                  setForm({ ...form, allowsPets: event.target.checked })
                }
              />{" "}
              يسمح بالحيوانات
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.allowsMusic}
                onChange={(event) =>
                  setForm({ ...form, allowsMusic: event.target.checked })
                }
              />{" "}
              يسمح بالموسيقى
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.womenOnly}
                onChange={(event) =>
                  setForm({ ...form, womenOnly: event.target.checked })
                }
              />{" "}
              رحلة نسائية فقط
            </label>
          </div>

          <div className="space-y-3 rounded-xl border bg-gray-50 p-4">
            <label className="block font-bold">طريقة قبول الحجوزات</label>
            <select
              name="bookingMode"
              value={form.bookingMode}
              onChange={handleChange}
              className="w-full rounded-lg border bg-white p-3"
            >
              <option value="manual">قبول يدوي من السائق</option>
              <option value="automatic">قبول تلقائي حسب المقاعد</option>
            </select>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.waitlistEnabled}
                onChange={(event) =>
                  setForm({ ...form, waitlistEnabled: event.target.checked })
                }
              />{" "}
              السماح بقائمة الانتظار عند الامتلاء
            </label>
          </div>

          <div>
            <label>المحطات</label>

            <input
              name="stops"
              value={form.stops}
              onChange={handleChange}
              placeholder="Gebze, Bolu"
              className="mt-2 w-full rounded-lg border p-3"
            />

            <p className="mt-1 text-sm text-gray-500">
              افصل بين المحطات بفاصلة
            </p>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-lg bg-black px-5 py-3 text-white disabled:opacity-50"
          >
            {saving ? "جاري الحفظ..." : "حفظ التعديلات"}
          </button>
        </form>
      </div>
    </main>
  );
}
