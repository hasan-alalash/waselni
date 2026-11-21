import { useMemo, useState } from "react";
import { ActivityIndicator, FlatList, Modal, Pressable, ScrollView, View } from "react-native";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useInfiniteQuery, useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import Ionicons from "@expo/vector-icons/Ionicons";
import { AppText, Banner, Button, Chip, EmptyState, Field, Screen } from "./ui";
import RideCard from "./RideCard";
import { api } from "../lib/session";
import { radius, spacing, useTheme } from "../theme";
import { RevealCell } from "./motion";

const SORTS = ["date", "price", "rating", "seats"];
const TIMES = ["morning", "afternoon", "evening", "night"];
const EMPTY_FILTERS = { sort: "date", timeOfDay: [], verified: false, instant: false, womenOnly: false, maxPrice: "" };

function buildQuery(params, filters, page) {
  const query = new URLSearchParams();
  for (const key of ["from", "to", "date", "seats"]) {
    if (params[key]) query.set(key, params[key]);
  }
  if (filters.sort !== "date") query.set("sort", filters.sort);
  if (filters.timeOfDay.length) query.set("timeOfDay", filters.timeOfDay.join(","));
  if (filters.verified) query.set("verified", "true");
  if (filters.instant) query.set("instant", "true");
  if (filters.womenOnly) query.set("womenOnly", "true");
  if (Number(filters.maxPrice) > 0) query.set("maxPrice", String(Number(filters.maxPrice)));
  query.set("page", String(page));
  query.set("limit", "20");
  return query.toString();
}

function activeFilterCount(filters) {
  return (
    (filters.sort !== "date") +
    filters.timeOfDay.length +
    filters.verified +
    filters.instant +
    filters.womenOnly +
    (Number(filters.maxPrice) > 0)
  );
}

export default function ResultsScreen({ guest = false }) {
  const router = useRouter();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const raw = useLocalSearchParams();
  const params = useMemo(
    () => ({
      from: typeof raw.from === "string" ? raw.from : "",
      to: typeof raw.to === "string" ? raw.to : "",
      date: typeof raw.date === "string" ? raw.date : "",
      seats: typeof raw.seats === "string" ? raw.seats : "",
    }),
    [raw.from, raw.to, raw.date, raw.seats],
  );
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const query = useInfiniteQuery({
    queryKey: ["rides-search", params, filters],
    queryFn: ({ pageParam }) => api.get(`/api/rides?${buildQuery(params, filters, pageParam)}`, { auth: false }),
    initialPageParam: 1,
    getNextPageParam: (last) => last.nextPage ?? undefined,
  });

  const rides = query.data?.pages.flatMap((page) => page.rides) || [];
  const total = query.data?.pages[0]?.total ?? 0;
  const title = [params.from, params.to].filter(Boolean).join(" ← ") || t("results.title");
  const filterCount = activeFilterCount(filters);

  return (
    <Screen padded={false} edges={["bottom"]}>
      <Stack.Screen options={{ title }} />

      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, padding: spacing.lg, paddingBottom: spacing.sm }}>
        <AppText muted style={{ flex: 1 }}>
          {query.isSuccess ? t("results.count", { count: total }) : " "}
        </AppText>
      </View>

      <FlatList
        CellRendererComponent={RevealCell}
        data={rides}
        keyExtractor={(ride) => ride._id}
        renderItem={({ item }) => (
          <RideCard ride={item} onPress={() => router.push({ pathname: guest ? "/browse-ride" : "/rides/[id]", params: { id: item._id, seats: params.seats } })} />
        )}
        // مساحة أسفل القائمة حتى لا يغطي زر الفلاتر العائم آخر بطاقة.
        contentContainerStyle={{ padding: spacing.lg, paddingTop: spacing.sm, paddingBottom: 96, gap: spacing.md, flexGrow: 1 }}
        onEndReached={() => query.hasNextPage && !query.isFetchingNextPage && query.fetchNextPage()}
        onEndReachedThreshold={0.5}
        refreshing={query.isRefetching && !query.isFetchingNextPage}
        onRefresh={() => query.refetch()}
        ListEmptyComponent={
          query.isPending ? (
            <ActivityIndicator color={colors.brand} style={{ marginTop: spacing.xxl }} />
          ) : query.isError ? (
            <EmptyState icon="cloud-offline-outline" title={query.error.message}>
              <Button title={t("common.retry")} variant="secondary" onPress={() => query.refetch()} />
            </EmptyState>
          ) : (
            <NoResults params={params} guest={guest} />
          )
        }
        ListFooterComponent={
          <>
            {query.isFetchingNextPage && <ActivityIndicator color={colors.brand} />}
            {rides.length > 0 && !query.hasNextPage && !guest && <AlertCard params={params} />}
          </>
        }
      />

      {/* زر الفلاتر في أسفل الشاشة حيث يصل إليه الإبهام، بدل الزاوية العليا. */}
      <View
        pointerEvents="box-none"
        style={{ position: "absolute", bottom: spacing.lg, left: 0, right: 0, alignItems: "center" }}
      >
        <View
          style={{
            borderRadius: radius.pill,
            backgroundColor: colors.surface,
            elevation: 6,
            shadowColor: "#0c2461",
            shadowOpacity: 0.18,
            shadowRadius: 10,
            shadowOffset: { width: 0, height: 4 },
          }}
        >
          <Chip
            icon="options-outline"
            label={filterCount ? t("results.filtersCount", { count: filterCount }) : t("results.filters")}
            selected={filterCount > 0}
            onPress={() => setFiltersOpen(true)}
          />
        </View>
      </View>

      <FiltersSheet
        visible={filtersOpen}
        initial={filters}
        onClose={() => setFiltersOpen(false)}
        onApply={(next) => {
          setFilters(next);
          setFiltersOpen(false);
        }}
      />
    </Screen>
  );
}

