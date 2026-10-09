import { NextResponse } from "next/server";
import { validateSameOrigin } from "@/app/lib/security";
import { clearSessionCookies } from "@/app/lib/auth";

export async function POST(request) {
  const originError = validateSameOrigin(request);
  if (originError) return originError;

  return clearSessionCookies(
    NextResponse.json({ message: "تم تسجيل الخروج بنجاح" }, { status: 200 }),
  );
}
