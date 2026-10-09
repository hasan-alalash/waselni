import mongoose from "mongoose";

// رحلة محفوظة أو سائق مفضّل يُتابَع (يصل إشعار عند نشره رحلة جديدة).
const favoriteSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    kind: {
      type: String,
      enum: ["ride", "driver"],
      required: true,
    },
    ride: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Ride",
      default: null,
    },
    driver: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true },
);

favoriteSchema.index(
  { user: 1, kind: 1, ride: 1, driver: 1 },
  { unique: true },
);
favoriteSchema.index({ kind: 1, driver: 1 });

export default mongoose.models.Favorite ||
  mongoose.model("Favorite", favoriteSchema);
