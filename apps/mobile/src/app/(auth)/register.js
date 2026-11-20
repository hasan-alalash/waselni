import { useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { getPasswordStrength, validateRegisterInput } from "@waselni/shared/validation";
import { AppText, Banner, Button, Field, Segmented } from "../../components/ui";
import AuthShell, { OrDivider } from "../../components/AuthShell";
import GoogleButton from "../../components/GoogleButton";
import { isGoogleSignInAvailable } from "../../lib/google";
import { useAuth } from "../../lib/auth";
import { openWebPage } from "../../lib/links";
import { rememberPendingSignIn } from "../../lib/pendingSignIn";
import { spacing, useTheme } from "../../theme";

export default function Register() {
  const router = useRouter();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { register } = useAuth();
  const emailRef = useRef(null);
  const phoneRef = useRef(null);
  const passwordRef = useRef(null);
  const confirmRef = useRef(null);
  const [form, setForm] = useState({ name: "", email: "", phone: "", gender: "", password: "", confirmPassword: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const update = (key) => (value) => setForm((current) => ({ ...current, [key]: value }));

  async function handleSubmit() {
    const validation = validateRegisterInput(form);
    if (validation.error) {
      setError(validation.error);
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError(t("auth.passwordMismatch"));
      return;
    }

    setError("");
    setLoading(true);
    try {
      const result = await register(validation.value);
      if (result.verificationRequired) {
        rememberPendingSignIn({ email: validation.value.email, password: validation.value.password });
        router.replace({ pathname: "/verify-email", params: { email: validation.value.email } });
      }
      // وإلا: دخل المستخدم، والتنقل يتبدّل إلى الشاشات المحمية تلقائياً.
    } catch (requestError) {
      setError(requestError.message);
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title={t("auth.registerTitle")}
      subtitle={t("auth.registerSubtitle")}
      footer={
        <View style={{ flexDirection: "row", justifyContent: "center", gap: spacing.xs }}>
          <AppText muted>{t("auth.haveAccount")}</AppText>
          <Pressable onPress={() => router.replace("/login")} hitSlop={8}>
            <AppText weight="semibold" color={colors.brand}>
              {t("auth.signInButton")}
            </AppText>
          </Pressable>
        </View>
      }
    >
        <Banner message={error} />

        <Field
          label={t("auth.name")}
          value={form.name}
          onChangeText={update("name")}
          autoCapitalize="words"
          autoComplete="name"
          textContentType="name"
          returnKeyType="next"
          onSubmitEditing={() => emailRef.current?.focus()}
          maxLength={80}
        />
        <Field
          ref={emailRef}
          label={t("auth.email")}
          value={form.email}
          onChangeText={update("email")}
          keyboardType="email-address"
          autoComplete="email"
          textContentType="emailAddress"
          returnKeyType="next"
          onSubmitEditing={() => phoneRef.current?.focus()}
          ltr
        />
        <Field
          ref={phoneRef}
          label={`${t("auth.phone")} (${t("common.optional")})`}
          hint={t("auth.phoneHint")}
          value={form.phone}
          onChangeText={update("phone")}
          keyboardType="phone-pad"
          autoComplete="tel"
          textContentType="telephoneNumber"
          returnKeyType="next"
          onSubmitEditing={() => passwordRef.current?.focus()}
          maxLength={30}
          ltr
        />
        <Segmented
          label={t("auth.gender")}
          hint={t("auth.genderHint")}
          options={[
            ["male", t("auth.male")],
            ["female", t("auth.female")],
          ]}
          value={form.gender}
          onChange={update("gender")}
        />
        <Field
          ref={passwordRef}
          label={t("auth.password")}
          hint={t("auth.passwordHint")}
          value={form.password}
          onChangeText={update("password")}
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="next"
          onSubmitEditing={() => confirmRef.current?.focus()}
          password
          ltr
        />
        <StrengthMeter password={form.password} />
        <Field
          ref={confirmRef}
          label={t("auth.confirmPassword")}
          value={form.confirmPassword}
          onChangeText={update("confirmPassword")}
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="go"
          onSubmitEditing={handleSubmit}
          password
          ltr
        />

        <AppText size={13} muted>
          {t("auth.termsPrefix")}{" "}
          <AppText size={13} color={colors.brand} onPress={() => openWebPage("/terms")}>
            {t("auth.terms")}
          </AppText>{" "}
          {t("auth.and")}
          <AppText size={13} color={colors.brand} onPress={() => openWebPage("/privacy")}>
            {t("auth.privacy")}
          </AppText>
        </AppText>

        <Button title={t("auth.registerButton")} onPress={handleSubmit} loading={loading} />
        {isGoogleSignInAvailable() && <OrDivider label={t("auth.or")} />}
        <GoogleButton onError={setError} />
    </AuthShell>
  );
}

const STRENGTH_COLORS = ["", "#d92d3a", "#f59e0b", "#0f9d6b"];

// مؤشر قوة كلمة المرور: ثلاثة أشرطة وكلمة (ضعيفة، متوسطة، قوية).
function StrengthMeter({ password }) {
  const { colors } = useTheme();
  const strength = getPasswordStrength(password);

  if (!strength) return null;

  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
      <View style={{ flex: 1, flexDirection: "row", gap: 4 }}>
        {[1, 2, 3].map((level) => (
          <View
            key={level}
            style={{
              flex: 1,
              height: 6,
              borderRadius: 3,
              backgroundColor: level <= strength.level ? STRENGTH_COLORS[strength.level] : colors.lineStrong,
            }}
          />
        ))}
      </View>
      <AppText size={13} weight="medium" color={STRENGTH_COLORS[strength.level]}>
        {strength.label}
      </AppText>
    </View>
  );
}

