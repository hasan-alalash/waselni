"use client";

import { useState } from "react";
import Icon from "./Icon";

// حقل كلمة مرور بزر لإظهارها وإخفائها. يقبل خصائص <input> العادية.
export default function PasswordField({ className = "", ...props }) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      <input
        {...props}
        type={visible ? "text" : "password"}
        dir="ltr"
        className={`field pl-12 text-left ${className}`}
      />
      <button
        type="button"
        onClick={() => setVisible((value) => !value)}
        className="absolute inset-y-0 left-0 flex w-12 items-center justify-center text-slate-500 hover:text-brand"
        aria-label={visible ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
        aria-pressed={visible}
      >
        <Icon name={visible ? "eyeOff" : "eye"} size={20} />
      </button>
    </div>
  );
}
