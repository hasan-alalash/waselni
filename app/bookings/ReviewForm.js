"use client";

import { useEffect, useState } from "react";
import Icon from "@/app/components/Icon";

const ratingLabels = ["", "سيئ", "مقبول", "جيد", "جيد جداً", "ممتاز"];

export default function ReviewForm({
  rideId,
  reviewedUserId,
  title = "تقييم السائق",
  placeholder = "اكتب تجربتك مع السائق...",
}) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [checking, setChecking] = useState(true);
  const [hasReviewed, setHasReviewed] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function checkReview() {
      try {
        const response = await fetch(
          `/api/reviews?rideId=${rideId}&reviewedUserId=${reviewedUserId}`,
        );
        const data = await response.json();

        if (cancelled) return;

        if (response.ok) {
          setHasReviewed(data.hasReviewed);
        } else {
          setError(data.message);
        }
      } catch (requestError) {
        console.error(requestError);
        if (!cancelled) setError("حدث خطأ أثناء التحقق من التقييم");
      } finally {
        if (!cancelled) setChecking(false);
      }
    }

    checkReview();

    return () => {
      cancelled = true;
    };
  }, [rideId, reviewedUserId]);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSaving(true);

    try {
      const response = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rideId, reviewedUserId, rating, comment }),
      });
      const data = await response.json();

      if (!response.ok) {
        setError(data.message);
        return;
      }

      setHasReviewed(true);
    } catch (requestError) {
      console.error(requestError);
      setError("حدث خطأ أثناء إرسال التقييم");
    } finally {
      setSaving(false);
    }
  }

  if (checking) {
    return null;
  }

  if (hasReviewed) {
    return (
      <p className="alert alert-success mt-4 flex items-center gap-2">
        <Icon name="check" size={17} />
        شكراً، تم إرسال تقييمك لهذه الرحلة.
      </p>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="panel mt-4 space-y-3">
      <p className="font-extrabold">{title}</p>

      <div
        className="flex items-center gap-1"
        role="radiogroup"
        aria-label="التقييم"
      >
        {[1, 2, 3, 4, 5].map((value) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={rating === value}
            aria-label={`${value} من 5`}
            onClick={() => setRating(value)}
            className="flex h-11 w-10 items-center justify-center"
          >
            <Icon
              name="star"
              size={30}
              filled={value <= rating}
              className={value <= rating ? "text-amber-400" : "text-slate-300"}
            />
          </button>
        ))}
        <span className="ms-2 text-sm font-bold text-muted">
          {ratingLabels[rating]}
        </span>
      </div>

      <textarea
        value={comment}
        onChange={(event) => setComment(event.target.value)}
        rows={3}
        maxLength={500}
        placeholder={placeholder}
        aria-label="تعليق على التقييم"
        className="field"
      />

      {error && <p className="alert alert-error">{error}</p>}

      <button type="submit" disabled={saving} className="btn btn-primary">
        {saving ? "جاري الإرسال..." : "إرسال التقييم"}
      </button>
    </form>
  );
}
