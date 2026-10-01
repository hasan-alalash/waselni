"use client";

import { useRouter } from "next/navigation";

export default function CompleteRideButton({ rideId }) {
  const router = useRouter();

  async function handleComplete() {
    const confirmed = window.confirm(
      "هل أنت متأكد من إكمال هذه الرحلة؟"
    );

    if (!confirmed) {
      return;
    }

    try {
      const response = await fetch(
        `/api/rides/${rideId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            status: "completed",
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        alert(data.message);
        return;
      }

      alert(data.message);

      router.refresh();
    } catch (error) {
      console.error(error);
      alert("حدث خطأ أثناء إكمال الرحلة");
    }
  }

  return (
    <button
      onClick={handleComplete}
      className="rounded-lg bg-green-600 px-4 py-2 text-white"
    >
      إكمال الرحلة
    </button>
  );
}