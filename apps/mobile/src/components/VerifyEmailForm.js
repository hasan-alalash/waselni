import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { AppText, Banner, Button, Field, Screen } from "./ui";
import { useCountdown } from "./useCountdown";
import { api } from "../lib/session";
import { spacing } from "../theme";

// الخادم يمنع طلب رمز جديد خلال دقيقة من السابق.
const RESEND_WAIT_SECONDS = 60;

/**
 * إدخال رمز تأكيد البريد. signedIn: المستخدم داخل حسابه (يُرسل الرمز لبريد
 * حسابه بتوكنه). onVerified يُستدعى بعد النجاح.
 */
export default function VerifyEmailForm({ email, signedIn = false, autoSend = false, onVerified }) {
  const { t } = useTranslation();
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [wait, setWait] = useCountdown(0);
  const autoSent = useRef(false);

  // من داخل الحساب لم يُرسل أي رمز بعد (التأكيد غير مفروض عند التسجيل)،
  // فيُطلب الرمز تلقائياً عند فتح الشاشة بدل انتظار ضغط "إعادة الإرسال".
  useEffect(() => {
    if (!(signedIn || autoSend) || autoSent.current) return;
    autoSent.current = true;
    handleResend({ quiet: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signedIn, autoSend]);

  async function handleVerify() {
    if (!/^\d{6}$/.test(code)) {
      setError("اكتب الرمز المكوّن من 6 أرقام");
      return;
    }

    setError("");
    setLoading(true);
    try {
      await api.post("/api/auth/verify-email", { email, code }, { auth: false });
      await onVerified();
    } catch (requestError) {
      setError(requestError.message);
      setLoading(false);
    }
  }

  async function handleResend({ quiet = false } = {}) {
    setError("");
    setInfo("");
    setResending(true);
    try {
      await api.post("/api/auth/resend-verification", { email }, { auth: signedIn });
      setInfo(t("auth.resent"));
      setWait(RESEND_WAIT_SECONDS);
    } catch (requestError) {
      // الطلب التلقائي قد يصطدم بمهلة الدقيقة (رمز أُرسل للتو): لا نزعج المستخدم.
      if (quiet && requestError.code === "RATE_LIMITED") {
        setWait(RESEND_WAIT_SECONDS);
      } else {
        setError(requestError.message);
      }
    } finally {
      setResending(false);
    }
  }

  return (
    <Screen scroll edges={["bottom"]}>
      <View style={{ gap: spacing.lg }}>
        <AppText>{t("auth.verifyText", { email })}</AppText>
        <Banner message={error} />
        <Banner type="success" message={info} />

        <Field
          label={t("auth.code")}
          value={code}
          onChangeText={(value) => setCode(value.replace(/\D/g, "").slice(0, 6))}
          keyboardType="number-pad"
          autoComplete="one-time-code"
          textContentType="oneTimeCode"
          returnKeyType="go"
          onSubmitEditing={handleVerify}
          maxLength={6}
          ltr
        />

        <Button title={t("auth.verifyButton")} onPress={handleVerify} loading={loading} />
        <Button
          title={wait > 0 ? t("auth.resendIn", { seconds: wait }) : t("auth.resend")}
          variant="ghost"
          onPress={() => handleResend()}
          disabled={wait > 0}
          loading={resending}
        />
      </View>
    </Screen>
  );
}
