"use client";

import { useState } from "react";
import { StatusBadge } from "@/app/components/ui";
import {
  bookingStatusLabels,
  formatDateTime,
  formatPrice,
} from "@waselni/shared/format";
import { useApi } from "@/app/lib/useApi";
import { Action, Empty, FilterBar, Pager, Row } from "./adminUi";

const filters = [["", "كل الحجوزات"], ...Object.entries(bookingStatusLabels)];

export default function BookingsTab({ working, takeAction, askConfirm }) {
  const [search, setSearch] = useState({ status: "", page: 1 });

  const params = new URLSearchParams({ page: search.page });
  if (search.status) params.set("status", search.status);

  const { data, error, reload } = useApi(`/api/admin/bookings?${params}`);

  return (
    <div className="space-y-2">
      <FilterBar
        onSubmit={() => {}}
        filter={search.status}
        onFilterChange={(status) => setSearch({ status, page: 1 })}
        filterLabel="تصفية الحجوزات"
        options={filters}
      />

      {error && <p className="alert alert-error">{error}</p>}
      {!data && !error && <Empty text="جاري التحميل..." />}
      {data?.bookings.length === 0 && <Empty text="لا توجد حجوزات مطابقة." />}

      {data?.bookings.map((booking) => {
        const open = ["pending", "accepted", "waitlisted"].includes(
          booking.status,
        );

        return (
          <Row
            key={booking._id}
            title={booking.passenger?.name || "راكب محذوف"}
            meta={
              booking.ride
                ? `${booking.ride.from} ← ${booking.ride.to} · ${formatDateTime(booking.ride.date)}`
                : "رحلة محذوفة"
            }
            badges={
              <>
                <StatusBadge status={booking.status} />
                <span className="badge">{booking.seats} مقعد</span>
                {booking.ride && (
                  <span className="badge">
                    {formatPrice(booking.ride.price * booking.seats)}
                  </span>
                )}
              </>
            }
          >
            {open && (
              <Action
                disabled={working}
                label="إلغاء الحجز"
                danger
                onClick={() =>
                  askConfirm({
                    title: `إلغاء حجز ${booking.passenger?.name || "الراكب"}؟`,
                    text: "يُبلَّغ الراكب، وتعود المقاعد المقبولة إلى الرحلة.",
                    confirmLabel: "إلغاء الحجز",
                    danger: true,
                    run: async () => {
                      if (await takeAction("booking", booking._id, "cancel")) {
                        reload();
                      }
                    },
                  })
                }
              />
            )}
          </Row>
        );
      })}

      {data && data.bookings.length > 0 && (
        <Pager
          page={data.page}
          totalPages={data.totalPages}
          total={data.total}
          onChange={(page) => setSearch({ ...search, page })}
        />
      )}
    </div>
  );
}
