import { useState } from "react";
import {  } from "react-native";
import { useTranslation } from "react-i18next";
import { AppText, Banner, Button, Card, Field } from "../../../components/ui";
import { useAuth } from "../../../lib/auth";
import { api } from "../../../lib/session";
import { spacing, useTheme } from "../../../theme";
import KeyboardScroll from "../../../components/KeyboardScroll";

// تغيير كلمة المرور يُسقط كل الجلسات الأخرى، ويعيد الخادم توكنات جديدة لهذا
// الجهاز تُحفظ فوراً حتى لا يخرج المستخدم من التطبيق.
export default function ChangePassword() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { startSession } = useAuth();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);

  async function submit() {
    setNotice(null);
    if (!current || !next) {
      setNotice({ type: "error", message: t("settings.passwordNeedAll") });
      return;
    }
    if (next.length < 8) {
      setNotice({ type: "error", message: t("auth.passwordHint") });
      return;
    }
    if (next !== confirm) {
      setNotice({ type: "error", message: t("settings.passwordMismatch") });
      return;
    }

    setBusy(true);
    try {
      const data = await api.post("/api/auth/change-password", { currentPassword: current, newPassword: next });
      if (data.accessToken) await startSession(data);
      setCurrent("");
      setNext("");
      setConfirm("");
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
      contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}
      keyboardShouldPersistTaps="handled"
    >
      <Card>
        <Field label={t("settings.currentPassword")} value={current} onChangeText={setCurrent} password ltr />
        <Field label={t("auth.newPassword")} value={next} onChangeText={setNext} password ltr hint={t("auth.passwordHint")} />
        <Field label={t("settings.confirmPassword")} value={confirm} onChangeText={setConfirm} password ltr />
        <AppText muted size={13}>
          {t("settings.passwordHint")}
        </AppText>
      </Card>
      {notice && <Banner type={notice.type} message={notice.message} />}
      <Button title={t("settings.changePassword")} onPress={submit} loading={busy} />
    </KeyboardScroll>
  );
}
