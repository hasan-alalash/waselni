import { useState } from "react";
import { Modal, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { useTranslation } from "react-i18next";
import Ionicons from "@expo/vector-icons/Ionicons";
import { REPORT_CATEGORIES } from "@waselni/shared/validation";
import { AppText, Banner, Button, Chip, Field } from "./ui";
import { api } from "../lib/session";
import { radius, spacing, useTheme } from "../theme";

/**
 * زر ⋯ يفتح إبلاغاً أو حظراً لمستخدم آخر (شرط Google Play للتطبيقات التي فيها
 * محتوى يكتبه المستخدمون). الحظر يسري في الاتجاهين ويمنع الحجز والمحادثة.
 */
export default function UserSafetyMenu({ userId, name }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState("menu"); // menu | report | blocked | reported
  const [category, setCategory] = useState("other");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!userId) return null;

  function close() {
    setOpen(false);
    setMode("menu");
    setReason("");
    setCategory("other");
    setError("");
  }

  async function run(action) {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  const block = () =>
    run(async () => {
      await api.post(`/api/users/${userId}/block`, {});
      setMode("blocked");
    });
  const unblock = () =>
    run(async () => {
      await api.del(`/api/users/${userId}/block`);
      close();
    });
  const report = () => {
    if (!reason.trim()) {
      setError(t("safetyMenu.needReason"));
      return;
    }
    return run(async () => {
      await api.post("/api/reports", { reportedUserId: userId, reason: reason.trim(), category });
      setMode("reported");
    });
  };

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={t("safetyMenu.title")}
        style={{ padding: spacing.xs }}
      >
        <Ionicons name="ellipsis-vertical" size={22} color={colors.foreground} />
      </Pressable>

      <Modal visible={open} transparent animationType="slide" onRequestClose={close} statusBarTranslucent navigationBarTranslucent>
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
              maxHeight: "85%",
            }}
          >
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: spacing.md }}>
              <AppText weight="bold" size={18}>
                {name || t("safetyMenu.title")}
              </AppText>

              {mode === "menu" && (
                <>
                  <Button title={t("safetyMenu.report")} icon="flag-outline" variant="secondary" onPress={() => setMode("report")} />
                  <Button title={t("safetyMenu.block")} icon="ban-outline" variant="danger" onPress={block} loading={busy} />
                  <AppText muted size={13}>
                    {t("safetyMenu.blockHint")}
                  </AppText>
                </>
              )}

              {mode === "report" && (
                <>
                  <AppText muted size={14}>
                    {t("safetyMenu.reportText")}
                  </AppText>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
                    {Object.entries(REPORT_CATEGORIES).map(([key, label]) => (
                      <Chip key={key} label={label} selected={category === key} onPress={() => setCategory(key)} />
                    ))}
                  </View>
                  <Field
                    label={t("safetyMenu.reason")}
                    value={reason}
                    onChangeText={setReason}
                    multiline
                    maxLength={1000}
                    placeholder={t("safetyMenu.reasonPlaceholder")}
                  />
                  <Button title={t("safetyMenu.send")} onPress={report} loading={busy} />
                </>
              )}

              {mode === "blocked" && (
                <>
                  <Banner type="success" message={t("safetyMenu.blocked")} />
                  <Button title={t("safetyMenu.unblock")} variant="secondary" onPress={unblock} loading={busy} />
                </>
              )}

              {mode === "reported" && <Banner type="success" message={t("safetyMenu.reported")} />}

              <Banner message={error} />
              <Button title={t("safety.close")} variant="ghost" onPress={close} disabled={busy} />
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
}
