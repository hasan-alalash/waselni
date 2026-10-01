"use client";

import { useRouter } from "next/navigation";

export default function DeleteRideButton({ rideId }) {
  const router = useRouter();

  async function handleDelete() {
    const confirmed = window.confirm("هل أنت متأكد من إلغاء هذه الرحلة؟");

    if (!confirmed) {
      return;
    }

    try {
      const response = await fetch(`/api/rides/${rideId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status: "cancelled" }),
      });

      const data = await response.json();

      if (!response.ok) {
        alert(data.message);
        return;
      }

      alert(data.message);

      router.refresh();
    } catch (error) {
      console.error(error);
      alert("حدث خطأ أثناء حذف الرحلة");
    }
  }

  return (
    <button
      onClick={handleDelete}
      className="rounded-lg bg-red-600 px-4 py-2 text-white"
    >
      إلغاء الرحلة
    </button>
  );
}
