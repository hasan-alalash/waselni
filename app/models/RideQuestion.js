import mongoose from "mongoose";

// «اسأل السائق» قبل الحجز. السؤال المُجاب يظهر لكل زوار الرحلة، وغير المُجاب
// يراه السائل والسائق فقط.
const rideQuestionSchema = new mongoose.Schema(
  {
    ride: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Ride",
      required: true,
    },
    asker: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    question: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
    answer: {
      type: String,
      default: "",
      trim: true,
      maxlength: 500,
    },
    answeredAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true },
);

rideQuestionSchema.index({ ride: 1, createdAt: 1 });

export default mongoose.models.RideQuestion ||
  mongoose.model("RideQuestion", rideQuestionSchema);
