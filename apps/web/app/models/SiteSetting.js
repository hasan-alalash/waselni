import mongoose from "mongoose";

// إعدادات عامة بمفتاح واحد لكل إعداد (مثل مدة ظهور شريحة الشريط الإعلاني).
const siteSettingSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    value: { type: mongoose.Schema.Types.Mixed, default: null },
  },
  { timestamps: true },
);

export default mongoose.models.SiteSetting ||
  mongoose.model("SiteSetting", siteSettingSchema);
