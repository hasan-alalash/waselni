"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import Icon from "@/app/components/Icon";
import Toast from "@/app/components/Toast";
import PageSkeleton from "@/app/components/PageSkeleton";
import { useUser } from "@/app/components/UserProvider";
import { ErrorState, StatusBadge } from "@/app/components/ui";
import ConfirmDialog from "@/app/components/ConfirmDialog";
import FavoriteButton from "@/app/components/FavoriteButton";
import { formatDay, formatPrice, formatTime } from "@waselni/shared/format";
import { fetchRoute, hasCoordinates } from "@/app/lib/geo";
import { useApi } from "@/app/lib/useApi";
import { track } from "@/app/lib/analytics";
import {
  useDriverLocation,
  useLocationSharing,
} from "@/app/lib/useLiveLocation";
import RideQuestions from "./RideQuestions";
import {
  CancelledNotice,
  DriverCard,
  ReviewsCard,
  RouteTimeline,
  SafetyCard,
  SharingCard,
  SummaryCard,
  TrackingCard,
} from "./RideSections";

const RideMap = dynamic(() => import("@/app/components/RideMap"), {
  ssr: false,
  loading: () => (
    <div className="loading-block map-hero">
      <span className="loading-spinner" aria-hidden="true" />
      <span>يتم تجهيز الخريطة</span>
    </div>
  ),
});

// زر الطوارئ يظهر قبل الانطلاق بساعة وحتى يُكمل السائق الرحلة.
const SOS_LEAD_MS = 60 * 60 * 1000;

const bookingStatusText = {
  pending: "طلبك بانتظار موافقة السائق.",
  accepted: "حجزك مؤكَّد في هذه الرحلة.",
  waitlisted: "أنت في قائمة الانتظار لهذه الرحلة.",
};

