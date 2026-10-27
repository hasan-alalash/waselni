import { useRef, useState } from "react";
import { ActivityIndicator, Modal, Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as Location from "expo-location";
import { AppText, Banner, Button, Field } from "./ui";
import { MapPin } from "./RouteMap";
import { MapLibre, SYRIA_CENTER, mapStyle, toLngLat } from "../lib/maps";
import { hasCoordinates, reverseGeocode, searchPlaces } from "../lib/geo";
import { radius, spacing, useTheme } from "../theme";

/**
 * اختيار نقطة على الخريطة بملء الشاشة: بحث بالاسم (عند الضغط فقط)، موقعي
 * الحالي، أو لمس الخريطة. الاسم يُقترح من الإحداثيات ويمكن تعديله.
 * onPick({ lat, lng, name })، kind يحدد لون الدبوس (from | to | stop).
 */
// تُركَّب عند الفتح فقط ({open && <PointPicker />})، فتبدأ حالتها من initial كل مرة.
export default function PointPicker({ title, kind = "stop", initial, nameRequired = true, onPick, onClose }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const start = hasCoordinates(initial) ? { lat: initial.lat, lng: initial.lng } : null;
  const [point, setPoint] = useState(start);
  const [name, setName] = useState(initial?.name || "");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [camera, setCamera] = useState(start ? { center: toLngLat(start), zoom: 13 } : { center: SYRIA_CENTER, zoom: 6 });
  // آخر نقطة طُلب اسمها، حتى لا يكتب رد قديم فوق اسم نقطة أحدث.
  const lookup = useRef(0);

  if (!MapLibre) return null;
  const { Map, Camera, Marker } = MapLibre;

  async function choose(lat, lng, knownName) {
    setPoint({ lat, lng });
    setResults([]);
    setError("");
    if (knownName) {
      setName(knownName);
      return;
    }
    const id = ++lookup.current;
    setBusy("name");
    const found = await reverseGeocode(lat, lng);
    if (id !== lookup.current) return;
    setBusy("");
    if (found) setName(found);
  }

  async function search() {
    const text = query.trim();
    if (!text) return;
    setBusy("search");
    setError("");
    const places = await searchPlaces(text);
    setBusy("");
    setResults(places);
    if (places.length === 0) setError(t("map.noResults"));
  }

  async function useMyLocation() {
    setBusy("locate");
    setError("");
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        setError(t("chat.locationDenied"));
        return;
      }
      const position =
        (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }).catch(() => null)) ||
        (await Location.getLastKnownPositionAsync());
      if (!position) {
        setError(t("chat.locationFailed"));
        return;
      }
      const { latitude: lat, longitude: lng } = position.coords;
      setCamera({ center: [lng, lat], zoom: 15 });
      setBusy("");
      await choose(lat, lng);
    } finally {
      setBusy((current) => (current === "locate" ? "" : current));
    }
  }

  function confirm() {
    if (!point) {
      setError(t("map.tapToPick"));
      return;
    }
    if (nameRequired && !name.trim()) {
      setError(t("map.nameRequired"));
      return;
    }
    onPick({ ...point, name: name.trim() });
  }

  return (
    <Modal visible animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, padding: spacing.md }}>
          <Pressable onPress={onClose} hitSlop={8} accessibilityRole="button" accessibilityLabel={t("common.cancel")}>
            <Ionicons name="close" size={26} color={colors.foreground} />
          </Pressable>
          <AppText weight="bold" size={18} style={{ flex: 1 }}>
            {title}
          </AppText>
        </View>

        <View style={{ flexDirection: "row", gap: spacing.sm, paddingHorizontal: spacing.md }}>
          <Field
            value={query}
            onChangeText={setQuery}
            placeholder={t("map.searchPlaceholder")}
            returnKeyType="search"
            onSubmitEditing={search}
            style={{ flex: 1 }}
          />
          <Pressable
            onPress={search}
            accessibilityRole="button"
            accessibilityLabel={t("map.search")}
            style={{ width: 50, borderRadius: radius.md, backgroundColor: colors.brand, alignItems: "center", justifyContent: "center" }}
          >
            {busy === "search" ? <ActivityIndicator color={colors.onBrand} /> : <Ionicons name="search" size={20} color={colors.onBrand} />}
          </Pressable>
        </View>

        {results.length > 0 && (
          <ScrollView
            style={{ maxHeight: 220, marginHorizontal: spacing.md, marginTop: spacing.sm }}
            keyboardShouldPersistTaps="handled"
          >
            {results.map((place) => (
              <Pressable
                key={`${place.lat},${place.lng}`}
                onPress={() => {
                  setCamera({ center: [place.lng, place.lat], zoom: 14 });
                  choose(place.lat, place.lng, place.name);
                }}
                style={{ paddingVertical: spacing.sm, borderBottomWidth: 1, borderColor: colors.line }}
              >
                <AppText weight="medium">{place.name}</AppText>
                {Boolean(place.detail) && (
                  <AppText muted size={12} numberOfLines={1}>
                    {place.detail}
                  </AppText>
                )}
              </Pressable>
            ))}
          </ScrollView>
        )}

        <View style={{ flex: 1, margin: spacing.md, borderRadius: radius.lg, overflow: "hidden", borderWidth: 1, borderColor: colors.line }}>
          <Map
            style={{ flex: 1 }}
            mapStyle={mapStyle}
            logo={false}
            compass={false}
            onPress={(event) => {
              const [lng, lat] = event.nativeEvent.lngLat;
              choose(lat, lng);
            }}
          >
            <Camera {...camera} duration={500} />
            {point && (
              <Marker id="picked" lngLat={toLngLat(point)} anchor="bottom">
                <View>
                  <MapPin kind={kind} size={40} />
                </View>
              </Marker>
            )}
          </Map>
          <Pressable
            onPress={useMyLocation}
            accessibilityRole="button"
            accessibilityLabel={t("map.myLocation")}
            style={{
              position: "absolute",
              bottom: spacing.md,
              end: spacing.md,
              width: 46,
              height: 46,
              borderRadius: 23,
              backgroundColor: colors.surface,
              alignItems: "center",
              justifyContent: "center",
              borderWidth: 1,
              borderColor: colors.line,
            }}
          >
            {busy === "locate" ? <ActivityIndicator color={colors.brand} /> : <Ionicons name="locate" size={22} color={colors.brand} />}
          </Pressable>
        </View>

        <View style={{ paddingHorizontal: spacing.md, paddingBottom: spacing.md, gap: spacing.sm }}>
          {!point ? (
            <AppText muted size={14} center>
              {t("map.tapToPick")}
            </AppText>
          ) : (
            <Field
              label={t("map.placeName")}
              value={name}
              onChangeText={setName}
              placeholder={busy === "name" ? t("map.findingName") : t("map.placeNamePlaceholder")}
              maxLength={120}
            />
          )}
          <Banner message={error} />
          <Button title={t("map.confirm")} icon="checkmark" onPress={confirm} disabled={busy === "name"} />
        </View>
      </SafeAreaView>
    </Modal>
  );
}
