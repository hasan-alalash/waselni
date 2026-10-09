import mongoose from "mongoose";

// رابط تتبع عام يُرسل للعائلة دون حساب. يُحفظ تجزئة الرمز فقط، فتسريب
// قاعدة البيانات لا يكشف الروابط الفعّالة.
const trackingLinkSchema = new mongoose.Schema(
  {
    ride: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Ride",
      required: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    tokenHash: {
      type: String,
      required: true,
      unique: true,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
    revokedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true },
);

trackingLinkSchema.index({ ride: 1, user: 1 });

export default mongoose.models.TrackingLink ||
  mongoose.model("TrackingLink", trackingLinkSchema);
