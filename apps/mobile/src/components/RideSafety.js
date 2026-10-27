import { useState } from "react";
import { Linking, Modal, Pressable, Share, View } from "react-native";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as Location from "expo-location";
import { formatTime } from "@waselni/shared/format";
import { AppText, Banner, Button, Card } from "./ui";
import RouteMap from "./RouteMap";
import { useAuth } from "../lib/auth";
import { hasCoordinates } from "../lib/geo";
import { useDriverLocation } from "../lib/liveLocation";
import { mapsAvailable } from "../lib/maps";
import { api } from "../lib/session";
import { startTracking, stopTracking, trackingAvailable, useTrackingState } from "../lib/tracking";
import { useNow } from "../lib/useNow";
import { radius, spacing, useTheme } from "../theme";

// رقم الطوارئ في سوريا، كما في الموقع (SafetyTools.js).
export const EMERGENCY_NUMBER = "112";
// السائق يبدأ المشاركة قبل الانطلاق بثلاث ساعات على الأكثر (حد الخادم).
const SHARING_LEAD_MS = 3 * 60 * 60 * 1000;

function mapsLink({ lat, lng }) {
  return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
}

// موقع الجهاز إن سمح المستخدم خلال ثوانٍ؛ زر الطوارئ لا ينتظر أكثر من ذلك.
async function currentPosition(timeout = 5000) {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== "granted") return null;
    const position = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
      new Promise((resolve) => setTimeout(() => resolve(null), timeout)),
    ]);
    const coords = (position || (await Location.getLastKnownPositionAsync()))?.coords;
    return coords ? { lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy } : null;
  } catch {
    return null;
  }
}

function sinceLabel(date, now, t) {
  if (!date) return "";
  const seconds = Math.max(0, Math.round((now - new Date(date).getTime()) / 1000));
  return seconds < 60 ? t("tracking.justNow") : t("tracking.at", { time: formatTime(date) });
}

/** بطاقة السائق: بدء مشاركة موقعه المباشر وإيقافها. */
export function SharingCard({ ride }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const tracking = useTrackingState();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const now = useNow(15 * 1000);
  const active = tracking.rideId === ride._id;
  const tooEarly = new Date(ride.date).getTime() - now > SHARING_LEAD_MS;

  async function start() {
    setError("");
    setBusy(true);
    try {
      await startTracking(ride, {
        permission: t("tracking.permission"),
        notificationTitle: t("tracking.notificationTitle"),
        notificationBody: t("tracking.notificationBody", { from: ride.from, to: ride.to }),
      });
    } catch (startError) {
      setError(startError.message);
    } finally {
      setBusy(false);
    }
  }

  async function stop() {
    setBusy(true);
    await stopTracking();
    setBusy(false);
  }

  return (
    <Card>
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
        <Ionicons name="navigate-circle" size={26} color={active ? colors.success : colors.brand} />
        <AppText weight="bold" size={17} style={{ flex: 1 }}>
          {t("tracking.shareTitle")}
        </AppText>
        {active && (
          <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: tracking.waiting ? colors.warning : colors.success }} />
        )}
      </View>

      {!trackingAvailable ? (
        <AppText muted size={14}>
          {t("tracking.needBuild")}
        </AppText>
      ) : active ? (
        <>
          <AppText size={14}>
            {tracking.waiting
              ? t("tracking.waitingNetwork")
              : tracking.lastSentAt
                ? t("tracking.sharingSince", { since: sinceLabel(tracking.lastSentAt, now, t) })
                : t("tracking.starting")}
          </AppText>
          <AppText muted size={13}>
            {t("tracking.keepOpen")}
          </AppText>
          <Button title={t("tracking.stop")} icon="stop-circle-outline" variant="danger" onPress={stop} loading={busy} />
        </>
      ) : (
        <>
          <AppText muted size={14}>
            {tooEarly ? t("tracking.tooEarly") : t("tracking.shareText")}
          </AppText>
          <Button title={t("tracking.start")} icon="navigate-outline" onPress={start} loading={busy} disabled={tooEarly} />
        </>
      )}
      <Banner message={error || (!active ? tracking.error : "")} />
    </Card>
  );
}

/** بطاقة الراكب المقبول: موقع السائق المباشر على الخريطة. */
export function LiveLocationCard({ ride }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const live = useDriverLocation(ride._id, true);
  const now = useNow(15 * 1000);
  const position = live?.active ? live.location : null;

  const points = [
    hasCoordinates(ride.fromLocation) && { ...ride.fromLocation, kind: "from" },
    hasCoordinates(ride.toLocation) && { ...ride.toLocation, kind: "to" },
    position && { lat: position.lat, lng: position.lng, kind: "car" },
  ].filter(Boolean);

  return (
    <Card>
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
        <Ionicons name="car-sport-outline" size={24} color={colors.brand} />
        <AppText weight="bold" size={17} style={{ flex: 1 }}>
          {t("tracking.liveTitle")}
        </AppText>
        {position && (
          <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: live.stale ? colors.warning : colors.success }} />
        )}
      </View>
      <AppText muted={!position} size={14}>
        {!position
          ? t("tracking.notSharing")
          : live.stale
            ? t("tracking.stale", { since: sinceLabel(live.updatedAt, now, t) })
            : t("tracking.driverSharing", { since: sinceLabel(live.updatedAt, now, t) })}
      </AppText>
      {position && mapsAvailable && <RouteMap points={points} height={240} />}
      {position && (
        <Button
          title={t("tracking.openMaps")}
          icon="map-outline"
          variant="secondary"
          onPress={() => Linking.openURL(mapsLink(position))}
        />
      )}
    </Card>
  );
}

