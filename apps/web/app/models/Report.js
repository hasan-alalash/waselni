import mongoose from "mongoose";

const reportSchema = new mongoose.Schema(
  {
    reporter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    reportedUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    // نوع البلاغ يساعد الإدارة على ترتيب الأولويات (السلامة أولاً).
    category: {
      type: String,
      enum: ["safety", "harassment", "no-show", "fraud", "profile", "other"],
      default: "other",
    },
    reason: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },
    status: {
      type: String,
      enum: ["open", "reviewed", "dismissed"],
      default: "open",
    },
    // ملاحظة المدير عند إغلاق البلاغ: ماذا قرر ولماذا.
    adminNote: {
      type: String,
      default: "",
      trim: true,
      maxlength: 1000,
    },
    resolvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true },
);

export default mongoose.models.Report || mongoose.model("Report", reportSchema);
