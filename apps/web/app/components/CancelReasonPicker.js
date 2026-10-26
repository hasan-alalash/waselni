"use client";

import {
  DRIVER_CANCEL_REASONS,
  PASSENGER_CANCEL_REASONS,
} from "@waselni/shared/cancelReasons";

/**
 * اختيار سبب الإلغاء داخل نافذة التأكيد. value: { code, note }.
 * السبب يصل للطرف الآخر، وإلغاءات السائق تدخل في نسبة الإلغاء الظاهرة للركاب.
 */
export default function CancelReasonPicker({ kind, value, onChange }) {
  const reasons =
    kind === "driver" ? DRIVER_CANCEL_REASONS : PASSENGER_CANCEL_REASONS;

  return (
    <fieldset className="mt-4">
      <legend className="label">سبب الإلغاء</legend>
      <div className="grid gap-1.5">
        {Object.entries(reasons).map(([code, label]) => (
          <label key={code} className="check">
            <input
              type="radio"
              name={`cancel-reason-${kind}`}
              value={code}
              checked={value.code === code}
              onChange={() => onChange({ ...value, code })}
            />
            {label}
          </label>
        ))}
      </div>
      {value.code && (
        <textarea
          value={value.note}
          onChange={(event) => onChange({ ...value, note: event.target.value })}
          rows={2}
          maxLength={300}
          placeholder={
            value.code === "other" ? "اكتب السبب" : "ملاحظة إضافية (اختياري)"
          }
          aria-label="ملاحظة عن سبب الإلغاء"
          className="field mt-2"
        />
      )}
      {kind === "driver" && (
        <p className="help mt-2">
          إلغاء رحلة فيها حجوزات يظهر في نسبة الإلغاء على ملفك.
        </p>
      )}
    </fieldset>
  );
}

export const emptyCancelReason = { code: "", note: "" };

export function isCancelReasonReady(value) {
  return Boolean(value.code) && (value.code !== "other" || value.note.trim());
}
