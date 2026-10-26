import Link from "next/link";
import Icon from "@/app/components/Icon";
import FavoriteButton from "@/app/components/FavoriteButton";
import TrustBadges, {
  RatingBreakdown,
  ReviewDetailsLine,
} from "@/app/components/TrustBadges";
import { Avatar, Rating, VerifiedBadge } from "@/app/components/ui";
import { formatDate, formatDay, formatTime } from "@waselni/shared/format";
import { distanceBetween, formatDistance, formatDuration } from "@/app/lib/geo";
import { DRIVER_CANCEL_REASONS } from "@waselni/shared/cancelReasons";
import { EMERGENCY_NUMBER, FamilyShare, SosButton } from "./SafetyTools";

export function DriverCard({
  driver,
  reviewsCount,
  reliability,
  following,
  canFollow,
}) {
  return (
    <section className="card card-pad">
      <div className="flex items-center gap-3">
        <Link
          href={`/users/${driver._id}`}
          className="flex min-w-0 flex-1 items-center gap-3"
        >
          <Avatar name={driver.name} src={driver.profileImage} size={56} />
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-2">
              <span className="truncate text-lg font-extrabold">
                {driver.name}
              </span>
              {driver.isVerifiedDriver && <VerifiedBadge compact />}
            </span>
            <span className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5">
              <Rating value={driver.rating} count={reviewsCount || undefined} />
            </span>
          </span>
        </Link>
        {canFollow ? (
          <FavoriteButton
            kind="driver"
            id={driver._id}
            initial={following}
            variant="button"
          />
        ) : (
          <Icon
            name="arrowForward"
            size={18}
            className="flip-ltr text-slate-400"
          />
        )}
      </div>
      <div className="mt-3">
        <TrustBadges user={driver} reliability={reliability} />
      </div>
    </section>
  );
}

// يظهر على صفحة رحلة ألغاها سائقها، مع السبب الذي اختاره.
export function CancelledNotice({ ride }) {
  if (ride.status !== "cancelled") return null;

  const reason =
    ride.cancelReason?.code === "other"
      ? ride.cancelReason.note
      : DRIVER_CANCEL_REASONS[ride.cancelReason?.code];

  return (
    <p className="alert alert-error">
      ألغى السائق هذه الرحلة{reason ? `. السبب: ${reason}` : "."}
      {ride.cancelReason?.note && ride.cancelReason.code !== "other" && (
        <span className="mt-1 block text-sm">{ride.cancelReason.note}</span>
      )}
    </p>
  );
}

// نقاط المسار مع وقت كل نقطة. أوقات المحطات تُقدَّر من مدة القيادة بين النقاط.
function buildTimeline(ride, route) {
  const departure = new Date(ride.date).getTime();
  const stopPoints = ride.stopPoints || [];
  const legs = route?.legs || [];
  const canEstimateStops =
    stopPoints.length > 0 && legs.length === stopPoints.length + 1;
  const stopNames =
    stopPoints.length > 0
      ? stopPoints.map((stop) => stop.name)
      : ride.stops || [];
  let elapsedSeconds = 0;

  const stops = stopNames.map((name, index) => {
    if (canEstimateStops) {
      elapsedSeconds += legs[index].duration;
    }

    return {
      kind: "mid",
      name,
      time: canEstimateStops ? departure + elapsedSeconds * 1000 : null,
      estimated: true,
      note: "محطة توقف",
    };
  });

  const arrival = ride.expectedArrival
    ? new Date(ride.expectedArrival).getTime()
    : route
      ? departure + route.duration * 1000
      : null;

  return [
    { kind: "start", name: ride.from, time: departure, tag: "المغادرة" },
    ...stops,
    {
      kind: "end",
      name: ride.to,
      time: arrival,
      estimated: !ride.expectedArrival,
      tag: "الوصول",
    },
  ];
}

export function RouteTimeline({ ride, route }) {
  const items = buildTimeline(ride, route);

  return (
    <section className="card card-pad">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="section-title">تفاصيل المسار</h2>
        {route && (
          <span className="flex flex-wrap gap-1.5">
            <span className="badge badge-blue">
              <Icon name="route" size={13} />
              {formatDistance(route.distance)}
            </span>
            <span className="badge badge-blue">
              <Icon name="clock" size={13} />
              {formatDuration(route.duration)}
            </span>
          </span>
        )}
      </div>

      <ol className="mt-4">
        {items.map((item, index) => (
          <li key={`${item.name}-${index}`} className="timeline-item">
            <span
              className={`timeline-dot ${
                item.kind === "mid"
                  ? "timeline-dot-mid"
                  : item.kind === "end"
                    ? "timeline-dot-end"
                    : ""
              }`}
              aria-hidden="true"
            />
            <p className="text-sm font-bold text-brand">
              {item.time ? formatTime(item.time) : "—"}
              {item.time && item.estimated && (
                <span className="font-medium text-muted"> تقريباً</span>
              )}
            </p>
            <p
              className={
                item.kind === "mid" ? "font-semibold" : "font-extrabold"
              }
            >
              {item.name}
            </p>
            {item.note && <p className="text-sm text-muted">{item.note}</p>}
            {item.tag && (
              <span
                className={`badge mt-1.5 ${
                  item.kind === "end" ? "badge-green" : "badge-blue"
                }`}
              >
                {item.tag}
              </span>
            )}
          </li>
        ))}
      </ol>

      {ride.tripType === "round-trip" && ride.returnDate && (
        <p className="panel mt-4 flex items-center gap-2 text-sm">
          <Icon name="calendar" size={16} className="text-slate-400" />
          رحلة العودة: {formatDay(ride.returnDate)} ·{" "}
          {formatTime(ride.returnDate)}
        </p>
      )}
    </section>
  );
}

