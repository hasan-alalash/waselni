import mongoose from "mongoose";

// ضغطة على زر الطوارئ أثناء رحلة، تُعرض للإدارة حتى تُغلق.
const sosAlertSchema = new mongoose.Schema(
  {
    ride: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Ride",
      required: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    role: {
      type: String,
      enum: ["driver", "passenger"],
      required: true,
    },
    location: {
      type: new mongoose.Schema(
        {
          lat: { type: Number, required: true },
          lng: { type: Number, required: true },
          accuracy: { type: Number, default: null },
        },
        { _id: false },
      ),
      default: undefined,
    },
    status: {
      type: String,
      enum: ["open", "resolved"],
      default: "open",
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

sosAlertSchema.index({ status: 1, createdAt: -1 });

export default mongoose.models.SosAlert ||
  mongoose.model("SosAlert", sosAlertSchema);
