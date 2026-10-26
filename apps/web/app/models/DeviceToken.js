import mongoose from "mongoose";

// توكن إشعارات Push لجهاز. مربوط بجلسة الجوال التي سجّلته: إن أُلغيت
// الجلسة أو انتهت لا يُرسل إليه شيء، ويُحذف عند أول محاولة إرسال.
const deviceTokenSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    session: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "MobileSession",
      required: true,
      index: true,
    },
    token: { type: String, required: true, unique: true, maxlength: 200 },
    provider: { type: String, enum: ["expo"], default: "expo" },
    platform: {
      type: String,
      enum: ["android", "ios", "other"],
      default: "other",
    },
    appVersion: { type: String, default: "", trim: true, maxlength: 20 },
    lastSeenAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

export default mongoose.models.DeviceToken ||
  mongoose.model("DeviceToken", deviceTokenSchema);
