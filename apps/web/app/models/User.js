import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },

    password: {
      type: String,
      required: true,
    },

    phone: {
      type: String,
      default: "",
    },

    // يعود false عند تغيير الرقم من الملف الشخصي.
    phoneVerified: {
      type: Boolean,
      default: false,
    },

    phoneVerificationTokenHash: {
      type: String,
      default: "",
    },

    phoneVerificationExpires: {
      type: Date,
      default: null,
    },

    phoneVerificationAttempts: {
      type: Number,
      default: 0,
    },

    // يصله رابط التتبع وموقعك عند الضغط على زر الطوارئ.
    emergencyContact: {
      name: { type: String, default: "", trim: true },
      phone: { type: String, default: "", trim: true },
    },

    // فارغ للحسابات القديمة وحسابات OAuth حتى يحدده المستخدم من ملفه الشخصي.
    gender: {
      type: String,
      enum: ["", "male", "female"],
      default: "",
    },

    city: {
      type: String,
      default: "",
    },

    bio: {
      type: String,
      default: "",
      trim: true,
      maxlength: 500,
    },

    profileImage: {
      type: String,
      default: "",
    },

    privacy: {
      showEmail: {
        type: Boolean,
        default: true,
      },
      showPhone: {
        type: Boolean,
        default: false,
      },
    },

    // إشعارات الهاتف (Push) لكل فئة؛ الإشعار داخل التطبيق يُحفظ دائماً.
    // الفئات في notificationPrefs.js بحزمة shared.
    notificationPrefs: {
      messages: { type: Boolean, default: true },
      bookings: { type: Boolean, default: true },
      alerts: { type: Boolean, default: true },
      announcements: { type: Boolean, default: true },
    },

    blockedUsers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],

    passwordResetTokenHash: {
      type: String,
      default: "",
    },

    passwordResetExpires: {
      type: Date,
      default: null,
    },

    passwordResetAttempts: {
      type: Number,
      default: 0,
    },

    emailVerified: {
      type: Boolean,
      default: false,
    },

    // وقت طلب المستخدم تأكيد بريده من الإدارة؛ null إن لم يطلب.
    emailVerificationRequestedAt: {
      type: Date,
      default: null,
    },

    emailVerificationTokenHash: {
      type: String,
      default: "",
    },

    emailVerificationExpires: {
      type: Date,
      default: null,
    },

    emailVerificationAttempts: {
      type: Number,
      default: 0,
    },

    // رمز تأكيد حذف الحساب لمن سجّل بـ Google/Apple ولا يعرف كلمة مروره.
    accountDeletionTokenHash: {
      type: String,
      default: "",
    },

    accountDeletionExpires: {
      type: Date,
      default: null,
    },

    accountDeletionAttempts: {
      type: Number,
      default: 0,
    },

    tokenVersion: {
      type: Number,
      default: 0,
    },

    // السيارة الافتراضية تُعبَّأ تلقائياً عند نشر رحلة جديدة.
    vehicle: {
      type: { type: String, default: "", trim: true },
      model: { type: String, default: "", trim: true },
      color: { type: String, default: "", trim: true },
      plate: { type: String, default: "", trim: true },
    },

    driverVerification: {
      status: {
        type: String,
        enum: ["none", "pending", "approved", "rejected"],
        default: "none",
      },
      licenseNumber: { type: String, default: "", trim: true },
      // اسم الملف داخل مجلد خاص غير منشور؛ يُعرض للمدير وصاحبه فقط.
      licenseImage: { type: String, default: "" },
      note: { type: String, default: "", trim: true },
      submittedAt: { type: Date, default: null },
      reviewedAt: { type: Date, default: null },
    },

    // نسخة مبسطة من حالة التوثيق تُعرض للعامة مع بيانات السائق.
    isVerifiedDriver: {
      type: Boolean,
      default: false,
    },

    role: {
      type: String,
      enum: ["user", "admin"],
      default: "user",
    },

    status: {
      type: String,
      enum: ["active", "suspended"],
      default: "active",
    },

    rating: {
      type: Number,
      default: 0,
    },

    totalRides: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  },
);

export default mongoose.models.User || mongoose.model("User", userSchema);