// لا نتائج: «أبلغني» ينشئ تنبيهاً يصل إشعاره عند نشر رحلة مطابقة.
function NoResults({ params, guest }) {
  const { t } = useTranslation();
  const canAlert = !guest && Boolean(params.from && params.to);
  const alert = useMutation({
    mutationFn: () =>
      api.post("/api/ride-alerts", { from: params.from, to: params.to, date: params.date || "" }),
  });

  return (
    <EmptyState icon="car-outline" title={t("results.emptyTitle")} text={canAlert ? t("results.emptyAlert") : t("results.emptyText")}>
      {canAlert && !alert.isSuccess && (
        <Button title={t("results.notifyMe")} icon="notifications-outline" loading={alert.isPending} onPress={() => alert.mutate()} />
      )}
      <Banner type="success" message={alert.isSuccess ? alert.data.message : ""} />
      <Banner message={alert.isError ? alert.error.message : ""} />
    </EmptyState>
  );
}

// بعد النتائج: «لم تجد ما يناسبك؟» ينشئ تنبيهاً على المسار نفسه (كالموقع).
function AlertCard({ params }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const alert = useMutation({
    mutationFn: () =>
      api.post("/api/ride-alerts", { from: params.from, to: params.to, date: params.date || "" }),
  });

  if (!params.from || !params.to) return null;

  return (
    <View
      style={{
        marginTop: spacing.md,
        gap: spacing.sm,
        padding: spacing.md,
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: colors.line,
        backgroundColor: colors.surface,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
        <View
          style={{
            width: 40,
            height: 40,
            borderRadius: 20,
            backgroundColor: colors.softBrand,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Ionicons name="notifications-outline" size={20} color={colors.brand} />
        </View>
        <View style={{ flex: 1 }}>
          <AppText weight="bold">{t("results.alertCardTitle")}</AppText>
          <AppText muted size={13}>
            {t("results.alertCardText", { route: `${params.from} ← ${params.to}` })}
          </AppText>
        </View>
      </View>
      {alert.isSuccess ? (
        <>
          <Banner type="success" message={alert.data.message} />
          <Button title={t("results.manageAlerts")} variant="ghost" onPress={() => router.push("/account/saved")} />
        </>
      ) : (
        <Button
          title={t("results.notifyMe")}
          icon="notifications-outline"
          variant="secondary"
          loading={alert.isPending}
          onPress={() => alert.mutate()}
        />
      )}
      <Banner message={alert.isError ? alert.error.message : ""} />
    </View>
  );
}

function FiltersSheet({ visible, initial, onClose, onApply }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [draft, setDraft] = useState(initial);

  const toggleTime = (value) =>
    setDraft((current) => ({
      ...current,
      timeOfDay: current.timeOfDay.includes(value)
        ? current.timeOfDay.filter((item) => item !== value)
        : [...current.timeOfDay, value],
    }));
  const toggle = (key) => setDraft((current) => ({ ...current, [key]: !current[key] }));

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose} onShow={() => setDraft(initial)}>
      <Pressable style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.4)" }} onPress={onClose} accessibilityLabel={t("common.cancel")} />
      <View style={{ backgroundColor: colors.background, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, maxHeight: "85%" }}>
        <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}>
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <AppText weight="bold" size={18} style={{ flex: 1 }}>
              {t("results.filters")}
            </AppText>
            <Pressable onPress={onClose} hitSlop={10} accessibilityLabel={t("common.cancel")}>
              <Ionicons name="close" size={24} color={colors.foreground} />
            </Pressable>
          </View>

          <FilterGroup title={t("filters.sort")}>
            {SORTS.map((value) => (
              <Chip key={value} label={t(`filters.sort_${value}`)} selected={draft.sort === value} onPress={() => setDraft((c) => ({ ...c, sort: value }))} />
            ))}
          </FilterGroup>

          <FilterGroup title={t("filters.time")}>
            {TIMES.map((value) => (
              <Chip key={value} label={t(`filters.time_${value}`)} selected={draft.timeOfDay.includes(value)} onPress={() => toggleTime(value)} />
            ))}
          </FilterGroup>

          <FilterGroup title={t("filters.other")}>
            <Chip icon="shield-checkmark-outline" label={t("filters.verified")} selected={draft.verified} onPress={() => toggle("verified")} />
            <Chip icon="flash-outline" label={t("filters.instant")} selected={draft.instant} onPress={() => toggle("instant")} />
            <Chip icon="woman-outline" label={t("filters.womenOnly")} selected={draft.womenOnly} onPress={() => toggle("womenOnly")} />
          </FilterGroup>

          <Field
            label={t("filters.maxPrice")}
            value={draft.maxPrice}
            onChangeText={(value) => setDraft((c) => ({ ...c, maxPrice: value.replace(/\D/g, "").slice(0, 9) }))}
            keyboardType="number-pad"
            placeholder={t("filters.anyPrice")}
            ltr
          />

          <View style={{ flexDirection: "row", gap: spacing.sm }}>
            <Button title={t("filters.reset")} variant="secondary" onPress={() => setDraft(EMPTY_FILTERS)} style={{ flex: 1 }} />
            <Button title={t("filters.apply")} onPress={() => onApply(draft)} style={{ flex: 2 }} />
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

function FilterGroup({ title, children }) {
  return (
    <View style={{ gap: spacing.sm }}>
      <AppText weight="medium" size={14}>
        {title}
      </AppText>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>{children}</View>
    </View>
  );
}
