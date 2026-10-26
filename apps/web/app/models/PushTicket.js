import mongoose from "mongoose";

// إيصال إرسال من Expo. نتيجة التسليم الفعلية تجهز بعد دقائق، فنحفظ الإيصال
// ونفحصه لاحقاً لحذف توكنات الأجهزة التي حُذف منها التطبيق.
const pushTicketSchema = new mongoose.Schema({
  ticketId: { type: String, required: true, unique: true },
  token: { type: String, required: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", index: true },
  // Expo يحتفظ بالإيصالات 24 ساعة فقط.
  createdAt: { type: Date, default: Date.now, expires: 24 * 60 * 60 },
});

export default mongoose.models.PushTicket ||
  mongoose.model("PushTicket", pushTicketSchema);
