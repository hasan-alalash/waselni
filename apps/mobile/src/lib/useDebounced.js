import { useEffect, useState } from "react";

// القيمة بعد توقف التغيير مدة delay (اقتراحات الأماكن لا تُطلب مع كل حرف).
export function useDebounced(value, delay = 300) {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debounced;
}
