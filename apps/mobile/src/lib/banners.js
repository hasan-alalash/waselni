import { useQuery } from "@tanstack/react-query";
import { api } from "./session";

const DEFAULT_INTERVAL_SECONDS = 5;

// شرائح الشريط الإعلاني في الرئيسية (GET /api/banners) ومدة ظهور كل شريحة التي
// تحددها الإدارة. العطل لا يكسر الرئيسية: تبقى شريحة الترحيب الافتراضية وحدها.
export function useBanners() {
  const query = useQuery({
    queryKey: ["banners"],
    queryFn: () => api.get("/api/banners", { auth: false }),
    staleTime: 60 * 1000,
  });

  return {
    banners: query.data?.banners || [],
    intervalSeconds: Number(query.data?.intervalSeconds) || DEFAULT_INTERVAL_SECONDS,
  };
}
