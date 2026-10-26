import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "./ui";
import { useAuth } from "../lib/auth";
import { getGoogleIdToken, isGoogleSignInAvailable } from "../lib/google";

// يختفي في Expo Go أو عند غياب EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID.
export default function GoogleButton({ onError }) {
  const { t } = useTranslation();
  const { signInWithGoogle } = useAuth();
  const [loading, setLoading] = useState(false);

  if (!isGoogleSignInAvailable()) return null;

  async function handlePress() {
    setLoading(true);
    onError("");
    try {
      const idToken = await getGoogleIdToken();
      if (idToken) await signInWithGoogle(idToken);
    } catch (error) {
      onError(error.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Button
      title={t("auth.google")}
      icon="logo-google"
      variant="secondary"
      loading={loading}
      onPress={handlePress}
    />
  );
}
