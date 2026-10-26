import { useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { validateLoginInput } from "@waselni/shared/validation";
import { AppText, Banner, Button, Field, Screen } from "../../components/ui";
import GoogleButton from "../../components/GoogleButton";
import { useAuth } from "../../lib/auth";
import { spacing, useTheme } from "../../theme";

export default function Login() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { signIn } = useAuth();
  const passwordRef = useRef(null);
  const [email, setEmail] = useState(typeof params.email === "string" ? params.email : "");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const notice = typeof params.notice === "string" ? params.notice : "";

  async function handleSubmit() {
    const validation = validateLoginInput({ email, password });
    if (validation.error) {
      setError(validation.error);
      return;
    }

    setError("");
    setLoading(true);
    try {
      // عند النجاح يتبدّل التنقل تلقائياً إلى الشاشات المحمية.
      await signIn(validation.value);
    } catch (requestError) {
      setError(requestError.message);
      setLoading(false);
    }
  }

  return (
    <Screen scroll edges={["bottom"]}>
      <View style={{ gap: spacing.lg }}>
        <Banner type="success" message={!error ? notice : ""} />
        <Banner message={error} />

        <Field
          label={t("auth.email")}
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoComplete="email"
          textContentType="emailAddress"
          returnKeyType="next"
          onSubmitEditing={() => passwordRef.current?.focus()}
          ltr
        />
        <Field
          ref={passwordRef}
          label={t("auth.password")}
          value={password}
          onChangeText={setPassword}
          autoComplete="current-password"
          textContentType="password"
          returnKeyType="go"
          onSubmitEditing={handleSubmit}
          password
          ltr
        />

        <Pressable
          onPress={() => router.push({ pathname: "/forgot-password", params: { email } })}
          hitSlop={8}
          style={{ alignSelf: "flex-start" }}
        >
          <AppText weight="medium" color={colors.brand}>
            {t("auth.forgotPassword")}
          </AppText>
        </Pressable>

        <Button title={t("auth.signInButton")} onPress={handleSubmit} loading={loading} />
        <GoogleButton onError={setError} />

        <View style={{ flexDirection: "row", justifyContent: "center", gap: spacing.xs }}>
          <AppText muted>{t("auth.noAccount")}</AppText>
          <Pressable onPress={() => router.replace("/register")} hitSlop={8}>
            <AppText weight="semibold" color={colors.brand}>
              {t("auth.createAccount")}
            </AppText>
          </Pressable>
        </View>
      </View>
    </Screen>
  );
}
