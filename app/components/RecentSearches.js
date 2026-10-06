"use client";

import { useMemo, useSyncExternalStore } from "react";
import Icon from "./Icon";
import {
  clearRecentSearches,
  recentSearchesStore as store,
} from "@/app/lib/recentSearches";

// الخادم لا يعرف ما في تخزين المتصفح، فيعرض قائمة فارغة ثم تظهر بعد التحميل.
export default function RecentSearches({ onPick }) {
  const raw = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    store.getServerSnapshot,
  );
  const items = useMemo(() => store.parse(raw), [raw]);

  if (items.length === 0) {
    return null;
  }

  return (
    <div className="mt-4">
      <div className="mb-2 flex items-center justify-between">
        <p className="text-sm font-bold text-muted">عمليات بحث سابقة</p>
        <button
          type="button"
          className="text-xs font-bold text-muted hover:text-brand"
          onClick={clearRecentSearches}
        >
          مسح
        </button>
      </div>
      <div className="recent-searches">
        {items.map((item) => (
          <button
            key={`${item.from}→${item.to}`}
            type="button"
            className="chip shrink-0"
            onClick={() => onPick(item)}
          >
            <Icon name="history" size={15} />
            {item.from || "أي مكان"} ← {item.to || "أي مكان"}
          </button>
        ))}
      </div>
    </div>
  );
}
