import { useState } from "react";
import { Alert, Pressable, Switch, View } from "react-native";
import { useTranslation } from "react-i18next";
import Ionicons from "@expo/vector-icons/Ionicons";
import { AppText, Avatar, Banner, Button, Card, Field, Segmented } from "../../../components/ui";
import { useAuth } from "../../../lib/auth";
import { imageForm, pickImage } from "../../../lib/images";
import { mediaUrl } from "../../../lib/media";
import { api } from "../../../lib/session";
import { spacing, useTheme } from "../../../theme";
import KeyboardScroll from "../../../components/KeyboardScroll";

// تعديل الملف الشخصي. PATCH /api/profile يستبدل الحقول: تُرسل كلها دائماً.
export default function EditProfile() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { user, setUser, refreshUser } = useAuth();

  const [name, setName] = useState(user?.name || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [city, setCity] = useState(user?.city || "");
  const [bio, setBio] = useState(user?.bio || "");
  const [gender, setGender] = useState(user?.gender || "");
  const [contactName, setContactName] = useState(user?.emergencyContact?.name || "");
  const [contactPhone, setContactPhone] = useState(user?.emergencyContact?.phone || "");
  const [showEmail, setShowEmail] = useState(user?.privacy?.showEmail !== false);
  const [showPhone, setShowPhone] = useState(user?.privacy?.showPhone === true);
  const [saving, setSaving] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [notice, setNotice] = useState(null);
  const [photoError, setPhotoError] = useState("");
  const genderLocked = Boolean(user?.gender);

  async function save() {
    setNotice(null);
    if (!name.trim()) {
      setNotice({ type: "error", message: t("account.nameRequired") });
      return;
    }
    // اسم وهاتف الطوارئ معاً أو كلاهما فارغ (قاعدة الخادم).
    if (Boolean(contactName.trim()) !== Boolean(contactPhone.trim())) {
      setNotice({ type: "error", message: t("account.contactBoth") });
      return;
    }

    setSaving(true);
    try {
      const data = await api.patch("/api/profile", {
        name: name.trim(),
        phone: phone.trim(),
        city: city.trim(),
        bio: bio.trim(),
        // غياب الصورة يحذفها، فتُرسل الحالية.
        profileImage: user?.profileImage || "",
        ...(genderLocked || !gender ? {} : { gender }),
        emergencyContact: { name: contactName.trim(), phone: contactPhone.trim() },
        privacy: { showEmail, showPhone },
      });
      setUser(data.user);
      setNotice({ type: "success", message: data.message });
    } catch (error) {
      setNotice({ type: "error", message: error.message });
    } finally {
      setSaving(false);
    }
  }

  async function changePhoto(source) {
    setPhotoError("");
    setPhotoBusy(true);
    try {
      const image = await pickImage(source, "profile", { cameraPermission: t("account.cameraPermission") });
      if (!image) return;
      await api.post("/api/profile/image", imageForm(image, "file"));
      await refreshUser();
    } catch (error) {
      setPhotoError(error.message);
    } finally {
      setPhotoBusy(false);
    }
  }

  async function removePhoto() {
    setPhotoError("");
    setPhotoBusy(true);
    try {
      const data = await api.patch("/api/profile", {
        name: user.name,
        phone: user.phone || "",
        city: user.city || "",
        bio: user.bio || "",
        profileImage: "",
      });
      setUser(data.user);
    } catch (error) {
      setPhotoError(error.message);
    } finally {
      setPhotoBusy(false);
    }
  }

  // أندرويد يعرض 3 أزرار كحد أقصى في التنبيه: الإلغاء بلمس خارجه.
  function photoOptions() {
    Alert.alert(
      t("account.photo"),
      undefined,
      [
        { text: t("account.takePhoto"), onPress: () => changePhoto("camera") },
        { text: t("account.choosePhoto"), onPress: () => changePhoto("library") },
        user?.profileImage
          ? { text: t("account.removePhoto"), style: "destructive", onPress: removePhoto }
          : { text: t("common.cancel"), style: "cancel" },
      ],
      { cancelable: true },
    );
  }

  return (
    <KeyboardScroll
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxl }}
      keyboardShouldPersistTaps="handled"
    >
      <View style={{ alignItems: "center", gap: spacing.sm }}>
        <Pressable onPress={photoOptions} disabled={photoBusy} accessibilityRole="button" accessibilityLabel={t("account.photo")}>
          <Avatar uri={mediaUrl(user?.profileImage)} size={96} />
          <View
            style={{
              position: "absolute",
              bottom: 0,
              end: 0,
              width: 32,
              height: 32,
              borderRadius: 16,
              backgroundColor: colors.brand,
              alignItems: "center",
              justifyContent: "center",
              borderWidth: 2,
              borderColor: colors.background,
            }}
          >
            <Ionicons name={photoBusy ? "hourglass-outline" : "camera"} size={16} color={colors.onBrand} />
          </View>
        </Pressable>
        <AppText muted size={13}>
          {t("account.photoHint")}
        </AppText>
        {Boolean(photoError) && <Banner message={photoError} />}
      </View>

      <Card>
        <Field label={t("auth.name")} value={name} onChangeText={setName} maxLength={80} />
        <Field
          label={t("auth.phone")}
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          ltr
          maxLength={30}
          hint={user?.phone && user.phone === phone ? (user.phoneVerified ? t("account.phoneVerified") : t("account.phoneNotVerified")) : t("auth.phoneHint")}
        />
        <PhoneVerification user={user} unchanged={phone.trim() === (user?.phone || "")} onVerified={refreshUser} />
        <Field label={t("account.city")} value={city} onChangeText={setCity} maxLength={80} />
        <Field
          label={t("account.bio")}
          value={bio}
          onChangeText={setBio}
          multiline
          maxLength={500}
          placeholder={t("account.bioPlaceholder")}
        />
        {genderLocked ? (
          <AppText muted size={14}>
            {t("auth.gender")}: {user.gender === "female" ? t("auth.female") : t("auth.male")} · {t("account.genderLocked")}
          </AppText>
        ) : (
          <Segmented
            label={t("auth.gender")}
            hint={t("auth.genderHint")}
            options={[
              ["male", t("auth.male")],
              ["female", t("auth.female")],
            ]}
            value={gender}
            onChange={setGender}
          />
        )}
      </Card>

      <Card>
        <AppText weight="bold" size={17}>
          {t("account.emergency")}
        </AppText>
        <AppText muted size={13}>
          {t("account.emergencyText")}
        </AppText>
        <Field label={t("account.contactName")} value={contactName} onChangeText={setContactName} maxLength={80} />
        <Field
          label={t("account.contactPhone")}
          value={contactPhone}
          onChangeText={setContactPhone}
          keyboardType="phone-pad"
          ltr
          maxLength={30}
        />
      </Card>

      <Card>
        <AppText weight="bold" size={17}>
          {t("account.privacy")}
        </AppText>
        <ToggleRow label={t("account.showEmail")} value={showEmail} onChange={setShowEmail} />
        <ToggleRow label={t("account.showPhone")} value={showPhone} onChange={setShowPhone} />
        <AppText muted size={13}>
          {t("account.privacyHint")}
        </AppText>
      </Card>

      {notice && <Banner type={notice.type} message={notice.message} />}
      <Button title={t("common.save")} onPress={save} loading={saving} />
    </KeyboardScroll>
  );
}

