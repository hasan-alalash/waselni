import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema(
  {
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    ride: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Ride",
      default: null,
    },
    type: {
      type: String,
      enum: [
        "ride-updated",
        "ride-cancelled",
        "booking-created",
        "booking-status",
        "new-message",
        "driver-verification",
        "ride-tracking",
        "ride-alert",
        "favorite-driver",
        "ride-question",
        "sos",
        "announcement",
        "review-request",
      ],
      required: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
    },
    readAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true },
);

export default mongoose.models.Notification ||
  mongoose.model("Notification", notificationSchema);
