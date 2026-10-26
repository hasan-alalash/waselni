import { useQuery } from "@tanstack/react-query";
import { compareVersions } from "@waselni/shared/validation";
import { api, APP_VERSION } from "./session";

/**
 * يقارن نسخة التطبيق بإعدادات الخادم (/api/mobile/config). النسخة الأقدم من
 * minVersion تُمنع حتى تُحدَّث (تغيير في الـ API لا تفهمه). بلا إنترنت لا نمنع شيئاً.
 */
export function useAppConfig() {
  const query = useQuery({
    queryKey: ["mobile-config"],
    queryFn: () => api.get("/api/mobile/config", { auth: false }),
    staleTime: 60 * 60 * 1000,
    retry: 1,
  });
  const config = query.data;

  return {
    config,
    updateRequired: Boolean(config && compareVersions(APP_VERSION, config.minVersion) < 0),
    updateAvailable: Boolean(config && compareVersions(APP_VERSION, config.latestVersion) < 0),
  };
}
