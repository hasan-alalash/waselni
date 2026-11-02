import { FlatList, Pressable, View } from "react-native";
import { useIsFocused, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { formatDay, formatTime } from "@waselni/shared/format";
import { AppText, Avatar, Screen } from "../../../components/ui";
import { ListEmpty } from "../../../components/ListStates";
import TabHeader from "../../../components/TabHeader";
import { localDateKey } from "../../../lib/dates";
import { mediaUrl } from "../../../lib/media";
import { api } from "../../../lib/session";
import { radius, spacing, useTheme } from "../../../theme";
import { RevealCell } from "../../../components/motion";

// وقت آخر رسالة: الساعة لرسائل اليوم، واليوم لما قبلها.
function activityLabel(value) {
  if (!value) return "";
  return localDateKey(new Date(value)) === localDateKey() ? formatTime(value) : formatDay(value);
}

// المحادثات: كل حجز مقبول أو مكتمل، مرتبة بآخر رسالة.
export default function Conversations() {
  const router = useRouter();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const focused = useIsFocused();
  const query = useQuery({
    queryKey: ["conversations"],
    queryFn: () => api.get("/api/messages?limit=50"),
    // الرسائل الجديدة تحدّثها قناة user:<id> وإشعارات Push، والاستطلاع احتياط.
    refetchInterval: focused ? 30 * 1000 : false,
  });
  const conversations = query.data?.conversations || [];

  return (
    <Screen padded={false} edges={["top"]}>
      <TabHeader title={t("chat.title")} style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.lg }} />
      <FlatList
        CellRendererComponent={RevealCell}
        data={conversations}
        keyExtractor={(item) => item.bookingId}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.sm, flexGrow: 1 }}
        refreshing={query.isRefetching}
        onRefresh={() => query.refetch()}
        ListEmptyComponent={
          <ListEmpty query={query} icon="chatbubbles-outline" title={t("chat.emptyList")} text={t("chat.emptyListText")} />
        }
        renderItem={({ item }) => {
          const unread = item.unread > 0;
          const last = item.lastMessage;
          return (
            <Pressable
              accessibilityRole="button"
              onPress={() =>
                router.push({
                  pathname: "/chat/[bookingId]",
                  params: {
                    bookingId: item.bookingId,
                    userId: item.other?._id || "",
                    name: item.other?.name || "",
                    image: item.other?.profileImage || "",
                    route: `${item.ride.from} ← ${item.ride.to}`,
                  },
                })
              }
              style={({ pressed }) => ({
                flexDirection: "row",
                alignItems: "center",
                gap: spacing.md,
                padding: spacing.md,
                borderRadius: radius.md,
                borderWidth: 1,
                borderColor: unread ? colors.brand : colors.line,
                backgroundColor: unread ? colors.softBrand : colors.surface,
                opacity: pressed ? 0.85 : 1,
              })}
            >
              <Avatar uri={mediaUrl(item.other?.profileImage)} size={48} />
              <View style={{ flex: 1, gap: 2 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
                  <AppText weight={unread ? "bold" : "semibold"} numberOfLines={1} style={{ flex: 1 }}>
                    {item.other?.name}
                  </AppText>
                  <AppText muted size={12}>
                    {activityLabel(item.activityAt)}
                  </AppText>
                </View>
                <AppText muted size={13} numberOfLines={1}>
                  {item.ride.from} ← {item.ride.to} · {item.role === "driver" ? t("chat.passenger") : t("chat.driver")}
                </AppText>
                <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
                  <AppText
                    size={14}
                    numberOfLines={1}
                    weight={unread ? "medium" : "regular"}
                    muted={!unread}
                    style={{ flex: 1 }}
                  >
                    {last ? `${last.mine ? t("chat.you") : ""}${last.body}` : t("chat.noMessagesYet")}
                  </AppText>
                  {unread && (
                    <View
                      style={{
                        minWidth: 22,
                        height: 22,
                        borderRadius: 11,
                        paddingHorizontal: 6,
                        backgroundColor: colors.brand,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <AppText size={12} weight="bold" color={colors.onBrand} style={{ lineHeight: 18 }}>
                        {item.unread > 99 ? "99+" : item.unread}
                      </AppText>
                    </View>
                  )}
                </View>
              </View>
            </Pressable>
          );
        }}
      />
    </Screen>
  );
}
