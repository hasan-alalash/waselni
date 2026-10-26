// بيانات الدخول بين «إنشاء الحساب» و«تأكيد البريد»: في الذاكرة فقط، لا في
// رابط الشاشة ولا على القرص، وتُمسح بعد أول استخدام.
let pending = null;

export function rememberPendingSignIn(credentials) {
  pending = credentials;
}

export function takePendingSignIn(email) {
  const value = pending && pending.email === email ? pending : null;
  pending = null;
  return value;
}
