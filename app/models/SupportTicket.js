import mongoose from "mongoose";

// رسالة «تواصل مع الدعم» من صفحة المساعدة. الزائر يكتب بريده، والمستخدم
// المسجّل يُربط بحسابه.
const supportTicketSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, trim: true, lowercase: true },
    category: {
      type: String,
      enum: ["account", "booking", "safety", "payment", "deletion", "other"],
      default: "other",
    },
    message: { type: String, required: true, trim: true, maxlength: 2000 },
    status: {
      type: String,
      enum: ["open", "closed"],
      default: "open",
    },
    adminNote: { type: String, default: "", trim: true, maxlength: 1000 },
    closedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    closedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

supportTicketSchema.index({ status: 1, createdAt: -1 });

export default mongoose.models.SupportTicket ||
  mongoose.model("SupportTicket", supportTicketSchema);
