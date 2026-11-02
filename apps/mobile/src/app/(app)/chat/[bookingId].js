import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, FlatList, Linking, Pressable, ScrollView, TextInput, View } from "react-native";
import { useIsFocused, useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import Ionicons from "@expo/vector-icons/Ionicons";
import { formatDay, formatTime } from "@waselni/shared/format";
import { AppText, Avatar, Banner, Button, Chip, EmptyState } from "../../../components/ui";
import MeetingPointSheet from "../../../components/MeetingPointSheet";
import UserSafetyMenu from "../../../components/UserSafetyMenu";
import { useAuth } from "../../../lib/auth";
import { chatKey, outbox, useOutbox } from "../../../lib/chat";
import { localDateKey } from "../../../lib/dates";
import { mediaUrl } from "../../../lib/media";
import { useIsOnline } from "../../../lib/network";
import { useRealtimeChannel } from "../../../lib/realtime";
import { api } from "../../../lib/session";
import { fonts, radius, spacing, useTheme } from "../../../theme";

const PAGE_SIZE = 30;
const POLL_MS = 5000;
// مع الاتصال الفوري تصل الرسائل لحظياً، والاستطلاع احتياط فقط.
const LIVE_POLL_MS = 30000;
const QUICK_REPLIES = ["quick1", "quick2", "quick3", "quick4"];

const senderOf = (message) => message.sender?._id || message.sender;

function mapLink({ lat, lng }) {
  return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
}

// محادثة الحجز بنفس سلوك الموقع (apps/web/app/bookings/ChatBox.js): الرسالة
// تظهر فوراً من صندوق الإرسال، ✓✓ من readAt، ردود سريعة، ونقطة الالتقاء.
export default function Chat() {
  const { bookingId, name, image, route, userId } = useLocalSearchParams();
  const router = useRouter();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const focused = useIsFocused();
  const online = useIsOnline();
  const pending = useOutbox(bookingId);
  const [text, setText] = useState("");
  const [pointOpen, setPointOpen] = useState(false);

  // الحدث تنبيه فقط: الرسائل تُجلب من الخادم، فتُعلَّم مقروءة ويبقى الترتيب صحيحاً.
  const live = useRealtimeChannel(
    `booking:${bookingId}`,
    () => queryClient.invalidateQueries({ queryKey: chatKey(bookingId) }),
    Boolean(bookingId),
  );

  const query = useInfiniteQuery({
    queryKey: chatKey(bookingId),
    queryFn: ({ pageParam }) => {
      const cursor = pageParam ? `&cursor=${encodeURIComponent(pageParam)}` : "";
      return api.get(`/api/bookings/${bookingId}/messages?limit=${PAGE_SIZE}${cursor}`);
    },
    initialPageParam: null,
    getNextPageParam: (last) => last.nextCursor || undefined,
    refetchInterval: focused ? (live ? LIVE_POLL_MS : POLL_MS) : false,
    staleTime: 0,
  });

  // فتح المحادثة يعلّم الرسائل مقروءة على الخادم: تُحدَّث الشارات عند الفتح والخروج.
  useEffect(() => {
    const refreshCounts = () => {
      queryClient.invalidateQueries({ queryKey: ["messages-count"] });
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
    };
    refreshCounts();
    return refreshCounts;
  }, [queryClient]);

  // القائمة مقلوبة (الأحدث في الأسفل): العناصر من الأحدث إلى الأقدم.
  const items = useMemo(() => {
    const fetched = [];
    const seen = new Set();
    for (const page of query.data?.pages || []) {
      for (const message of [...page.messages].reverse()) {
        if (seen.has(message._id)) continue;
        seen.add(message._id);
        fetched.push(message);
      }
    }
    // رسالة وصلت الخادم وضاع ردها تظهر مرة واحدة.
    const delivered = new Set(fetched.map((message) => message.clientId).filter(Boolean));
    const local = pending
      .filter((entry) => !delivered.has(entry.clientId))
      .reverse()
      .map((entry) => ({ ...entry, _id: entry.clientId, sender: user?._id, local: true }));
    return [...local, ...fetched];
  }, [query.data, pending, user?._id]);

  function send(body) {
    const value = body.trim();
    if (!value) return;
    outbox.queue(bookingId, { body: value });
  }

  function submit() {
    if (!text.trim()) return;
    send(text);
    setText("");
  }

  const unavailable = query.error?.code === "CHAT_NOT_AVAILABLE" || query.error?.code === "NOT_FOUND";

  let body;
  if (items.length === 0) {
    // ListEmptyComponent يُرسم مقلوباً في القائمة المقلوبة، فالحالات الفارغة خارجها.
    body = (
      <View style={{ flex: 1, justifyContent: "center" }}>
        {query.isPending ? (
          <ActivityIndicator color={colors.brand} />
        ) : query.isError ? (
          <EmptyState icon={unavailable ? "chatbubbles-outline" : "cloud-offline-outline"} title={query.error.message}>
            {!unavailable && <Button title={t("common.retry")} variant="secondary" onPress={() => query.refetch()} />}
          </EmptyState>
        ) : (
          <EmptyState icon="chatbubbles-outline" title={t("chat.empty")} />
        )}
      </View>
    );
  } else {
    body = (
      <FlatList
        inverted
        data={items}
        keyExtractor={(item) => item._id}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ padding: spacing.md, gap: spacing.xs }}
        onEndReached={() => query.hasNextPage && !query.isFetchingNextPage && query.fetchNextPage()}
        onEndReachedThreshold={0.3}
        ListFooterComponent={
          query.isFetchingNextPage ? <ActivityIndicator color={colors.brand} style={{ margin: spacing.md }} /> : null
        }
        renderItem={({ item, index }) => {
          const older = items[index + 1];
          const day = item.createdAt ? localDateKey(new Date(item.createdAt)) : "";
          const showDay = !older || (older.createdAt && localDateKey(new Date(older.createdAt)) !== day);
          return (
            <View style={{ gap: spacing.xs }}>
              {showDay && Boolean(item.createdAt) && <DayDivider date={item.createdAt} />}
              <Bubble message={item} mine={senderOf(item) === user?._id} />
            </View>
          );
        }}
      />
    );
  }

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: colors.background }}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: spacing.sm,
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.sm,
          borderBottomWidth: 1,
          borderColor: colors.line,
          backgroundColor: colors.surface,
        }}
      >
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/messages"))}
          accessibilityRole="button"
          accessibilityLabel={t("common.back")}
          hitSlop={8}
          style={{ padding: spacing.xs }}
        >
          {/* الرجوع في الواجهة العربية نحو اليمين. */}
          <Ionicons name="arrow-forward" size={24} color={colors.foreground} />
        </Pressable>
        <Pressable
          onPress={() => userId && router.push({ pathname: "/users/[id]", params: { id: userId } })}
          accessibilityRole="button"
          style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: spacing.md }}
        >
          <Avatar uri={mediaUrl(image)} size={40} />
        <View style={{ flex: 1 }}>
          <AppText weight="semibold" numberOfLines={1}>
            {name || t("chat.title")}
          </AppText>
          {Boolean(route) && (
            <AppText muted size={12} numberOfLines={1}>
              {route}
            </AppText>
          )}
        </View>
        </Pressable>
        <UserSafetyMenu userId={userId} name={name} />
      </View>

      {!online && (
        <View style={{ padding: spacing.sm }}>
          <Banner type="warning" message={t("chat.offline")} />
        </View>
      )}

      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        {body}

        {!unavailable && (
          <View
            style={{
              borderTopWidth: 1,
              borderColor: colors.line,
              backgroundColor: colors.surface,
              paddingBottom: Math.max(insets.bottom, spacing.sm),
            }}
          >
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ gap: spacing.sm, paddingHorizontal: spacing.md, paddingTop: spacing.sm }}
            >
              {QUICK_REPLIES.map((key) => (
                <Chip key={key} label={t(`chat.${key}`)} onPress={() => send(t(`chat.${key}`))} />
              ))}
            </ScrollView>
            <View
              style={{
                flexDirection: "row",
                alignItems: "flex-end",
                gap: spacing.sm,
                paddingHorizontal: spacing.md,
                paddingTop: spacing.sm,
              }}
            >
              <RoundButton
                icon="location-outline"
                label={t("chat.meetingPoint")}
                onPress={() => setPointOpen(true)}
                variant="soft"
              />
              <TextInput
                value={text}
                onChangeText={setText}
                placeholder={t("chat.placeholder")}
                placeholderTextColor={colors.muted}
                accessibilityLabel={t("chat.placeholder")}
                multiline
                maxLength={2000}
                style={{
                  flex: 1,
                  minHeight: 44,
                  maxHeight: 120,
                  borderWidth: 1,
                  borderColor: colors.lineStrong,
                  borderRadius: 22,
                  paddingHorizontal: spacing.md,
                  paddingVertical: 10,
                  fontFamily: fonts.regular,
                  fontSize: 16,
                  color: colors.foreground,
                  backgroundColor: colors.background,
                  textAlign: "right",
                }}
              />
              <RoundButton icon="send" label={t("chat.send")} onPress={submit} disabled={!text.trim()} flip />
            </View>
          </View>
        )}
      </KeyboardAvoidingView>

      <MeetingPointSheet
        visible={pointOpen}
        onClose={() => setPointOpen(false)}
        onSend={(location) => {
          setPointOpen(false);
          outbox.queue(bookingId, {
            body: `📍 ${t("chat.meetingPoint")}${location.label ? `: ${location.label}` : ""}`,
            location,
          });
        }}
      />
    </SafeAreaView>
  );
}

