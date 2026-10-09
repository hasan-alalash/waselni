import { NextResponse } from "next/server";
import jwt from "jsonwebtoken";

export function proxy(request) {
  const token = request.cookies.get("token");

  if (!token) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  try {
    jwt.verify(token.value, process.env.JWT_SECRET, {
      algorithms: ["HS256"],
    });

    return NextResponse.next();
  } catch {
    // التوكن المنتهي أو المزوّر حالة عادية؛ تسجيلها يغرق السجلات بلا فائدة.
    return NextResponse.redirect(new URL("/login", request.url));
  }
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/rides/create/:path*",
    "/rides/:id/edit",
    "/messages/:path*",
    "/my-rides/:path*",
    "/bookings/:path*",
    "/profile/:path*",
    "/change-password/:path*",
    "/notifications/:path*",
    "/admin/:path*",
    "/driver-verification/:path*",
    "/favorites/:path*",
    "/alerts/:path*",
  ],
};
