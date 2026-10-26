import { cookies } from "next/headers";
import connectDB from "@/app/lib/db";
import Ride from "@/app/models/Ride";
import { getAuthenticatedUserId } from "@/app/lib/auth";
import RideForm from "@/app/components/RideForm";
import { ErrorState } from "@/app/components/ui";

export default async function EditRidePage({ params }) {
  const { id } = await params;
  // قراءة الـ cookies خارج try حتى تبقى الصفحة ديناميكية.
  await cookies();

  let ride = null;
  let userId = null;

  try {
    await connectDB();
    userId = await getAuthenticatedUserId();
    ride = /^[a-f\d]{24}$/i.test(id) ? await Ride.findById(id).lean() : null;
  } catch (error) {
    console.error(error);
  }

  if (!userId) {
    return (
      <ErrorState
        message="يجب تسجيل الدخول لتعديل الرحلة"
        action={{ href: "/login", label: "تسجيل الدخول" }}
      />
    );
  }

  if (!ride || ride.driver.toString() !== userId) {
    return (
      <ErrorState
        message="الرحلة غير موجودة أو لا تملك صلاحية تعديلها"
        action={{ href: "/my-rides", label: "رحلاتي" }}
      />
    );
  }

  if (ride.status !== "active") {
    return (
      <ErrorState
        message="لا يمكن تعديل رحلة مكتملة أو ملغاة"
        action={{ href: "/my-rides", label: "رحلاتي" }}
      />
    );
  }

  return <RideForm ride={JSON.parse(JSON.stringify(ride))} />;
}
