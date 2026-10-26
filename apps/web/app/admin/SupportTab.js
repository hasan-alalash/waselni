"use client";

import { useState } from "react";
import { formatDateTime } from "@waselni/shared/format";
import { SUPPORT_CATEGORIES } from "@waselni/shared/validation";
import { Action, Empty } from "./adminUi";

// رسائل «تواصل مع الدعم» المفتوحة. الرد يتم بالبريد، ثم تُغلق الرسالة بملاحظة.
export default function SupportTab({ tickets, working, takeAction }) {
  const [notes, setNotes] = useState({});

  if (tickets.length === 0) {
    return <Empty text="لا توجد رسائل دعم مفتوحة." />;
  }

  return tickets.map((ticket) => (
    <div key={ticket._id} className="card card-pad">
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={`badge ${ticket.category === "safety" ? "badge-red" : "badge-blue"}`}
        >
          {SUPPORT_CATEGORIES[ticket.category]}
        </span>
        <span className="text-sm text-muted">
          {formatDateTime(ticket.createdAt)}
        </span>
        {!ticket.user && <span className="badge">زائر</span>}
      </div>
      <p className="mt-2 font-bold">
        {ticket.name}{" "}
        <a
          href={`mailto:${ticket.email}?subject=${encodeURIComponent("رد من دعم وصلني")}`}
          className="link text-sm"
          dir="ltr"
        >
          {ticket.email}
        </a>
      </p>
      <p className="mt-2 whitespace-pre-line">{ticket.message}</p>
      <input
        value={notes[ticket._id] || ""}
        onChange={(event) =>
          setNotes({ ...notes, [ticket._id]: event.target.value })
        }
        placeholder="ملاحظة داخلية: بماذا رددت؟ (اختياري)"
        aria-label="ملاحظة إغلاق الرسالة"
        maxLength={1000}
        className="field mt-3"
      />
      <div className="mt-2">
        <Action
          disabled={working}
          label="تم الرد، إغلاق"
          onClick={() =>
            takeAction("support", ticket._id, "close", notes[ticket._id])
          }
        />
      </div>
    </div>
  ));
}
