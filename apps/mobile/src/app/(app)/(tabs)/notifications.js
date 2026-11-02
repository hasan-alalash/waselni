import { useCallback } from "react";
import { FlatList, Pressable, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import Ionicons from "@expo/vector-icons/Ionicons";
import { formatDateTime } from "@waselni/shared/format";
import { AppText, Screen } from "../../../components/ui";
import { ListEmpty, ListFooter } from "../../../components/ListStates";
import { AnnouncementBanners } from "../../../components/Announcements";
import { useCursorList } from "../../../lib/useCursorList";
import { notificationHref } from "../../../lib/push";
import { api } from "../../../lib/session";
import { radius, spacing, useTheme } from "../../../theme";

// أيقونة كل نوع، كما في صفحة الإشعارات على الموقع.
const ICONS = {
  "booking-created": "mail-unread-outline",
  "booking-status": "ticket-outline",
  "new-message": "chatbubble-outline",
  "ride-updated": "create-outline",
  "ride-cancelled": "alert-circle-outline",
  "ride-tracking": "navigate-outline",
  "ride-alert": "notifications-outline",
  "favorite-driver": "heart-outline",
  "ride-question": "help-circle-outline",
  sos: "warning-outline",
  announcement: "megaphone-outline",
  "driver-verification": "shield-checkmark-outline",
};

export default function Notifications() {
  const router = useRouter();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const list = useCursorList(["notifications"], "/api/notifications", "notifications");

  // فتح التبويب يعلّم الكل مقروءاً (كالموقع)، والقائمة الحالية تبقى مميّزة
  // حتى التحديث التالي حتى يرى المستخدم ما هو جديد.
  useFocusEffect(
    useCallback(() => {
      api
        .patch("/api/notifications", {})
        .then(() => queryClient.setQueryData(["notifications-count"], { unreadCount: 0 }))
        .catch(() => {});
    }, [queryClient]),
  );

  return (
    <Screen padded={false} edges={["top"]}>
      <AppText weight="bold" size={24} style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.lg }}>
        {t("notifications.title")}
      </AppText>
      <FlatList
        data={list.items}
        keyExtractor={(item) => item._id}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.sm, flexGrow: 1 }}
        ListHeaderComponent={<AnnouncementBanners />}
        onEndReached={list.loadMore}
        onEndReachedThreshold={0.5}
        refreshing={list.isRefetching && !list.isFetchingNextPage}
        onRefresh={() => list.refetch()}
        ListEmptyComponent={<ListEmpty query={list} icon="notifications-off-outline" title={t("notifications.empty")} />}
        ListFooterComponent={<ListFooter query={list} />}
        renderItem={({ item }) => {
          const unread = !item.readAt;
          return (
            <Pressable
              onPress={() => router.push(notificationHref({ type: item.type, rideId: item.ride?._id }))}
              style={({ pressed }) => ({
                flexDirection: "row",
                gap: spacing.md,
                padding: spacing.md,
                borderRadius: radius.md,
                borderWidth: 1,
                borderColor: unread ? colors.brand : colors.line,
                backgroundColor: unread ? colors.softBrand : colors.surface,
                opacity: pressed ? 0.85 : 1,
              })}
            >
              <Ionicons name={ICONS[item.type] || "notifications-outline"} size={22} color={item.type === "sos" ? colors.danger : colors.brand} />
              <View style={{ flex: 1, gap: 2 }}>
                <AppText weight={unread ? "semibold" : "regular"}>{item.message}</AppText>
                <AppText muted size={12}>
                  {formatDateTime(item.createdAt)}
                </AppText>
              </View>
            </Pressable>
          );
        }}
      />
    </Screen>
  );
}
