import jwt from "jsonwebtoken";
import { cookies, headers } from "next/headers";
import connectDB from "@/app/lib/db";
import User from "@/app/models/User";
import { verifyAccessToken } from "@/app/lib/mobileAuth";

const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

/**
 * هوية الطالب: { userId, sessionId, via } أو null.
 * تطبيق الجوال يرسل Authorization: Bearer، والموقع يرسل ملف الارتباط token.
 * وجود الرأس يجعله الوسيلة الوحيدة، فلا يُستعمل ملف الارتباط احتياطاً.
 */
export async function getAuthenticatedSession() {
  const authorization = (await headers()).get("authorization");

  if (authorization) {
    const [scheme, token] = authorization.split(" ");

    if (scheme !== "Bearer" || !token) {
      return null;
    }

    await connectDB();
    const session = await verifyAccessToken(token);
    return session ? { ...session, via: "bearer" } : null;
  }

  const token = (await cookies()).get("token");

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

  // توكن وصول الجوال لا يُقبل كملف ارتباط؛ لا يمر بفحص إلغاء جلسته هنا.
  if (decoded?.typ || !/^[a-f\d]{24}$/i.test(userId)) {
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

  return { userId, sessionId: null, via: "cookie" };
}

export async function getAuthenticatedUserId() {
  return (await getAuthenticatedSession())?.userId || null;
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
