import { after } from "next/server";
import connectDB from "@/app/lib/db";
import crypto from "node:crypto";
import Ride from "@/app/models/Ride";
import { getAuthenticatedUserId } from "@/app/lib/auth";
import { requireVerifiedEmail } from "@/app/lib/emailVerification";
import { requireVerifiedDriver } from "@/app/lib/driverGate";
import User from "@/app/models/User";
import {
  escapeRegex,
  timeOfDayCondition,
  validateRideInput,
} from "@waselni/shared/validation";
import { enforceRateLimit, validateSameOrigin } from "@/app/lib/security";
import { notifyNewRides } from "@/app/lib/rideAlerts";
import { STATS_TIMEZONE } from "@/app/lib/stats";
import { apiError } from "@/app/lib/apiError";

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 50;

export async function POST(request) {
  try {
    const originError = validateSameOrigin(request);
    if (originError) return originError;

    const rateLimitError = await enforceRateLimit(request, "ride");
    if (rateLimitError) return rateLimitError;

    await connectDB();

    const userId = await getAuthenticatedUserId();

    if (!userId) {
      return apiError("يجب تسجيل الدخول أولاً", "UNAUTHENTICATED", 401);
    }

    const verificationError = await requireVerifiedEmail(userId);
    if (verificationError) return verificationError;

    const driverError = await requireVerifiedDriver(userId);
    if (driverError) return driverError;

    // الإحداثيات اختيارية: السائق قد يكتب أسماء الأماكن دون تحديدها على الخريطة.
    const validation = validateRideInput(await request.json());

    if (validation.error) {
      return apiError(validation.error, "VALIDATION_FAILED", 400);
    }

    const {
      from,
      to,
      date,
      seats,
      price,
      carType,
      carModel,
      carColor,
      fromLocation,
      toLocation,
      expectedArrival,
      tripType,
      returnDate,
      luggageLimit,
      allowsSmoking,
      allowsPets,
      allowsMusic,
      womenOnly,
      bookingMode,
      waitlistEnabled,
      recurrence,
      notes,
      stops,
      stopPoints,
    } = validation.value;

    if (womenOnly) {
      const driver = await User.findById(userId).select("gender").lean();

      if (driver?.gender !== "female") {
        return apiError("الرحلات النسائية تنشرها السائقات فقط", "WOMEN_ONLY", 403);
      }
    }

    const groupId = recurrence.enabled ? crypto.randomUUID() : "";
    const rideDates = getRideDates(date, recurrence);
    const ridePayloads = rideDates.map((rideDate) => ({
      driver: userId,
      from,
      to,
      date: rideDate,
      expectedArrival: shiftDate(expectedArrival, date, rideDate),
      tripType,
      returnDate: shiftDate(returnDate, date, rideDate),
      seats,
      availableSeats: seats,
      price,
      carType,
      carModel,
      carColor,
      fromLocation,
      toLocation,
      luggageLimit,
      allowsSmoking,
      allowsPets,
      allowsMusic,
      womenOnly,
      bookingMode,
      waitlistEnabled,
      recurrence: {
        ...recurrence,
        groupId,
      },
      notes: notes || "",
      stops: stops || [],
      stopPoints: stopPoints || [],
    }));

    const rides = await Ride.insertMany(ridePayloads);

    // تنبيهات المسارات ومتابعو السائق يُبلَّغون بعد الرد حتى لا يتأخر النشر.
    after(async () => {
      try {
        await notifyNewRides(rides);
      } catch (error) {
        console.error("[ride-alerts]", error);
      }
    });

    return Response.json(
      {
        message:
          rides.length > 1
            ? `تم نشر ${rides.length} رحلات متكررة بنجاح`
            : "تم نشر الرحلة بنجاح",
        ride: rides[0],
        rides,
      },
      {
        status: 201,
      },
    );
  } catch (error) {
    console.error(error);

    return apiError("حدث خطأ في الخادم", "SERVER_ERROR", 500);
  }
}

