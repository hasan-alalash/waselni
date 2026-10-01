"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import Toast from "@/app/components/Toast";

const LocationPicker = dynamic(
  () => import("@/app/components/LocationPicker"),
  {
    ssr: false,
    loading: () => (
      <div className="loading-block">
        <span className="loading-spinner" aria-hidden="true" />
        <span>يتم تجهيز الخريطة</span>
      </div>
    ),
  },
);

export default function CreateRidePage() {
  const router = useRouter();

  const [form, setForm] = useState({
    from: "",
    to: "",
    date: "",
    expectedArrival: "",
    tripType: "one-way",
    returnDate: "",
    seats: "",
    price: "",
    luggageLimit: 0,
    carType: "",
    carModel: "",
    carColor: "",
    notes: "",
    stops: [""],
    allowsSmoking: false,
    allowsPets: false,
    allowsMusic: true,
    womenOnly: false,
    bookingMode: "manual",
    waitlistEnabled: true,
    recurrenceEnabled: false,
    recurrenceDays: [],
    recurrenceEndDate: "",
  });

  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [locations, setLocations] = useState({
    from: null,
    to: null,
  });

  function handleChange(e) {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });
  }

  function updateStop(index, value) {
    setForm((currentForm) => {
      const stops = [...currentForm.stops];
      stops[index] = value;
      return { ...currentForm, stops };
    });
  }

  function moveStop(index, direction) {
    setForm((currentForm) => {
      const nextIndex = index + direction;
      if (nextIndex < 0 || nextIndex >= currentForm.stops.length) {
        return currentForm;
      }
      const stops = [...currentForm.stops];
      [stops[index], stops[nextIndex]] = [stops[nextIndex], stops[index]];
      return { ...currentForm, stops };
    });
  }

  function toggleRecurrenceDay(day) {
    setForm((currentForm) => ({
      ...currentForm,
      recurrenceDays: currentForm.recurrenceDays.includes(day)
        ? currentForm.recurrenceDays.filter((item) => item !== day)
        : [...currentForm.recurrenceDays, day],
    }));
  }

  async function handleSubmit(e) {
    e.preventDefault();

    try {
      setSaving(true);
      setError("");

      if (!locations.from || !locations.to) {
        setError("حدد نقطة الانطلاق والوجهة من الخريطة أولاً");
        return;
      }

      const response = await fetch("/api/rides", {
        method: "POST",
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
          fromLocation: {
            lat: locations.from.lat,
            lng: locations.from.lng,
          },
          toLocation: {
            lat: locations.to.lat,
            lng: locations.to.lng,
          },
          carType: form.carType,
          carModel: form.carModel,
          carColor: form.carColor,
          allowsSmoking: form.allowsSmoking,
          allowsPets: form.allowsPets,
          allowsMusic: form.allowsMusic,
          womenOnly: form.womenOnly,
          bookingMode: form.bookingMode,
          waitlistEnabled: form.waitlistEnabled,
          recurrence: {
            enabled: form.recurrenceEnabled,
            days: form.recurrenceDays,
            endDate: form.recurrenceEndDate || null,
          },
          notes: form.notes,
          stops: form.stops.map((stop) => stop.trim()).filter(Boolean),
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
      setError("حدث خطأ أثناء إضافة الرحلة");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="min-h-screen bg-[var(--background)] px-4 py-8 sm:px-6 sm:py-12">
      <div className="mx-auto max-w-2xl">
        <Toast message={error} onClose={() => setError("")} />
        <h1 className="text-3xl font-bold">إضافة رحلة</h1>

        <form
          onSubmit={handleSubmit}
          className="surface mt-8 space-y-5 p-4 sm:p-6"
        >
          <div>
            <label>من</label>

            <div className="rounded-xl border bg-gray-50 p-4">
              <h2 className="text-lg font-bold">حدد مسار الرحلة من الخريطة</h2>

              <p className="mt-1 text-sm text-gray-600">
                اختر نقطة الانطلاق ثم الوجهة. سيتم تعبئة أسماء المواقع تلقائياً.
              </p>

              <div className="mt-4">
                <LocationPicker
                  onChange={(data) => {
                    setLocations(data);
                    setForm((currentForm) => ({
                      ...currentForm,
                      from: data.from?.address || currentForm.from,
                      to: data.to?.address || currentForm.to,
                    }));
                  }}
                />
              </div>
            </div>
            <input
              name="from"
              value={form.from}
              onChange={handleChange}
              className="field mt-2 w-full"
              placeholder="مثال: Gaziantep"
              required
            />
          </div>

          <div>
            <label>إلى</label>

            <input
              name="to"
              value={form.to}
              onChange={handleChange}
              className="field mt-2 w-full"
              placeholder="مثال: Istanbul"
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
              className="field mt-2 w-full"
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
              className="field mt-2 w-full"
              required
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
              className="field mt-2 w-full"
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
              className="field mt-2 w-full"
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
              className="field mt-2 w-full"
            />
          </div>

          <div>
            <label>نوع السيارة</label>

            <input
              name="carType"
              value={form.carType}
              onChange={handleChange}
              className="field mt-2 w-full"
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
            <label>المحطات</label>

            <div className="mt-2 space-y-2">
              {form.stops.map((stop, index) => (
                <div key={index} className="flex gap-2">
                  <input
                    value={stop}
                    onChange={(event) => updateStop(index, event.target.value)}
                    placeholder={`المحطة ${index + 1}`}
                    className="min-w-0 flex-1 rounded-lg border p-3"
                  />
                  <button
                    type="button"
                    onClick={() => moveStop(index, -1)}
                    className="rounded-lg border px-3"
                    aria-label="تحريك المحطة للأعلى"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    onClick={() => moveStop(index, 1)}
                    className="rounded-lg border px-3"
                    aria-label="تحريك المحطة للأسفل"
                  >
                    ↓
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() => setForm({ ...form, stops: [...form.stops, ""] })}
                className="text-sm font-bold text-blue-600"
              >
                + إضافة محطة
              </button>
            </div>
          </div>

          <div className="grid gap-3 rounded-xl border bg-gray-50 p-4 sm:grid-cols-2">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                name="allowsSmoking"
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
                name="allowsPets"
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
                name="allowsMusic"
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
                name="womenOnly"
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

          <div className="rounded-xl border bg-gray-50 p-4">
            <label className="flex items-center gap-2 font-bold">
              <input
                type="checkbox"
                checked={form.recurrenceEnabled}
                onChange={(event) =>
                  setForm({ ...form, recurrenceEnabled: event.target.checked })
                }
              />{" "}
              تكرار أسبوعي
            </label>
            {form.recurrenceEnabled && (
              <div className="mt-3 space-y-3">
                <div className="flex flex-wrap gap-2">
                  {[
                    "الأحد",
                    "الاثنين",
                    "الثلاثاء",
                    "الأربعاء",
                    "الخميس",
                    "الجمعة",
                    "السبت",
                  ].map((day, index) => (
                    <button
                      type="button"
                      key={day}
                      onClick={() => toggleRecurrenceDay(index)}
                      className={`rounded-lg border px-3 py-2 text-sm ${form.recurrenceDays.includes(index) ? "bg-black text-white" : "bg-white"}`}
                    >
                      {day}
                    </button>
                  ))}
                </div>
                <input
                  type="date"
                  name="recurrenceEndDate"
                  value={form.recurrenceEndDate}
                  onChange={handleChange}
                  className="w-full rounded-lg border p-3"
                  required
                />
              </div>
            )}
          </div>

          <div>
            <label>الملاحظات</label>

            <textarea
              name="notes"
              value={form.notes}
              onChange={handleChange}
              rows="4"
              className="mt-2 w-full rounded-lg border p-3"
              placeholder="أي ملاحظات إضافية..."
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="btn-brand w-full rounded-xl px-5 py-3 font-bold disabled:opacity-50"
          >
            {saving ? "جاري إضافة الرحلة..." : "إضافة الرحلة"}
          </button>
        </form>
      </div>
    </main>
  );
}
