import { useState } from "react";
import { Modal, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { useTranslation } from "react-i18next";
import * as Location from "expo-location";
import { AppText, Banner, Button, Field } from "./ui";
import PointPicker from "./PointPicker";
import { mapsAvailable } from "../lib/maps";
import { radius, spacing, useTheme } from "../theme";

const LOCATION_TIMEOUT_MS = 15000;

function withTimeout(promise, ms) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), ms)),
  ]);
}

/**
 * مشاركة نقطة الالتقاء: موقع الهاتف الحالي مع وصف اختياري، أو نقطة على
 * الخريطة (نسخة التطوير فقط؛ في Expo Go يبقى الموقع الحالي).
 * onSend({ lat, lng, label })
 */
export default function MeetingPointSheet({ visible, onClose, onSend }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [label, setLabel] = useState("");
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState("");
  const [mapOpen, setMapOpen] = useState(false);

  function close() {
    if (locating) return;
    setError("");
    onClose();
  }

  async function shareLocation() {
    setError("");
    setLocating(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        setError(t("chat.locationDenied"));
        return;
      }
      const position = await withTimeout(
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
        LOCATION_TIMEOUT_MS,
      ).catch(() => Location.getLastKnownPositionAsync());
      if (!position) {
        setError(t("chat.locationFailed"));
        return;
      }
      onSend({
        lat: position.coords.latitude,
        lng: position.coords.longitude,
        label: label.trim(),
      });
      setLabel("");
    } catch {
      setError(t("chat.locationFailed"));
    } finally {
      setLocating(false);
    }
  }

  if (mapOpen) {
    return (
      <PointPicker
        title={t("chat.pointTitle")}
        initial={{ name: label.trim() }}
        nameRequired={false}
        onClose={() => setMapOpen(false)}
        onPick={(place) => {
          setMapOpen(false);
          setLabel("");
          onSend({ lat: place.lat, lng: place.lng, label: place.name.slice(0, 120) });
        }}
      />
    );
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close} statusBarTranslucent navigationBarTranslucent>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1, justifyContent: "flex-end" }}>
        <Pressable onPress={close} style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.4)" }} accessibilityLabel={t("common.cancel")} />
        <View
          style={{
            backgroundColor: colors.surface,
            borderTopLeftRadius: radius.lg,
            borderTopRightRadius: radius.lg,
            padding: spacing.lg,
            paddingBottom: Math.max(insets.bottom, spacing.lg),
            gap: spacing.md,
          }}
        >
          <AppText weight="bold" size={18}>
            {t("chat.pointTitle")}
          </AppText>
          <AppText muted size={14}>
            {t("chat.pointText")}
          </AppText>
          <Field
            label={t("chat.pointLabel")}
            placeholder={t("chat.pointPlaceholder")}
            value={label}
            onChangeText={setLabel}
            maxLength={120}
          />
          <Banner message={error} />
          <Button title={t("chat.shareLocation")} icon="navigate-outline" loading={locating} onPress={shareLocation} />
          {mapsAvailable && (
            <Button title={t("chat.pickOnMap")} icon="map-outline" variant="secondary" onPress={() => setMapOpen(true)} disabled={locating} />
          )}
          <Button title={t("common.cancel")} variant="ghost" onPress={close} disabled={locating} />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
