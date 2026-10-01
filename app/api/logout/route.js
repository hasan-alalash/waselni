import { NextResponse } from "next/server";
import { validateSameOrigin } from "@/app/lib/security";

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

  return response;
}
