"use client";

import { useState } from "react";
import Link from "next/link";
import Icon from "@/app/components/Icon";
import PageSkeleton from "@/app/components/PageSkeleton";
import Toast from "@/app/components/Toast";
import { useUser } from "@/app/components/UserProvider";
import { ErrorState, PageHeader } from "@/app/components/ui";
import { formatDate } from "@waselni/shared/format";
import { compressImageFile } from "@/app/lib/compressImage";

export default function DriverVerificationPage() {
  const { user, loading } = useUser();

  if (loading) {
    return <PageSkeleton variant="detail" />;
  }

  if (!user) {
    return (
      <ErrorState
        message="يجب تسجيل الدخول لتوثيق الحساب"
        action={{ href: "/login", label: "تسجيل الدخول" }}
      />
    );
  }

  const verification = user.driverVerification || { status: "none" };

  return (
    <main className="page page-narrow">
      <PageHeader
        eyebrow="ثقة أكبر، حجوزات أكثر"
        title="توثيق السائق"
        subtitle="يراجع فريق وصلني رخصة القيادة وبيانات السيارة، ثم تظهر شارة «سائق موثّق» على رحلاتك وملفك."
      />

      {verification.status === "approved" && (
        <div className="card card-pad mt-5 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
            <Icon name="shield" size={28} />
          </span>
          <p className="mt-3 text-lg font-extrabold">حسابك موثّق</p>
          <p className="mt-1 text-sm text-muted">
            تم التوثيق في {formatDate(verification.reviewedAt)}.
          </p>
          <VehicleSummary vehicle={user.vehicle} />
          <Link href="/rides/create" className="btn btn-primary mt-5">
            نشر رحلة
          </Link>
        </div>
      )}

      {verification.status === "pending" && (
        <div className="card card-pad mt-5 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-50 text-amber-600">
            <Icon name="clock" size={28} />
          </span>
          <p className="mt-3 text-lg font-extrabold">طلبك قيد المراجعة</p>
          <p className="mt-1 text-sm text-muted">
            أُرسل في {formatDate(verification.submittedAt)}. سيصلك إشعار عند
            انتهاء المراجعة، ويمكنك نشر الرحلات في هذه الأثناء.
          </p>
          <VehicleSummary vehicle={user.vehicle} />
        </div>
      )}

      {["none", "rejected"].includes(verification.status) && (
        <VerificationForm user={user} rejectedNote={verification} />
      )}
    </main>
  );
}

function VehicleSummary({ vehicle }) {
  if (!vehicle?.model) {
    return null;
  }

  return (
    <p className="panel mt-4 flex items-center justify-center gap-2 text-sm">
      <Icon name="car" size={18} className="text-slate-400" />
      {vehicle.type} {vehicle.model} · {vehicle.color}
      {vehicle.plate && (
        <span className="badge" dir="ltr">
          {vehicle.plate}
        </span>
      )}
    </p>
  );
}

function VerificationForm({ user, rejectedNote }) {
  const { refreshUser } = useUser();
  const [form, setForm] = useState({
    licenseNumber: "",
    carType: user.vehicle?.type || "",
    carModel: user.vehicle?.model || "",
    carColor: user.vehicle?.color || "",
    plateNumber: user.vehicle?.plate || "",
  });
  const [file, setFile] = useState(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  function handleChange(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (!file) {
      setError("أرفق صورة رخصة القيادة");
      return;
    }

    const body = new FormData();
    Object.entries(form).forEach(([key, value]) => body.append(key, value));
    setSaving(true);

    try {
      body.append("licenseImage", await compressImageFile(file));
      const response = await fetch("/api/driver-verification", {
        method: "POST",
        body,
      });
      const data = await response.json();

      if (!response.ok) {
        setError(data.message);
        return;
      }

      await refreshUser();
    } catch (requestError) {
      console.error(requestError);
      setError("تعذر الاتصال بالخادم");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Toast message={error} onClose={() => setError("")} />

      {rejectedNote.status === "rejected" && (
        <p className="alert alert-error mt-5">
          <strong>لم يُقبل طلبك السابق.</strong>{" "}
          {rejectedNote.note || "راجع البيانات والصورة ثم أعد الإرسال."}
        </p>
      )}

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <section className="card card-pad space-y-4">
          <h2 className="section-title">رخصة القيادة</h2>
          <div>
            <label htmlFor="licenseNumber" className="label">
              رقم الرخصة
            </label>
            <input
              id="licenseNumber"
              name="licenseNumber"
              dir="ltr"
              value={form.licenseNumber}
              onChange={handleChange}
              maxLength={40}
              className="field text-start"
              required
            />
          </div>

          <div>
            <span className="label">صورة الرخصة</span>
            <label className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed border-line p-5 text-center hover:border-brand">
              <Icon name="camera" size={26} className="text-brand" />
              <span className="text-sm font-bold">
                {file ? file.name : "التقط صورة أو اختر ملفاً"}
              </span>
              <span className="text-xs text-muted">
                JPG أو PNG أو WEBP، حتى 5MB
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(event) => setFile(event.target.files?.[0] || null)}
                className="sr-only"
              />
            </label>
            <p className="help flex items-start gap-1.5">
              <Icon name="lock" size={14} className="mt-0.5" />
              الصورة تُحفظ في مكان خاص ولا يراها إلا فريق المراجعة.
            </p>
          </div>
        </section>

        <section className="card card-pad space-y-4">
          <h2 className="section-title">السيارة</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="carType" className="label">
                النوع
              </label>
              <input
                id="carType"
                name="carType"
                value={form.carType}
                onChange={handleChange}
                placeholder="سيدان"
                className="field"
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
                value={form.carModel}
                onChange={handleChange}
                placeholder="Toyota Corolla 2022"
                className="field"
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
                value={form.carColor}
                onChange={handleChange}
                placeholder="أبيض"
                className="field"
                required
              />
            </div>
            <div>
              <label htmlFor="plateNumber" className="label">
                رقم اللوحة
              </label>
              <input
                id="plateNumber"
                name="plateNumber"
                dir="ltr"
                value={form.plateNumber}
                onChange={handleChange}
                maxLength={20}
                className="field text-start"
                required
              />
            </div>
          </div>
          <p className="help">
            تُحفظ بيانات السيارة في حسابك وتُعبَّأ تلقائياً عند نشر رحلة.
          </p>
        </section>

        <div className="action-bar">
          <button
            type="submit"
            disabled={saving}
            className="btn btn-primary btn-lg btn-block"
          >
            {saving ? "جاري الإرسال..." : "إرسال طلب التوثيق"}
          </button>
        </div>
      </form>
    </>
  );
}
