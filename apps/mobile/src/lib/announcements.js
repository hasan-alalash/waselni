import { useCallback } from "react";
import * as SecureStore from "expo-secure-store";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./session";

// إعلانات الإدارة العامة (GET /api/announcements). ما أغلقه المستخدم يُحفظ على الجهاز
// بمعرّف الإعلان، فلا يعود له، ويظهر الإعلان الجديد فقط.
const KEY = "waselni.dismissedAnnouncements";

async function readDismissed() {
  try {
    return JSON.parse((await SecureStore.getItemAsync(KEY)) || "[]");
  } catch {
    return [];
  }
}

export function useAnnouncements() {
  const queryClient = useQueryClient();
  const list = useQuery({
    queryKey: ["announcements"],
    queryFn: () => api.get("/api/announcements", { auth: false }),
    staleTime: 60 * 1000,
    select: (data) => data.announcements || [],
  });
  const dismissedQuery = useQuery({
    queryKey: ["announcements-dismissed"],
    queryFn: readDismissed,
    staleTime: Infinity,
  });

  const dismissed = dismissedQuery.data || [];
  const ready = list.isSuccess && dismissedQuery.isSuccess;
  const visible = ready ? (list.data || []).filter((item) => !dismissed.includes(item._id)) : [];

  const dismiss = useCallback(
    async (id) => {
      const next = [...(queryClient.getQueryData(["announcements-dismissed"]) || []), id].slice(-20);
      queryClient.setQueryData(["announcements-dismissed"], next);
      try {
        await SecureStore.setItemAsync(KEY, JSON.stringify(next));
      } catch {
        // الحفظ فشل: يُغلق للجلسة الحالية فقط.
      }
    },
    [queryClient],
  );

  return { visible, dismiss };
}
