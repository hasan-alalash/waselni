import mongoose from "mongoose";

const reviewSchema = new mongoose.Schema(
  {
    ride: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Ride",
      required: true,
    },

    reviewer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    reviewedUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
    },

    comment: {
      type: String,
      default: "",
      trim: true,
    },

    // تقييم تفصيلي اختياري يكتبه الراكب للسائق.
    details: {
      punctuality: { type: Number, min: 1, max: 5 },
      driving: { type: Number, min: 1, max: 5 },
      cleanliness: { type: Number, min: 1, max: 5 },
    },
  },
  {
    timestamps: true,
  },
);

reviewSchema.index(
  {
    ride: 1,
    reviewer: 1,
    reviewedUser: 1,
  },
  {
    unique: true,
  },
);

export default mongoose.models.Review || mongoose.model("Review", reviewSchema);
