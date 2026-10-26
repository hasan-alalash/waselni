import connectDB from "@/app/lib/db";
import Favorite from "@/app/models/Favorite";
import Ride from "@/app/models/Ride";
import User from "@/app/models/User";
import { getAuthenticatedUserId } from "@/app/lib/auth";
import { enforceRateLimit, validateSameOrigin } from "@/app/lib/security";
import { apiError } from "@/app/lib/apiError";

const OBJECT_ID_PATTERN = /^[a-f\d]{24}$/i;
const MAX_FAVORITES = 200;

function unauthenticated() {
  return apiError("يجب تسجيل الدخول أولاً", "UNAUTHENTICATED", 401);
}

function parseTarget(kind, id) {
  if (!["ride", "driver"].includes(kind) || !OBJECT_ID_PATTERN.test(id || "")) {
    return null;
  }

  return kind === "ride"
    ? { kind, ride: id, driver: null }
    : { kind, ride: null, driver: id };
}

// الرحلات المحفوظة والسائقون المفضّلون مع رحلاتهم القادمة.
export async function GET() {
  try {
    await connectDB();
    const userId = await getAuthenticatedUserId();

    if (!userId) {
      return unauthenticated();
    }

    const favorites = await Favorite.find({ user: userId })
      .sort({ createdAt: -1 })
      .populate({
        path: "ride",
        populate: {
          path: "driver",
          select: "name rating profileImage isVerifiedDriver",
        },
      })
      .populate(
        "driver",
        "name rating profileImage city isVerifiedDriver totalRides status",
      )
      .lean();

    const drivers = favorites
      .filter((favorite) => favorite.kind === "driver" && favorite.driver)
      .map((favorite) => favorite.driver)
      .filter((driver) => driver.status !== "suspended");

    const upcoming = drivers.length
      ? await Ride.aggregate([
          {
            $match: {
              driver: { $in: drivers.map((driver) => driver._id) },
              status: "active",
              date: { $gte: new Date() },
            },
          },
          { $group: { _id: "$driver", count: { $sum: 1 } } },
        ])
      : [];
    const upcomingByDriver = new Map(
      upcoming.map((row) => [row._id.toString(), row.count]),
    );

    return Response.json({
      rides: favorites
        .filter((favorite) => favorite.kind === "ride" && favorite.ride)
        .map((favorite) => favorite.ride),
      drivers: drivers.map(({ status: _status, ...driver }) => ({
        ...driver,
        upcomingRides: upcomingByDriver.get(driver._id.toString()) || 0,
      })),
    });
  } catch (error) {
    console.error(error);
    return apiError("تعذر جلب المفضلة", "SERVER_ERROR", 500);
  }
}

export async function POST(request) {
  try {
    const originError = validateSameOrigin(request);
    if (originError) return originError;

    const rateLimitError = await enforceRateLimit(request, "favorite");
    if (rateLimitError) return rateLimitError;

    await connectDB();
    const userId = await getAuthenticatedUserId();

    if (!userId) {
      return unauthenticated();
    }

    const { kind, id } = await request.json();
    const target = parseTarget(kind, id);

    if (!target) {
      return apiError("العنصر غير صالح", "VALIDATION_FAILED", 400);
    }

    if (kind === "driver" && id === userId) {
      return apiError("لا يمكنك متابعة نفسك", "VALIDATION_FAILED", 400);
    }

    const exists =
      kind === "ride"
        ? await Ride.exists({ _id: id })
        : await User.exists({ _id: id, status: { $ne: "suspended" } });

    if (!exists) {
      return apiError("العنصر غير موجود", "NOT_FOUND", 404);
    }

    if ((await Favorite.countDocuments({ user: userId })) >= MAX_FAVORITES) {
      return apiError("وصلت إلى الحد الأقصى للمفضلة", "LIMIT_REACHED", 400);
    }

    await Favorite.updateOne(
      { user: userId, ...target },
      { $setOnInsert: { user: userId, ...target } },
      { upsert: true },
    );

    return Response.json(
      {
        message:
          kind === "ride"
            ? "حُفظت الرحلة في المفضلة"
            : "ستصلك إشعارات برحلات هذا السائق",
        favorite: true,
      },
      { status: 201 },
    );
  } catch (error) {
    // طلبان متزامنان لنفس العنصر: الثاني يصطدم بالفهرس الفريد، والنتيجة واحدة.
    if (error?.code === 11000) {
      return Response.json({ favorite: true }, { status: 200 });
    }

    console.error(error);
    return apiError("تعذر الحفظ في المفضلة", "SERVER_ERROR", 500);
  }
}

export async function DELETE(request) {
  try {
    const originError = validateSameOrigin(request);
    if (originError) return originError;

    await connectDB();
    const userId = await getAuthenticatedUserId();

    if (!userId) {
      return unauthenticated();
    }

    const { searchParams } = new URL(request.url);
    const kind = searchParams.get("kind");
    const target = parseTarget(kind, searchParams.get("id"));

    if (!target) {
      return apiError("العنصر غير صالح", "VALIDATION_FAILED", 400);
    }

    await Favorite.deleteOne({ user: userId, ...target });

    return Response.json({
      message:
        kind === "ride"
          ? "أُزيلت الرحلة من المفضلة"
          : "ألغيت متابعة السائق",
      favorite: false,
    });
  } catch (error) {
    console.error(error);
    return apiError("تعذر التحديث", "SERVER_ERROR", 500);
  }
}
