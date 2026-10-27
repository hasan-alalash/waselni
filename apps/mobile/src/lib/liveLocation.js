import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useIsFocused } from "expo-router";
import { api } from "./session";
import { useRealtimeChannel } from "./realtime";

const POLL_MS = 10 * 1000;
// مع الاتصال الفوري يصل كل تحديث عبر القناة، والاستطلاع احتياط فقط.
const LIVE_POLL_MS = 30 * 1000;

/**
 * موقع السائق المباشر للركاب المقبولين: { active, stale, location, updatedAt }.
 * حدث القناة ride:<id>:location بنفس شكل رد GET، فيُكتب في الذاكرة مباشرة.
 */
export function useDriverLocation(rideId, enabled) {
  const queryClient = useQueryClient();
  const focused = useIsFocused();
  const key = ["live-location", rideId];

  const live = useRealtimeChannel(
    `ride:${rideId}:location`,
    (event, data) => {
      if (event === "location" && data) queryClient.setQueryData(key, data);
    },
    enabled,
  );

  const query = useQuery({
    queryKey: key,
    queryFn: () => api.get(`/api/rides/${rideId}/location`),
    enabled,
    refetchInterval: enabled && focused ? (live ? LIVE_POLL_MS : POLL_MS) : false,
    staleTime: 0,
  });

  return query.data || null;
}
