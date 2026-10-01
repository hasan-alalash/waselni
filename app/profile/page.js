"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Toast from "@/app/components/Toast";
import { useUser } from "@/app/components/UserProvider";
import PageSkeleton from "@/app/components/PageSkeleton";

export default function ProfilePage() {
  const { user, loading, setUser } = useUser();

  const [form, setForm] = useState({
    name: "",
    phone: "",
    city: "",
    bio: "",
    profileImage: "",
  });

  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [privacy, setPrivacy] = useState({
    showEmail: true,
    showPhone: false,
  });

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    if (!user) {
      return;
    }

    // Sync the controlled form with the shared user cache.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setForm({
      name: user.name || "",
      phone: user.phone || "",
      city: user.city || "",
      bio: user.bio || "",
      profileImage: user.profileImage || "",
    });
    setPrivacy({
      showEmail: user.privacy?.showEmail !== false,
      showPhone: user.privacy?.showPhone === true,
    });
  }, [user]);

  function handleChange(e) {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });
  }

  async function handleSubmit(e) {
    e.preventDefault();

    setError("");
    setSuccess("");
    setSaving(true);

    try {
      const response = await fetch("/api/profile", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ ...form, privacy }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.message);
        return;
      }

      setUser(data.user);

      setForm({
        name: data.user.name || "",
        phone: data.user.phone || "",
        city: data.user.city || "",
        bio: data.user.bio || "",
        profileImage: data.user.profileImage || "",
      });

      setSuccess("تم تحديث الملف الشخصي بنجاح");
    } catch (error) {
      console.error(error);
      setError("حدث خطأ أثناء تحديث الملف الشخصي");
    } finally {
      setSaving(false);
    }
  }

  async function handleImageUpload(event) {
    const file = event.target.files?.[0];

    if (!file) {
      return;
    }

    const imageData = new FormData();
    imageData.append("file", file);
    setUploading(true);
    setError("");

    try {
      const response = await fetch("/api/profile/image", {
        method: "POST",
        body: imageData,
      });
      const data = await response.json();

      if (!response.ok) {
        setError(data.message);
        return;
      }

      setForm((currentForm) => ({
        ...currentForm,
        profileImage: data.profileImage,
      }));
      setSuccess("تم رفع الصورة. اضغط حفظ التعديلات لتثبيتها في الملف الشخصي.");
    } catch (error) {
      console.error(error);
      setError("تعذر رفع الصورة");
    } finally {
      setUploading(false);
    }
  }

  if (loading) {
    return <PageSkeleton variant="detail" />;
  }

  if (error && !user) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p className="text-red-600">{error}</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gray-50 px-6 py-12">
      <Toast
        message={error || success}
        type={error ? "error" : "success"}
        onClose={() => {
          setError("");
          setSuccess("");
        }}
      />
      <div className="mx-auto max-w-4xl">
        <h1 className="text-3xl font-bold">الملف الشخصي</h1>

        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {/* معلومات المستخدم */}
          <div className="rounded-2xl bg-white p-6 shadow">
            <div className="flex flex-col items-center text-center">
              {user.profileImage ? (
                <img
                  src={user.profileImage}
                  alt={user.name}
                  className="h-32 w-32 rounded-full object-cover"
                />
              ) : (
                <div className="flex h-32 w-32 items-center justify-center rounded-full bg-gray-200 text-4xl font-bold text-gray-500">
                  {user.name?.charAt(0)}
                </div>
              )}

              <h2 className="mt-4 text-xl font-bold">{user.name}</h2>

              <p className="mt-1 text-sm text-gray-500">{user.email}</p>

              <div className="mt-5 w-full space-y-3 border-t pt-5">
                <div>
                  <p className="text-sm text-gray-500">التقييم</p>

                  <p className="font-bold">⭐ {user.rating || 0}</p>
                </div>

                <div>
                  <p className="text-sm text-gray-500">عدد الرحلات</p>

                  <p className="font-bold">{user.totalRides || 0}</p>
                </div>

                <div>
                  <p className="text-sm text-gray-500">المدينة</p>

                  <p className="font-bold">{user.city || "غير محددة"}</p>
                </div>
              </div>
            </div>
          </div>

          {/* تعديل البيانات */}
          <div className="rounded-2xl bg-white p-6 shadow md:col-span-2">
            <h2 className="text-xl font-bold">تعديل المعلومات</h2>

            <form onSubmit={handleSubmit} className="mt-6 space-y-5">
              {/* الاسم */}
              <div>
                <label className="mb-2 block font-medium">الاسم</label>

                <input
                  type="text"
                  name="name"
                  value={form.name}
                  onChange={handleChange}
                  className="w-full rounded-lg border px-4 py-3 outline-none focus:ring-2"
                />
              </div>

              {/* البريد */}
              <div>
                <label className="mb-2 block font-medium">
                  البريد الإلكتروني
                </label>

                <input
                  type="email"
                  value={user.email}
                  disabled
                  className="w-full rounded-lg border bg-gray-100 px-4 py-3 text-gray-500"
                />
              </div>

              {/* الهاتف */}
              <div>
                <label className="mb-2 block font-medium">رقم الهاتف</label>

                <input
                  type="text"
                  name="phone"
                  value={form.phone}
                  onChange={handleChange}
                  className="w-full rounded-lg border px-4 py-3 outline-none focus:ring-2"
                />
              </div>

              {/* المدينة */}
              <div>
                <label className="mb-2 block font-medium">المدينة</label>

                <input
                  type="text"
                  name="city"
                  value={form.city}
                  onChange={handleChange}
                  className="w-full rounded-lg border px-4 py-3 outline-none focus:ring-2"
                />
              </div>

              {/* صورة الملف الشخصي */}
              <div>
                <label className="mb-2 block font-medium">
                  صورة الملف الشخصي
                </label>

                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={handleImageUpload}
                  className="w-full rounded-lg border px-4 py-3 outline-none focus:ring-2"
                />
                <p className="mt-1 text-sm text-gray-500">
                  {uploading ? "جاري رفع الصورة..." : "الحد الأقصى 5MB"}
                </p>
              </div>

              <div className="space-y-3 rounded-xl border bg-gray-50 p-4">
                <h3 className="font-bold">إعدادات الخصوصية</h3>
                <label className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={privacy.showEmail}
                    onChange={(event) =>
                      setPrivacy({
                        ...privacy,
                        showEmail: event.target.checked,
                      })
                    }
                  />
                  إظهار البريد الإلكتروني بعد قبول الحجز
                </label>
                <label className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={privacy.showPhone}
                    onChange={(event) =>
                      setPrivacy({
                        ...privacy,
                        showPhone: event.target.checked,
                      })
                    }
                  />
                  إظهار رقم الهاتف بعد قبول الحجز
                </label>
              </div>

              {/* النبذة */}
              <div>
                <label className="mb-2 block font-medium">نبذة عنك</label>

                <textarea
                  name="bio"
                  value={form.bio}
                  onChange={handleChange}
                  maxLength={500}
                  rows={5}
                  placeholder="اكتب نبذة قصيرة عن نفسك..."
                  className="w-full rounded-lg border px-4 py-3 outline-none focus:ring-2"
                />

                <p className="mt-1 text-sm text-gray-500">
                  {form.bio.length}/500
                </p>
              </div>

              {/* الرسائل */}
              {/* زر الحفظ */}
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-black px-6 py-3 font-medium text-white disabled:opacity-50"
              >
                {saving ? "جاري الحفظ..." : "حفظ التعديلات"}
              </button>

              <Link
                href="/change-password"
                className="block text-sm font-bold text-blue-600 hover:underline"
              >
                تغيير كلمة المرور
              </Link>
            </form>
          </div>
        </div>
      </div>
    </main>
  );
}
