"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import ThemeToggle from "@/app/components/ThemeToggle";
import { useRouter, useSearchParams } from "next/navigation";
import EmailVerificationBanner from "@/app/components/EmailVerificationBanner";
import Icon from "@/app/components/Icon";
import PageSkeleton from "@/app/components/PageSkeleton";
import Toast from "@/app/components/Toast";
import { useUser } from "@/app/components/UserProvider";
import { Avatar, ErrorState, Rating, VerifiedBadge } from "@/app/components/ui";

const genderLabels = { male: "ذكر", female: "أنثى" };

export default function ProfilePage() {
  return (
    <Suspense fallback={<PageSkeleton variant="detail" />}>
      <ProfileContent />
    </Suspense>
  );
}

function ProfileContent() {
  const { user, loading } = useUser();

  if (loading) {
    return <PageSkeleton variant="detail" />;
  }

  if (!user) {
    return (
      <ErrorState
        message="يجب تسجيل الدخول لعرض الملف الشخصي"
        action={{ href: "/login", label: "تسجيل الدخول" }}
      />
    );
  }

  // key يعيد تهيئة النموذج إذا تبدّل الحساب.
  return <ProfileForm key={user._id} />;
}

function ProfileForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, setUser, refreshUser } = useUser();
  const [form, setForm] = useState({
    name: user.name || "",
    phone: user.phone || "",
    city: user.city || "",
    bio: user.bio || "",
    gender: user.gender || "",
  });
  const [privacy, setPrivacy] = useState({
    showEmail: user.privacy?.showEmail !== false,
    showPhone: user.privacy?.showPhone === true,
  });
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [toast, setToast] = useState(() => ({
    message: searchParams.get("passwordChanged") ? "تم تغيير كلمة المرور" : "",
    type: "success",
  }));

  function handleChange(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);

    try {
      const response = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          profileImage: user.profileImage,
          privacy,
        }),
      });
      const data = await response.json();

      if (!response.ok) {
        setToast({ message: data.message, type: "error" });
        return;
      }

      setUser(data.user);
      setToast({ message: "تم تحديث الملف الشخصي", type: "success" });
    } catch (error) {
      console.error(error);
      setToast({ message: "حدث خطأ أثناء تحديث الملف الشخصي", type: "error" });
    } finally {
      setSaving(false);
    }
  }

  async function handleImageUpload(event) {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (!file) {
      return;
    }

    const imageData = new FormData();
    imageData.append("file", file);
    setUploading(true);

    try {
      const response = await fetch("/api/profile/image", {
        method: "POST",
        body: imageData,
      });
      const data = await response.json();

      if (!response.ok) {
        setToast({ message: data.message, type: "error" });
        return;
      }

      await refreshUser();
      setToast({ message: "تم تحديث الصورة", type: "success" });
    } catch (error) {
      console.error(error);
      setToast({ message: "تعذر رفع الصورة", type: "error" });
    } finally {
      setUploading(false);
    }
  }

  async function handleLogout() {
    try {
      await fetch("/api/logout", { method: "POST" });
      setUser(null);
      window.dispatchEvent(new Event("waselni-auth-changed"));
      router.push("/");
    } catch (error) {
      console.error(error);
    }
  }

  const verificationStatus = user.driverVerification?.status || "none";

  return (
    <main className="page page-medium">
      <Toast
        message={toast.message}
        type={toast.type}
        onClose={() => setToast({ message: "", type: "success" })}
      />

      <section className="card card-pad">
        <div className="flex items-center gap-4">
          <div className="relative">
            <Avatar name={user.name} src={user.profileImage} size={76} />
            <label
              className="absolute -bottom-1 -left-1 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border-2 border-white bg-brand text-white"
              title="تغيير الصورة"
            >
              <Icon name="camera" size={17} />
              <span className="sr-only">تغيير الصورة الشخصية</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={handleImageUpload}
                disabled={uploading}
                className="sr-only"
              />
            </label>
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-xl font-extrabold">{user.name}</h1>
            <p className="truncate text-sm text-muted" dir="ltr">
              {user.email}
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <Rating value={user.rating} />
              <span className="text-sm text-muted">
                {user.totalRides || 0} رحلة
              </span>
              {user.isVerifiedDriver && <VerifiedBadge compact />}
              {user.emailVerified && (
                <span className="badge badge-green">
                  <Icon name="check" size={12} />
                  البريد مؤكد
                </span>
              )}
            </div>
          </div>
        </div>
        {uploading && <p className="help">جاري رفع الصورة...</p>}
      </section>

      <div className="mt-3">
        <EmailVerificationBanner />
      </div>

      <form onSubmit={handleSubmit} className="card card-pad mt-3 space-y-4">
        <h2 className="section-title">المعلومات الشخصية</h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="name" className="label">
              الاسم
            </label>
            <input
              id="name"
              type="text"
              name="name"
              autoComplete="name"
              value={form.name}
              onChange={handleChange}
              className="field"
              required
            />
          </div>
          <div>
            <label htmlFor="phone" className="label">
              رقم الهاتف
            </label>
            <input
              id="phone"
              type="tel"
              name="phone"
              inputMode="tel"
              autoComplete="tel"
              dir="ltr"
              value={form.phone}
              onChange={handleChange}
              className="field text-start"
            />
          </div>
          <div>
            <label htmlFor="city" className="label">
              المدينة
            </label>
            <input
              id="city"
              type="text"
              name="city"
              value={form.city}
              onChange={handleChange}
              className="field"
            />
          </div>
          <div>
            <label htmlFor="gender" className="label">
              الجنس
            </label>
            {user.gender ? (
              <input
                id="gender"
                value={genderLabels[user.gender]}
                disabled
                className="field"
              />
            ) : (
              <>
                <select
                  id="gender"
                  name="gender"
                  value={form.gender}
                  onChange={handleChange}
                  className="field"
                >
                  <option value="">غير محدد</option>
                  <option value="male">ذكر</option>
                  <option value="female">أنثى</option>
                </select>
                <p className="help">
                  مطلوب للرحلات النسائية، ولا يمكن تغييره بعد الحفظ.
                </p>
              </>
            )}
          </div>
        </div>

        <div>
          <label htmlFor="bio" className="label">
            نبذة عنك
          </label>
          <textarea
            id="bio"
            name="bio"
            value={form.bio}
            onChange={handleChange}
            maxLength={500}
            rows={3}
            placeholder="عرّف الركاب والسائقين بنفسك في سطرين..."
            className="field"
          />
          <p className="help">{form.bio.length}/500</p>
        </div>

        <fieldset>
          <legend className="label">الخصوصية</legend>
          <label className="check">
            <input
              type="checkbox"
              checked={privacy.showEmail}
              onChange={(event) =>
                setPrivacy({ ...privacy, showEmail: event.target.checked })
              }
            />
            إظهار بريدي للطرف الآخر بعد قبول الحجز
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={privacy.showPhone}
              onChange={(event) =>
                setPrivacy({ ...privacy, showPhone: event.target.checked })
              }
            />
            إظهار رقم هاتفي للطرف الآخر بعد قبول الحجز
          </label>
        </fieldset>

        <button
          type="submit"
          disabled={saving}
          className="btn btn-primary btn-block sm:w-auto"
        >
          {saving ? "جاري الحفظ..." : "حفظ التعديلات"}
        </button>
      </form>

      <section className="card card-pad mt-3">
        <h2 className="section-title">المظهر</h2>
        <p className="help mb-3 mt-1">«تلقائي» يتبع إعداد هاتفك أو حاسوبك.</p>
        <ThemeToggle />
      </section>

      <nav
        className="card mt-3 divide-y divide-line"
        aria-label="إعدادات الحساب"
      >
        <SettingsLink
          href="/driver-verification"
          icon="shield"
          label="توثيق السائق"
          hint={
            {
              approved: "موثّق",
              pending: "قيد المراجعة",
              rejected: "مرفوض، أعد الإرسال",
              none: "غير موثّق",
            }[verificationStatus]
          }
        />
        <SettingsLink
          href={`/users/${user._id}`}
          icon="user"
          label="ملفي كما يراه الآخرون"
        />
        <SettingsLink
          href="/change-password"
          icon="lock"
          label="تغيير كلمة المرور"
        />
        <SettingsLink
          href="/forgot-password"
          icon="mail"
          label="نسيت كلمة المرور"
          hint="رمز على بريدك"
        />
        <button
          type="button"
          onClick={handleLogout}
          className="flex min-h-14 w-full items-center gap-3 px-4 text-start font-bold text-red-600"
        >
          <Icon name="logout" size={20} />
          تسجيل الخروج
        </button>
      </nav>
    </main>
  );
}

function SettingsLink({ href, icon, label, hint }) {
  return (
    <Link href={href} className="flex min-h-14 items-center gap-3 px-4">
      <Icon name={icon} size={20} className="text-slate-400" />
      <span className="flex-1 font-bold">{label}</span>
      {hint && <span className="text-sm text-muted">{hint}</span>}
      <Icon name="arrowForward" size={17} className="flip-ltr text-slate-400" />
    </Link>
  );
}
