"use client";

import { useState } from "react";
import Link from "next/link";
import Icon from "@/app/components/Icon";
import { useToast } from "@/app/components/ToastProvider";
import { Avatar } from "@/app/components/ui";
import { formatDateTime } from "@waselni/shared/format";
import { useApi } from "@/app/lib/useApi";

// «اسأل السائق» قبل الحجز. الإجابات تظهر لكل الزوار فتفيد غيرهم أيضاً.
export default function RideQuestions({ rideId, canAsk, signedIn }) {
  const { data, reload } = useApi(`/api/rides/${rideId}/questions`);
  const { show } = useToast();
  const [question, setQuestion] = useState("");
  const [answers, setAnswers] = useState({});
  const [working, setWorking] = useState(false);

  const questions = data?.questions || [];
  const isDriver = Boolean(data?.isDriver);

  async function send(url, method, body, onDone) {
    setWorking(true);

    try {
      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: body ? JSON.stringify(body) : undefined,
      });
      const result = await response.json();
      show({ message: result.message, type: response.ok ? "success" : "error" });

      if (response.ok) {
        onDone?.();
        reload();
      }
    } catch (error) {
      console.error(error);
      show({ message: "تعذر الاتصال بالخادم", type: "error" });
    } finally {
      setWorking(false);
    }
  }

  function ask(event) {
    event.preventDefault();
    send(`/api/rides/${rideId}/questions`, "POST", { question }, () =>
      setQuestion(""),
    );
  }

  function answer(event, questionId) {
    event.preventDefault();
    send(
      `/api/rides/${rideId}/questions/${questionId}`,
      "PATCH",
      { answer: answers[questionId] || "" },
      () => setAnswers((current) => ({ ...current, [questionId]: "" })),
    );
  }

  // لا داعي لبطاقة فارغة في رحلة انتهت ولا أسئلة فيها.
  if (!data || (!canAsk && !isDriver && questions.length === 0)) {
    return null;
  }

  return (
    <section className="card card-pad" id="questions">
      <h2 className="section-title flex items-center gap-2">
        <Icon name="help" size={19} className="text-brand" />
        {isDriver ? "أسئلة الركاب" : "اسأل السائق"}
      </h2>
      {!isDriver && (
        <p className="mt-1 text-sm text-muted">
          استفسر عن الأمتعة أو نقطة الالتقاء قبل الحجز. الإجابات تظهر للجميع.
        </p>
      )}

      {questions.length > 0 && (
        <ul className="mt-3 space-y-2">
          {questions.map((item) => (
            <li key={item._id} className="panel">
              <div className="flex items-start gap-2">
                <Avatar
                  name={item.asker?.name}
                  src={item.asker?.profileImage}
                  size={28}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold">
                    {item.mine ? "أنت" : item.asker?.name || "راكب"}
                    <span className="ms-2 text-xs font-medium text-muted">
                      {formatDateTime(item.createdAt)}
                    </span>
                  </p>
                  <p className="mt-0.5 whitespace-pre-line text-sm">
                    {item.question}
                  </p>
                  {item.answeredAt ? (
                    <p className="mt-2 whitespace-pre-line rounded-xl bg-brand-soft px-3 py-2 text-sm">
                      <span className="font-bold text-brand">ردّ السائق: </span>
                      {item.answer}
                    </p>
                  ) : (
                    !isDriver && (
                      <p className="mt-1 text-xs text-muted">
                        بانتظار رد السائق
                      </p>
                    )
                  )}
                  {isDriver && (
                    <form
                      onSubmit={(event) => answer(event, item._id)}
                      className="mt-2 flex gap-2"
                    >
                      <input
                        value={answers[item._id] ?? ""}
                        onChange={(event) =>
                          setAnswers((current) => ({
                            ...current,
                            [item._id]: event.target.value,
                          }))
                        }
                        placeholder={item.answeredAt ? "عدّل ردّك" : "اكتب ردّك"}
                        aria-label="الرد على السؤال"
                        maxLength={500}
                        className="field min-w-0 flex-1"
                      />
                      <button
                        disabled={working || !answers[item._id]?.trim()}
                        className="btn btn-sm btn-primary"
                      >
                        ردّ
                      </button>
                    </form>
                  )}
                </div>
                {(item.mine || isDriver) && (
                  <button
                    type="button"
                    onClick={() =>
                      send(
                        `/api/rides/${rideId}/questions/${item._id}`,
                        "DELETE",
                      )
                    }
                    disabled={working}
                    className="icon-btn h-8 w-8 text-muted"
                    aria-label="حذف السؤال"
                  >
                    <Icon name="trash" size={16} />
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {isDriver && questions.length === 0 && (
        <p className="mt-3 text-sm text-muted">لا توجد أسئلة على رحلتك بعد.</p>
      )}

      {canAsk &&
        (signedIn ? (
          <form onSubmit={ask} className="mt-3 flex gap-2">
            <input
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              placeholder="مثلاً: هل يوجد مكان لحقيبة كبيرة؟"
              aria-label="سؤالك للسائق"
              maxLength={500}
              className="field min-w-0 flex-1"
            />
            <button
              disabled={working || question.trim().length < 3}
              className="btn btn-primary"
            >
              اسأل
            </button>
          </form>
        ) : (
          <Link href="/login" className="btn btn-secondary btn-block mt-3">
            سجّل الدخول لتسأل السائق
          </Link>
        ))}
    </section>
  );
}
