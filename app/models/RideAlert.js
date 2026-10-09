import mongoose from "mongoose";

// «أبلغني عند توفر رحلة»: يُطابق كل رحلة جديدة كما يطابقها البحث.
const rideAlertSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    from: { type: String, required: true, trim: true },
    to: { type: String, required: true, trim: true },
    // نسخة مطبّعة (أحرف صغيرة ومسافات موحّدة) للمطابقة داخل قاعدة البيانات.
    fromKey: { type: String, required: true },
    toKey: { type: String, required: true },
    // يوم محدد اختياري بصيغة YYYY-MM-DD، مع حدوده الزمنية لتسهيل المطابقة.
    date: { type: String, default: "" },
    dateStart: { type: Date, default: null },
    dateEnd: { type: Date, default: null },
    womenOnly: { type: Boolean, default: false },
    active: { type: Boolean, default: true },
    lastNotifiedAt: { type: Date, default: null },
    matchesCount: { type: Number, default: 0 },
  },
  { timestamps: true },
);

rideAlertSchema.index({ active: 1, toKey: 1 });
rideAlertSchema.index(
  { user: 1, fromKey: 1, toKey: 1, date: 1 },
  { unique: true },
);

export default mongoose.models.RideAlert ||
  mongoose.model("RideAlert", rideAlertSchema);
