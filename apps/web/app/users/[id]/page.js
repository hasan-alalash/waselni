"use client";

import { use, useState } from "react";
import Link from "next/link";
import ConfirmDialog from "@/app/components/ConfirmDialog";
import FavoriteButton from "@/app/components/FavoriteButton";
import TrustBadges, {
  RatingBreakdown,
  ReviewDetailsLine,
} from "@/app/components/TrustBadges";
import Icon from "@/app/components/Icon";
import PageSkeleton from "@/app/components/PageSkeleton";
import Toast from "@/app/components/Toast";
import { useUser } from "@/app/components/UserProvider";
import { Avatar, ErrorState, Rating, VerifiedBadge } from "@/app/components/ui";
import { formatDate } from "@waselni/shared/format";
import { useApi } from "@/app/lib/useApi";
import { REPORT_CATEGORIES } from "@waselni/shared/validation";

export default function PublicProfilePage({ params }) {
  const { id: userId } = use(params);
  const { user: viewer } = useUser();
  const { data, error } = useApi(`/api/users/${userId}`);
  const [toast, setToast] = useState({ message: "", type: "success" });
  const [reportReason, setReportReason] = useState("");
  const [reportCategory, setReportCategory] = useState("other");
  const [reportOpen, setReportOpen] = useState(false);
  const [blockOpen, setBlockOpen] = useState(false);
  const [working, setWorking] = useState(false);

  async function handleBlock() {
    setWorking(true);

    try {
      const response = await fetch(`/api/users/${userId}/block`, {
        method: "POST",
      });
      const result = await response.json();
      setToast({
        message: result.message,
        type: response.ok ? "success" : "error",
      });
    } catch (requestError) {
      console.error(requestError);
      setToast({ message: "تعذر الاتصال بالخادم", type: "error" });
    } finally {
      setWorking(false);
      setBlockOpen(false);
    }
  }

  async function handleReport(event) {
    event.preventDefault();
    setWorking(true);

    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reportedUserId: userId,
          reason: reportReason,
          category: reportCategory,
        }),
      });
      const result = await response.json();
      setToast({
        message: result.message,
        type: response.ok ? "success" : "error",
      });

      if (response.ok) {
        setReportReason("");
        setReportOpen(false);
      }
    } catch (requestError) {
      console.error(requestError);
      setToast({ message: "تعذر الاتصال بالخادم", type: "error" });
    } finally {
      setWorking(false);
    }
  }

  if (error) {
    return (
      <ErrorState
        message={error}
        action={{ href: "/rides", label: "العودة إلى الرحلات" }}
      />
    );
  }

  if (!data) {
    return <PageSkeleton variant="detail" />;
  }

  const {
    user,
    reviews,
    reviewsCount,
    tripsAsPassenger,
    reliability,
    passengerReliability,
    ratingBreakdown,
    following,
  } = data;
  const isSelf = viewer?._id === user._id;

  return (
    <main className="page page-medium">
      <Toast
        message={toast.message}
        type={toast.type}
        onClose={() => setToast({ message: "", type: "success" })}
      />
      <ConfirmDialog
        open={blockOpen}
        title={`حظر ${user.name}؟`}
        text="لن تظهر لك رحلاته بعد الحظر."
        confirmLabel="حظر"
        danger
        loading={working}
        onConfirm={handleBlock}
        onClose={() => setBlockOpen(false)}
      />

      <section className="card card-pad text-center">
        <div className="flex justify-center">
          <Avatar name={user.name} src={user.profileImage} size={96} />
        </div>
        <h1 className="mt-3 text-2xl font-extrabold">{user.name}</h1>
        <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
          {user.isVerifiedDriver && <VerifiedBadge />}
          {user.city && (
            <span className="badge">
              <Icon name="pin" size={13} />
              {user.city}
            </span>
          )}
        </div>

        <div className="mt-3 flex justify-center">
          <TrustBadges
            user={user}
            trips={(user.totalRides || 0) + (tripsAsPassenger || 0)}
            reliability={reliability}
            passengerReliability={passengerReliability}
          />
        </div>

        <div className="mt-5 grid grid-cols-3 gap-2">
          <div className="panel">
            <div className="flex justify-center">
              <Rating value={user.rating} />
            </div>
            <p className="mt-1 text-xs text-muted">{reviewsCount} تقييم</p>
          </div>
          <div className="panel">
            <p className="font-extrabold">{user.totalRides || 0}</p>
            <p className="mt-1 text-xs text-muted">رحلة كسائق</p>
          </div>
          <div className="panel">
            <p className="text-sm font-extrabold">
              {formatDate(user.createdAt)}
            </p>
            <p className="mt-1 text-xs text-muted">عضو منذ</p>
          </div>
        </div>

        {user.bio && (
          <p className="mt-5 whitespace-pre-line text-start text-slate-700">
            {user.bio}
          </p>
        )}

        {isSelf && (
          <div className="mt-5">
            <Link href="/profile" className="btn btn-primary">
              <Icon name="edit" size={17} />
              تعديل ملفي الشخصي
            </Link>
          </div>
        )}

        {viewer && !isSelf && (
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <FavoriteButton
              kind="driver"
              id={user._id}
              initial={following}
              variant="button"
            />
            <button
              type="button"
              onClick={() => setReportOpen((open) => !open)}
              aria-expanded={reportOpen}
              className="btn btn-sm btn-secondary"
            >
              <Icon name="alert" size={16} />
              إبلاغ
            </button>
            <button
              type="button"
              onClick={() => setBlockOpen(true)}
              className="btn btn-sm btn-danger-outline"
            >
              حظر
            </button>
          </div>
        )}

        {reportOpen && (
          <form onSubmit={handleReport} className="mt-4 space-y-3 text-start">
            <label htmlFor="reportCategory" className="label">
              نوع المشكلة
            </label>
            <select
              id="reportCategory"
              value={reportCategory}
              onChange={(event) => setReportCategory(event.target.value)}
              className="field"
            >
              {Object.entries(REPORT_CATEGORIES).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            {reportCategory === "safety" && (
              <p className="alert alert-warning">
                إن كنت في خطر الآن فاتصل بالطوارئ 112 أولاً.
              </p>
            )}
            <label htmlFor="reportReason" className="label">
              سبب البلاغ
            </label>
            <textarea
              id="reportReason"
              value={reportReason}
              onChange={(event) => setReportReason(event.target.value)}
              placeholder="اشرح ما حدث باختصار"
              className="field"
              rows={3}
              maxLength={1000}
              required
            />
            <button disabled={working} className="btn btn-primary">
              {working ? "جاري الإرسال..." : "إرسال البلاغ"}
            </button>
          </form>
        )}
      </section>

      <section className="mt-4">
        <h2 className="section-title">التقييمات ({reviewsCount})</h2>

        {ratingBreakdown?.length > 0 && (
          <div className="card card-pad mt-3">
            <RatingBreakdown items={ratingBreakdown} />
          </div>
        )}

        {reviews.length === 0 ? (
          <p className="card card-pad mt-3 text-center text-muted">
            لا توجد تقييمات حتى الآن.
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {reviews.map((review) => (
              <li key={review._id} className="card p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-bold">
                      {review.reviewer?.name || "مستخدم"}
                    </p>
                    {review.ride && (
                      <p className="truncate text-sm text-muted">
                        {review.ride.from} ← {review.ride.to}
                      </p>
                    )}
                  </div>
                  <span
                    className="flex shrink-0 text-amber-400"
                    aria-label={`${review.rating} من 5`}
                  >
                    {[1, 2, 3, 4, 5].map((value) => (
                      <Icon
                        key={value}
                        name="star"
                        size={15}
                        filled={value <= review.rating}
                        className={
                          value <= review.rating ? "" : "text-slate-300"
                        }
                      />
                    ))}
                  </span>
                </div>
                {review.comment && (
                  <p className="mt-2 text-slate-700">{review.comment}</p>
                )}
                <ReviewDetailsLine details={review.details} />
                <p className="mt-2 text-xs text-muted">
                  {formatDate(review.createdAt)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
