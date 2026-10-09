import mongoose from "mongoose";

const rideSchema = new mongoose.Schema(
  {
    driver: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    from: {
      type: String,
      required: true,
      trim: true,
    },

    to: {
      type: String,
      required: true,
      trim: true,
    },

    fromLocation: {
      lat: Number,
      lng: Number,
    },

    toLocation: {
      lat: Number,
      lng: Number,
    },

    date: {
      type: Date,
      required: true,
    },

    expectedArrival: {
      type: Date,
      default: null,
    },

    tripType: {
      type: String,
      enum: ["one-way", "round-trip"],
      default: "one-way",
    },

    returnDate: {
      type: Date,
      default: null,
    },

    luggageLimit: {
      type: Number,
      min: 0,
      default: 0,
    },

    allowsSmoking: {
      type: Boolean,
      default: false,
    },

    allowsPets: {
      type: Boolean,
      default: false,
    },

    allowsMusic: {
      type: Boolean,
      default: true,
    },

    womenOnly: {
      type: Boolean,
      default: false,
    },

    bookingMode: {
      type: String,
      enum: ["manual", "automatic"],
      default: "manual",
    },

    waitlistEnabled: {
      type: Boolean,
      default: true,
    },

    recurrence: {
      enabled: {
        type: Boolean,
        default: false,
      },
      days: {
        type: [Number],
        default: [],
      },
      endDate: {
        type: Date,
        default: null,
      },
      groupId: {
        type: String,
        default: "",
      },
    },

    seats: {
      type: Number,
      required: true,
      min: 1,
    },

    availableSeats: {
      type: Number,
      required: true,
      min: 0,
    },

    price: {
      type: Number,
      required: true,
      min: 0,
    },

    carType: {
      type: String,
      required: true,
      trim: true,
    },

    carModel: {
      type: String,
      required: true,
      trim: true,
    },

    carColor: {
      type: String,
      required: true,
      trim: true,
    },

    notes: {
      type: String,
      default: "",
      trim: true,
    },

    stops: {
      type: [String],
      default: [],
    },

    // المحطات التي اختيرت من الخريطة؛ `stops` تبقى قائمة الأسماء للبحث والعرض.
    stopPoints: {
      type: [
        {
          _id: false,
          name: { type: String, required: true, trim: true },
          lat: { type: Number, required: true },
          lng: { type: Number, required: true },
        },
      ],
      default: [],
    },

    // موقع السائق المباشر. لا يُعاد مع الرحلة افتراضياً؛ يُقرأ فقط من مسار
    // التتبع الذي يتحقق أن الطالب هو السائق أو راكب مقبول.
    liveLocation: {
      type: new mongoose.Schema(
        {
          lat: { type: Number, required: true },
          lng: { type: Number, required: true },
          heading: { type: Number, default: null },
          speed: { type: Number, default: null },
          startedAt: { type: Date, required: true },
          updatedAt: { type: Date, required: true },
        },
        { _id: false },
      ),
      select: false,
    },

    status: {
      type: String,
      enum: ["active", "completed", "cancelled"],
      default: "active",
    },

    // سبب إلغاء السائق يُعرض للركاب الحاجزين.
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

    cancelledAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

rideSchema.index({ status: 1, date: 1 });
rideSchema.index({ driver: 1, date: -1 });

export default mongoose.models.Ride || mongoose.model("Ride", rideSchema);
