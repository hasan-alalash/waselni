import { useInfiniteQuery } from "@tanstack/react-query";
import { api } from "./session";

/**
 * قائمة بدفعات المؤشر (?limit=&cursor= ← nextCursor) من الخادم.
 * listKey: اسم القائمة في الرد (bookings، notifications…).
 */
export function useCursorList(queryKey, path, listKey, { limit = 20, ...options } = {}) {
  const query = useInfiniteQuery({
    queryKey,
    queryFn: ({ pageParam }) => {
      const separator = path.includes("?") ? "&" : "?";
      const cursor = pageParam ? `&cursor=${encodeURIComponent(pageParam)}` : "";
      return api.get(`${path}${separator}limit=${limit}${cursor}`);
    },
    initialPageParam: null,
    getNextPageParam: (last) => last.nextCursor || undefined,
    ...options,
  });

  return {
    ...query,
    items: query.data?.pages.flatMap((page) => page[listKey] || []) || [],
    loadMore: () => query.hasNextPage && !query.isFetchingNextPage && query.fetchNextPage(),
  };
}
