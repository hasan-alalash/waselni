import { ActivityIndicator } from "react-native";
import { useTranslation } from "react-i18next";
import { Button, EmptyState } from "./ui";
import { spacing, useTheme } from "../theme";

// حالة القائمة الفارغة: تحميل، خطأ مع إعادة المحاولة، أو لا عناصر.
export function ListEmpty({ query, icon, title, text, children }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  if (query.isPending) return <ActivityIndicator color={colors.brand} style={{ marginTop: spacing.xxl }} />;
  if (query.isError) {
    return (
      <EmptyState icon="cloud-offline-outline" title={query.error.message}>
        <Button title={t("common.retry")} variant="secondary" onPress={() => query.refetch()} />
      </EmptyState>
    );
  }
  return (
    <EmptyState icon={icon} title={title} text={text}>
      {children}
    </EmptyState>
  );
}

export function ListFooter({ query }) {
  const { colors } = useTheme();
  return query.isFetchingNextPage ? <ActivityIndicator color={colors.brand} style={{ margin: spacing.lg }} /> : null;
}
