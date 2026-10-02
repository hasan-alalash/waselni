"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import Icon from "./Icon";
import Toast from "./Toast";
import EmailVerificationBanner from "./EmailVerificationBanner";
import { useUser } from "./UserProvider";
import { PageHeader } from "./ui";
import { CURRENCY_LABEL, toLocalInputValue } from "@/app/lib/format";
import { geocode, hasCoordinates } from "@/app/lib/geo";

const LocationPicker = dynamic(() => import("./LocationPicker"), {
  ssr: false,
  loading: () => (
    <div className="loading-block h-72">
      <span className="loading-spinner" aria-hidden="true" />
      <span>يتم تجهيز الخريطة</span>
    </div>
  ),
});

const weekDays = [
  "الأحد",
  "الاثنين",
  "الثلاثاء",
  "الأربعاء",
  "الخميس",
  "الجمعة",
  "السبت",
];

const ruleOptions = [
  ["allowsSmoking", "التدخين مسموح"],
  ["allowsPets", "الحيوانات مسموحة"],
  ["allowsMusic", "الموسيقى مسموحة"],
];

function toPoint(location, name) {
  return hasCoordinates(location)
    ? { lat: location.lat, lng: location.lng, name }
    : null;
}

/** نموذج واحد لنشر رحلة جديدة (بدون ride) أو تعديل رحلة موجودة. */
export default function RideForm({ ride }) {
  const router = useRouter();
  const { user } = useUser();
  const isEdit = Boolean(ride);

  const [form, setForm] = useState({
    from: ride?.from || "",
    to: ride?.to || "",
    date: toLocalInputValue(ride?.date),
    expectedArrival: toLocalInputValue(ride?.expectedArrival),
    tripType: ride?.tripType || "one-way",
    returnDate: toLocalInputValue(ride?.returnDate),
    seats: ride?.seats || 3,
    price: ride?.price ?? "",
    luggageLimit: ride?.luggageLimit ?? 1,
    // null = لم يُعدَّل بعد، فتُعرض سيارة المستخدم المحفوظة كقيمة افتراضية.
    carType: ride?.carType ?? null,
    carModel: ride?.carModel ?? null,
    carColor: ride?.carColor ?? null,
    notes: ride?.notes || "",
    allowsSmoking: ride?.allowsSmoking || false,
    allowsPets: ride?.allowsPets || false,
    allowsMusic: ride ? ride.allowsMusic !== false : true,
    womenOnly: ride?.womenOnly || false,
    bookingMode: ride?.bookingMode || "manual",
    waitlistEnabled: ride ? ride.waitlistEnabled !== false : true,
    recurrenceEnabled: false,
    recurrenceDays: [],
    recurrenceEndDate: "",
  });
  const [points, setPoints] = useState(() => ({
    from: toPoint(ride?.fromLocation, ride?.from),
    to: toPoint(ride?.toLocation, ride?.to),
    stops: ride?.stopPoints || [],
  }));
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  // محطات قديمة حُفظت كأسماء فقط دون إحداثيات.
  const legacyStops = ride && !ride.stopPoints?.length ? ride.stops || [] : [];
  // الكتابة هي الطريقة الافتراضية؛ الخريطة لمن يريد تحديد النقطة بدقة.
  const [mode, setMode] = useState(() =>
    ride && hasCoordinates(ride.fromLocation) && hasCoordinates(ride.toLocation)
      ? "map"
      : "text",
  );
  const [stopsText, setStopsText] = useState(() =>
    (ride?.stops || []).join("، "),
  );
  const car = {
    carType: form.carType ?? user?.vehicle?.type ?? "",
    carModel: form.carModel ?? user?.vehicle?.model ?? "",
    carColor: form.carColor ?? user?.vehicle?.color ?? "",
  };
  const canOfferWomenOnly = user?.gender === "female" || form.womenOnly;
  const minDate = toLocalInputValue(new Date());

  function handleChange(event) {
    const { name, type, checked, value } = event.target;
    setForm((current) => ({
      ...current,
      [name]: type === "checkbox" ? checked : value,
    }));
  }

  function toggle(name) {
    setForm((current) => ({ ...current, [name]: !current[name] }));
  }

  function changeSeats(delta) {
    setForm((current) => ({
      ...current,
      seats: Math.min(8, Math.max(1, Number(current.seats) + delta)),
    }));
  }

  function toggleRecurrenceDay(day) {
    setForm((current) => ({
      ...current,
      recurrenceDays: current.recurrenceDays.includes(day)
        ? current.recurrenceDays.filter((item) => item !== day)
        : [...current.recurrenceDays, day],
    }));
  }

  function handlePointsChange(nextPoints) {
    setPoints(nextPoints);
    setForm((current) => ({
      ...current,
      from: nextPoints.from?.name || current.from,
      to: nextPoints.to?.name || current.to,
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (mode === "map" && (!points.from || !points.to)) {
      setError("حدد نقطة الانطلاق والوجهة على الخريطة، أو اختر «كتابة».");
      return;
    }

    setSaving(true);

    try {
      let locations = {};
      let stops;

      if (mode === "map") {
        locations = {
          fromLocation: { lat: points.from.lat, lng: points.from.lng },
          toLocation: { lat: points.to.lat, lng: points.to.lng },
        };
        stops = points.stops.length > 0 ? points.stops : legacyStops;
      } else {
        // نحاول إيجاد الأماكن المكتوبة على الخريطة تلقائياً ليظهر المسار
        // في صفحة الرحلة؛ إن لم تُعرف تُنشر الرحلة بالأسماء فقط.
        const [fromLocation, toLocation] = await Promise.all([
          geocode(form.from),
          geocode(form.to),
        ]);

        if (fromLocation && toLocation) {
          locations = { fromLocation, toLocation };
        }

        stops = stopsText
          .split(/[،,\n]/)
          .map((stop) => stop.trim())
          .filter(Boolean);
      }

      const response = await fetch(
        isEdit ? `/api/rides/${ride._id}` : "/api/rides",
        {
          method: isEdit ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            from: form.from,
            to: form.to,
            // تُرسل بصيغة ISO حتى لا يفسّر الخادم الوقت المحلي بتوقيته هو.
            date: form.date ? new Date(form.date).toISOString() : "",
            expectedArrival: form.expectedArrival
              ? new Date(form.expectedArrival).toISOString()
              : null,
            tripType: form.tripType,
            returnDate:
              form.tripType === "round-trip" && form.returnDate
                ? new Date(form.returnDate).toISOString()
                : null,
            seats: Number(form.seats),
            price: Number(form.price),
            luggageLimit: Number(form.luggageLimit),
            ...locations,
            ...car,
            allowsSmoking: form.allowsSmoking,
            allowsPets: form.allowsPets,
            allowsMusic: form.allowsMusic,
            womenOnly: form.womenOnly,
            bookingMode: form.bookingMode,
            waitlistEnabled: form.waitlistEnabled,
            ...(isEdit
              ? {}
              : {
                  recurrence: {
                    enabled: form.recurrenceEnabled,
                    days: form.recurrenceDays,
                    endDate: form.recurrenceEndDate || null,
                  },
                }),
            notes: form.notes,
            stops,
          }),
        },
      );
      const data = await response.json();

      if (!response.ok) {
        setError(data.message);
        return;
      }

      router.push("/my-rides");
      router.refresh();
    } catch (requestError) {
      console.error(requestError);
      setError(
        isEdit ? "حدث خطأ أثناء تعديل الرحلة" : "حدث خطأ أثناء إضافة الرحلة",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="page page-narrow">
      <Toast message={error} onClose={() => setError("")} />
      <PageHeader
        title={isEdit ? "تعديل الرحلة" : "رحلة جديدة"}
        subtitle={
          isEdit
            ? "سيصل إشعار بالتعديل إلى الركاب الحاجزين."
            : "حدّد المسار والموعد والسعر، ويمكنك التعديل لاحقاً."
        }
      />

      {!isEdit && (
        <div className="mt-4 space-y-3">
          <EmailVerificationBanner />
          {user && !user.isVerifiedDriver && (
            <p className="alert alert-info">
              وثّق حسابك كسائق لتظهر شارة التوثيق على رحلاتك.{" "}
              <Link href="/driver-verification" className="link">
                توثيق الحساب
              </Link>
            </p>
          )}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <section className="card card-pad">
          <h2 className="section-title">المسار</h2>
          <div
            className="mt-3 grid grid-cols-2 gap-2"
            role="tablist"
            aria-label="طريقة تحديد المسار"
          >
            {[
              ["text", "edit", "كتابة"],
              ["map", "pin", "تحديد على الخريطة"],
            ].map(([value, icon, label]) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={mode === value}
                onClick={() => setMode(value)}
                className={`chip justify-center ${mode === value ? "chip-active" : ""}`}
              >
                <Icon name={icon} size={16} />
                {label}
              </button>
            ))}
          </div>
          <p className="help mb-3 mt-2">
            {mode === "text"
              ? "اكتب اسم المدينة أو الحي. يكفي الاسم لنشر الرحلة."
              : "اختر الانطلاق ثم الوجهة من الخريطة، وأضف محطات التوقف إن وُجدت."}
          </p>

          {mode === "map" && (
            <LocationPicker
              value={points}
              onChange={handlePointsChange}
              allowStops
            />
          )}

          <div
            className={`grid gap-3 sm:grid-cols-2 ${mode === "map" ? "mt-4" : ""}`}
          >
            <div>
              <label htmlFor="from" className="label">
                نقطة الانطلاق
              </label>
              <input
                id="from"
                name="from"
                value={form.from}
                onChange={handleChange}
                className="field"
                placeholder="مثال: حلب"
                required
              />
            </div>
            <div>
              <label htmlFor="to" className="label">
                الوجهة
              </label>
              <input
                id="to"
                name="to"
                value={form.to}
                onChange={handleChange}
                className="field"
                placeholder="مثال: دمشق"
                required
              />
            </div>
          </div>

          {mode === "text" && (
            <div className="mt-3">
              <label htmlFor="stopsText" className="label">
                محطات التوقف{" "}
                <span className="font-medium text-muted">(اختياري)</span>
              </label>
              <input
                id="stopsText"
                value={stopsText}
                onChange={(event) => setStopsText(event.target.value)}
                className="field"
                placeholder="مثال: حماة، حمص"
              />
              <p className="help">افصل بين المحطات بفاصلة. حتى 8 محطات.</p>
            </div>
          )}

          {mode === "map" &&
            legacyStops.length > 0 &&
            points.stops.length === 0 && (
              <p className="help">
                المحطات الحالية بدون مواقع على الخريطة: {legacyStops.join("، ")}
                . أضفها من الخريطة لتظهر على المسار.
              </p>
            )}
        </section>

        <section className="card card-pad">
          <h2 className="section-title">الموعد</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="date" className="label">
                وقت الانطلاق
              </label>
              <input
                id="date"
                type="datetime-local"
                name="date"
                min={minDate}
                value={form.date}
                onChange={handleChange}
                className="field"
                required
              />
            </div>
            <div>
              <label htmlFor="expectedArrival" className="label">
                الوصول المتوقع{" "}
                <span className="font-medium text-muted">(اختياري)</span>
              </label>
              <input
                id="expectedArrival"
                type="datetime-local"
                name="expectedArrival"
                min={form.date || minDate}
                value={form.expectedArrival}
                onChange={handleChange}
                className="field"
              />
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2">
            {[
              ["one-way", "ذهاب فقط"],
              ["round-trip", "ذهاب وإياب"],
            ].map(([value, label]) => (
              <label
                key={value}
                className={`chip justify-center ${form.tripType === value ? "chip-active" : ""}`}
              >
                <input
                  type="radio"
                  name="tripType"
                  value={value}
                  checked={form.tripType === value}
                  onChange={handleChange}
                  className="sr-only"
                />
                {label}
              </label>
            ))}
          </div>

          {form.tripType === "round-trip" && (
            <div className="mt-3">
              <label htmlFor="returnDate" className="label">
                وقت رحلة العودة
              </label>
              <input
                id="returnDate"
                type="datetime-local"
                name="returnDate"
                min={form.date || minDate}
                value={form.returnDate}
                onChange={handleChange}
                className="field"
                required
              />
            </div>
          )}

          {!isEdit && (
            <div className="mt-4">
              <label className="check font-bold">
                <input
                  type="checkbox"
                  name="recurrenceEnabled"
                  checked={form.recurrenceEnabled}
                  onChange={handleChange}
                />
                تكرار الرحلة أسبوعياً
              </label>
              {form.recurrenceEnabled && (
                <div className="panel mt-2 space-y-3">
                  <div className="flex flex-wrap gap-2">
                    {weekDays.map((day, index) => (
                      <button
                        type="button"
                        key={day}
                        onClick={() => toggleRecurrenceDay(index)}
                        aria-pressed={form.recurrenceDays.includes(index)}
                        className={`chip ${form.recurrenceDays.includes(index) ? "chip-active" : ""}`}
                      >
                        {day}
                      </button>
                    ))}
                  </div>
                  <div>
                    <label htmlFor="recurrenceEndDate" className="label">
                      تتكرر حتى تاريخ
                    </label>
                    <input
                      id="recurrenceEndDate"
                      type="date"
                      name="recurrenceEndDate"
                      value={form.recurrenceEndDate}
                      onChange={handleChange}
                      className="field"
                      required
                    />
                    <p className="help">
                      تُنشأ رحلة لكل يوم مختار، حتى 52 رحلة.
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        <section className="card card-pad">
          <h2 className="section-title">المقاعد والسعر</h2>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <div>
              <span className="label">عدد المقاعد</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => changeSeats(-1)}
                  disabled={form.seats <= 1}
                  className="icon-btn border border-line disabled:opacity-40"
                  aria-label="إنقاص عدد المقاعد"
                >
                  −
                </button>
                <span
                  className="w-10 text-center text-xl font-extrabold"
                  aria-live="polite"
                >
                  {form.seats}
                </span>
                <button
                  type="button"
                  onClick={() => changeSeats(1)}
                  disabled={form.seats >= 8}
                  className="icon-btn border border-line disabled:opacity-40"
                  aria-label="زيادة عدد المقاعد"
                >
                  +
                </button>
              </div>
            </div>
            <div>
              <label htmlFor="price" className="label">
                السعر للمقعد ({CURRENCY_LABEL})
              </label>
              <input
                id="price"
                type="number"
                name="price"
                inputMode="numeric"
                min="0"
                step="1"
                value={form.price}
                onChange={handleChange}
                className="field"
                required
              />
            </div>
            <div>
              <label htmlFor="luggageLimit" className="label">
                عدد الحقائب المسموح لكل راكب
              </label>
              <input
                id="luggageLimit"
                type="number"
                name="luggageLimit"
                inputMode="numeric"
                min="0"
                value={form.luggageLimit}
                onChange={handleChange}
                className="field"
              />
            </div>
          </div>

          <div className="alert alert-info mt-4 flex items-center gap-2">
            <Icon name="card" size={18} />
            <span className="flex-1">
              الدفع حالياً نقداً بين الراكب والسائق. الدفع الإلكتروني قيد
              التطوير.
            </span>
            <span className="badge badge-amber">قريباً</span>
          </div>
        </section>

        <section className="card card-pad">
          <h2 className="section-title">السيارة</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="carType" className="label">
                النوع
              </label>
              <input
                id="carType"
                name="carType"
                value={car.carType}
                onChange={handleChange}
                className="field"
                placeholder="سيدان"
                required
              />
            </div>
            <div>
              <label htmlFor="carModel" className="label">
                الموديل
              </label>
              <input
                id="carModel"
                name="carModel"
                value={car.carModel}
                onChange={handleChange}
                className="field"
                placeholder="Toyota Corolla 2022"
                required
              />
            </div>
            <div>
              <label htmlFor="carColor" className="label">
                اللون
              </label>
              <input
                id="carColor"
                name="carColor"
                value={car.carColor}
                onChange={handleChange}
                className="field"
                placeholder="أبيض"
                required
              />
            </div>
          </div>
        </section>

        <section className="card card-pad">
          <h2 className="section-title">قواعد الرحلة</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {ruleOptions.map(([name, label]) => (
              <button
                type="button"
                key={name}
                onClick={() => toggle(name)}
                aria-pressed={form[name]}
                className={`chip ${form[name] ? "chip-active" : ""}`}
              >
                {form[name] && <Icon name="check" size={15} />}
                {label}
              </button>
            ))}
            {canOfferWomenOnly && (
              <button
                type="button"
                onClick={() => toggle("womenOnly")}
                aria-pressed={form.womenOnly}
                className={`chip ${form.womenOnly ? "chip-active" : ""}`}
              >
                {form.womenOnly && <Icon name="check" size={15} />}
                رحلة نسائية فقط
              </button>
            )}
          </div>

          <fieldset className="mt-5">
            <legend className="label">قبول الحجوزات</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {[
                ["manual", "بموافقتي", "أراجع كل طلب قبل قبوله"],
                ["automatic", "تلقائي", "يُقبل الحجز فوراً ما دام هناك مقعد"],
              ].map(([value, title, text]) => (
                <label
                  key={value}
                  className={`rounded-xl border p-3 ${form.bookingMode === value ? "border-brand bg-brand-soft" : "border-line"}`}
                >
                  <input
                    type="radio"
                    name="bookingMode"
                    value={value}
                    checked={form.bookingMode === value}
                    onChange={handleChange}
                    className="sr-only"
                  />
                  <span className="block text-sm font-extrabold">{title}</span>
                  <span className="block text-xs text-muted">{text}</span>
                </label>
              ))}
            </div>
            <label className="check mt-2">
              <input
                type="checkbox"
                name="waitlistEnabled"
                checked={form.waitlistEnabled}
                onChange={handleChange}
              />
              السماح بقائمة انتظار عند امتلاء المقاعد
            </label>
          </fieldset>

          <div className="mt-4">
            <label htmlFor="notes" className="label">
              ملاحظات <span className="font-medium text-muted">(اختياري)</span>
            </label>
            <textarea
              id="notes"
              name="notes"
              value={form.notes}
              onChange={handleChange}
              rows={3}
              maxLength={1000}
              className="field"
              placeholder="مكان اللقاء، استراحات الطريق، أي تفاصيل تهم الركاب..."
            />
          </div>
        </section>

        <div className="action-bar">
          <button
            type="submit"
            disabled={saving}
            className="btn btn-primary btn-lg btn-block"
          >
            {saving ? "جاري الحفظ..." : isEdit ? "حفظ التعديلات" : "نشر الرحلة"}
          </button>
        </div>
      </form>
    </main>
  );
}
