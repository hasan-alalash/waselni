import User from "@/app/models/User";
import { getAuthenticatedUserId } from "@/app/lib/auth";

export async function getAdminUser() {
  const userId = await getAuthenticatedUserId();

  if (!userId) {
    return null;
  }

  return User.findOne({
    _id: userId,
    role: "admin",
    status: { $ne: "suspended" },
  });
}
