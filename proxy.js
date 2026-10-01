import { NextResponse } from "next/server";
import jwt from "jsonwebtoken";

export function proxy(request) {
  const token = request.cookies.get("token");

  if (!token) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  try {
    jwt.verify(token.value, process.env.JWT_SECRET);

    return NextResponse.next();
  } catch (error) {
    console.error(error);

    return NextResponse.redirect(new URL("/login", request.url));
  }
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/rides/create/:path*",
    "/my-rides/:path*",
    "/bookings/:path*",
    "/profile/:path*",
    "/change-password/:path*",
    "/notifications/:path*",
    "/admin/:path*",
    "/driver-verification/:path*",
  ],
};
