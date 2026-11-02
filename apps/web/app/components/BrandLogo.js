import { useId } from "react";

// شعار وصلني: مسار على شكل N من نقطة الانطلاق (أسفل اليسار) إلى نقطة الوصول
// (أعلى اليمين). نفس رسم app/icon.svg وأيقونات التطبيق في public/icons.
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
          <stop offset="0" stopColor="#2F6FE4" />
          <stop offset="1" stopColor="#0E3A9C" />
        </linearGradient>
      </defs>
      <rect width="512" height="512" rx="116" fill={`url(#${gradientId})`} />
      <path
        d="M170 342 L170 200 L342 312 L342 170"
        fill="none"
        stroke="#fff"
        strokeWidth="38"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="170" cy="342" r="40" fill="#fff" />
      <circle cx="342" cy="170" r="40" fill="#fff" />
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
