"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

const ASPECTS = [
  ["16:9", 16 / 9, "عريض 16:9"],
  ["21:9", 21 / 9, "سينمائي 21:9"],
  ["3:2", 3 / 2, "متوسط 3:2"],
  ["1:1", 1, "مربع 1:1"],
];

const FRAME_WIDTH = 480; // عرض إطار المعاينة بالبكسل
const OUTPUT_WIDTH = 1600; // عرض الصورة الناتجة
const MAX_ZOOM = 4;

/**
 * محرّر صورة الشريحة: يحرّك المدير الصورة داخل إطار بالسحب، ويكبّرها ويصغّرها
 * بالمنزلق أو عجلة الفأرة، ويختار نسبة الإطار. الناتج JPEG بعرض 1600px.
 * onDone(file) يستقبل الصورة المقصوصة، وonUseOriginal يرفع الملف كما هو.
 */
export default function ImageCropper({ file, onDone, onUseOriginal, onCancel }) {
  const [size, setSize] = useState(null); // أبعاد الصورة الأصلية
  const [aspectKey, setAspectKey] = useState("16:9");
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 }); // إزاحة مركز الصورة عن مركز الإطار
  const [error, setError] = useState("");
  const imageRef = useRef(null);
  const drag = useRef(null);
  const frameRef = useRef(null);
  const zoomRef = useRef(1);

  const aspect = ASPECTS.find(([key]) => key === aspectKey)[1];
  const frameW = FRAME_WIDTH;
  const frameH = Math.round(FRAME_WIDTH / aspect);

  const url = useMemo(() => URL.createObjectURL(file), [file]);

  useEffect(() => {
    const image = new Image();
    image.onload = () => setSize({ w: image.naturalWidth, h: image.naturalHeight });
    image.onerror = () => setError("تعذر قراءة الصورة");
    image.src = url;
    imageRef.current = image;
    // الرابط المؤقت لا يُلغى هنا: وضع React الصارم يعيد تشغيل التأثير بالرابط نفسه.
  }, [url]);

  // مقياس «التغطية»: أصغر تكبير يملأ الإطار كله، فلا تظهر حواف فارغة.
  const base = size ? Math.max(frameW / size.w, frameH / size.h) : 1;
  const scale = base * zoom;
  const drawW = size ? size.w * scale : 0;
  const drawH = size ? size.h * scale : 0;

  // يحصر الإزاحة حتى تبقى الصورة مغطية للإطار.
  function clamp(next, scaleValue = scale) {
    if (!size) return next;
    const maxX = Math.max(0, (size.w * scaleValue - frameW) / 2);
    const maxY = Math.max(0, (size.h * scaleValue - frameH) / 2);

    return {
      x: Math.min(maxX, Math.max(-maxX, next.x)),
      y: Math.min(maxY, Math.max(-maxY, next.y)),
    };
  }

  function changeZoom(value) {
    const nextZoom = Math.min(MAX_ZOOM, Math.max(1, value));
    setZoom(nextZoom);
    setOffset((current) => clamp(current, base * nextZoom));
  }

  function changeAspect(key) {
    setAspectKey(key);
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  }

  function onPointerDown(event) {
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, y: event.clientY, start: offset };
  }

  function onPointerMove(event) {
    if (!drag.current) return;
    // الإطار قد يظهر أضيق من 480px على الهاتف؛ نحوّل حركة المؤشر لوحدات الإطار.
    const shown = frameRef.current?.clientWidth || frameW;
    const factor = frameW / shown;
    setOffset(
      clamp({
        x: drag.current.start.x + (event.clientX - drag.current.x) * factor,
        y: drag.current.start.y + (event.clientY - drag.current.y) * factor,
      }),
    );
  }

  function onPointerUp() {
    drag.current = null;
  }

  useEffect(() => {
    zoomRef.current = zoom;
  }, [zoom]);

  // عجلة الفأرة بمستمع أصلي غير سلبي حتى لا تتحرك الصفحة أثناء التكبير.
  useEffect(() => {
    const element = frameRef.current;
    if (!element) return undefined;

    function onWheel(event) {
      event.preventDefault();
      changeZoom(zoomRef.current * (event.deltaY < 0 ? 1.08 : 0.92));
    }

    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size, base]);

  function confirm() {
    if (!size || !imageRef.current) return;

    const outW = OUTPUT_WIDTH;
    const outH = Math.round(OUTPUT_WIDTH / aspect);
    const ratio = outW / frameW;
    const canvas = document.createElement("canvas");
    canvas.width = outW;
    canvas.height = outH;
    const context = canvas.getContext("2d");

    // خلفية بيضاء تحسباً لصور PNG الشفافة (JPEG لا يدعم الشفافية).
    context.fillStyle = "#fff";
    context.fillRect(0, 0, outW, outH);
    context.imageSmoothingQuality = "high";
    context.drawImage(
      imageRef.current,
      (frameW / 2 + offset.x - drawW / 2) * ratio,
      (frameH / 2 + offset.y - drawH / 2) * ratio,
      drawW * ratio,
      drawH * ratio,
    );

    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setError("تعذر تجهيز الصورة");
          return;
        }
        onDone(new File([blob], "banner.jpg", { type: "image/jpeg" }));
      },
      "image/jpeg",
      0.9,
    );
  }

  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/60 p-3"
      role="dialog"
      aria-modal="true"
      aria-label="تعديل الصورة"
    >
      <div className="card card-pad w-full max-w-[34rem] space-y-3">
        <h2 className="section-title">تعديل الصورة</h2>

        <div className="flex flex-wrap gap-2">
          {ASPECTS.map(([key, , label]) => (
            <button
              key={key}
              type="button"
              onClick={() => changeAspect(key)}
              className={`chip ${aspectKey === key ? "chip-active" : ""}`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex justify-center">
          <div
            ref={frameRef}
            className="relative touch-none select-none overflow-hidden rounded-2xl bg-slate-200"
            style={{ width: frameW, maxWidth: "100%", aspectRatio: `${frameW} / ${frameH}` }}
          >
            {size && url && (
              <div
                className="absolute inset-0 cursor-grab active:cursor-grabbing"
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={url}
                  alt=""
                  draggable={false}
                  className="pointer-events-none absolute max-w-none"
                  style={{
                    width: `${(drawW / frameW) * 100}%`,
                    height: `${(drawH / frameH) * 100}%`,
                    left: `${((frameW / 2 + offset.x - drawW / 2) / frameW) * 100}%`,
                    top: `${((frameH / 2 + offset.y - drawH / 2) / frameH) * 100}%`,
                  }}
                />
              </div>
            )}
            {!size && !error && (
              <p className="absolute inset-0 flex items-center justify-center text-sm text-muted">
                جاري تحميل الصورة...
              </p>
            )}
          </div>
        </div>

        <label className="block">
          <span className="label">التكبير والتصغير</span>
          <div className="flex items-center gap-3">
            <span className="text-sm text-muted">−</span>
            <input
              type="range"
              min={1}
              max={MAX_ZOOM}
              step={0.01}
              value={zoom}
              onChange={(event) => changeZoom(Number(event.target.value))}
              className="w-full"
              aria-label="التكبير"
            />
            <span className="text-sm text-muted">+</span>
          </div>
        </label>
        <p className="text-xs text-muted">
          اسحب الصورة لتحريكها داخل الإطار. على الهاتف والموقع تُقصّ الأطراف قليلاً
          حسب حجم الشاشة، فاترك الجزء المهم في الوسط.
        </p>

        {error && <p className="alert alert-error">{error}</p>}

        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={confirm} disabled={!size} className="btn btn-primary">
            استخدام الصورة
          </button>
          <button
            type="button"
            onClick={() => {
              setZoom(1);
              setOffset({ x: 0, y: 0 });
            }}
            className="btn btn-secondary"
          >
            إعادة الضبط
          </button>
          <button type="button" onClick={onUseOriginal} className="btn btn-secondary">
            الأصلية بلا قص
          </button>
          <button type="button" onClick={onCancel} className="btn btn-danger-outline">
            إلغاء
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
