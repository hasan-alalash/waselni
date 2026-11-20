import { useLocalSearchParams, useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import VerifyEmailForm from "../../components/VerifyEmailForm";
import { useAuth } from "../../lib/auth";
import { takePendingSignIn } from "../../lib/pendingSignIn";

// بعد إنشاء الحساب: يدخل تلقائياً ببيانات التسجيل إن كانت ما زالت في الذاكرة.
export default function VerifyEmail() {
  const router = useRouter();
  const { t } = useTranslation();
  const { signIn } = useAuth();
  const params = useLocalSearchParams();
  const email = typeof params.email === "string" ? params.email : "";

  async function handleVerified() {
    const pending = takePendingSignIn(email);
    if (pending) {
      await signIn(pending);
      return;
    }
    router.replace({ pathname: "/login", params: { email, notice: t("auth.verified") } });
  }

  return <VerifyEmailForm email={email} autoSend={params.send === "1"} onVerified={handleVerified} />;
}
