import { NextResponse } from "next/server";
import { validateSameOrigin } from "@/app/lib/security";

const NEXTAUTH_COOKIES = [
  "next-auth.session-token",
  "__Secure-next-auth.session-token",
  "next-auth.csrf-token",
  "__Host-next-auth.csrf-token",
  "next-auth.callback-url",
  "__Secure-next-auth.callback-url",
];

export async function POST(request) {
  const originError = validateSameOrigin(request);
  if (originError) return originError;

  const response = NextResponse.json(
    {
      message: "تم تسجيل الخروج بنجاح",
    },
    {
      status: 200,
    },
  );

  response.cookies.set("token", "", {
    httpOnly: true,
    expires: new Date(0),
    path: "/",
  });

  // جلسة NextAuth تبقى صالحة 30 يوماً؛ لو بقيت لاستطاع من يستخدم الجهاز بعدك
  // فتح /oauth/complete والحصول على جلسة جديدة لحسابك.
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
