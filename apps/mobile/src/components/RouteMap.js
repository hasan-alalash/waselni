import { View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { MapLibre, boundsOf, mapStyle, toLngLat } from "../lib/maps";
import { radius, useTheme } from "../theme";

const PIN_COLORS = { from: "success", to: "danger", stop: "brand" };

/** دبوس على الخريطة. kind: from | to | stop */
export function MapPin({ kind = "stop", size = 34 }) {
  const { colors } = useTheme();
  if (kind === "car") {
    // موقع السائق المباشر: دائرة بارزة بدل الدبوس.
    return (
      <View
        style={{
          width: 38,
          height: 38,
          borderRadius: 19,
          backgroundColor: colors.brand,
          borderWidth: 3,
          borderColor: "#ffffff",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Ionicons name="car-sport" size={20} color={colors.onBrand} />
      </View>
    );
  }
  return <Ionicons name="location" size={size} color={colors[PIN_COLORS[kind]] || colors.brand} />;
}

/**
 * خريطة للعرض فقط: دبابيس النقاط وخط المسار.
 * points: [{ lat, lng, kind }]، positions: [[lat, lng], ...] من fetchRoute.
 * لا تُرسم شيئاً في Expo Go (MapLibre غير متوفرة).
 */
export default function RouteMap({ points, positions = [], height = 220, style }) {
  const { colors } = useTheme();
  if (!MapLibre || points.length === 0) return null;
  const { Map, Camera, Marker, GeoJSONSource, Layer } = MapLibre;
  // موقع السيارة ليس جزءاً من المسار.
  const stops = points.filter((point) => point.kind !== "car");

  const line = {
    type: "Feature",
    properties: {},
    geometry: {
      type: "LineString",
      coordinates: positions.length > 1 ? positions.map(([lat, lng]) => [lng, lat]) : stops.map(toLngLat),
    },
  };
  const camera =
    points.length > 1
      ? { bounds: boundsOf(points), padding: { top: 48, bottom: 24, left: 32, right: 32 } }
      : { center: toLngLat(points[0]), zoom: 11 };

  return (
    <View style={[{ height, borderRadius: radius.lg, overflow: "hidden", borderWidth: 1, borderColor: colors.line }, style]}>
      <Map style={{ flex: 1 }} mapStyle={mapStyle} logo={false} attributionPosition={{ bottom: 4, left: 4 }} compass={false}>
        <Camera {...camera} duration={400} />
        {stops.length > 1 && (
          <GeoJSONSource id="route" data={line}>
            <Layer
              type="line"
              id="route-line"
              paint={{ "line-color": colors.brand, "line-width": 4, "line-opacity": 0.85 }}
              layout={{ "line-cap": "round", "line-join": "round" }}
            />
          </GeoJSONSource>
        )}
        {points.map((point, index) => (
          <Marker
            key={`${point.kind}-${index}`}
            id={`pin-${index}`}
            lngLat={toLngLat(point)}
            anchor={point.kind === "car" ? "center" : "bottom"}
          >
            <View>
              <MapPin kind={point.kind} size={point.kind === "stop" ? 26 : 34} />
            </View>
          </Marker>
        ))}
      </Map>
    </View>
  );
}
