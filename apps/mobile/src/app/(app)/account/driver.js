import { useState } from "react";
import { Image, Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import Ionicons from "@expo/vector-icons/Ionicons";
import { formatDate } from "@waselni/shared/format";
import { AppText, Badge, Banner, Button, Card, Field } from "../../../components/ui";
import { useAuth } from "../../../lib/auth";
import { imageForm, pickImage } from "../../../lib/images";
import { api } from "../../../lib/session";
import { radius, spacing, useTheme } from "../../../theme";
import KeyboardScroll from "../../../components/KeyboardScroll";

// توثيق السائق: رخصة القيادة وبيانات السيارة تُراجع من الإدارة، وبعد القبول
// تظهر شارة «سائق موثّق» على رحلاتك.
export default function DriverVerification() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const { user, refreshUser } = useAuth();
  const verification = user?.driverVerification || {};
  const status = verification.status || "none";
  const canSubmit = status === "none" || status === "rejected";

  const [licenseNumber, setLicenseNumber] = useState(verification.licenseNumber || "");
  const [carType, setCarType] = useState(user?.vehicle?.type || "");
  const [carModel, setCarModel] = useState(user?.vehicle?.model || "");
  const [carColor, setCarColor] = useState(user?.vehicle?.color || "");
  const [plateNumber, setPlateNumber] = useState(user?.vehicle?.plate || "");
  const [image, setImage] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);
  const [photoError, setPhotoError] = useState("");

  async function capture(source) {
    setPhotoError("");
    try {
      const picked = await pickImage(source, "license", { cameraPermission: t("account.cameraPermission") });
      if (picked) setImage(picked);
    } catch (error) {
      setPhotoError(error.message);
    }
  }

  async function submit() {
    setNotice(null);
    if (![licenseNumber, carType, carModel, carColor, plateNumber].every((value) => value.trim())) {
      setNotice({ type: "error", message: t("driver.needAll") });
      return;
    }
    if (!image) {
      setNotice({ type: "error", message: t("driver.needPhoto") });
      return;
    }

    setBusy(true);
    try {
      const data = await api.post(
        "/api/driver-verification",
        imageForm(image, "licenseImage", {
          licenseNumber: licenseNumber.trim(),
          carType: carType.trim(),
          carModel: carModel.trim(),
          carColor: carColor.trim(),
          plateNumber: plateNumber.trim(),
        }),
      );
      await refreshUser();
      setNotice({ type: "success", message: data.message });
    } catch (error) {
      setNotice({ type: "error", message: error.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardScroll
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxl }}
      keyboardShouldPersistTaps="handled"
    >
      <Card>
        <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
          <Ionicons name="shield-checkmark" size={28} color={status === "approved" ? colors.success : colors.brand} />
          <AppText weight="bold" size={18} style={{ flex: 1 }}>
            {t("driver.title")}
          </AppText>
          <Badge
            tone={{ none: "neutral", pending: "amber", approved: "green", rejected: "red" }[status]}
            label={t(`driver.status_${status}`)}
          />
        </View>
        <AppText muted size={14}>
          {t(`driver.text_${status}`)}
        </AppText>
        {status === "rejected" && Boolean(verification.note) && <Banner type="warning" message={verification.note} />}
        {status === "pending" && Boolean(verification.submittedAt) && (
          <AppText muted size={13}>
            {t("driver.submittedAt", { date: formatDate(verification.submittedAt) })}
          </AppText>
        )}
      </Card>

      {canSubmit && (
        <>
          <Card>
            <AppText weight="bold" size={17}>
              {t("driver.license")}
            </AppText>
            <Field label={t("driver.licenseNumber")} value={licenseNumber} onChangeText={setLicenseNumber} ltr maxLength={40} />
            {image ? (
              <View style={{ gap: spacing.sm }}>
                <Image
                  source={{ uri: image.uri }}
                  style={{ width: "100%", aspectRatio: image.width / image.height, borderRadius: radius.md, backgroundColor: colors.surface2 }}
                  resizeMode="contain"
                />
                <View style={{ flexDirection: "row", gap: spacing.sm }}>
                  <Button title={t("driver.retake")} icon="camera-outline" variant="secondary" onPress={() => capture("camera")} style={{ flex: 1 }} />
                  <Button title={t("driver.remove")} variant="ghost" onPress={() => setImage(null)} style={{ flex: 1 }} />
                </View>
              </View>
            ) : (
              <Pressable
                onPress={() => capture("camera")}
                accessibilityRole="button"
                style={{
                  borderWidth: 2,
                  borderStyle: "dashed",
                  borderColor: colors.lineStrong,
                  borderRadius: radius.md,
                  padding: spacing.xl,
                  alignItems: "center",
                  gap: spacing.sm,
                }}
              >
                <Ionicons name="camera-outline" size={36} color={colors.brand} />
                <AppText weight="semibold">{t("driver.capture")}</AppText>
                <AppText muted size={13} center>
                  {t("driver.captureHint")}
                </AppText>
              </Pressable>
            )}
            <Banner message={photoError} />
            {!image && <Button title={t("driver.fromLibrary")} variant="ghost" icon="images-outline" onPress={() => capture("library")} />}
          </Card>

          <Card>
            <AppText weight="bold" size={17}>
              {t("create.car")}
            </AppText>
            <Field label={t("create.carType")} value={carType} onChangeText={setCarType} placeholder={t("create.carTypePlaceholder")} maxLength={60} />
            <Field label={t("create.carModel")} value={carModel} onChangeText={setCarModel} placeholder="Toyota Corolla 2022" maxLength={60} />
            <Field label={t("create.carColor")} value={carColor} onChangeText={setCarColor} placeholder={t("create.carColorPlaceholder")} maxLength={40} />
            <Field label={t("driver.plate")} value={plateNumber} onChangeText={setPlateNumber} ltr maxLength={20} />
          </Card>

          <AppText muted size={13}>
            {t("driver.privacy")}
          </AppText>
          {notice && <Banner type={notice.type} message={notice.message} />}
          <Button title={t("driver.submit")} onPress={submit} loading={busy} />
        </>
      )}

      {!canSubmit && notice && <Banner type={notice.type} message={notice.message} />}
      {status === "approved" && <Button title={t("create.newRide")} icon="car-outline" onPress={() => router.push("/rides/new")} />}
    </KeyboardScroll>
  );
}
