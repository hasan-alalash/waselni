// يوم بصيغة YYYY-MM-DD بتوقيت الهاتف (toISOString يحوّله إلى UTC فيُخطئ اليوم ليلاً).
export function localDateKey(date = new Date()) {
  const pad = (value) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// الأيام القادمة لاختيار سريع: [{ key, date }] بدءاً من اليوم.
export function upcomingDays(count) {
  const today = new Date();
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + index);
    return { key: localDateKey(date), date };
  });
}
