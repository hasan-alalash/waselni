import { useId } from "react";

// شعار وصلني: مسار ينطلق من نقطة وينتهي عند دبوس الوجهة.
// نفس رسم app/icon.svg وأيقونات التطبيق في public/icons.
export function BrandMark({ size = 36, className = "" }) {
  const gradientId = useId();

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 512 512"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2a7cf0" />
          <stop offset="1" stopColor="#0847a8" />
        </linearGradient>
      </defs>
      <rect width="512" height="512" rx="116" fill={`url(#${gradientId})`} />
      <path
        d="M140 372 C 250 372, 230 318, 340 318"
        fill="none"
        stroke="#fff"
        strokeOpacity=".7"
        strokeWidth="40"
        strokeLinecap="round"
      />
      <circle cx="140" cy="372" r="44" fill="#fff" />
      <circle cx="140" cy="372" r="18" fill="#0b5bd3" />
      <path
        d="M360 330 C 360 330 284 250 284 194 A76 76 0 1 1 436 194 C 436 250 360 330 360 330 Z"
        fill="#fff"
      />
      <circle cx="360" cy="194" r="30" fill="#0b5bd3" />
    </svg>
  );
}

export default function BrandLogo({ size = 36, className = "" }) {
  return (
    <span className={`brand-logo ${className}`}>
      <BrandMark size={size} />
      <span className="brand-wordmark">وصلني</span>
    </span>
  );
}
