"use client";

import { useState } from "react";
import Link from "next/link";
import ConfirmDialog from "@/app/components/ConfirmDialog";
import Icon from "@/app/components/Icon";
import Toast from "@/app/components/Toast";
import { ErrorState, PageHeader } from "@/app/components/ui";
import { BarChart, BarList, toSeries } from "@/app/components/charts";
import {
  bookingStatusLabels,
  formatDate,
  formatDateTime,
  formatPrice,
} from "@waselni/shared/format";
import { useApi } from "@/app/lib/useApi";
import AdminSkeleton from "./AdminSkeleton";
import BookingsTab from "./BookingsTab";
import RidesTab from "./RidesTab";
import UsersTab from "./UsersTab";
import SupportTab from "./SupportTab";
import AnnouncementsTab from "./AnnouncementsTab";
import BannersTab from "./BannersTab";
import { REPORT_CATEGORIES } from "@waselni/shared/validation";
import { Action, Empty, Row } from "./adminUi";

const tabs = [
  ["overview", "نظرة عامة"],
  ["sos", "الطوارئ"],
  ["verifications", "طلبات التوثيق"],
  ["reports", "البلاغات"],
  ["support", "الدعم"],
  ["announcements", "الإعلانات"],
  ["banners", "الشريط الإعلاني"],
  ["users", "المستخدمون"],
  ["rides", "الرحلات"],
  ["bookings", "الحجوزات"],
  ["reviews", "التقييمات"],
  ["blocks", "الحظر"],
  ["activity", "السجل"],
];

const actionLabels = {
  suspend: "تعليق",
  activate: "تفعيل",
  delete: "حذف",
  promote: "ترقية إلى مدير",
  demote: "إزالة صلاحية المدير",
  "create-admin": "إنشاء مدير",
  "verify-email": "تأكيد البريد",
  "revoke-verification": "سحب التوثيق",
  approve: "قبول التوثيق",
  reject: "رفض",
  cancel: "إلغاء",
  reviewed: "مراجعة بلاغ",
  dismissed: "تجاهل بلاغ",
  resolve: "إغلاق طلب طوارئ",
  close: "إغلاق رسالة دعم",
  announce: "نشر إعلان",
  "end-announcement": "إيقاف إعلان",
};

const resourceLabels = {
  user: "مستخدم",
  ride: "رحلة",
  booking: "حجز",
  report: "بلاغ",
  review: "تقييم",
  verification: "توثيق سائق",
  sos: "طوارئ",
  support: "رسالة دعم",
  announcement: "إعلان",
};

