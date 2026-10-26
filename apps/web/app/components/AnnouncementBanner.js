"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Icon from "./Icon";

const STORAGE_KEY = "waselni-dismissed-announcements";

function readDismissed() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
  } catch {
    return [];
  }
}

// إعلانات الإدارة العامة: شريط أعلى الصفحة يُغلق لكل إعلان على حدة.
export default function AnnouncementBanner() {
  const pathname = usePathname() || "/";
  const [announcements, setAnnouncements] = useState([]);
  const [dismissed, setDismissed] = useState([]);

  useEffect(() => {
    let cancelled = false;

    fetch("/api/announcements")
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        setDismissed(readDismissed());
        setAnnouncements(data.announcements || []);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);

  // صفحات تملأ الشاشة لا يُعرض فيها الشريط.
  if (
    pathname.startsWith("/onboarding") ||
    pathname.startsWith("/track/") ||
    /^\/bookings\/[^/]+\/chat/.test(pathname)
  ) {
    return null;
  }

  const visible = announcements.filter(
    (announcement) => !dismissed.includes(announcement._id),
  );

  if (visible.length === 0) {
    return null;
  }

  function dismiss(id) {
    const next = [...dismissed, id].slice(-20);
    setDismissed(next);

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // التخزين المحلي غير متاح (تصفح خاص): يُغلق للزيارة الحالية فقط.
    }
  }

  return (
    <div className="mx-auto mt-3 w-full max-w-6xl space-y-2 px-4 sm:px-6">
      {visible.map((announcement) => (
        <div
          key={announcement._id}
          role="status"
          className={`alert flex items-start gap-3 ${announcement.level === "warning" ? "alert-warning" : "alert-info"}`}
        >
          <Icon
            name={announcement.level === "warning" ? "alert" : "info"}
            size={20}
            className="mt-0.5"
          />
          <div className="min-w-0 flex-1">
            <p className="font-bold">{announcement.title}</p>
            {announcement.body && (
              <p className="mt-0.5 whitespace-pre-line text-sm">
                {announcement.body}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => dismiss(announcement._id)}
            className="icon-btn h-8 w-8 shrink-0"
            aria-label="إغلاق الإعلان"
          >
            <Icon name="x" size={16} />
          </button>
        </div>
      ))}
    </div>
  );
}