function ToggleRow({ label, value, onChange }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
      <AppText style={{ flex: 1 }}>{label}</AppText>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: colors.brand, false: colors.lineStrong }} thumbColor={colors.surface} />
    </View>
  );
}

// توثيق الهاتف برمز نصي: يظهر لرقم محفوظ غير موثّق فقط.
function PhoneVerification({ user, unchanged, onVerified }) {
  const { t } = useTranslation();
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);

  if (!user?.phone || user.phoneVerified || !unchanged) return null;

  async function send() {
    setBusy(true);
    setNotice(null);
    try {
      const data = await api.post("/api/profile/phone-verification", {});
      setSent(true);
      setNotice({ type: "success", message: data.message });
    } catch (error) {
      setNotice({ type: "error", message: error.message });
    } finally {
      setBusy(false);
    }
  }

  async function confirm() {
    setBusy(true);
    setNotice(null);
    try {
      await api.put("/api/profile/phone-verification", { code });
      await onVerified();
    } catch (error) {
      setNotice({ type: "error", message: error.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={{ gap: spacing.sm }}>
      {sent && (
        <Field
          label={t("account.phoneCode")}
          value={code}
          onChangeText={(value) => setCode(value.replace(/\D/g, "").slice(0, 6))}
          keyboardType="number-pad"
          ltr
          maxLength={6}
        />
      )}
      {notice && <Banner type={notice.type} message={notice.message} />}
      <View style={{ flexDirection: "row", gap: spacing.sm }}>
        <Button
          title={sent ? t("auth.resend") : t("account.verifyPhone")}
          variant="secondary"
          onPress={send}
          loading={busy && !sent}
          disabled={busy}
          style={{ flex: 1 }}
        />
        {sent && <Button title={t("auth.verifyButton")} onPress={confirm} loading={busy} disabled={code.length !== 6} style={{ flex: 1 }} />}
      </View>
    </View>
  );
}
