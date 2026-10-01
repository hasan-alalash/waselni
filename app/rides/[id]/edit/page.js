import connectDB from "@/app/lib/db";
import Ride from "@/app/models/Ride";
import EditRideForm from "./EditRideForm";

export default async function EditRidePage({ params }) {
  const { id } = await params;

  let ride = null;

  try {
    await connectDB();

    ride = await Ride.findById(id).lean();
  } catch (error) {
    console.error(error);
  }

  if (!ride) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p className="text-red-600">
          الرحلة غير موجودة أو حدث خطأ أثناء جلبها
        </p>
      </main>
    );
  }

  return (
    <EditRideForm
      ride={JSON.parse(JSON.stringify(ride))}
    />
  );
}