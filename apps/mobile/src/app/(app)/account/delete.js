import { useState } from "react";
import { Alert, View } from "react-native";
import { useTranslation } from "react-i18next";
import { DELETE_ACCOUNT_PHRASE } from "@waselni/shared/validation";
import { AppText, Banner, Button, Card, Field, Segmented } from "../../../components/ui";
import { useAuth } from "../../../lib/auth";
import { signOutOfGoogle } from "../../../lib/google";
import { openWebPage } from "../../../lib/links";
import { api } from "../../../lib/session";
import { spacing, useTheme } from "../../../theme";
import KeyboardScroll from "../../../components/KeyboardScroll";

// حذف الحساب من داخل التطبيق (شرط Google Play). يؤكَّد بكلمة المرور، أو برمز
// يصل إلى البريد لمن دخل بـ Google ولا يعرف كلمة مروره، مع كتابة العبارة.
export default function DeleteAccount() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { user, accountDeleted } = useAuth();
  const [method, setMethod] = useState("password");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);

  const ready = confirmation.trim() === DELETE_ACCOUNT_PHRASE && (method === "password" ? Boolean(password) : code.length === 6);

  async function sendCode() {
    setBusy(true);
    setNotice(null);
    try {
      const data = await api.post("/api/account", {});
      setCodeSent(true);
      setNotice({ type: "success", message: data.message });
    } catch (error) {
      setNotice({ type: "error", message: error.message });
    } finally {
      setBusy(false);
    }
  }

  function confirmDelete() {
    Alert.alert(t("deleteAccount.finalTitle"), t("deleteAccount.finalText"), [
      { text: t("common.cancel"), style: "cancel" },
      { text: t("deleteAccount.delete"), style: "destructive", onPress: deleteAccount },
    ]);
  }

  async function deleteAccount() {
    setBusy(true);
    setNotice(null);
    try {
      await api.del("/api/account", {
        confirmation: confirmation.trim(),
        ...(method === "password" ? { password } : { code }),
      });
      await signOutOfGoogle();
      // الخادم حذف جلسات الجوال: يُمسح ما على الجهاز دون طلبات تحتاج الجلسة.
      await accountDeleted();
    } catch (error) {
      setNotice({ type: "error", message: error.message });
      setBusy(false);
    }
  }

  return (
    <KeyboardScroll
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxl }}
      keyboardShouldPersistTaps="handled"
    >
      <Banner
        message={`${t("deleteAccount.warning")}\n• ${t("deleteAccount.item1")}\n• ${t("deleteAccount.item2")}\n• ${t("deleteAccount.item3")}`}
      />
      <AppText size={13} color={colors.brand} onPress={() => openWebPage("/account-deletion")}>
        {t("deleteAccount.details")}
      </AppText>

      <Card>
        <Segmented
          label={t("deleteAccount.method")}
          options={[
            ["password", t("deleteAccount.byPassword")],
            ["code", t("deleteAccount.byCode")],
          ]}
          value={method}
          onChange={setMethod}
        />

        {method === "password" ? (
          <Field label={t("auth.password")} value={password} onChangeText={setPassword} password ltr />
        ) : (
          <View style={{ gap: spacing.sm }}>
            <AppText muted size={13}>
              {t("deleteAccount.codeText", { email: user?.email })}
            </AppText>
            {codeSent && (
              <Field
                label={t("auth.code")}
                value={code}
                onChangeText={(value) => setCode(value.replace(/\D/g, "").slice(0, 6))}
                keyboardType="number-pad"
                ltr
                maxLength={6}
              />
            )}
            <Button
              title={codeSent ? t("auth.resend") : t("deleteAccount.sendCode")}
              variant="secondary"
              icon="mail-outline"
              onPress={sendCode}
              disabled={busy}
            />
          </View>
        )}

        <Field
          label={t("deleteAccount.typePhrase", { phrase: DELETE_ACCOUNT_PHRASE })}
          value={confirmation}
          onChangeText={setConfirmation}
          autoCorrect={false}
        />
      </Card>

      {notice && <Banner type={notice.type} message={notice.message} />}
      <Button title={t("deleteAccount.delete")} variant="danger" icon="trash-outline" onPress={confirmDelete} disabled={!ready} loading={busy} />
    </KeyboardScroll>
  );
}
