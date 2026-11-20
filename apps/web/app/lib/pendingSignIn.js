// بيانات الدخول بين «إنشاء الحساب/الدخول» و«تأكيد البريد»: في ذاكرة الصفحة فقط
// (تبقى عبر التنقل داخل الموقع)، لا في الرابط ولا في التخزين، وتُمسح بعد أول استخدام.
// بها يدخل المستخدم تلقائياً بعد تأكيد بريده بدل المرور بصفحة الدخول.
let pending = null;

export function rememberPendingSignIn(credentials) {
  pending = credentials;
}

export function takePendingSignIn(email) {
  const value =
    pending && pending.email.toLowerCase() === String(email).trim().toLowerCase()
      ? pending
      : null;
  pending = null;
  return value;
}