export async function GET(request) {
  try {
    await connectDB();

    const { searchParams } = new URL(request.url);

    const from = searchParams.get("from");
    const to = searchParams.get("to");
    const date = searchParams.get("date");
    const seats = searchParams.get("seats");
    const minPrice = searchParams.get("minPrice");
    const maxPrice = searchParams.get("maxPrice");
    const womenOnly = searchParams.get("womenOnly");
    const timeOfDay = searchParams.get("timeOfDay");
    const verifiedOnly = searchParams.get("verified") === "true";
    const instantOnly = searchParams.get("instant") === "true";
    const sort = searchParams.get("sort") || "date";
    const page = toPositiveInteger(searchParams.get("page")) || 1;
    const limit = Math.min(
      toPositiveInteger(searchParams.get("limit")) || DEFAULT_PAGE_SIZE,
      MAX_PAGE_SIZE,
    );
    const now = new Date();

    const filter = {
      status: "active",
      availableSeats: { $gt: 0 },
      // الرحلات التي فات موعدها لا تظهر في البحث.
      date: { $gte: now },
    };

    // الراكب قد يصعد أو ينزل عند محطة وسيطة، لذلك يطابق البحث المحطات أيضاً.
    const placeConditions = [];

    if (from?.trim()) {
      const pattern = { $regex: escapeRegex(from.trim()), $options: "i" };
      placeConditions.push({ $or: [{ from: pattern }, { stops: pattern }] });
    }

    if (to?.trim()) {
      const pattern = { $regex: escapeRegex(to.trim()), $options: "i" };
      placeConditions.push({ $or: [{ to: pattern }, { stops: pattern }] });
    }

    if (placeConditions.length > 0) {
      filter.$and = placeConditions;
    }

    if (date) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return apiError("التاريخ غير صالح", "VALIDATION_FAILED", 400);
      }

      const startOfDay = new Date(`${date}T00:00:00`);

      const endOfDay = new Date(`${date}T23:59:59.999`);

      if (Number.isNaN(startOfDay.getTime())) {
        return apiError("التاريخ غير صالح", "VALIDATION_FAILED", 400);
      }

      filter.date = {
        $gte: startOfDay > now ? startOfDay : now,
        $lte: endOfDay,
      };
    }

    const seatsCount = toPositiveInteger(seats);

    if (seatsCount) {
      filter.availableSeats = {
        $gte: seatsCount,
      };
    }

    const minPriceValue = toNonNegativeNumber(minPrice);
    const maxPriceValue = toNonNegativeNumber(maxPrice);

    if (minPriceValue !== null || maxPriceValue !== null) {
      filter.price = {};

      if (minPriceValue !== null) {
        filter.price.$gte = minPriceValue;
      }

      if (maxPriceValue !== null) {
        filter.price.$lte = maxPriceValue;
      }
    }

    if (womenOnly === "true") {
      filter.womenOnly = true;
    }

    if (instantOnly) {
      filter.bookingMode = "automatic";
    }

    const timeCondition = timeOfDayCondition(timeOfDay, STATS_TIMEZONE);

    if (timeCondition) {
      filter.$expr = timeCondition;
    }

    if (verifiedOnly) {
      // عدد السائقين الموثّقين صغير مقارنة بالرحلات، فتصفيتهم أولاً أرخص من lookup.
      filter.driver = {
        $in: await User.find({
          isVerifiedDriver: true,
          status: { $ne: "suspended" },
        }).distinct("_id"),
      };
    }

    const skip = (page - 1) * limit;
    const total = await Ride.countDocuments(filter);
    let rides;

    if (sort === "rating") {
      // تقييم السائق محفوظ في مجموعة المستخدمين، لذلك يتم الفرز عبر lookup.
      rides = await Ride.aggregate([
        { $match: filter },
        // aggregate لا يطبّق select: false، فيُستبعد موقع السائق المباشر يدوياً.
        { $project: { liveLocation: 0 } },
        {
          $lookup: {
            from: User.collection.name,
            localField: "driver",
            foreignField: "_id",
            pipeline: [
              {
                $project: {
                  name: 1,
                  rating: 1,
                  profileImage: 1,
                  city: 1,
                  isVerifiedDriver: 1,
                },
              },
            ],
            as: "driver",
          },
        },
        { $unwind: "$driver" },
        { $sort: { "driver.rating": -1, date: 1, _id: 1 } },
        { $skip: skip },
        { $limit: limit },
      ]);
    } else {
      const sortOrder =
        sort === "price"
          ? { price: 1, date: 1, _id: 1 }
          : sort === "seats"
            ? { availableSeats: -1, date: 1, _id: 1 }
            : { date: 1, _id: 1 };

      rides = await Ride.find(filter)
        .populate("driver", "name rating profileImage city isVerifiedDriver")
        .sort(sortOrder)
        .skip(skip)
        .limit(limit);
    }

    const totalPages = Math.max(1, Math.ceil(total / limit));

    // البحث يبقى على أرقام الصفحات (الترتيب بالسعر أو الموعد)؛ nextPage
    // يكفي التطبيق للتمرير اللانهائي.
    return Response.json(
      {
        rides,
        total,
        page,
        totalPages,
        nextPage: page < totalPages ? page + 1 : null,
      },
      { status: 200 },
    );
  } catch (error) {
    console.error(error);

    return apiError("حدث خطأ في الخادم", "SERVER_ERROR", 500);
  }
}

function toPositiveInteger(value) {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : null;
}

function toNonNegativeNumber(value) {
  if (value === null || value === "") {
    return null;
  }

  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : null;
}

function getRideDates(startDate, recurrence) {
  if (!recurrence.enabled) {
    return [startDate];
  }

  const dates = [];
  const cursor = new Date(startDate);
  const endDate = new Date(recurrence.endDate);
  const maxOccurrences = 52;

  while (cursor <= endDate && dates.length < maxOccurrences) {
    if (recurrence.days.includes(cursor.getDay())) {
      dates.push(new Date(cursor));
    }
    cursor.setDate(cursor.getDate() + 1);
  }

  return dates.length > 0 ? dates : [startDate];
}

function shiftDate(value, baseDate, nextDate) {
  if (!value) {
    return null;
  }

  const shifted = new Date(value);
  const difference =
    new Date(nextDate).getTime() - new Date(baseDate).getTime();
  shifted.setTime(shifted.getTime() + difference);
  return shifted;
}
