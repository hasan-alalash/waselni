import mongoose from "mongoose";

// شريحة في الشريط الإعلاني أعلى الرئيسية (إعلان شركة أو رسالة من الإدارة).
// تختلف عن Announcement: ذاك تنبيه نصي يُغلق، وهذه شريحة مرئية متحركة.
const bannerSchema = new mongoose.Schema(
  {
    title: { type: String, default: "", trim: true, maxlength: 80 },
    subtitle: { type: String, default: "", trim: true, maxlength: 200 },
    ctaLabel: { type: String, default: "", trim: true, maxlength: 24 },
    // اسم الشركة المعلِنة؛ إن وُجد تُعلَّم الشريحة «إعلان».
    sponsor: { type: String, default: "", trim: true, maxlength: 60 },
    theme: {
      type: String,
      enum: ["blue", "amber", "green", "purple", "dark"],
      default: "blue",
    },
    // مسار نسبي /uploads/banner-<uuid>.<ext> لصورة رفعتها الإدارة.
    imageUrl: { type: String, default: "" },
    linkUrl: { type: String, default: "" },
    order: { type: Number, default: 0 },
    active: { type: Boolean, default: true },
    startsAt: { type: Date, default: null },
    endsAt: { type: Date, default: null },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true },
);

bannerSchema.index({ active: 1, order: 1, createdAt: -1 });

export default mongoose.models.Banner ||
  mongoose.model("Banner", bannerSchema);
