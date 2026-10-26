import mongoose from "mongoose";

const messageSchema = new mongoose.Schema(
  {
    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Booking",
      required: true,
    },
    ride: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Ride",
      required: true,
    },
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    body: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2000,
    },
    // رسالة «نقطة الالتقاء»: النص يبقى وصفاً يظهر في قائمة المحادثات.
    location: {
      type: new mongoose.Schema(
        {
          lat: { type: Number, required: true },
          lng: { type: Number, required: true },
          label: { type: String, default: "", trim: true, maxlength: 120 },
        },
        { _id: false },
      ),
      default: undefined,
    },

    readAt: {
      type: Date,
      default: null,
    },

    // معرّف يولّده التطبيق للرسالة: إعادة الإرسال بعد انقطاع الشبكة تعيد
    // الرسالة المحفوظة نفسها بدل تكرارها.
    clientId: {
      type: String,
      default: undefined,
    },
  },
  { timestamps: true },
);

messageSchema.index({ booking: 1, createdAt: 1 });
messageSchema.index(
  { sender: 1, clientId: 1 },
  { unique: true, partialFilterExpression: { clientId: { $type: "string" } } },
);
messageSchema.index({ recipient: 1, readAt: 1 });

export default mongoose.models.Message ||
  mongoose.model("Message", messageSchema);
