"use client";

import { useState } from "react";
import Link from "next/link";
import Icon from "@/app/components/Icon";
import { Avatar } from "@/app/components/ui";
import { formatDate } from "@waselni/shared/format";
import { useApi } from "@/app/lib/useApi";
import { Action, Empty, FilterBar, Pager } from "./adminUi";

const filters = [
  ["", "كل الحسابات"],
  ["admin", "المديرون"],
  ["suspended", "المعلّقون"],
  ["email-requests", "طلبات تأكيد البريد"],
  ["unverified", "بريد غير مؤكد"],
  ["drivers", "سائقون موثّقون"],
];

export default function UsersTab({
  adminId,
  working,
  takeAction,
  askConfirm,
  initialFilter = "",
}) {
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState({
    q: "",
    filter: initialFilter,
    page: 1,
  });
  const [creating, setCreating] = useState(false);

  const params = new URLSearchParams({ page: search.page });
  if (search.q) params.set("q", search.q);
  if (search.filter === "admin") params.set("role", "admin");
  else if (search.filter) params.set("status", search.filter);

  const { data, error, reload } = useApi(`/api/admin/users?${params}`);

  async function run(id, action) {
    if (await takeAction("user", id, action)) reload();
  }

  function confirmThenRun(user, action, dialog) {
    askConfirm({ ...dialog, run: () => run(user._id, action) });
  }

  return (
    <div className="space-y-2">
      <FilterBar
        query={query}
        onQueryChange={setQuery}
        onSubmit={() => setSearch({ ...search, q: query.trim(), page: 1 })}
        placeholder="ابحث بالاسم أو البريد أو الهاتف"
        filter={search.filter}
        onFilterChange={(filter) => setSearch({ ...search, filter, page: 1 })}
        filterLabel="تصفية الحسابات"
        options={filters}
      >
        <button
          type="button"
          onClick={() => setCreating((open) => !open)}
          aria-expanded={creating}
          className="btn btn-primary"
        >
          <Icon name="plus" size={18} />
          مدير جديد
        </button>
      </FilterBar>

      {creating && (
        <CreateAdminForm
          onCreated={() => {
            setCreating(false);
            reload();
          }}
          onCancel={() => setCreating(false)}
        />
      )}

      {error && <p className="alert alert-error">{error}</p>}
      {!data && !error && <Empty text="جاري التحميل..." />}
      {data?.users.length === 0 && <Empty text="لا توجد حسابات مطابقة." />}

      {data?.users.map((user) => {
        const isSelf = user._id === adminId;
        const isAdmin = user.role === "admin";

        return (
          <div key={user._id} className="card p-4">
            <div className="flex items-start gap-3">
              <Avatar name={user.name} src={user.profileImage} size={42} />
              <div className="min-w-0 flex-1">
                <Link
                  href={`/users/${user._id}`}
                  className="block truncate font-extrabold hover:underline"
                >
                  {user.name}
                </Link>
                <p className="truncate text-sm text-muted" dir="ltr">
                  {user.email}
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {isSelf && <span className="badge badge-blue">أنت</span>}
                  {isAdmin && <span className="badge badge-blue">مدير</span>}
                  {user.status === "suspended" && (
                    <span className="badge badge-red">معلّق</span>
                  )}
                  {user.isVerifiedDriver && (
                    <span className="badge badge-green">سائق موثّق</span>
                  )}
                  <span
                    className={`badge ${user.emailVerified ? "" : "badge-amber"}`}
                  >
                    {user.emailVerified ? "البريد مؤكد" : "البريد غير مؤكد"}
                  </span>
                  {!user.emailVerified && user.emailVerificationRequestedAt && (
                    <span className="badge badge-red">
                      طلب تأكيداً{" "}
                      {formatDate(user.emailVerificationRequestedAt)}
                    </span>
                  )}
                  <span className="badge">
                    انضم {formatDate(user.createdAt)}
                  </span>
                </div>
              </div>
            </div>

            {!isSelf && (
              <div className="mt-3 flex flex-wrap gap-2 border-t border-line pt-3">
                {user.status === "active" ? (
                  <Action
                    disabled={working}
                    label="تعليق"
                    danger
                    onClick={() =>
                      confirmThenRun(user, "suspend", {
                        title: `تعليق حساب ${user.name}؟`,
                        text: "سيُسجَّل خروجه فوراً ولن يستطيع الدخول حتى تفعيله.",
                        confirmLabel: "تعليق",
                        danger: true,
                      })
                    }
                  />
                ) : (
                  <Action
                    disabled={working}
                    label="تفعيل"
                    onClick={() => run(user._id, "activate")}
                  />
                )}

                {isAdmin ? (
                  <Action
                    disabled={working}
                    label="إزالة صلاحية المدير"
                    danger
                    onClick={() =>
                      confirmThenRun(user, "demote", {
                        title: `إزالة صلاحية المدير من ${user.name}؟`,
                        text: "سيبقى الحساب كمستخدم عادي ويُسجَّل خروجه من لوحة الإدارة.",
                        confirmLabel: "إزالة الصلاحية",
                        danger: true,
                      })
                    }
                  />
                ) : (
                  <Action
                    disabled={working || user.status !== "active"}
                    label="ترقية إلى مدير"
                    onClick={() =>
                      confirmThenRun(user, "promote", {
                        title: `ترقية ${user.name} إلى مدير؟`,
                        text: "سيحصل على كل صلاحيات لوحة الإدارة، ومنها حذف الحسابات وإضافة مديرين.",
                        confirmLabel: "ترقية",
                      })
                    }
                  />
                )}

                {!user.emailVerified && (
                  <Action
                    disabled={working}
                    label="تأكيد البريد"
                    onClick={() => run(user._id, "verify-email")}
                  />
                )}

                {user.isVerifiedDriver && (
                  <Action
                    disabled={working}
                    label="سحب التوثيق"
                    danger
                    onClick={() =>
                      confirmThenRun(user, "revoke-verification", {
                        title: `سحب توثيق السائق من ${user.name}؟`,
                        text: "تختفي شارة التوثيق ويستطيع إرسال طلب جديد.",
                        confirmLabel: "سحب التوثيق",
                        danger: true,
                      })
                    }
                  />
                )}

                <Action
                  disabled={working}
                  label="حذف"
                  danger
                  onClick={() =>
                    confirmThenRun(user, "delete", {
                      title: `حذف حساب ${user.name} نهائياً؟`,
                      text: "تُحذف معه رحلاته وحجوزاته وتقييماته، ويُبلَّغ ركاب رحلاته النشطة. لا يمكن التراجع.",
                      confirmLabel: "حذف نهائي",
                      danger: true,
                    })
                  }
                />
              </div>
            )}
          </div>
        );
      })}

      {data && data.users.length > 0 && (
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

function CreateAdminForm({ onCreated, onCancel }) {
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  function handleChange(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSaving(true);

    try {
      const response = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await response.json();

      if (!response.ok) {
        setError(data.message);
        return;
      }

      onCreated();
    } catch (requestError) {
      console.error(requestError);
      setError("تعذر الاتصال بالخادم");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="card card-pad space-y-4">
      <div>
        <h2 className="section-title">إنشاء حساب مدير جديد</h2>
        <p className="help">
          الحساب الجديد يملك كل صلاحيات لوحة الإدارة. لترقية حساب موجود استخدم
          زر «ترقية إلى مدير» في القائمة.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor="admin-name" className="label">
            الاسم
          </label>
          <input
            id="admin-name"
            name="name"
            value={form.name}
            onChange={handleChange}
            className="field"
            required
          />
        </div>
        <div>
          <label htmlFor="admin-email" className="label">
            البريد الإلكتروني
          </label>
          <input
            id="admin-email"
            type="email"
            name="email"
            dir="ltr"
            autoComplete="off"
            value={form.email}
            onChange={handleChange}
            className="field text-start"
            required
          />
        </div>
        <div>
          <label htmlFor="admin-password" className="label">
            كلمة مرور مؤقتة
          </label>
          <input
            id="admin-password"
            type="text"
            name="password"
            dir="ltr"
            autoComplete="off"
            minLength={12}
            value={form.password}
            onChange={handleChange}
            className="field text-start"
            required
          />
          <p className="help">12 حرفاً على الأقل. سلّمها للمدير ليغيّرها.</p>
        </div>
      </div>

      {error && <p className="alert alert-error">{error}</p>}

      <div className="flex gap-2">
        <button type="submit" disabled={saving} className="btn btn-primary">
          {saving ? "جاري الإنشاء..." : "إنشاء المدير"}
        </button>
        <button type="button" onClick={onCancel} className="btn btn-secondary">
          تراجع
        </button>
      </div>
    </form>
  );
}