function RoundButton({ icon, label, onPress, disabled = false, variant = "primary", flip = false }) {
  const { colors } = useTheme();
  const [bg, fg] = variant === "soft" ? [colors.softBrand, colors.brand] : [colors.brand, colors.onBrand];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={({ pressed }) => ({
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: bg,
        alignItems: "center",
        justifyContent: "center",
        opacity: disabled ? 0.45 : pressed ? 0.8 : 1,
      })}
    >
      {/* أيقونة الإرسال تشير يميناً، وفي الواجهة العربية تُقلب نحو اليسار. */}
      <Ionicons name={icon} size={20} color={fg} style={flip ? { transform: [{ scaleX: -1 }] } : undefined} />
    </Pressable>
  );
}

function DayDivider({ date }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const today = localDateKey();
  const key = localDateKey(new Date(date));
  const label = key === today ? t("chat.today") : formatDay(date);
  return (
    <View style={{ alignItems: "center", marginVertical: spacing.sm }}>
      <View style={{ backgroundColor: colors.surface2, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: 2 }}>
        <AppText muted size={12}>
          {label}
        </AppText>
      </View>
    </View>
  );
}

function Bubble({ message, mine }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const fg = mine ? colors.onBrand : colors.foreground;
  const subtle = mine ? "rgba(255,255,255,0.85)" : colors.muted;
  const failed = message.status === "failed";

  return (
    <View style={{ alignSelf: mine ? "flex-end" : "flex-start", maxWidth: "82%" }}>
      <View
        style={{
          backgroundColor: mine ? colors.brand : colors.surface,
          borderWidth: mine ? 0 : 1,
          borderColor: colors.line,
          borderRadius: 18,
          // ذيل الفقاعة في الزاوية السفلية القريبة من الحافة.
          ...(mine ? { borderBottomEndRadius: 6 } : { borderBottomStartRadius: 6 }),
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.sm,
          opacity: message.local && !failed ? 0.75 : 1,
          ...(failed ? { borderWidth: 2, borderColor: colors.danger } : null),
        }}
      >
        {message.location ? (
          <Pressable
            onPress={() => Linking.openURL(mapLink(message.location))}
            accessibilityRole="link"
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: spacing.sm,
              backgroundColor: mine ? "rgba(255,255,255,0.15)" : colors.softBrand,
              borderRadius: radius.sm,
              paddingHorizontal: spacing.sm,
              paddingVertical: spacing.xs,
            }}
          >
            <Ionicons name="location" size={18} color={mine ? colors.onBrand : colors.brand} />
            <AppText weight="semibold" color={mine ? colors.onBrand : colors.brand} numberOfLines={2} style={{ flexShrink: 1 }}>
              {message.location.label || t("chat.meetingPoint")}
            </AppText>
            <AppText size={12} color={subtle}>
              {t("chat.openMap")}
            </AppText>
          </Pressable>
        ) : (
          <AppText color={fg} selectable>
            {message.body}
          </AppText>
        )}
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 4, marginTop: 2 }}>
          {!message.local && (
            <AppText size={11} color={subtle} style={{ lineHeight: 16 }}>
              {formatTime(message.createdAt)}
            </AppText>
          )}
          {mine && <DeliveryState message={message} color={subtle} />}
        </View>
      </View>
      {failed && (
        <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md, marginTop: 2, alignSelf: "flex-end" }}>
          <AppText size={12} color={colors.danger} style={{ flexShrink: 1 }}>
            {message.error || t("chat.notSent")}
          </AppText>
          <Pressable onPress={() => outbox.retry(message.clientId)} hitSlop={6} accessibilityRole="button">
            <AppText size={12} weight="bold" color={colors.brand}>
              {t("chat.retry")}
            </AppText>
          </Pressable>
          <Pressable onPress={() => outbox.discard(message.clientId)} hitSlop={6} accessibilityRole="button">
            <AppText size={12} weight="bold" color={colors.muted}>
              {t("chat.discard")}
            </AppText>
          </Pressable>
        </View>
      )}
    </View>
  );
}

// ✓ أُرسلت، ✓✓ قرأها الطرف الآخر، ساعة أثناء الإرسال، وسحابة بانتظار الشبكة.
function DeliveryState({ message, color }) {
  const { t } = useTranslation();
  if (message.status === "failed") return null;
  if (message.status === "sending" || message.status === "waiting") {
    const waiting = message.status === "waiting";
    return (
      <View style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
        <Ionicons name={waiting ? "cloud-offline-outline" : "time-outline"} size={12} color={color} />
        <AppText size={11} color={color} style={{ lineHeight: 16 }}>
          {waiting ? t("chat.waiting") : t("chat.sending")}
        </AppText>
      </View>
    );
  }
  return message.readAt ? (
    <Ionicons name="checkmark-done" size={15} color="#bfdbfe" accessibilityLabel={t("chat.read")} />
  ) : (
    <Ionicons name="checkmark" size={14} color={color} accessibilityLabel={t("chat.delivered")} />
  );
}
