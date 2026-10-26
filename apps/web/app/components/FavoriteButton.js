"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Icon from "./Icon";
import { useToast } from "./ToastProvider";
import { track } from "@/app/lib/analytics";

/**
 * زر الحفظ في المفضلة (رحلة) أو متابعة سائق. يحدّث الحالة فوراً ويعيدها إن
 * فشل الطلب.
 * variant="icon" زر دائري صغير، و"button" زر بنص.
 */
export default function FavoriteButton({
  kind,
  id,
  initial = false,
  variant = "icon",
  onChange,
}) {
  const router = useRouter();
  const { show } = useToast();
  const [active, setActive] = useState(initial);
  const [working, setWorking] = useState(false);

  async function toggle() {
    const next = !active;
    setActive(next);
    setWorking(true);

    try {
      const response = next
        ? await fetch("/api/favorites", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ kind, id }),
          })
        : await fetch(`/api/favorites?kind=${kind}&id=${id}`, {
            method: "DELETE",
          });
      const data = await response.json();

      if (response.status === 401) {
        setActive(!next);
        router.push("/login");
        return;
      }

      if (!response.ok) {
        setActive(!next);
        show({ message: data.message, type: "error" });
        return;
      }

      onChange?.(next);
      track(next ? "favorite_added" : "favorite_removed", { kind });
      if (data.message) show({ message: data.message });
    } catch (error) {
      console.error(error);
      setActive(!next);
      show({ message: "تعذر الاتصال بالخادم", type: "error" });
    } finally {
      setWorking(false);
    }
  }

  const label =
    kind === "ride"
      ? active
        ? "إزالة من المفضلة"
        : "حفظ الرحلة"
      : active
        ? "إلغاء المتابعة"
        : "متابعة السائق";

  if (variant === "button") {
    return (
      <button
        type="button"
        onClick={toggle}
        disabled={working}
        aria-pressed={active}
        className={`btn btn-sm ${active ? "btn-secondary" : "btn-primary"}`}
      >
        <Icon
          name={kind === "ride" ? "heart" : "bellPlus"}
          size={16}
          filled={active && kind === "ride"}
        />
        {kind === "driver" ? (active ? "تتابعه" : "متابعة") : label}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={working}
      aria-pressed={active}
      aria-label={label}
      title={label}
      className={`icon-btn border border-line bg-white ${active ? "text-red-600" : ""}`}
    >
      <Icon name="heart" size={19} filled={active} />
    </button>
  );
}
