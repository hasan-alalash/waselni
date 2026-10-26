// آخر عمليات البحث تُحفظ على جهاز المستخدم فقط. التخزين قد يكون محجوباً
// (تصفح خاص)، فكل وصول إليه داخل try حتى لا تتعطل الصفحة.
const STORAGE_KEY = "waselni-recent-searches";
const MAX_ITEMS = 5;
const CHANGE_EVENT = "waselni-recent-searches";

function readRaw() {
  try {
    return window.localStorage.getItem(STORAGE_KEY) || "[]";
  } catch {
    return "[]";
  }
}

function parse(raw) {
  try {
    const items = JSON.parse(raw);
    return Array.isArray(items) ? items.slice(0, MAX_ITEMS) : [];
  } catch {
    return [];
  }
}

// للاستخدام مع useSyncExternalStore: النص الخام ثابت بين القراءات فلا يعيد
// الرسم بلا داعٍ، والخادم يرى قائمة فارغة.
export const recentSearchesStore = {
  subscribe(callback) {
    window.addEventListener("storage", callback);
    window.addEventListener(CHANGE_EVENT, callback);
    return () => {
      window.removeEventListener("storage", callback);
      window.removeEventListener(CHANGE_EVENT, callback);
    };
  },
  getSnapshot: readRaw,
  getServerSnapshot: () => "[]",
  parse,
};

export function readRecentSearches() {
  return parse(readRaw());
}

export function saveRecentSearch({ from = "", to = "" }) {
  const entry = { from: from.trim(), to: to.trim() };

  if (!entry.from && !entry.to) {
    return;
  }

  try {
    const others = readRecentSearches().filter(
      (item) => item.from !== entry.from || item.to !== entry.to,
    );
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([entry, ...others].slice(0, MAX_ITEMS)),
    );
    window.dispatchEvent(new Event(CHANGE_EVENT));
  } catch {
    // التخزين غير متاح؛ البحث يعمل بدونه.
  }
}

export function clearRecentSearches() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    window.dispatchEvent(new Event(CHANGE_EVENT));
  } catch {
    // لا شيء.
  }
}

// يعيد قائمة محفوظة سابقاً (لزر "تراجع" بعد المسح).
export function restoreRecentSearches(raw) {
  try {
    window.localStorage.setItem(STORAGE_KEY, raw);
    window.dispatchEvent(new Event(CHANGE_EVENT));
  } catch {
    // لا شيء.
  }
}
