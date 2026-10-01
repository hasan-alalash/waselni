
"use client";

import { useEffect, useState } from "react";

export default function ReviewForm({
  rideId,
  reviewedUserId,
  title = "تقييم السائق",
  placeholder = "اكتب تجربتك مع السائق...",
}) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [saving, setSaving] = useState(false);
  const [checking, setChecking] = useState(true);
  const [hasReviewed, setHasReviewed] = useState(false);

  useEffect(() => {
    async function checkReview() {
      try {
        const response = await fetch(
          `/api/reviews?rideId=${rideId}&reviewedUserId=${reviewedUserId}`
        );

        const data = await response.json();

        if (response.ok) {
          setHasReviewed(data.hasReviewed);
        } else {
          setError(data.message);
        }
      } catch (error) {
        console.error(error);
        setError("حدث خطأ أثناء التحقق من التقييم");
      } finally {
        setChecking(false);
      }
    }

    checkReview();
  }, [rideId, reviewedUserId]);

  async function handleSubmit(e) {
    e.preventDefault();

    setError("");
    setSuccess("");
    setSaving(true);

    try {
      const response = await fetch("/api/reviews", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          rideId,
          reviewedUserId,
          rating,
          comment,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.message);
        return;
      }

      setSuccess("تم إرسال التقييم بنجاح");
      setHasReviewed(true);
      setComment("");
    } catch (error) {
      console.error(error);
      setError("حدث خطأ أثناء إرسال التقييم");
    } finally {
      setSaving(false);
    }
  }

  // أثناء التحقق من وجود تقييم
  if (checking) {
    return (
      <div className="mt-6 rounded-xl border bg-gray-50 p-5">
        <p className="text-gray-500">
          جاري التحقق من التقييم...
        </p>
      </div>
    );
  }

  // إذا كان المستخدم قد قيّم مسبقاً
  if (hasReviewed) {
    return (
      <div className="mt-6 rounded-xl border bg-green-50 p-5">
        <p className="font-bold text-green-700">
          تم إرسال التقييم مسبقاً لهذه الرحلة.
        </p>
      </div>
    );
  }

  return (
    <div className="mt-6 rounded-xl border bg-gray-50 p-5">
      <h3 className="text-lg font-bold">
        {title}
      </h3>

      {error && (
        <p className="mt-3 text-red-600">
          {error}
        </p>
      )}

      {success && (
        <p className="mt-3 text-green-600">
          {success}
        </p>
      )}

      <form
        onSubmit={handleSubmit}
        className="mt-4 space-y-4"
      >
        <div>
          <label className="font-bold">
            التقييم
          </label>

          <select
            value={rating}
            onChange={(e) =>
              setRating(Number(e.target.value))
            }
            className="mt-2 w-full rounded-lg border p-3"
          >
            <option value={5}>
              ⭐⭐⭐⭐⭐ - ممتاز
            </option>

            <option value={4}>
              ⭐⭐⭐⭐ - جيد جداً
            </option>

            <option value={3}>
              ⭐⭐⭐ - جيد
            </option>

            <option value={2}>
              ⭐⭐ - مقبول
            </option>

            <option value={1}>
              ⭐ - سيئ
            </option>
          </select>
        </div>

        <div>
          <label className="font-bold">
            التعليق
          </label>

          <textarea
            value={comment}
            onChange={(e) =>
              setComment(e.target.value)
            }
            rows="4"
            placeholder={placeholder}
            className="mt-2 w-full rounded-lg border p-3"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-black px-5 py-3 text-white disabled:opacity-50"
        >
          {saving
            ? "جاري إرسال التقييم..."
            : "إرسال التقييم"}
        </button>
      </form>
    </div>
  );
}
