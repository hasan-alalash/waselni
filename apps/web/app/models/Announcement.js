import mongoose from "mongoose";

// إعلان عام من الإدارة يظهر شريطاً أعلى الصفحات حتى ينتهي أو يُوقف.
const announcementSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    body: { type: String, default: "", trim: true, maxlength: 600 },
    level: {
      type: String,
      enum: ["info", "warning"],
      default: "info",
    },
    active: { type: Boolean, default: true },
    endsAt: { type: Date, default: null },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true },
);

announcementSchema.index({ active: 1, createdAt: -1 });

export default mongoose.models.Announcement ||
  mongoose.model("Announcement", announcementSchema);
