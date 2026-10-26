"use client";

import { useState } from "react";
import Link from "next/link";
import { StatusBadge } from "@/app/components/ui";
import { formatDateTime, formatPrice } from "@waselni/shared/format";
import { useApi } from "@/app/lib/useApi";
import { Action, Empty, FilterBar, Pager, Row } from "./adminUi";

const filters = [
  ["", "كل الرحلات"],
  ["active", "نشطة"],
  ["completed", "مكتملة"],
  ["cancelled", "ملغاة"],
];

export default function RidesTab({ working, takeAction, askConfirm }) {
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState({ q: "", status: "", page: 1 });

  const params = new URLSearchParams({ page: search.page });
  if (search.q) params.set("q", search.q);
  if (search.status) params.set("status", search.status);

  const { data, error, reload } = useApi(`/api/admin/rides?${params}`);

  async function run(id, action) {
    if (await takeAction("ride", id, action)) reload();
  }

  return (
    <div className="space-y-2">
      <FilterBar
        query={query}
        onQueryChange={setQuery}
        onSubmit={() => setSearch({ ...search, q: query.trim(), page: 1 })}
        placeholder="ابحث بالمدينة أو اسم السائق"
        filter={search.status}
        onFilterChange={(status) => setSearch({ ...search, status, page: 1 })}
        filterLabel="تصفية الرحلات"
        options={filters}
      />

      {error && <p className="alert alert-error">{error}</p>}
      {!data && !error && <Empty text="جاري التحميل..." />}
      {data?.rides.length === 0 && <Empty text="لا توجد رحلات مطابقة." />}

      {data?.rides.map((ride) => (
        <Row
          key={ride._id}
          title={
            <Link href={`/rides/${ride._id}`} className="hover:underline">
              {ride.from} ← {ride.to}
            </Link>
          }
          meta={`${ride.driver?.name || "سائق محذوف"} · ${formatDateTime(ride.date)}`}
          badges={
            <>
              <StatusBadge status={ride.status} kind="ride" />
              <span className="badge">
                {ride.seats - ride.availableSeats}/{ride.seats} محجوز
              </span>
              <span className="badge">{formatPrice(ride.price)}</span>
              {ride.womenOnly && (
                <span className="badge badge-pink">نسائية</span>
              )}
            </>
          }
        >
          {ride.status === "active" && (
            <Action
              disabled={working}
              label="إلغاء الرحلة"
              danger
              onClick={() =>
                askConfirm({
                  title: `إلغاء رحلة ${ride.from} ← ${ride.to}؟`,
                  text: "سيصل إشعار بالإلغاء إلى الركاب الحاجزين.",
                  confirmLabel: "إلغاء الرحلة",
                  danger: true,
                  run: () => run(ride._id, "cancel"),
                })
              }
            />
          )}
          <Action
            disabled={working}
            label="حذف"
            danger
            onClick={() =>
              askConfirm({
                title: `حذف رحلة ${ride.from} ← ${ride.to} نهائياً؟`,
                text: "تُحذف معها حجوزاتها ومحادثاتها. لا يمكن التراجع.",
                confirmLabel: "حذف نهائي",
                danger: true,
                run: () => run(ride._id, "delete"),
              })
            }
          />
        </Row>
      ))}

      {data && data.rides.length > 0 && (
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
