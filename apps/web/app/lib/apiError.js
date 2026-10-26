import { defaultErrorCode } from "@waselni/shared/errorCodes";

// شكل موحد لكل أخطاء الـ API: { message, code }. الرمز من ERROR_CODES في
// حزمة shared، أو يُشتق من حالة HTTP إن لم يُحدَّد.
// بمسارات لا تعتمد على @/ حتى تستخدمه الملفات التي تحمّلها الاختبارات.
export function apiError(message, code, status, init = {}) {
  return Response.json(
    { message, code: code || defaultErrorCode(status) },
    { ...init, status },
  );
}
