import jwt from "jsonwebtoken";
import { cookies } from "next/headers";
import connectDB from "@/app/lib/db";
import User from "@/app/models/User";

const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

export async function getAuthenticatedUserId() {
  const cookieStore = await cookies();
  const token = cookieStore.get("token");

  if (!token) {
    return null;
  }

  let decoded;

  try {
    decoded = jwt.verify(token.value, process.env.JWT_SECRET, {
      algorithms: ["HS256"],
    });
  } catch {
    return null;
  }

  const userId = decoded?.id?.toString() || "";

  if (!/^[a-f\d]{24}$/i.test(userId)) {
    return null;
  }

  await connectDB();
  const user = await User.findById(userId).select("status tokenVersion").lean();

  // الجلسة تسقط عند حذف الحساب أو تعليقه أو تغيير كلمة المرور.
  if (
    !user ||
    user.status === "suspended" ||
    (user.tokenVersion || 0) !== (decoded.v || 0)
  ) {
    return null;
  }

  return userId;
}

const NEXTAUTH_COOKIES = [
  "next-auth.session-token",
  "__Secure-next-auth.session-token",
  "next-auth.csrf-token",
  "__Host-next-auth.csrf-token",
  "next-auth.callback-url",
  "__Secure-next-auth.callback-url",
];

// يمسح جلسة التطبيق وجلسة NextAuth معاً. جلسة NextAuth تبقى صالحة 30 يوماً؛
// لو بقيت لاستطاع من يستخدم الجهاز بعدك فتح /oauth/complete والحصول على جلسة
// جديدة لحسابك.
export function clearSessionCookies(response) {
  response.cookies.set("token", "", {
    httpOnly: true,
    expires: new Date(0),
    path: "/",
  });

  for (const name of NEXTAUTH_COOKIES) {
    response.cookies.set(name, "", {
      httpOnly: true,
      expires: new Date(0),
      path: "/",
      secure: name.startsWith("__"),
    });
  }

  return response;
}

export function setSessionCookie(response, user) {
  const token = jwt.sign(
    { id: user._id, v: user.tokenVersion || 0 },
    process.env.JWT_SECRET,
    { expiresIn: SESSION_MAX_AGE_SECONDS },
  );

  response.cookies.set("token", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    maxAge: SESSION_MAX_AGE_SECONDS,
    path: "/",
  });

  return response;
}
