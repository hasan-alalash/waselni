import assert from "node:assert/strict";
import test, { after } from "node:test";

const enabled = Boolean(process.env.TEST_DATABASE_URI);

after(async () => {
  if (!enabled) return;
  const mongoose = (await import("mongoose")).default;
  await mongoose.disconnect();
});

async function setup() {
  const mongoose = (await import("mongoose")).default;
  const Ride = (await import("../../app/models/Ride.js")).default;
  const RideAlert = (await import("../../app/models/RideAlert.js")).default;
  const queries = await import("../../app/lib/queryBuilders.js");
  const validation = await import("../../app/lib/validation.js");

  if (mongoose.connection.readyState !== 1) {
    await mongoose.connect(process.env.TEST_DATABASE_URI);
  }

  return { mongoose, Ride, RideAlert, ...queries, ...validation };
}

const baseRide = {
  date: new Date(Date.now() + 86_400_000),
  seats: 3,
  availableSeats: 3,
  price: 10,
  carType: "Test",
  carModel: "Test",
  carColor: "White",
};

test(
  "ride alerts match by substring of origin, destination or stops",
  { skip: !enabled },
  async () => {
    const { mongoose, RideAlert, rideAlertFilter, validateRideAlertInput } =
      await setup();
    const driver = new mongoose.Types.ObjectId();
    const ride = {
      ...baseRide,
      driver,
      from: "حلب، الفرقان",
      to: "Damascus",
      stops: ["حمص"],
      womenOnly: false,
    };

    const make = (name, input, extra = {}) => ({
      ...validateRideAlertInput(input).value,
      user: new mongoose.Types.ObjectId(),
      date: name,
      ...extra,
    });
    const alerts = await RideAlert.insertMany([
      make("to-destination", { from: "حلب", to: "damascus" }),
      make("to-stop", { from: "حلب", to: "حمص" }),
      make("reversed", { from: "Damascus", to: "حلب" }),
      make("women-only", { from: "حلب", to: "Damascus", womenOnly: true }),
      make("inactive", { from: "حلب", to: "Damascus" }, { active: false }),
      make("own-ride", { from: "حلب", to: "Damascus" }, { user: driver }),
    ]);

    try {
      const matched = await RideAlert.find({
        ...rideAlertFilter(ride),
        _id: { $in: alerts.map((alert) => alert._id) },
      });

      assert.deepEqual(matched.map((alert) => alert.date).sort(), [
        "to-destination",
        "to-stop",
      ]);

      const womenMatched = await RideAlert.find({
        ...rideAlertFilter({ ...ride, womenOnly: true }),
        _id: { $in: alerts.map((alert) => alert._id) },
      });
      assert.ok(womenMatched.some((alert) => alert.date === "women-only"));
    } finally {
      await RideAlert.deleteMany({ _id: { $in: alerts.map((a) => a._id) } });
    }
  },
);

test(
  "time-of-day filter uses the app timezone",
  { skip: !enabled },
  async () => {
    const { mongoose, Ride, timeOfDayCondition } = await setup();
    const driver = new mongoose.Types.ObjectId();
    const day = new Date(Date.now() + 2 * 86_400_000);
    const at = (utcHour) => {
      const date = new Date(day);
      date.setUTCHours(utcHour, 0, 0, 0);
      return date;
    };

    // دمشق UTC+3: الخامسة صباحاً UTC هي الثامنة صباحاً، والثامنة مساءً UTC هي 11 ليلاً.
    const rides = await Ride.insertMany([
      { ...baseRide, driver, from: "A", to: "B", date: at(5) },
      { ...baseRide, driver, from: "A", to: "B", date: at(20) },
    ]);

    try {
      const find = (period) =>
        Ride.find({
          driver,
          $expr: timeOfDayCondition(period, "Asia/Damascus"),
        }).select("date");

      assert.deepEqual(
        (await find("morning")).map((ride) => ride.date.getUTCHours()),
        [5],
      );
      assert.deepEqual(
        (await find("night")).map((ride) => ride.date.getUTCHours()),
        [20],
      );
      assert.equal((await find("afternoon,evening")).length, 0);
    } finally {
      await Ride.deleteMany({ driver });
    }
  },
);

test(
  "cancellation rate counts only driver cancellations of booked rides",
  { skip: !enabled },
  async () => {
    const { mongoose, Ride, driverReliabilityMatch } = await setup();
    const driver = new mongoose.Types.ObjectId();
    const booked = { ...baseRide, driver, from: "A", to: "B", availableSeats: 1 };
    const reason = { code: "car-problem", note: "" };

    await Ride.insertMany([
      { ...booked, status: "completed" },
      { ...booked, status: "cancelled", cancelReason: reason },
      // إلغاء الإدارة (بلا سبب) لا يُحسب على السائق.
      { ...booked, status: "cancelled" },
      // إلغاء قبل أي حجز لا يضر أحداً.
      { ...booked, availableSeats: 3, status: "cancelled", cancelReason: reason },
      { ...booked, status: "active" },
    ]);

    try {
      const rides = await Ride.find(driverReliabilityMatch(driver)).select(
        "status",
      );
      assert.deepEqual(rides.map((ride) => ride.status).sort(), [
        "cancelled",
        "completed",
      ]);
    } finally {
      await Ride.deleteMany({ driver });
    }
  },
);
