"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useUser } from "./UserProvider";

const UnreadContext = createContext({ notifications: 0, messages: 0 });

const REFRESH_INTERVAL_MS = 60 * 1000;

async function fetchCount(url) {
  const response = await fetch(url, { cache: "no-store" });
  const data = await response.json();
  return response.ok ? data.unreadCount || 0 : 0;
}

// عدّادات غير المقروء مشتركة بين الشريط العلوي والسفلي حتى لا يجلبها كلٌّ منهما.
export default function UnreadProvider({ children }) {
  const pathname = usePathname();
  const { user, loading } = useUser();
  const signedIn = !loading && Boolean(user);
  const [counts, setCounts] = useState({ notifications: 0, messages: 0 });

  useEffect(() => {
    if (!signedIn) {
      return undefined;
    }

    let cancelled = false;

    async function refresh() {
      if (document.visibilityState !== "visible") return;

      try {
        const [notifications, messages] = await Promise.all([
          fetchCount("/api/notifications?count=1"),
          fetchCount("/api/messages?count=1"),
        ]);
        if (!cancelled) setCounts({ notifications, messages });
      } catch (error) {
        console.error(error);
      }
    }

    refresh();
    const timer = setInterval(refresh, REFRESH_INTERVAL_MS);

    return () => {
      cancelled = true;
      clearInterval(timer);
    };
    // يُحدَّث العدد عند كل انتقال بين الصفحات.
  }, [signedIn, pathname]);

  return (
    <UnreadContext.Provider
      value={signedIn ? counts : { notifications: 0, messages: 0 }}
    >
      {children}
    </UnreadContext.Provider>
  );
}

export function useUnread() {
  return useContext(UnreadContext);
}
