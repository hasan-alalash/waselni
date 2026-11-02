import { Modal, Pressable, View } from "react-native";
import { useTranslation } from "react-i18next";
import Ionicons from "@expo/vector-icons/Ionicons";
import { AppText, Button } from "./ui";
import { useAnnouncements } from "../lib/announcements";
import { radius, spacing, useTheme } from "../theme";

function levelStyle(level, colors) {
  return level === "warning"
    ? { bg: colors.tintAmber, fg: colors.textAmber, icon: "warning" }
    : { bg: colors.softBrand, fg: colors.brandText, icon: "megaphone" };
}

/** شريط الإعلانات الفعّالة، يُغلق كل إعلان على حدة (أعلى الرئيسية والإشعارات). */
export function AnnouncementBanners() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { visible, dismiss } = useAnnouncements();

  if (visible.length === 0) return null;

  return (
    <View style={{ gap: spacing.sm }}>
      {visible.map((item) => {
        const style = levelStyle(item.level, colors);
        return (
          <View
            key={item._id}
            accessibilityRole="alert"
            style={{
              flexDirection: "row",
              alignItems: "flex-start",
              gap: spacing.md,
              padding: spacing.md,
              borderRadius: radius.md,
              backgroundColor: style.bg,
            }}
          >
            <Ionicons name={style.icon} size={22} color={style.fg} style={{ marginTop: 2 }} />
            <View style={{ flex: 1, gap: 2 }}>
              <AppText weight="bold" color={style.fg}>
                {item.title}
              </AppText>
              {Boolean(item.body) && (
                <AppText size={14} color={style.fg}>
                  {item.body}
                </AppText>
              )}
            </View>
            <Pressable onPress={() => dismiss(item._id)} hitSlop={10} accessibilityRole="button" accessibilityLabel={t("announcements.close")}>
              <Ionicons name="close" size={20} color={style.fg} />
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}

/**
 * نافذة منبثقة للإعلان العاجل (مستوى «تنبيه»): تظهر فوق أي شاشة عند فتح التطبيق
 * حتى يضغط المستخدم «حسناً»، فلا يفوته. الإعلانات العادية تبقى شريطاً.
 */
export function AnnouncementPopup() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { visible, dismiss } = useAnnouncements();
  const urgent = visible.find((item) => item.level === "warning");

  if (!urgent) return null;
  const style = levelStyle(urgent.level, colors);

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={() => dismiss(urgent._id)}>
      <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.5)", alignItems: "center", justifyContent: "center", padding: spacing.xl }}>
        <View
          style={{
            alignSelf: "stretch",
            gap: spacing.md,
            padding: spacing.xl,
            borderRadius: radius.lg,
            backgroundColor: colors.surface,
            alignItems: "center",
          }}
        >
          <View
            style={{
              width: 64,
              height: 64,
              borderRadius: 32,
              backgroundColor: style.bg,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Ionicons name={style.icon} size={32} color={style.fg} />
          </View>
          <AppText weight="bold" size={20} center>
            {urgent.title}
          </AppText>
          {Boolean(urgent.body) && (
            <AppText muted center>
              {urgent.body}
            </AppText>
          )}
          <Button title={t("announcements.ok")} onPress={() => dismiss(urgent._id)} style={{ alignSelf: "stretch" }} />
        </View>
      </View>
    </Modal>
  );
}
