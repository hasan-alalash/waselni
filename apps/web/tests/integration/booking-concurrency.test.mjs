import assert from "node:assert/strict";
import test from "node:test";

const enabled = Boolean(process.env.TEST_DATABASE_URI);

test(
  "atomic seat allocation allows only available concurrent bookings",
  { skip: !enabled },
  async () => {
    const mongoose = (await import("mongoose")).default;
    const Ride = (await import("../../app/models/Ride.js")).default;

    await mongoose.connect(process.env.TEST_DATABASE_URI);
    const ride = await Ride.create({
      driver: new mongoose.Types.ObjectId(),
      from: "Test A",
      to: "Test B",
      date: new Date(Date.now() + 86_400_000),
      seats: 1,
      availableSeats: 1,
      price: 10,
      carType: "Test",
      carModel: "Test",
      carColor: "White",
    });

    const results = await Promise.all(
      [1, 2].map(() =>
        Ride.findOneAndUpdate(
          { _id: ride._id, availableSeats: { $gte: 1 } },
          { $inc: { availableSeats: -1 } },
          { returnDocument: "after" },
        ),
      ),
    );

    assert.equal(results.filter(Boolean).length, 1);
    await Ride.deleteOne({ _id: ride._id });
    await mongoose.disconnect();
  },
);
