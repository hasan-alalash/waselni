import { QueryClient } from "@tanstack/react-query";

// عميل واحد للتطبيق كله، في ملف مستقل حتى تحدّثه وحدات خارج React
// (صندوق إرسال المحادثة) دون المرور بالواجهة.
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // لا إعادة محاولة لأخطاء الخادم (400/403/404)، فقط لانقطاع الشبكة.
      retry: (count, error) => error?.status === 0 && count < 2,
      staleTime: 30 * 1000,
    },
  },
});
