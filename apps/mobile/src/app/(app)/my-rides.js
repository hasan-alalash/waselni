import { FlatList, View } from "react-native";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { rideStatusLabels } from "@waselni/shared/format";
import { Badge, Button } from "../../components/ui";
import TripsSwitcher from "../../components/TripsSwitcher";
import RideCard from "../../components/RideCard";
import { ListEmpty, ListFooter } from "../../components/ListStates";
import { useCursorList } from "../../lib/useCursorList";
import { useTrackingState } from "../../lib/tracking";
import { spacing, useTheme } from "../../theme";
import { RevealCell } from "../../components/motion";

const STATUS_TONES = { active: "green", completed: "neutral", cancelled: "red" };

// رحلات السائق: منها يفتح الرحلة ليبدأ مشاركة موقعه أو يرى طلباتها.
export default function MyRides() {
  const router = useRouter();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const tracking = useTrackingState();
  const list = useCursorList(["my-rides"], "/api/rides/my-rides", "rides");

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.md }}>
        <TripsSwitcher active="my-rides" />
      </View>
      <FlatList
        CellRendererComponent={RevealCell}
        data={list.items}
        keyExtractor={(ride) => ride._id}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, flexGrow: 1 }}
        onEndReached={list.loadMore}
        onEndReachedThreshold={0.5}
        refreshing={list.isRefetching && !list.isFetchingNextPage}
        onRefresh={() => list.refetch()}
        ListEmptyComponent={
          <ListEmpty query={list} icon="car-outline" title={t("myRides.empty")}>
            <Button title={t("create.newRide")} onPress={() => router.push("/rides/new")} />
          </ListEmpty>
        }
        ListFooterComponent={<ListFooter query={list} />}
        renderItem={({ item }) => (
          <View style={{ gap: spacing.xs }}>
            <View style={{ flexDirection: "row", gap: spacing.sm }}>
              <Badge tone={STATUS_TONES[item.status] || "neutral"} label={rideStatusLabels[item.status] || item.status} />
              {tracking.rideId === item._id && <Badge tone="brand" icon="navigate" label={t("tracking.badge")} />}
            </View>
            <RideCard ride={item} onPress={() => router.push({ pathname: "/rides/[id]", params: { id: item._id } })} />
          </View>
        )}
      />
    </View>
  );
}