function Stars({ value }) {
  return (
    <span
      className="inline-flex text-amber-400"
      role="img"
      aria-label={`${value} من 5`}
    >
      {[1, 2, 3, 4, 5].map((star) => (
        <Icon
          key={star}
          name="star"
          size={14}
          filled={star <= value}
          className={star <= value ? "" : "text-slate-300"}
        />
      ))}
    </span>
  );
}

export function ReviewsCard({ driverId, reviews, reviewsCount, breakdown }) {
  return (
    <section className="card card-pad">
      <div className="flex items-center justify-between gap-2">
        <h2 className="section-title">تقييمات الركاب</h2>
        {reviewsCount > reviews.length && (
          <Link
            href={`/users/${driverId}`}
            className="text-sm font-bold text-brand"
          >
            عرض الكل ({reviewsCount})
          </Link>
        )}
      </div>

      {breakdown?.length > 0 && (
        <div className="mt-3">
          <RatingBreakdown items={breakdown} />
        </div>
      )}

      {reviews.length === 0 ? (
        <p className="mt-3 text-sm text-muted">
          لا توجد تقييمات لهذا السائق بعد.
        </p>
      ) : (
        <ul className="mt-3 space-y-2">
          {reviews.map((review) => (
            <li key={review._id} className="panel">
              <div className="flex items-center justify-between gap-2">
                <span className="flex min-w-0 items-center gap-2">
                  <Avatar
                    name={review.reviewer?.name}
                    src={review.reviewer?.profileImage}
                    size={28}
                  />
                  <span className="truncate text-sm font-bold">
                    {review.reviewer?.name || "راكب"}
                  </span>
                </span>
                <Stars value={review.rating} />
              </div>
              {review.comment && (
                <p className="mt-2 text-sm text-slate-700">{review.comment}</p>
              )}
              <ReviewDetailsLine details={review.details} />
              <p className="mt-1 text-xs text-muted">
                {formatDate(review.createdAt)}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function SummaryRow({ icon, label, children, tone = "" }) {
  return (
    <div className="summary-row">
      <span className="flex items-center gap-2 text-muted">
        <Icon name={icon} size={17} className="text-slate-400" />
        {label}
      </span>
      <span className={`text-end font-bold ${tone}`}>{children}</span>
    </div>
  );
}

function seatsLabel(count) {
  if (count < 1) return "مكتملة";
  if (count === 1) return "تبقّى مقعد واحد";
  if (count === 2) return "تبقّى مقعدان";
  return `${count} مقاعد متاحة`;
}

export function SummaryCard({ ride }) {
  return (
    <section className="card card-pad">
      <h2 className="section-title">ملخص الرحلة</h2>
      <div className="mt-2">
        <SummaryRow icon="calendar" label="التاريخ">
          {formatDay(ride.date)}
        </SummaryRow>
        <SummaryRow
          icon="seat"
          label="المقاعد"
          tone={ride.availableSeats <= 2 ? "text-red-600" : ""}
        >
          {seatsLabel(ride.availableSeats)}
        </SummaryRow>
        <SummaryRow icon="car" label="المركبة">
          {[ride.carType, ride.carModel].filter(Boolean).join(" ")} ·{" "}
          {ride.carColor}
        </SummaryRow>
        <SummaryRow icon="bag" label="الأمتعة">
          {ride.luggageLimit
            ? `${ride.luggageLimit} حقائب للراكب`
            : "حقيبة يد فقط"}
        </SummaryRow>
        <SummaryRow icon="info" label="التدخين">
          {ride.allowsSmoking ? "مسموح" : "ممنوع"}
        </SummaryRow>
        <SummaryRow icon="info" label="الحيوانات الأليفة">
          {ride.allowsPets ? "مسموحة" : "غير مسموحة"}
        </SummaryRow>
        <SummaryRow icon="check" label="تأكيد الحجز">
          {ride.bookingMode === "automatic" ? "تلقائي" : "بموافقة السائق"}
        </SummaryRow>
      </div>

      {ride.notes && (
        <p className="panel mt-3 whitespace-pre-line text-sm text-slate-700">
          {ride.notes}
        </p>
      )}
    </section>
  );
}

/**
 * participant: السائق أو راكب مقبول، فتظهر له مشاركة التتبع مع العائلة.
 * inProgress: الرحلة على وشك الانطلاق أو جارية، فيظهر زر الطوارئ.
 */
export function SafetyCard({
  driver,
  onShare,
  ride,
  participant,
  inProgress,
  hasEmergencyContact,
}) {
  return (
    <section className="card card-pad">
      <h2 className="section-title flex items-center gap-2">
        <Icon name="shield" size={19} className="text-emerald-600" />
        ميزات السلامة
      </h2>

      <ul className="mt-3 space-y-2 text-sm text-slate-700">
        <li className="flex items-start gap-2">
          <Icon name="check" size={16} className="mt-0.5 text-emerald-600" />
          {driver.isVerifiedDriver
            ? "السائق موثّق: راجعت إدارة وصلني رخصة قيادته."
            : "هذا السائق لم يوثّق رخصة قيادته بعد."}
        </li>
        <li className="flex items-start gap-2">
          <Icon name="check" size={16} className="mt-0.5 text-emerald-600" />
          تتبّع مباشر لموقع السائق على الخريطة بعد قبول حجزك.
        </li>
        <li className="flex items-start gap-2">
          <Icon name="check" size={16} className="mt-0.5 text-emerald-600" />
          محادثة مع السائق داخل التطبيق بعد قبول الحجز.
        </li>
      </ul>

      {participant && inProgress && (
        <div className="mt-4">
          <SosButton
            rideId={ride._id}
            hasEmergencyContact={hasEmergencyContact}
          />
        </div>
      )}

      {participant && ride.status === "active" && (
        <div className="mt-3">
          <FamilyShare rideId={ride._id} ride={ride} />
        </div>
      )}

      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        {!participant && (
          <button type="button" onClick={onShare} className="btn btn-secondary">
            <Icon name="share" size={17} />
            شارك الرحلة مع من تثق به
          </button>
        )}
        {!(participant && inProgress) && (
          <a
            href={`tel:${EMERGENCY_NUMBER}`}
            className="btn border-red-200 bg-red-50 text-red-700"
          >
            <Icon name="phone" size={17} />
            طوارئ: اتصل بـ {EMERGENCY_NUMBER}
          </a>
        )}
      </div>
    </section>
  );
}

// بطاقة السائق لتشغيل مشاركة موقعه وإيقافها.
export function SharingCard({ sharing }) {
  const active = sharing.status !== "idle";

  return (
    <section className="card card-pad" id="live">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand">
          <Icon name="locate" size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="flex items-center gap-2 font-extrabold">
            {sharing.status === "sharing" && (
              <span className="live-dot" aria-hidden="true" />
            )}
            {sharing.status === "sharing"
              ? "تشارك موقعك الآن"
              : sharing.status === "starting"
                ? "جاري تحديد موقعك..."
                : "مشاركة موقعي المباشر"}
          </h2>
          <p className="mt-0.5 text-sm text-muted">
            {active
              ? "أبقِ هذه الصفحة مفتوحة والشاشة مضاءة حتى يستمر التتبع."
              : "يرى الركاب المقبولون موقعك على الخريطة. متاحة قبل الانطلاق بثلاث ساعات."}
          </p>
        </div>
      </div>

      {sharing.error && (
        <p className="alert alert-warning mt-3">{sharing.error}</p>
      )}

      <button
        type="button"
        onClick={active ? sharing.stop : sharing.start}
        className={`btn btn-block mt-3 ${active ? "btn-danger-outline" : "btn-primary"}`}
      >
        {active ? "إيقاف المشاركة" : "بدء مشاركة موقعي"}
      </button>
    </section>
  );
}

// بطاقة الراكب المقبول: حالة موقع السائق.
export function TrackingCard({ live, ride, departed }) {
  const target = departed ? ride.toLocation : ride.fromLocation;
  const hasTarget =
    Number.isFinite(target?.lat) && Number.isFinite(target?.lng);

  let title = "جاري التحقق من موقع السائق...";
  let text = "";

  if (live && !live.active) {
    title = "لم يبدأ السائق مشاركة موقعه بعد";
    text = "سيصلك إشعار عند بدء المشاركة، ويظهر موقعه على الخريطة تلقائياً.";
  } else if (live?.active) {
    title = live.stale ? "انقطع تحديث موقع السائق" : "السائق يشارك موقعه الآن";
    text = `آخر تحديث ${formatTime(live.updatedAt)}`;

    if (hasTarget) {
      text += ` · يبعد نحو ${formatDistance(
        distanceBetween(live.location, target),
      )} عن ${departed ? "الوجهة" : "نقطة الانطلاق"}`;
    }
  }

  return (
    <section className="card card-pad" id="live" aria-live="polite">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand">
          <Icon name="locate" size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="flex items-center gap-2 font-extrabold">
            {live?.active && (
              <span
                className={`live-dot ${live.stale ? "live-dot-stale" : ""}`}
                aria-hidden="true"
              />
            )}
            {title}
          </h2>
          {text && <p className="mt-0.5 text-sm text-muted">{text}</p>}
        </div>
      </div>
    </section>
  );
}
