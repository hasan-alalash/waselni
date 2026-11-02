import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { Segmented } from "./ui";

const ROUTES = { bookings: "/bookings", "my-rides": "/my-rides", requests: "/requests" };

// ينقل بين حجوزاتي ورحلاتي كسائق وطلبات الحجز (مثل TripsSwitcher في الموقع).
// حجوزاتي تبويب، والآخران شاشتان فوقه: من التبويب ندفع شاشة، ومن شاشة نستبدلها.
export default function TripsSwitcher({ active }) {
  const router = useRouter();
  const { t } = useTranslation();

  function go(target) {
    if (target === active) return;
    if (target === "bookings") router.navigate(ROUTES.bookings);
    else if (active === "bookings") router.push(ROUTES[target]);
    else router.replace(ROUTES[target]);
  }

  return (
    <Segmented
      options={[
        ["bookings", t("trips.bookings")],
        ["my-rides", t("trips.myRides")],
        ["requests", t("trips.requests")],
      ]}
      value={active}
      onChange={go}
    />
  );
}
