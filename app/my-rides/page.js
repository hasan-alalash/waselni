import connectDB from "../lib/db";
import Ride from "../models/Ride";
import DeleteRideButton from "./DeleteRideButton";
import CompleteRideButton from "./CompleteRideButton";
import { getAuthenticatedUserId } from "../lib/auth";
import { cookies } from "next/headers";
import Link from "next/link";
export default async function MyRidesPage() {
  // قراءة الـ cookies خارج try حتى تبقى الصفحة ديناميكية ولا تُبنى مسبقاً.
  const cookieStore = await cookies();

  if (!cookieStore.get("token")) {
    return <LoginMessage />;
  }

  let userId = null;
  let rides = [];

  try {
    await connectDB();

    userId = await getAuthenticatedUserId();

    if (userId) {
      rides = await Ride.find({
        driver: userId,
      })
        .sort({ date: -1 })
        .lean();
    }
  } catch (error) {
    console.error(error);

    return <ErrorMessage />;
  }

  if (!userId) {
    return <LoginMessage />;
  }

  return (
    <main className="min-h-screen bg-gray-50 px-6 py-12">
      <div className="mx-auto max-w-5xl">

        <h1 className="text-3xl font-bold">
          رحلاتي
        </h1>

        {rides.length === 0 ? (
          <p className="mt-8 text-gray-500">
            لم تقم بإضافة أي رحلة حتى الآن.
          </p>
        ) : (
          <div className="mt-8 space-y-4">

            {rides.map((ride) => (
              <div
                key={ride._id.toString()}
                className="rounded-2xl bg-white p-6 shadow"
              >
                <h2 className="text-xl font-bold">
                  {ride.from} → {ride.to}
                </h2>

                <div className="mt-4 space-y-2">

                  <p>
                    <strong>تاريخ الرحلة:</strong>{" "}
                    {new Date(
                      ride.date
                    ).toLocaleString("ar")}
                  </p>

                  <p>
                    <strong>إجمالي المقاعد:</strong>{" "}
                    {ride.seats}
                  </p>

                  <p>
                    <strong>المقاعد المتاحة:</strong>{" "}
                    {ride.availableSeats}
                  </p>

                  <p>
                    <strong>السعر للمقعد:</strong>{" "}
                    {ride.price}
                  </p>

                 <div className="rounded-xl bg-gray-50 p-4">
  <p className="font-bold">
    معلومات السيارة
  </p>

  <div className="mt-2 space-y-1">
    <p>
      <strong>النوع:</strong>{" "}
      {ride.carType}
    </p>

    <p>
      <strong>الموديل:</strong>{" "}
      {ride.carModel}
    </p>

    <p>
      <strong>اللون:</strong>{" "}
      {ride.carColor}
    </p>
  </div>
</div>

                  <p>
                    <strong>الحالة:</strong>{" "}
                    {getStatusText(ride.status)}
                  </p>
                  
                </div>

 <div className="mt-6 flex flex-wrap gap-3">
  {ride.status === "active" && (
    <>
      <Link
        href={`/rides/${ride._id}/edit`}
        className="rounded-lg bg-blue-600 px-4 py-2 text-white"
      >
        تعديل الرحلة
      </Link>

      <DeleteRideButton
        rideId={ride._id.toString()}
      />

      <CompleteRideButton
        rideId={ride._id.toString()}
      />
    </>
  )}

  {ride.status === "completed" && (
    <span className="rounded-lg bg-green-100 px-4 py-2 text-green-700">
      تم إكمال الرحلة
    </span>
  )}

  {ride.status === "cancelled" && (
    <span className="rounded-lg bg-red-100 px-4 py-2 text-red-700">
      الرحلة ملغاة
    </span>
  )}
</div>

              </div>
            ))}

          </div>
        )}

      </div>
    </main>
  );
}

function getStatusText(status) {
  const statusMap = {
    active: "نشطة",
    completed: "مكتملة",
    cancelled: "ملغاة",
  };

  return statusMap[status] || status;
}

function LoginMessage() {
  return (
    <main className="flex min-h-screen items-center justify-center">
      <p className="text-red-600">
        يجب تسجيل الدخول أولاً
      </p>
    </main>
  );
}

function ErrorMessage() {
  return (
    <main className="flex min-h-screen items-center justify-center">
      <p className="text-red-600">
        حدث خطأ أثناء جلب الرحلات
      </p>
    </main>
  );
}