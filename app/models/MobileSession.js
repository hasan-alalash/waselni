import mongoose from "mongoose";

// جلسة تطبيق الجوال: سجل واحد لكل جهاز. توكن التجديد يتغير مع كل تجديد،
// ونحفظ تجزئة الحالي والسابق فقط (لا التوكن نفسه).
const mobileSessionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    tokenHash: { type: String, required: true, unique: true },
    // التوكن السابق يُقبل لثوانٍ بعد التدوير فقط (رد ضاع في شبكة ضعيفة)،
    // واستخدامه بعدها يعني أنه مسروق فتُلغى الجلسة.
    previousTokenHash: { type: String, default: null },
    rotatedAt: { type: Date, default: null },
    // نسخة tokenVersion لحظة الدخول؛ تغيير كلمة المرور يُبطل الجلسة.
    tokenVersion: { type: Number, default: 0 },
    deviceName: { type: String, default: "", trim: true, maxlength: 80 },
    platform: {
      type: String,
      enum: ["android", "ios", "other"],
      default: "other",
    },
    appVersion: { type: String, default: "", trim: true, maxlength: 20 },
    lastUsedAt: { type: Date, default: Date.now },
    // تمتد مع كل تجديد: من يستخدم التطبيق خلال المدة يبقى مسجّل الدخول.
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date, default: null },
    revokedReason: {
      type: String,
      enum: [null, "logout", "reuse", "password", "user", "admin"],
      default: null,
    },
  },
  { timestamps: true },
);

mobileSessionSchema.index({ previousTokenHash: 1 }, { sparse: true });
mobileSessionSchema.index({ user: 1, revokedAt: 1 });
// MongoDB يحذف الجلسة تلقائياً بعد انتهائها.
mobileSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.models.MobileSession ||
  mongoose.model("MobileSession", mobileSessionSchema);
