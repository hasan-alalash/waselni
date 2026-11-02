import { useState } from "react";
import { Modal, Pressable, View } from "react-native";
import { useTranslation } from "react-i18next";
import Ionicons from "@expo/vector-icons/Ionicons";
import { AppText, Banner, Button, Field } from "./ui";
import { radius, spacing, useTheme } from "../theme";
import KeyboardScroll from "./KeyboardScroll";

/**
 * اختيار سبب الإلغاء (إلزامي على الخادم). reasons: { code: label } من
 * cancelReasons.js في حزمة shared. onConfirm({ code, note }) يعيد وعداً.
 */
export default function CancelSheet({ visible, title, reasons, onClose, onConfirm }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [code, setCode] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function reset() {
    setCode("");
    setNote("");
    setError("");
    setLoading(false);
  }

  async function confirm() {
    if (!code) {
      setError(t("cancel.pickReason"));
      return;
    }
    if (code === "other" && note.trim().length < 3) {
      setError(t("cancel.needNote"));
      return;
    }
    setError("");
    setLoading(true);
    try {
      await onConfirm({ code, note: note.trim() });
      reset();
    } catch (requestError) {
      setError(requestError.message);
      setLoading(false);
    }
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} onShow={reset}>
      <Pressable style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.4)" }} onPress={onClose} />
      <View style={{ backgroundColor: colors.background, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, maxHeight: "85%" }}>
        <KeyboardScroll contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }} keyboardShouldPersistTaps="handled">
          <AppText weight="bold" size={18}>
            {title}
          </AppText>
          <AppText muted>{t("cancel.why")}</AppText>
          {Object.entries(reasons).map(([value, label]) => {
            const selected = code === value;
            return (
              <Pressable
                key={value}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                onPress={() => setCode(value)}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: spacing.sm,
                  padding: spacing.md,
                  borderWidth: 1,
                  borderRadius: radius.md,
                  borderColor: selected ? colors.brand : colors.line,
                  backgroundColor: selected ? colors.softBrand : colors.surface,
                }}
              >
                <Ionicons name={selected ? "radio-button-on" : "radio-button-off"} size={20} color={selected ? colors.brand : colors.muted} />
                <AppText style={{ flex: 1 }}>{label}</AppText>
              </Pressable>
            );
          })}
          {code === "other" && (
            <Field value={note} onChangeText={setNote} placeholder={t("cancel.notePlaceholder")} multiline maxLength={300} />
          )}
          <Banner message={error} />
          <View style={{ flexDirection: "row", gap: spacing.sm }}>
            <Button title={t("common.back")} variant="secondary" onPress={onClose} style={{ flex: 1 }} disabled={loading} />
            <Button title={t("cancel.confirm")} variant="danger" onPress={confirm} loading={loading} style={{ flex: 2 }} />
          </View>
        </KeyboardScroll>
      </View>
    </Modal>
  );
}