/** مشاركة الرحلة مع العائلة برابط تتبع يفتح دون حساب حتى نهاية الرحلة. */
export function FamilyShare({ ride }) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);

  async function share() {
    setBusy(true);
    setNotice(null);
    try {
      const { url } = await api.post(`/api/rides/${ride._id}/share-link`, {});
      await Share.share({ message: `${t("safety.shareText", { from: ride.from, to: ride.to })}\n${url}` });
    } catch (error) {
      setNotice({ type: "error", message: error.message });
    } finally {
      setBusy(false);
    }
  }

  async function revoke() {
    setBusy(true);
    try {
      const data = await api.del(`/api/rides/${ride._id}/share-link`);
      setNotice({ type: "success", message: data.message });
    } catch (error) {
      setNotice({ type: "error", message: error.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={{ gap: spacing.sm }}>
      <AppText weight="semibold">{t("safety.familyTitle")}</AppText>
      <AppText muted size={13}>
        {t("safety.familyText")}
      </AppText>
      <View style={{ flexDirection: "row", gap: spacing.sm }}>
        <Button title={t("safety.share")} icon="share-social-outline" onPress={share} loading={busy} style={{ flex: 2 }} />
        <Button title={t("safety.revoke")} variant="ghost" onPress={revoke} disabled={busy} style={{ flex: 1 }} />
      </View>
      {notice && <Banner type={notice.type} message={notice.message} />}
    </View>
  );
}

/**
 * زر الطوارئ أثناء الرحلة. الاتصال بالشرطة لا ينتظر الخادم؛ التنبيه للإدارة
 * ولجهة الطوارئ يُرسل في الوقت نفسه بموقع الهاتف.
 */
export function SosButton({ ride }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState({ status: "idle", message: "", url: "" });
  const hasContact = Boolean(user?.emergencyContact?.phone);

  async function sendAlert() {
    if (result.status === "sending" || result.status === "sent") return;
    setResult({ status: "sending", message: "", url: "" });
    const location = await currentPosition();
    try {
      const data = await api.post(`/api/rides/${ride._id}/sos`, location ? { location } : {});
      setResult({ status: "sent", message: data.message, url: data.trackingUrl || "" });
    } catch (error) {
      setResult({
        status: "error",
        message: error.status === 0 ? t("safety.sosOffline", { number: EMERGENCY_NUMBER }) : error.message,
        url: "",
      });
    }
  }

  function callEmergency() {
    Linking.openURL(`tel:${EMERGENCY_NUMBER}`);
    sendAlert();
  }

  return (
    <>
      <Button title={t("safety.sos")} icon="warning" variant="danger" onPress={() => setOpen(true)} />
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)} statusBarTranslucent>
        <Pressable
          onPress={() => setOpen(false)}
          style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "center", padding: spacing.lg }}
        >
          <Pressable
            onPress={() => {}}
            style={{ backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
              <Ionicons name="warning" size={26} color={colors.danger} />
              <AppText weight="bold" size={19} color={colors.textRed}>
                {t("safety.sosTitle")}
              </AppText>
            </View>
            <AppText muted size={14}>
              {hasContact ? t("safety.sosTextContact") : t("safety.sosText")}
            </AppText>
            <Button title={t("safety.call", { number: EMERGENCY_NUMBER })} icon="call" variant="danger" onPress={callEmergency} />
            <Button
              title={
                result.status === "sending"
                  ? t("safety.sending")
                  : result.status === "sent"
                    ? t("safety.sent")
                    : t("safety.alertOnly")
              }
              variant="secondary"
              onPress={sendAlert}
              disabled={result.status === "sending" || result.status === "sent"}
            />
            {Boolean(result.message) && (
              <Banner type={result.status === "sent" ? "success" : "error"} message={result.message} />
            )}
            {Boolean(result.url) && (
              <Button
                title={t("safety.sendLink")}
                icon="share-social-outline"
                variant="secondary"
                onPress={() => Share.share({ message: `${t("safety.helpText")}\n${result.url}` })}
              />
            )}
            {!hasContact && (
              <Pressable
                onPress={() => {
                  setOpen(false);
                  router.navigate("/profile");
                }}
              >
                <AppText size={13} color={colors.brand}>
                  {t("safety.addContact")}
                </AppText>
              </Pressable>
            )}
            <Button title={t("safety.close")} variant="ghost" onPress={() => setOpen(false)} />
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}
