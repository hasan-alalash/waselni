import { useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { AppText, Banner, Button, Field, Screen } from "../../components/ui";
import { api } from "../../lib/session";
import { spacing } from "../../theme";

// خطوتان: البريد ← الرمز وكلمة المرور الجديدة. الاستعادة تُخرج كل الأجهزة،
// فيدخل المستخدم بعدها بكلمة المرور الجديدة.
export default function ForgotPassword() {
  const router = useRouter();
  const { t } = useTranslation();
  const params = useLocalSearchParams();
  const [step, setStep] = useState("email");
  const [email, setEmail] = useState(typeof params.email === "string" ? params.email : "");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function run(action) {
    setError("");
    setLoading(true);
    try {
      await action();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  const sendCode = () =>
    run(async () => {
      const value = email.trim().toLowerCase();
      if (!value.includes("@")) throw new Error("اكتب بريداً إلكترونياً صالحاً");
      await api.post("/api/auth/forgot-password", { email: value }, { auth: false });
      setEmail(value);
      setStep("reset");
    });

  const reset = () =>
    run(async () => {
      if (!/^\d{6}$/.test(code)) throw new Error("اكتب الرمز المكوّن من 6 أرقام");
      if (password.length < 8) throw new Error("كلمة المرور يجب أن تكون 8 أحرف على الأقل");
      await api.post(
        "/api/auth/reset-password",
        { email, code, newPassword: password },
        { auth: false },
      );
      router.replace({ pathname: "/login", params: { email, notice: t("auth.resetDone") } });
    });

  return (
    <Screen scroll edges={["bottom"]}>
      <View style={{ gap: spacing.lg }}>
        <Banner message={error} />

        {step === "email" ? (
          <>
            <AppText>{t("auth.forgotText")}</AppText>
            <Field
              label={t("auth.email")}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoComplete="email"
              returnKeyType="go"
              onSubmitEditing={sendCode}
              ltr
            />
            <Button title={t("auth.sendCode")} onPress={sendCode} loading={loading} />
          </>
        ) : (
          <>
            <AppText>{t("auth.resetText", { email })}</AppText>
            <Field
              label={t("auth.code")}
              value={code}
              onChangeText={(value) => setCode(value.replace(/\D/g, "").slice(0, 6))}
              keyboardType="number-pad"
              autoComplete="one-time-code"
              maxLength={6}
              ltr
            />
            <Field
              label={t("auth.newPassword")}
              hint={t("auth.passwordHint")}
              value={password}
              onChangeText={setPassword}
              autoComplete="new-password"
              returnKeyType="go"
              onSubmitEditing={reset}
              password
              ltr
            />
            <Button title={t("auth.resetButton")} onPress={reset} loading={loading} />
            <Button title={t("auth.sendCode")} variant="ghost" onPress={sendCode} disabled={loading} />
          </>
        )}
      </View>
    </Screen>
  );
}