export default function RideDetailsPage({ params }) {
  const { id } = use(params);
  const router = useRouter();
  const { user } = useUser();
  const { data, error: loadError, reload } = useApi(`/api/rides/${id}`);
  const [seats, setSeats] = useState(1);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [booking, setBooking] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [route, setRoute] = useState(null);

  const ride = data?.ride;
  const viewerBooking = data?.viewerBooking;
  const hasMap =
    hasCoordinates(ride?.fromLocation) && hasCoordinates(ride?.toLocation);
  // مفتاح نصي ثابت حتى لا يُعاد طلب المسار مع كل إعادة رسم.
  const pointsKey = hasMap
    ? [ride.fromLocation, ...(ride.stopPoints || []), ride.toLocation]
        .map((point) => `${point.lat},${point.lng}`)
        .join(";")
    : "";

  useEffect(() => {
    if (!pointsKey) return undefined;

    let cancelled = false;
    const points = pointsKey.split(";").map((pair) => {
      const [lat, lng] = pair.split(",").map(Number);
      return { lat, lng };
    });

    fetchRoute(points).then((result) => {
      if (!cancelled) setRoute(result);
    });

    return () => {
      cancelled = true;
    };
  }, [pointsKey]);

  const isOwner = Boolean(user && ride && ride.driver?._id === user._id);
  const canTrack =
    ride?.status === "active" && viewerBooking?.status === "accepted";
  const sharing = useLocationSharing(id);
  const live = useDriverLocation(id, canTrack);

  async function handleBooking() {
    setMessage("");
    setError("");
    setBooking(true);

    try {
      const response = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rideId: ride._id, seats }),
      });
      const result = await response.json();

      if (response.ok) {
        track("booking_created", {
          seats,
          status: result.booking?.status,
          instant: ride.bookingMode === "automatic",
        });
        setConfirmOpen(false);
        setMessage(result.message);
        reload();
      } else if (response.status === 401) {
        router.push("/login");
      } else {
        setConfirmOpen(false);
        setError(result.message);
      }
    } catch (requestError) {
      console.error(requestError);
      setError("تعذر الاتصال بالخادم");
    } finally {
      setBooking(false);
    }
  }

  async function handleShare() {
    const shareData = {
      title: `رحلة من ${ride.from} إلى ${ride.to}`,
      text: `رحلة من ${ride.from} إلى ${ride.to} · ${formatDay(ride.date)} ${formatTime(ride.date)}`,
      url: window.location.href,
    };

    try {
      if (navigator.share) {
        await navigator.share(shareData);
      } else {
        await navigator.clipboard.writeText(shareData.url);
        setError("");
        setMessage("تم نسخ رابط الرحلة");
      }
    } catch {
      // أغلق المستخدم نافذة المشاركة؛ لا شيء يُعرض.
    }
  }

  if (loadError) {
    return (
      <ErrorState
        message={loadError}
        action={{ href: "/rides", label: "العودة إلى الرحلات" }}
      />
    );
  }

  if (!ride) {
    return <PageSkeleton variant="detail" />;
  }

  const departed = new Date(ride.date) <= new Date();
  const isBookable = ride.status === "active" && !departed;
  const isFull = ride.availableSeats < 1;
  const maxSeats = Math.max(1, ride.availableSeats);
  const blockedByGender =
    ride.womenOnly && user && !isOwner && user.gender !== "female";
  const canBook = !isOwner && isBookable && !viewerBooking;
  const participant = isOwner || viewerBooking?.status === "accepted";
  const inProgress =
    ride.status === "active" &&
    new Date() >= new Date(new Date(ride.date).getTime() - SOS_LEAD_MS);

  const driverPosition = isOwner
    ? sharing.position
    : live?.active
      ? live.location
      : null;
  const driverStale = !isOwner && Boolean(live?.stale);
  const liveLabel = driverPosition
    ? isOwner
      ? "تشارك موقعك"
      : driverStale
        ? "انقطع التحديث"
        : "مباشر"
    : "";

  const bookingAction = (
    <>
      <div className="mb-2 flex items-center justify-between text-sm">
        <span className="text-muted">
          الإجمالي ({seats} {seats === 1 ? "مقعد" : "مقاعد"})
        </span>
        <span className="font-extrabold">
          {formatPrice(ride.price * seats)}
        </span>
      </div>
      <button
        type="button"
        onClick={() => setConfirmOpen(true)}
        disabled={booking || blockedByGender}
        className="btn btn-primary btn-lg btn-block"
      >
        <Icon name="seat" size={19} />
        {booking
          ? "جاري الحجز..."
          : isFull
            ? "الانضمام لقائمة الانتظار"
            : "حجز مقعد"}
      </button>
    </>
  );

  const instant = ride.bookingMode === "automatic" && !isFull;

  return (
    <main className="page page-medium">
      <ConfirmDialog
        open={confirmOpen}
        title={isFull ? "الانضمام لقائمة الانتظار؟" : "تأكيد الحجز"}
        confirmLabel={isFull ? "انضم للانتظار" : "تأكيد الحجز"}
        loading={booking}
        onConfirm={handleBooking}
        onClose={() => setConfirmOpen(false)}
      >
        <dl className="booking-summary">
          <div>
            <dt>المسار</dt>
            <dd>
              {ride.from} ← {ride.to}
            </dd>
          </div>
          <div>
            <dt>الموعد</dt>
            <dd>
              {formatDay(ride.date)} · {formatTime(ride.date)}
            </dd>
          </div>
          <div>
            <dt>المقاعد</dt>
            <dd>{seats}</dd>
          </div>
          <div>
            <dt>الإجمالي</dt>
            <dd className="text-brand">
              {formatPrice(ride.price * seats)} · نقداً للسائق
            </dd>
          </div>
        </dl>
        <p className={`alert mt-3 ${instant ? "alert-success" : "alert-info"}`}>
          {isFull
            ? "الرحلة مكتملة الآن. ستُبلَّغ فور توفر مقعد ويستطيع السائق قبولك."
            : instant
              ? "⚡ حجز فوري: يُقبل حجزك مباشرة وتُفتح المحادثة مع السائق."
              : "يرسل طلبك إلى السائق، وتصلك رسالة عند قبوله أو رفضه."}
        </p>
      </ConfirmDialog>
      <Toast
        message={error || message}
        type={error ? "error" : "success"}
        onClose={() => {
          setError("");
          setMessage("");
        }}
      />

      <header className="mb-3 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-extrabold sm:text-2xl">تفاصيل الرحلة</h1>
          <p className="truncate text-sm text-muted">
            {formatDay(ride.date)} · {formatTime(ride.date)}
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          {!isOwner && (
            <FavoriteButton
              key={`${ride._id}-${data.viewerFavorites?.ride}`}
              kind="ride"
              id={ride._id}
              initial={Boolean(data.viewerFavorites?.ride)}
            />
          )}
          <button
            type="button"
            onClick={handleShare}
            className="icon-btn border border-line bg-white"
            aria-label="مشاركة الرحلة"
          >
            <Icon name="share" size={19} />
          </button>
        </div>
      </header>

      <div className="grid gap-4 lg:grid-cols-[1fr_20rem] lg:items-start">
        {/* على الموبايل تصبح الأقسام عناصر مباشرة في الشبكة لتظهر لوحة الحجز بعد السائق. */}
        <div className="contents lg:block lg:space-y-4">
          <div className="order-1 space-y-4">
            {hasMap && (
              <RideMap
                from={ride.fromLocation}
                to={ride.toLocation}
                stops={ride.stopPoints || []}
                fromName={ride.from}
                toName={ride.to}
                route={route?.positions}
                driver={driverPosition}
                driverStale={driverStale}
                liveLabel={liveLabel}
              />
            )}

            {(ride.status !== "active" ||
              ride.womenOnly ||
              ride.tripType === "round-trip") && (
              <div className="flex flex-wrap items-center gap-2">
                {ride.status !== "active" && (
                  <StatusBadge status={ride.status} kind="ride" />
                )}
                {ride.womenOnly && (
                  <span className="badge badge-pink">رحلة نسائية</span>
                )}
                {ride.tripType === "round-trip" && (
                  <span className="badge">ذهاب وإياب</span>
                )}
              </div>
            )}

            <CancelledNotice ride={ride} />

            {isOwner && ride.status === "active" && (
              <SharingCard sharing={sharing} />
            )}
            {canTrack && (
              <TrackingCard live={live} ride={ride} departed={departed} />
            )}

            <DriverCard
              key={`${ride.driver._id}-${data.viewerFavorites?.driver}`}
              driver={ride.driver}
              reviewsCount={data.reviewsCount}
              reliability={data.reliability}
              following={Boolean(data.viewerFavorites?.driver)}
              canFollow={!isOwner}
            />
          </div>

          <div className="order-3 space-y-4">
            <RideQuestions
              rideId={ride._id}
              canAsk={!isOwner && isBookable}
              signedIn={Boolean(user)}
            />
            <RouteTimeline ride={ride} route={route} />
            <ReviewsCard
              driverId={ride.driver._id}
              reviews={data.reviews || []}
              reviewsCount={data.reviewsCount || 0}
              breakdown={data.ratingBreakdown}
            />
            <SummaryCard ride={ride} />
            <SafetyCard
              driver={ride.driver}
              onShare={handleShare}
              ride={ride}
              participant={participant}
              inProgress={inProgress}
              hasEmergencyContact={Boolean(user?.emergencyContact?.phone)}
            />
          </div>
        </div>

        <aside className="card card-pad order-2 lg:sticky lg:top-20 lg:order-0">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-sm text-muted">السعر للمقعد</p>
              <p className="whitespace-nowrap text-3xl font-extrabold text-brand">
                {formatPrice(ride.price)}
              </p>
            </div>
            <span className={`badge ${isFull ? "badge-amber" : "badge-green"}`}>
              <Icon name="seat" size={13} />
              {isFull ? "مكتملة" : `${ride.availableSeats} مقاعد متاحة`}
            </span>
          </div>

          {isOwner ? (
            <div className="mt-4 grid gap-2">
              <p className="alert alert-info">هذه رحلتك.</p>
              <Link href="/bookings/requests" className="btn btn-primary">
                طلبات الحجز
              </Link>
              {ride.status === "active" && (
                <Link
                  href={`/rides/${ride._id}/edit`}
                  className="btn btn-secondary"
                >
                  تعديل الرحلة
                </Link>
              )}
            </div>
          ) : viewerBooking ? (
            <div className="mt-4 grid gap-2">
              <p
                className={`alert ${
                  viewerBooking.status === "accepted"
                    ? "alert-success"
                    : "alert-info"
                }`}
              >
                {bookingStatusText[viewerBooking.status]} ({viewerBooking.seats}{" "}
                {viewerBooking.seats === 1 ? "مقعد" : "مقاعد"})
              </p>
              {viewerBooking.status === "accepted" && (
                <Link
                  href={`/bookings/${viewerBooking._id}/chat`}
                  className="btn btn-primary"
                >
                  <Icon name="message" size={17} />
                  محادثة السائق
                </Link>
              )}
              <Link href="/bookings" className="btn btn-secondary">
                عرض حجوزاتي
              </Link>
            </div>
          ) : !isBookable ? (
            <p className="alert alert-warning mt-4">
              هذه الرحلة لم تعد متاحة للحجز.
            </p>
          ) : (
            <>
              <div className="mt-4 flex items-center justify-between">
                <span className="label mb-0">عدد المقاعد</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setSeats((value) => Math.max(1, value - 1))}
                    disabled={seats <= 1}
                    className="icon-btn border border-line disabled:opacity-40"
                    aria-label="إنقاص عدد المقاعد"
                  >
                    −
                  </button>
                  <span
                    className="w-10 text-center text-lg font-extrabold"
                    aria-live="polite"
                  >
                    {seats}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setSeats((value) => Math.min(maxSeats, value + 1))
                    }
                    disabled={seats >= maxSeats}
                    className="icon-btn border border-line disabled:opacity-40"
                    aria-label="زيادة عدد المقاعد"
                  >
                    +
                  </button>
                </div>
              </div>

              <fieldset className="mt-4">
                <legend className="label">طريقة الدفع</legend>
                <div className="grid gap-2">
                  <label className="flex items-center gap-3 rounded-xl border border-brand bg-brand-soft p-3">
                    <input
                      type="radio"
                      name="payment"
                      defaultChecked
                      className="accent-brand"
                    />
                    <Icon name="cash" size={20} className="text-brand" />
                    <span className="text-sm font-bold">
                      نقداً للسائق عند الركوب
                    </span>
                  </label>
                  <label className="flex items-center gap-3 rounded-xl border border-line p-3 opacity-60">
                    <input type="radio" name="payment" disabled />
                    <Icon name="card" size={20} />
                    <span className="flex-1 text-sm font-bold">
                      دفع إلكتروني
                    </span>
                    <span className="badge badge-amber">قريباً</span>
                  </label>
                </div>
              </fieldset>

              {blockedByGender && (
                <p className="alert alert-warning mt-4">
                  {user.gender
                    ? "هذه الرحلة مخصصة للنساء فقط."
                    : "هذه رحلة نسائية. حدّد الجنس في ملفك الشخصي للحجز."}
                </p>
              )}

              {ride.bookingMode !== "automatic" && !isFull && (
                <p className="help mt-3">
                  يُرسل طلبك للسائق ولا يُؤكَّد قبل موافقته.
                </p>
              )}

              <a href="#questions" className="link mt-3 inline-flex items-center gap-1 text-sm">
                <Icon name="help" size={16} />
                عندك سؤال؟ اسأل السائق قبل الحجز
              </a>

              {/* على الشاشات الصغيرة يظهر زر الحجز في الشريط الثابت أسفل الصفحة. */}
              <div className="mt-4 hidden lg:block">{bookingAction}</div>
            </>
          )}
        </aside>
      </div>

      {canBook && (
        <div className="action-bar mt-4 lg:hidden">{bookingAction}</div>
      )}
    </main>
  );
}