export default function AdminDashboard() {
  const { data, error, reload } = useApi("/api/admin");
  const [tab, setTab] = useState("overview");
  const [toast, setToast] = useState({ message: "", type: "success" });
  const [working, setWorking] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const [rejecting, setRejecting] = useState(null);
  const [rejectNote, setRejectNote] = useState("");
  const [usersFilter, setUsersFilter] = useState("");
  const [reportNotes, setReportNotes] = useState({});

  // ينفّذ إجراء المدير ويعيد true عند نجاحه ليحدّث التبويب قائمته.
  async function takeAction(resource, id, action, note) {
    setWorking(true);

    try {
      const response = await fetch("/api/admin", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resource, id, action, note }),
      });
      const result = await response.json();

      setToast({
        message: result.message,
        type: response.ok ? "success" : "error",
      });

      if (response.ok) {
        reload();
      }

      return response.ok;
    } catch (requestError) {
      console.error(requestError);
      setToast({ message: "تعذر الاتصال بالخادم", type: "error" });
      return false;
    } finally {
      setWorking(false);
    }
  }

  if (error) {
    return <ErrorState message={error} />;
  }

  if (!data) {
    return <AdminSkeleton />;
  }

  const { stats } = data;
  const counts = {
    sos: stats.sos,
    support: stats.support,
    verifications: stats.pendingVerifications,
    reports: stats.reports,
    users: stats.emailRequests,
  };
  const statCards = [
    ["المستخدمون", stats.users, "users"],
    ["المديرون", stats.admins, "users"],
    ["حسابات معلّقة", stats.suspendedUsers, "users"],
    ["سائقون موثّقون", stats.verifiedDrivers, "users"],
    ["رحلات قادمة", stats.activeRides, "rides"],
    ["كل الرحلات", stats.rides, "rides"],
    ["الحجوزات", stats.bookings, "bookings"],
    ["قيمة الحجوزات", formatPrice(stats.revenue), "bookings"],
  ];
  const tabProps = { working, takeAction, askConfirm: setConfirm };

  return (
    <main className="page">
      <Toast
        message={toast.message}
        type={toast.type}
        onClose={() => setToast({ message: "", type: "success" })}
      />
      <ConfirmDialog
        open={Boolean(confirm)}
        title={confirm?.title}
        text={confirm?.text}
        confirmLabel={confirm?.confirmLabel}
        danger={confirm?.danger}
        loading={working}
        onConfirm={async () => {
          await confirm.run();
          setConfirm(null);
        }}
        onClose={() => setConfirm(null)}
      />

      <PageHeader
        eyebrow="للمديرين فقط"
        title="لوحة الإدارة"
        subtitle="كل إجراء هنا يُسجَّل في سجل النشاطات باسم المدير الذي نفّذه."
      />
      <Link href="/admin/api-docs" className="link mt-2 inline-block text-sm">
        توثيق الـ API لتطبيق الجوال
      </Link>

      <div
        className="-mx-4 mt-5 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0"
        role="tablist"
      >
        {tabs.map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={tab === value}
            onClick={() => {
              setUsersFilter("");
              setTab(value);
            }}
            className={`chip shrink-0 ${tab === value ? "chip-active" : ""}`}
          >
            {label}
            {counts[value] > 0 && (
              <span className="badge badge-red">{counts[value]}</span>
            )}
          </button>
        ))}
      </div>

      <div className="mt-4 space-y-2">
        {tab === "overview" && (
          <>
            {stats.sos > 0 && (
              <button
                type="button"
                onClick={() => setTab("sos")}
                className="btn btn-danger btn-block justify-start"
              >
                <Icon name="sos" size={20} />
                <span className="flex-1 text-start">
                  {stats.sos} طلب طوارئ مفتوح، راجعه الآن
                </span>
                <Icon name="arrowForward" size={18} className="flip-ltr" />
              </button>
            )}
            {(stats.pendingVerifications > 0 ||
              stats.reports > 0 ||
              stats.support > 0 ||
              stats.emailRequests > 0) && (
              <div className="grid gap-2 sm:grid-cols-2">
                {stats.emailRequests > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setUsersFilter("email-requests");
                      setTab("users");
                    }}
                    className="alert alert-warning flex items-center gap-3 text-start font-bold"
                  >
                    <Icon name="mail" size={20} />
                    <span className="flex-1">
                      {stats.emailRequests} طلب تأكيد بريد بانتظار موافقتك
                    </span>
                    <Icon name="arrowForward" size={18} className="flip-ltr" />
                  </button>
                )}
                {stats.pendingVerifications > 0 && (
                  <button
                    type="button"
                    onClick={() => setTab("verifications")}
                    className="alert alert-warning flex items-center gap-3 text-start font-bold"
                  >
                    <Icon name="shield" size={20} />
                    <span className="flex-1">
                      {stats.pendingVerifications} طلب توثيق بانتظار المراجعة
                    </span>
                    <Icon name="arrowForward" size={18} className="flip-ltr" />
                  </button>
                )}
                {stats.reports > 0 && (
                  <button
                    type="button"
                    onClick={() => setTab("reports")}
                    className="alert alert-error flex items-center gap-3 text-start font-bold"
                  >
                    <Icon name="alert" size={20} />
                    <span className="flex-1">
                      {stats.reports} بلاغ مفتوح بانتظار المراجعة
                    </span>
                    <Icon name="arrowForward" size={18} className="flip-ltr" />
                  </button>
                )}
                {stats.support > 0 && (
                  <button
                    type="button"
                    onClick={() => setTab("support")}
                    className="alert alert-info flex items-center gap-3 text-start font-bold"
                  >
                    <Icon name="help" size={20} />
                    <span className="flex-1">
                      {stats.support} رسالة دعم بانتظار الرد
                    </span>
                    <Icon name="arrowForward" size={18} className="flip-ltr" />
                  </button>
                )}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {statCards.map(([label, value, target]) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => setTab(target)}
                  className="card card-link p-3 text-start sm:p-4"
                >
                  <p className="text-xs font-bold text-muted sm:text-sm">
                    {label}
                  </p>
                  <p className="mt-1 truncate text-xl font-extrabold">
                    {value}
                  </p>
                </button>
              ))}
            </div>

            <h2 className="section-title pt-3">آخر 30 يوماً</h2>
            <div className="grid gap-2 lg:grid-cols-3">
              <BarChart
                title="مستخدمون جدد"
                unit="مستخدم"
                data={toSeries(data.charts.daily, "users")}
              />
              <BarChart
                title="رحلات منشورة"
                unit="رحلة"
                data={toSeries(data.charts.daily, "rides")}
              />
              <BarChart
                title="حجوزات"
                unit="حجز"
                data={toSeries(data.charts.daily, "bookings")}
              />
            </div>
            <div className="grid gap-2 lg:grid-cols-2">
              <BarList
                title="الحجوزات حسب الحالة (كل الوقت)"
                items={[...data.charts.bookingStatus]
                  .sort((a, b) => b.count - a.count)
                  .map((row) => ({
                    label: bookingStatusLabels[row.status] || row.status,
                    value: row.count,
                  }))}
              />
              <BarList
                title="أكثر المسارات نشراً (كل الوقت)"
                items={data.charts.topRoutes.map((row) => ({
                  label: `${row.from} ← ${row.to}`,
                  value: row.count,
                }))}
              />
            </div>

            <h2 className="section-title pt-3">آخر النشاطات</h2>
            <ActivityList entries={data.recentActivity.slice(0, 6)} />
          </>
        )}

        {tab === "verifications" &&
          (data.pendingVerifications.length === 0 ? (
            <Empty text="لا توجد طلبات توثيق بانتظار المراجعة." />
          ) : (
            data.pendingVerifications.map((driver) => (
              <div key={driver._id} className="card card-pad">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-extrabold">{driver.name}</p>
                    <p className="truncate text-sm text-muted" dir="ltr">
                      {driver.email}
                    </p>
                  </div>
                  <span className="text-xs text-muted">
                    {formatDate(driver.driverVerification?.submittedAt)}
                  </span>
                </div>

                <dl className="panel mt-3 grid grid-cols-2 gap-2 text-sm">
                  <Detail
                    label="رقم الرخصة"
                    value={driver.driverVerification?.licenseNumber}
                  />
                  <Detail label="رقم اللوحة" value={driver.vehicle?.plate} />
                  <Detail
                    label="السيارة"
                    value={`${driver.vehicle?.type || ""} ${driver.vehicle?.model || ""}`}
                  />
                  <Detail label="اللون" value={driver.vehicle?.color} />
                </dl>

                <a
                  href={`/api/driver-verification/document?userId=${driver._id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-sm btn-secondary mt-3"
                >
                  <Icon name="camera" size={16} />
                  عرض صورة الرخصة
                </a>

                {rejecting === driver._id ? (
                  <div className="mt-3 space-y-2">
                    <label htmlFor="rejectNote" className="label">
                      سبب الرفض (يظهر للسائق)
                    </label>
                    <textarea
                      id="rejectNote"
                      value={rejectNote}
                      onChange={(event) => setRejectNote(event.target.value)}
                      rows={2}
                      maxLength={300}
                      className="field"
                      placeholder="مثال: صورة الرخصة غير واضحة"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={working}
                        onClick={async () => {
                          await takeAction(
                            "verification",
                            driver._id,
                            "reject",
                            rejectNote,
                          );
                          setRejecting(null);
                          setRejectNote("");
                        }}
                        className="btn btn-sm btn-danger"
                      >
                        تأكيد الرفض
                      </button>
                      <button
                        type="button"
                        onClick={() => setRejecting(null)}
                        className="btn btn-sm btn-secondary"
                      >
                        تراجع
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={working}
                      onClick={() =>
                        takeAction("verification", driver._id, "approve")
                      }
                      className="btn btn-success"
                    >
                      <Icon name="check" size={18} />
                      توثيق
                    </button>
                    <button
                      type="button"
                      disabled={working}
                      onClick={() => setRejecting(driver._id)}
                      className="btn btn-danger-outline"
                    >
                      رفض
                    </button>
                  </div>
                )}
              </div>
            ))
          ))}

        {tab === "sos" &&
          (data.openSos.length === 0 ? (
            <Empty text="لا توجد طلبات طوارئ مفتوحة." />
          ) : (
            data.openSos.map((sos) => (
              <div key={sos._id} className="card card-pad border-red-200">
                <p className="flex flex-wrap items-center gap-2 font-extrabold text-red-700">
                  <Icon name="sos" size={18} />
                  {sos.user?.name || "مستخدم محذوف"} (
                  {sos.role === "driver" ? "سائق" : "راكب"})
                  <span className="text-sm font-medium text-muted">
                    {formatDateTime(sos.createdAt)}
                  </span>
                </p>
                {sos.ride && (
                  <p className="mt-1 text-sm">
                    <Link href={`/rides/${sos.ride._id}`} className="link">
                      {sos.ride.from} ← {sos.ride.to}
                    </Link>{" "}
                    · {formatDateTime(sos.ride.date)}
                  </p>
                )}
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                  {sos.user?.phone && (
                    <a href={`tel:${sos.user.phone}`} className="link" dir="ltr">
                      {sos.user.phone}
                    </a>
                  )}
                  {sos.user?.emergencyContact?.phone && (
                    <span>
                      جهة الطوارئ: {sos.user.emergencyContact.name}{" "}
                      <a
                        href={`tel:${sos.user.emergencyContact.phone}`}
                        className="link"
                        dir="ltr"
                      >
                        {sos.user.emergencyContact.phone}
                      </a>
                    </span>
                  )}
                  {sos.location && (
                    <a
                      href={`https://www.openstreetmap.org/?mlat=${sos.location.lat}&mlon=${sos.location.lng}#map=17/${sos.location.lat}/${sos.location.lng}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="link"
                    >
                      الموقع على الخريطة
                    </a>
                  )}
                </div>
                <div className="mt-3">
                  <Action
                    disabled={working}
                    label="تمت المعالجة"
                    onClick={() => takeAction("sos", sos._id, "resolve")}
                  />
                </div>
              </div>
            ))
          ))}

        {tab === "reports" &&
          (data.openReports.length === 0 ? (
            <Empty text="لا توجد بلاغات مفتوحة." />
          ) : (
            data.openReports.map((report) => {
              const reported = report.reportedUser;

              const history = reported
                ? data.reportCounts?.[reported._id] || 1
                : 0;
              const note = reportNotes[report._id] || "";

              return (
                <div
                  key={report._id}
                  className={`card card-pad ${report.category === "safety" ? "border-red-200" : ""}`}
                >
                  <div className="mb-2 flex flex-wrap gap-1.5">
                    <span
                      className={`badge ${["safety", "harassment"].includes(report.category) ? "badge-red" : "badge-blue"}`}
                    >
                      {REPORT_CATEGORIES[report.category] || "أخرى"}
                    </span>
                    {history > 1 && (
                      <span className="badge badge-amber">
                        {history} بلاغات على هذا المستخدم
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-muted">
                    {report.reporter?.name || "مستخدم محذوف"} يبلّغ عن{" "}
                    {reported ? (
                      <Link href={`/users/${reported._id}`} className="link">
                        {reported.name}
                      </Link>
                    ) : (
                      "مستخدم محذوف"
                    )}{" "}
                    · {formatDate(report.createdAt)}
                  </p>
                  <p className="mt-2 whitespace-pre-line font-bold">
                    {report.reason}
                  </p>
                  <input
                    value={note}
                    onChange={(event) =>
                      setReportNotes({
                        ...reportNotes,
                        [report._id]: event.target.value,
                      })
                    }
                    placeholder="ملاحظة القرار (تُحفظ في السجل)"
                    aria-label="ملاحظة قرار البلاغ"
                    maxLength={1000}
                    className="field mt-3"
                  />
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Action
                      disabled={working}
                      label="تمت المراجعة"
                      onClick={() =>
                        takeAction("report", report._id, "reviewed", note)
                      }
                    />
                    <Action
                      disabled={working}
                      label="تجاهل"
                      onClick={() =>
                        takeAction("report", report._id, "dismissed", note)
                      }
                    />
                    {reported?.status === "active" &&
                      reported.role !== "admin" && (
                        <Action
                          disabled={working}
                          label="تعليق المبلَّغ عنه"
                          danger
                          onClick={() =>
                            setConfirm({
                              title: `تعليق حساب ${reported.name}؟`,
                              text: "سيُسجَّل خروجه فوراً، ويُغلق البلاغ كمراجَع.",
                              confirmLabel: "تعليق",
                              danger: true,
                              run: async () => {
                                if (
                                  await takeAction(
                                    "user",
                                    reported._id,
                                    "suspend",
                                  )
                                ) {
                                  await takeAction(
                                    "report",
                                    report._id,
                                    "reviewed",
                                    note || "عُلّق الحساب",
                                  );
                                }
                              },
                            })
                          }
                        />
                      )}
                  </div>
                </div>
              );
            })
          ))}

        {tab === "support" && (
          <SupportTab
            tickets={data.openSupport}
            working={working}
            takeAction={takeAction}
          />
        )}

        {tab === "announcements" && <AnnouncementsTab onToast={setToast} />}
        {tab === "banners" && <BannersTab onToast={setToast} />}

        {tab === "users" && (
          <UsersTab
            adminId={data.adminId}
            {...tabProps}
            key={usersFilter}
            initialFilter={usersFilter}
          />
        )}
        {tab === "rides" && <RidesTab {...tabProps} />}
        {tab === "bookings" && <BookingsTab {...tabProps} />}

        {tab === "reviews" &&
          (data.recentReviews.length === 0 ? (
            <Empty text="لا توجد تقييمات." />
          ) : (
            data.recentReviews.map((review) => (
              <Row
                key={review._id}
                title={`${review.rating}/5 · ${review.comment || "بدون تعليق"}`}
                meta={`${review.reviewer?.name || "مستخدم محذوف"} عن ${review.reviewedUser?.name || "مستخدم محذوف"} · ${formatDate(review.createdAt)}`}
                wrap
              >
                <Action
                  disabled={working}
                  label="حذف"
                  danger
                  onClick={() =>
                    setConfirm({
                      title: "حذف هذا التقييم؟",
                      text: "يُعاد حساب متوسط تقييم المستخدم بعد الحذف.",
                      confirmLabel: "حذف",
                      danger: true,
                      run: () => takeAction("review", review._id, "delete"),
                    })
                  }
                />
              </Row>
            ))
          ))}

        {tab === "blocks" &&
          (data.blockedUsers.length === 0 ? (
            <Empty text="لم يحظر أي مستخدم مستخدماً آخر." />
          ) : (
            data.blockedUsers.map((user) => (
              <Row
                key={user._id}
                title={user.name}
                meta={`حظر: ${user.blockedUsers.map((blocked) => blocked.name).join("، ")}`}
                wrap
              />
            ))
          ))}

        {tab === "activity" && <ActivityList entries={data.recentActivity} />}
      </div>
    </main>
  );
}

function ActivityList({ entries }) {
  if (entries.length === 0) {
    return <Empty text="لا توجد نشاطات مسجلة." />;
  }

  return entries.map((entry) => (
    <Row
      key={entry._id}
      title={`${actionLabels[entry.action] || entry.action} · ${resourceLabels[entry.resourceType] || entry.resourceType}${entry.metadata?.target ? `: ${entry.metadata.target}` : ""}`}
      meta={`${entry.actor?.name || "مدير محذوف"} · ${formatDateTime(entry.createdAt)}`}
      wrap
    />
  ));
}

function Detail({ label, value }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="truncate font-bold">{value?.trim() || "—"}</dd>
    </div>
  );
}
