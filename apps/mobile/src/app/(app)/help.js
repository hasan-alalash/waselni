import { useState } from "react";
import { Linking, Pressable, View } from "react-native";
import { useTranslation } from "react-i18next";
import Ionicons from "@expo/vector-icons/Ionicons";
import { SUPPORT_CATEGORIES, validateSupportInput } from "@waselni/shared/validation";
import { AppText, Banner, Button, Card, Chip, Field, SectionTitle } from "../../components/ui";
import KeyboardScroll from "../../components/KeyboardScroll";
import { useAuth } from "../../lib/auth";
import { openWebPage } from "../../lib/links";
import { api } from "../../lib/session";
import { spacing, useTheme } from "../../theme";

// المساعدة: أسئلة شائعة (نفسها في /help بالموقع) ونموذج تواصل مع الدعم.
export default function Help() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { user } = useAuth();
  const groups = t("help.groups", { returnObjects: true });
  const [open, setOpen] = useState("");
  const [category, setCategory] = useState("other");
  const [message, setMessage] = useState("");
  const [notice, setNotice] = useState(null);
  const [sending, setSending] = useState(false);

  async function send() {
    setNotice(null);
    const validation = validateSupportInput({ name: user?.name, email: user?.email, category, message });
    if (validation.error) {
      setNotice({ type: "error", message: validation.error });
      return;
    }
    setSending(true);
    try {
      const data = await api.post("/api/support", validation.value);
      setMessage("");
      setNotice({ type: "success", message: data.message });
    } catch (error) {
      setNotice({ type: "error", message: error.message });
    } finally {
      setSending(false);
    }
  }

  return (
    <KeyboardScroll
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxl }}
    >
      <Pressable
        onPress={() => Linking.openURL("tel:112")}
        accessibilityRole="button"
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: spacing.sm,
          padding: spacing.md,
          borderRadius: 14,
          backgroundColor: colors.tintRed,
        }}
      >
        <Ionicons name="call" size={20} color={colors.textRed} />
        <AppText weight="semibold" color={colors.textRed} style={{ flex: 1 }}>
          {t("help.emergency")}
        </AppText>
      </Pressable>

      {groups.map((group) => (
        <View key={group.title} style={{ gap: spacing.sm }}>
          <SectionTitle>{group.title}</SectionTitle>
          <Card style={{ gap: 0, paddingVertical: spacing.xs }}>
            {group.items.map(([question, answer], index) => {
              const id = `${group.title}-${index}`;
              const expanded = open === id;
              return (
                <View
                  key={id}
                  style={{
                    paddingVertical: spacing.md,
                    borderBottomWidth: index === group.items.length - 1 ? 0 : 1,
                    borderColor: colors.line,
                    gap: spacing.sm,
                  }}
                >
                  <Pressable
                    onPress={() => setOpen(expanded ? "" : id)}
                    accessibilityRole="button"
                    accessibilityState={{ expanded }}
                    style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}
                  >
                    <AppText weight="semibold" style={{ flex: 1 }}>
                      {question}
                    </AppText>
                    <Ionicons name={expanded ? "chevron-up" : "chevron-down"} size={18} color={colors.muted} />
                  </Pressable>
                  {expanded && <AppText muted>{answer}</AppText>}
                </View>
              );
            })}
          </Card>
        </View>
      ))}

      <SectionTitle>{t("help.contact")}</SectionTitle>
      <Card>
        <AppText muted size={14}>
          {t("help.contactText", { email: user?.email || "" })}
        </AppText>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
          {Object.entries(SUPPORT_CATEGORIES).map(([key, label]) => (
            <Chip key={key} label={label} selected={category === key} onPress={() => setCategory(key)} />
          ))}
        </View>
        <Field
          label={t("help.message")}
          value={message}
          onChangeText={setMessage}
          multiline
          maxLength={2000}
          placeholder={t("help.messagePlaceholder")}
        />
        {notice && <Banner type={notice.type} message={notice.message} />}
        <Button title={t("help.send")} onPress={send} loading={sending} />
      </Card>

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.md }}>
        <Pressable onPress={() => openWebPage("/privacy")}>
          <AppText color={colors.brand}>{t("settings.privacy")}</AppText>
        </Pressable>
        <Pressable onPress={() => openWebPage("/terms")}>
          <AppText color={colors.brand}>{t("settings.terms")}</AppText>
        </Pressable>
        <Pressable onPress={() => openWebPage("/account-deletion")}>
          <AppText color={colors.brand}>{t("help.deletion")}</AppText>
        </Pressable>
      </View>
    </KeyboardScroll>
  );
}
