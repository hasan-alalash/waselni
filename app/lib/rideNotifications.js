import Booking from "@/app/models/Booking";
import Notification from "@/app/models/Notification";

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

  await Notification.insertMany(
    bookings.map((booking) => ({
      recipient: booking.passenger,
      ride: rideId,
      type,
      message,
    })),
  );
}
