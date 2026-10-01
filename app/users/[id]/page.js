"use client";

import { useEffect, useState } from "react";
import Toast from "@/app/components/Toast";
import PageSkeleton from "@/app/components/PageSkeleton";

export default function PublicProfilePage({ params }) {
  const [userId, setUserId] = useState(null);

  const [user, setUser] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [reviewsCount, setReviewsCount] = useState(0);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [reportReason, setReportReason] = useState("");
  const [reportOpen, setReportOpen] = useState(false);

  useEffect(() => {
    async function getParams() {
      const resolvedParams = await params;

      setUserId(resolvedParams.id);
    }

    getParams();
  }, [params]);

  useEffect(() => {
    if (!userId) {
      return;
    }

    async function getProfile() {
      try {
        const response = await fetch(`/api/users/${userId}`);

        const data = await response.json();

        if (!response.ok) {
          setError(data.message);
          return;
        }

        setUser(data.user);
        setReviews(data.reviews);
        setReviewsCount(data.reviewsCount);
      } catch (error) {
        console.error(error);

        setError("حدث خطأ أثناء جلب الملف الشخصي");
      } finally {
        setLoading(false);
      }
    }

    getProfile();
  }, [userId]);

  async function handleBlock() {
    const response = await fetch(`/api/users/${userId}/block`, {
      method: "POST",
    });
    const data = await response.json();
    setToast(data.message);
  }

  async function handleReport(event) {
    event.preventDefault();
    const response = await fetch("/api/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reportedUserId: userId, reason: reportReason }),
    });
    const data = await response.json();
    setToast(data.message);

    if (response.ok) {
      setReportReason("");
      setReportOpen(false);
    }
  }

  if (loading) {
    return <PageSkeleton variant="detail" />;
  }

  if (error) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p className="text-red-600">{error}</p>
      </main>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <main className="min-h-screen bg-gray-50 px-6 py-12">
      <Toast message={toast} onClose={() => setToast("")} type="success" />
      <div className="mx-auto max-w-4xl">
        {/* معلومات المستخدم */}
        <div className="rounded-2xl bg-white p-8 shadow">
          <div className="flex flex-col items-center text-center">
            {/* الصورة أو أول حرف من الاسم */}
            {user.profileImage ? (
              <img
                src={user.profileImage}
                alt={user.name}
                className="h-28 w-28 rounded-full object-cover"
              />
            ) : (
              <div className="flex h-28 w-28 items-center justify-center rounded-full bg-gray-200 text-4xl font-bold text-gray-500">
                {user.name?.charAt(0)}
              </div>
            )}

            {/* الاسم */}
            <h1 className="mt-4 text-3xl font-bold">{user.name}</h1>

            {/* المدينة */}
            {user.city && <p className="mt-2 text-gray-500">📍 {user.city}</p>}

            {/* الإحصائيات */}
            <div className="mt-6 flex flex-wrap justify-center gap-4">
              {/* التقييم */}
              <div className="rounded-xl bg-gray-50 px-6 py-4">
                <p className="text-sm text-gray-500">التقييم</p>

                <p className="mt-1 text-lg font-bold">⭐ {user.rating || 0}</p>

                <p className="mt-1 text-xs text-gray-400">
                  {reviewsCount} تقييم
                </p>
              </div>

              {/* الرحلات المكتملة */}
              <div className="rounded-xl bg-gray-50 px-6 py-4">
                <p className="text-sm text-gray-500">الرحلات المكتملة</p>

                <p className="mt-1 text-lg font-bold">{user.totalRides || 0}</p>
              </div>

              {/* عضو منذ */}
              <div className="rounded-xl bg-gray-50 px-6 py-4">
                <p className="text-sm text-gray-500">عضو منذ</p>

                <p className="mt-1 font-bold">
                  {new Date(user.createdAt).toLocaleDateString("ar")}
                </p>
              </div>

              <div className="mt-6 flex flex-wrap justify-center gap-3 border-t pt-6">
                <button
                  type="button"
                  onClick={handleBlock}
                  className="rounded-lg border border-red-200 px-4 py-2 text-red-700 hover:bg-red-50"
                >
                  حظر المستخدم
                </button>
                <button
                  type="button"
                  onClick={() => setReportOpen((open) => !open)}
                  className="rounded-lg border px-4 py-2 hover:bg-gray-50"
                >
                  الإبلاغ عن المستخدم
                </button>
              </div>

              {reportOpen && (
                <form
                  onSubmit={handleReport}
                  className="mx-auto mt-4 max-w-lg space-y-3"
                >
                  <textarea
                    value={reportReason}
                    onChange={(event) => setReportReason(event.target.value)}
                    placeholder="اكتب سبب البلاغ"
                    className="w-full rounded-lg border p-3"
                    rows={3}
                    required
                  />
                  <button className="rounded-lg bg-black px-4 py-2 text-white">
                    إرسال البلاغ
                  </button>
                </form>
              )}
            </div>
          </div>

          {/* النبذة */}
          {user.bio && (
            <div className="mt-8 border-t pt-6">
              <h2 className="text-xl font-bold">نبذة عني</h2>

              <p className="mt-3 leading-7 text-gray-600">{user.bio}</p>
            </div>
          )}
        </div>

        {/* التقييمات */}
        <div className="mt-6 rounded-2xl bg-white p-8 shadow">
          <h2 className="text-2xl font-bold">التقييمات</h2>

          {reviews.length === 0 ? (
            <p className="mt-6 text-gray-500">لا توجد تقييمات حتى الآن.</p>
          ) : (
            <div className="mt-6 space-y-4">
              {reviews.map((review) => (
                <div key={review._id} className="rounded-xl border p-5">
                  <div className="flex items-center justify-between">
                    <div>
                      {/* اسم صاحب التقييم */}
                      <p className="font-bold">
                        {review.reviewer?.name || "مستخدم"}
                      </p>

                      {/* الرحلة */}
                      {review.ride && (
                        <p className="text-sm text-gray-500">
                          {review.ride.from} → {review.ride.to}
                        </p>
                      )}
                    </div>

                    {/* النجوم */}
                    <p>{"⭐".repeat(review.rating)}</p>
                  </div>

                  {/* التعليق */}
                  {review.comment && (
                    <p className="mt-4 text-gray-600">{review.comment}</p>
                  )}

                  {/* تاريخ التقييم */}
                  <p className="mt-3 text-xs text-gray-400">
                    {new Date(review.createdAt).toLocaleDateString("ar")}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
