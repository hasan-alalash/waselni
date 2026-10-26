import mongoose from "mongoose";

const bookingSchema = new mongoose.Schema(
  {
    ride: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Ride",
      required: true,
    },

    passenger: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    seats: {
      type: Number,
      required: true,
      min: 1,
    },

    status: {
      type: String,
      enum: [
        "pending",
        "accepted",
        "waitlisted",
        "rejected",
        "cancelled",
        "completed",
      ],
      default: "pending",
    },

    // سبب إلغاء الراكب: مفتاح من cancelReasons.js وملاحظة اختيارية.
    cancelReason: {
      type: new mongoose.Schema(
        {
          code: { type: String, required: true },
          note: { type: String, default: "", trim: true, maxlength: 300 },
        },
        { _id: false },
      ),
      default: undefined,
    },

    statusHistory: [
      {
        status: {
          type: String,
          required: true,
        },
        changedBy: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
          required: true,
        },
        changedAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],
  },
  {
    timestamps: true,
  },
);

bookingSchema.index(
  { ride: 1, passenger: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: { $in: ["pending", "accepted", "waitlisted", "completed"] },
    },
  },
);

export default mongoose.models.Booking ||
  mongoose.model("Booking", bookingSchema);
