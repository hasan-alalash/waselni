import { useRouter } from "expo-router";
import VerifyEmailForm from "../../components/VerifyEmailForm";
import { useAuth } from "../../lib/auth";

// تأكيد البريد من داخل الحساب (لمن سجّل ولم يؤكد بعد).
export default function VerifyEmailSignedIn() {
  const router = useRouter();
  const { user, refreshUser } = useAuth();

  async function handleVerified() {
    await refreshUser();
    router.back();
  }

  return <VerifyEmailForm email={user?.email || ""} signedIn onVerified={handleVerified} />;
}
