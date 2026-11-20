import Icon from "./Icon";
import { REVIEW_ASPECTS } from "@waselni/shared/validation";
import { formatRideCount } from "@waselni/shared/format";

function joinedLabel(createdAt) {
  return `عضو منذ ${new Date(createdAt).toLocaleDateString("ar-u-nu-latn", {
    month: "long",
    year: "numeric",
  })}`;
}

/**
 * شارات الثقة: هاتف موثّق، سائق موثّق، عدد الرحلات، مدة العضوية، ونسبة الإلغاء.
 * trips: مجموع الرحلات المكتملة (كسائق، ومع الراكب إن مُرِّر).
 */
export default function TrustBadges({ user, trips, reliability, passengerReliability }) {
  const totalTrips = trips ?? user.totalRides ?? 0;
  const rate = reliability?.cancellationRate;

  return (
    <ul className="flex flex-wrap gap-1.5" aria-label="شارات الثقة">
      {user.phoneVerified && (
        <li className="badge badge-green">
          <Icon name="phone" size={13} />
          هاتف موثّق
        </li>
      )}
      {user.isVerifiedDriver && (
        <li className="badge badge-blue">
          <Icon name="shield" size={13} />
          رخصة موثّقة
        </li>
      )}
      <li className="badge">
        <Icon name="car" size={13} />
        {totalTrips > 0 ? formatRideCount(totalTrips) : "لا رحلات بعد"}
      </li>
      {user.createdAt && (
        <li className="badge">
          <Icon name="calendar" size={13} />
          {joinedLabel(user.createdAt)}
        </li>
      )}
      {rate !== null && rate !== undefined && (
        <li
          className={`badge ${rate <= 5 ? "badge-green" : rate <= 15 ? "badge-amber" : "badge-red"}`}
          title={`ألغى ${reliability.cancelledRides} من ${reliability.ridesWithPassengers} رحلة فيها ركاب`}
        >
          <Icon name="x" size={13} />
          نسبة الإلغاء {rate}%
        </li>
      )}
      {passengerReliability?.cancellationRate !== null &&
        passengerReliability?.cancellationRate !== undefined && (
          <li
            className={`badge ${passengerReliability.cancellationRate <= 10 ? "badge-green" : passengerReliability.cancellationRate <= 25 ? "badge-amber" : "badge-red"}`}
            title={`ألغى ${passengerReliability.cancelledBookings} من ${passengerReliability.bookings} حجز مقبول`}
          >
            <Icon name="x" size={13} />
            إلغاء الحجوزات {passengerReliability.cancellationRate}%
          </li>
        )}
    </ul>
  );
}

// متوسط كل جانب من التقييم التفصيلي على شكل شريط.
export function RatingBreakdown({ items }) {
  if (!items?.length) return null;

  return (
    <dl className="grid gap-2">
      {items.map((item) => (
        <div
          key={item.aspect}
          className="grid grid-cols-[7.5rem_1fr_2.5rem] items-center gap-2 text-sm"
        >
          <dt className="text-muted">{REVIEW_ASPECTS[item.aspect]}</dt>
          <dd className="chart-track" aria-hidden="true">
            <span
              className="chart-track-fill"
              style={{ width: `${(item.average / 5) * 100}%` }}
            />
          </dd>
          <dd
            className="text-end font-bold"
            aria-label={`${REVIEW_ASPECTS[item.aspect]}: ${item.average} من 5`}
          >
            {item.average}
          </dd>
        </div>
      ))}
    </dl>
  );
}

// سطر صغير بتفاصيل تقييم واحد تحت تعليقه.
export function ReviewDetailsLine({ details }) {
  const entries = Object.entries(REVIEW_ASPECTS).filter(
    ([aspect]) => details?.[aspect],
  );

  if (entries.length === 0) return null;

  return (
    <p className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted">
      {entries.map(([aspect, label]) => (
        <span key={aspect}>
          {label}: <b className="text-slate-700">{details[aspect]}/5</b>
        </span>
      ))}
    </p>
  );
}
