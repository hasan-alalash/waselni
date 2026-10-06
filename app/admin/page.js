import { redirect } from "next/navigation";
import connectDB from "@/app/lib/db";
import User from "@/app/models/User";
import { getAuthenticatedUserId } from "@/app/lib/auth";
import AdminDashboard from "./AdminDashboard";

export default async function AdminPage() {
  const userId = await getAuthenticatedUserId();

  if (!userId) {
    redirect("/login");
  }

  await connectDB();
  const admin = await User.findOne({
    _id: userId,
    role: "admin",
    // الحسابات القديمة بلا حقل status تُعامل كنشطة، كما في getAuthenticatedUserId.
    status: { $ne: "suspended" },
  }).select("_id");

  if (!admin) {
    redirect("/dashboard");
  }

  return <AdminDashboard />;
}
