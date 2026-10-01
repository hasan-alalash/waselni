// المنطقة الزمنية التي تُجمَّع بها الإحصائيات اليومية والشهرية.
export const STATS_TIMEZONE = process.env.APP_TIMEZONE || "Asia/Damascus";

const dayFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: STATS_TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

// مفتاح اليوم YYYY-MM-DD بتوقيت التطبيق.
export function dayKey(date) {
  return dayFormatter.format(date);
}

// آخر `count` يوماً حتى اليوم، من الأقدم إلى الأحدث.
export function lastDays(count, now = new Date()) {
  return Array.from({ length: count }, (_, index) =>
    dayKey(new Date(now.getTime() - (count - 1 - index) * 86400000)),
  );
}

// آخر `count` شهراً حتى الشهر الحالي بصيغة YYYY-MM.
export function lastMonths(count, now = new Date()) {
  const [year, month] = dayKey(now).split("-").map(Number);

  return Array.from({ length: count }, (_, index) => {
    const date = new Date(Date.UTC(year, month - 1 - (count - 1 - index), 1));
    return date.toISOString().slice(0, 7);
  });
}

// عدد المستندات لكل يوم أو شهر حسب حقل تاريخ، كخريطة { مفتاح: عدد }.
export async function countByPeriod(
  Model,
  { match = {}, field = "createdAt", since, unit = "day" },
) {
  const rows = await Model.aggregate([
    { $match: { ...match, [field]: { $gte: since } } },
    {
      $group: {
        _id: {
          $dateToString: {
            date: `$${field}`,
            format: unit === "month" ? "%Y-%m" : "%Y-%m-%d",
            timezone: STATS_TIMEZONE,
          },
        },
        count: { $sum: 1 },
      },
    },
  ]);

  return Object.fromEntries(rows.map((row) => [row._id, row.count]));
}
