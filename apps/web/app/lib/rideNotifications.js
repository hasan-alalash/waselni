import Booking from "@/app/models/Booking";
import { notify } from "@/app/lib/notify";

export async function notifyRidePassengers(
  rideId,
  type,
  message,
  statuses = ["pending", "accepted"],
) {
  const bookings = await Booking.find({
    ride: rideId,
    status: { $in: statuses },
  }).select("passenger");

  if (bookings.length === 0) {
    return;
  }

  await notify(
    bookings.map((booking) => booking.passenger),
    { ride: rideId, type, message },
  );
}
