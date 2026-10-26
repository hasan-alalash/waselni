import assert from "node:assert/strict";
import test from "node:test";
import {
  escapeRegex,
  validateBookingInput,
  validateLoginInput,
  validateRegisterInput,
  validateRideInput,
} from "@waselni/shared/validation";

const validRide = {
  from: "حلب",
  to: "دمشق",
  date: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
  seats: 3,
  price: 150,
  carType: "Sedan",
  carModel: "Toyota Corolla",
  carColor: "أبيض",
  fromLocation: { lat: 36.2, lng: 37.13 },
  toLocation: { lat: 33.51, lng: 36.29 },
  notes: "",
  stops: [],
};

test("register API contract normalizes email and rejects weak passwords", () => {
  const result = validateRegisterInput({
    name: "  Hasan ",
    email: " HASAN@EXAMPLE.COM ",
    password: "password123",
    gender: "male",
  });

  assert.deepEqual(result.value, {
    name: "Hasan",
    email: "hasan@example.com",
    password: "password123",
    phone: "",
    gender: "male",
  });
  assert.notEqual(
    validateRegisterInput({ ...result.value, gender: "other" }).error,
    undefined,
  );
  assert.equal(
    validateRegisterInput({ ...result.value, password: "123" }).error !==
      undefined,
    true,
  );
});

test("login API contract requires credentials", () => {
  assert.deepEqual(
    validateLoginInput({
      email: " USER@example.com ",
      password: "password123",
    }).value,
    {
      email: "user@example.com",
      password: "password123",
    },
  );
  assert.equal(
    validateLoginInput({ email: "", password: "" }).error !== undefined,
    true,
  );
});

test("rides API contract accepts valid future rides", () => {
  const result = validateRideInput(validRide, { requireLocations: true });

  assert.equal(result.error, undefined);
  assert.equal(result.value.seats, 3);
  assert.equal(result.value.price, 150);
});

test("rides API contract rejects invalid dates, prices, seats, and equal locations", () => {
  assert.equal(
    validateRideInput({ ...validRide, date: "yesterday" }).error !== undefined,
    true,
  );
  assert.equal(
    validateRideInput({ ...validRide, price: -1 }).error !== undefined,
    true,
  );
  assert.equal(
    validateRideInput({ ...validRide, seats: 1.5 }).error !== undefined,
    true,
  );
  assert.equal(
    validateRideInput({ ...validRide, to: validRide.from }).error !== undefined,
    true,
  );
});

test("rides API contract requires map locations when publishing", () => {
  assert.equal(
    validateRideInput(
      { ...validRide, fromLocation: null },
      { requireLocations: true },
    ).error !== undefined,
    true,
  );
});

test("rides API contract accepts round trips and weekly recurrence", () => {
  const start = new Date(Date.now() + 2 * 60 * 60 * 1000);
  const arrival = new Date(start.getTime() + 2 * 60 * 60 * 1000);
  const returnDate = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  const result = validateRideInput(
    {
      ...validRide,
      date: start.toISOString(),
      expectedArrival: arrival.toISOString(),
      tripType: "round-trip",
      returnDate: returnDate.toISOString(),
      luggageLimit: 2,
      recurrence: {
        enabled: true,
        days: [1, 3, 5],
        endDate: new Date(
          start.getTime() + 14 * 24 * 60 * 60 * 1000,
        ).toISOString(),
      },
    },
    { requireLocations: true },
  );

  assert.equal(result.error, undefined);
  assert.equal(result.value.tripType, "round-trip");
  assert.deepEqual(result.value.recurrence.days, [1, 3, 5]);
  assert.equal(result.value.luggageLimit, 2);
});

test("rides API contract rejects incomplete weekly recurrence", () => {
  const result = validateRideInput(
    {
      ...validRide,
      recurrence: { enabled: true, days: [], endDate: null },
    },
    { requireLocations: true },
  );

  assert.notEqual(result.error, undefined);
});

test("bookings API contract only accepts positive integer seat counts", () => {
  assert.deepEqual(
    validateBookingInput({ rideId: "507f1f77bcf86cd799439011", seats: "2" })
      .value,
    {
      rideId: "507f1f77bcf86cd799439011",
      seats: 2,
    },
  );
  assert.equal(
    validateBookingInput({ rideId: "507f1f77bcf86cd799439011", seats: 0 })
      .error !== undefined,
    true,
  );
  assert.equal(
    validateBookingInput({ rideId: "507f1f77bcf86cd799439011", seats: 1.5 })
      .error !== undefined,
    true,
  );
  assert.equal(
    validateBookingInput({ rideId: "ride-1", seats: 1 }).error !== undefined,
    true,
  );
});

test("ride search treats user text as a literal, not a regex", () => {
  const pattern = new RegExp(escapeRegex("(a+)+$ .*"), "i");

  assert.equal(pattern.test("(a+)+$ .*"), true);
  assert.equal(pattern.test("aaaa anything"), false);
  assert.equal(new RegExp(escapeRegex("حلب"), "i").test("مدينة حلب"), true);
});

test("rides API contract keeps stop names and the coordinates picked on the map", () => {
  const result = validateRideInput({
    ...validRide,
    womenOnly: true,
    stops: [
      { name: "حمص", lat: 34.73, lng: 36.71 },
      "حماة",
      { name: "", lat: 1, lng: 1 },
      { name: "بدون موقع", lat: 999, lng: 0 },
    ],
  });

  assert.deepEqual(result.value.stops, ["حمص", "حماة", "بدون موقع"]);
  assert.deepEqual(result.value.stopPoints, [
    { name: "حمص", lat: 34.73, lng: 36.71 },
  ]);
  assert.equal(result.value.womenOnly, true);
  assert.equal(result.value.bookingMode, "manual");
});
