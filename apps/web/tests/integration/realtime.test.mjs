import assert from "node:assert/strict";
import test, { after, before } from "node:test";

const enabled = Boolean(process.env.TEST_DATABASE_URI);

let mongoose;
let Ride;
let Booking;
let realtime;

before(async () => {
  if (!enabled) return;
  mongoose = (await import("mongoose")).default;
  Ride = (await import("../../app/models/Ride.js")).default;
  Booking = (await import("../../app/models/Booking.js")).default;
  realtime = await import("../../app/lib/realtime.js");
  await mongoose.connect(process.env.TEST_DATABASE_URI);
});

after(async () => {
  if (!enabled) return;
  await mongoose.disconnect();
});

async function makeBooking(status) {
  const driver = new mongoose.Types.ObjectId();
  const passenger = new mongoose.Types.ObjectId();
  const ride = await Ride.create({
    driver,
    from: "حمص",
    to: "دمشق",
    date: new Date(Date.now() + 86_400_000),
    seats: 3,
    availableSeats: 2,
    price: 10,
    carType: "Test",
    carModel: "Test",
    carColor: "White",
  });
  const booking = await Booking.create({
    ride: ride._id,
    passenger,
    seats: 1,
    status,
  });
  return {
    driver: driver.toString(),
    passenger: passenger.toString(),
    rideId: ride._id.toString(),
    bookingId: booking._id.toString(),
  };
}

test("chat and location channels go only to the booking's members", { skip: !enabled }, async () => {
  const { driver, passenger, rideId, bookingId } = await makeBooking("accepted");
  const stranger = new mongoose.Types.ObjectId().toString();
  const requested = [`booking:${bookingId}`, `ride:${rideId}:location`];

  for (const member of [driver, passenger]) {
    assert.deepEqual(await realtime.allowedChannels(member, requested), [
      `user:${member}`,
      ...requested,
    ]);
  }

  assert.deepEqual(await realtime.allowedChannels(stranger, requested), [
    `user:${stranger}`,
  ]);
});

test("a pending booking has no chat or live location yet", { skip: !enabled }, async () => {
  const { driver, passenger, rideId, bookingId } = await makeBooking("pending");
  const requested = [`booking:${bookingId}`, `ride:${rideId}:location`];

  assert.deepEqual(await realtime.allowedChannels(passenger, requested), [
    `user:${passenger}`,
  ]);
  // السائق يرى موقعه دائماً، والمحادثة تنتظر قبول الحجز.
  assert.deepEqual(await realtime.allowedChannels(driver, requested), [
    `user:${driver}`,
    `ride:${rideId}:location`,
  ]);
});

test("unknown ids are ignored", { skip: !enabled }, async () => {
  const user = new mongoose.Types.ObjectId().toString();
  const missing = new mongoose.Types.ObjectId().toString();

  assert.deepEqual(
    await realtime.allowedChannels(user, [
      `booking:${missing}`,
      `ride:${missing}:location`,
    ]),
    [`user:${user}`],
  );
});
