import Block from "@/app/models/Block";
import Favorite from "@/app/models/Favorite";
import { notify } from "@/app/lib/notify";
import RideAlert from "@/app/models/RideAlert";
import User from "@/app/models/User";
import { sendExternalNotification } from "@/app/lib/externalNotifications";
import { rideAlertFilter } from "@/app/lib/queryBuilders";

// حدود اليوم بنفس منطق البحث في GET /api/rides حتى يطابق التنبيه ما يجده البحث.
export function alertDayRange(date) {
  if (!date) {
    return { dateStart: null, dateEnd: null };
  }

  const dateStart = new Date(`${date}T00:00:00`);
  const dateEnd = new Date(`${date}T23:59:59.999`);

  return Number.isNaN(dateStart.getTime())
    ? null
    : { dateStart, dateEnd };
}

async function blockedUserIds(userId) {
  const blocks = await Block.find({
    $or: [{ blocker: userId }, { blocked: userId }],
  })
    .select("blocker blocked")
    .lean();

  return new Set(
    blocks.map((block) =>
      (block.blocker.toString() === userId.toString()
        ? block.blocked
        : block.blocker
      ).toString(),
    ),
  );
}

/**
 * تُستدعى بعد نشر رحلة (أو مجموعة رحلات متكررة) من داخل after():
 * - أصحاب تنبيهات المسار المطابق يصلهم إشعار بأول رحلة مناسبة لهم.
 * - متابعو السائق المفضّل يصلهم إشعار بالرحلة الأولى.
 */
export async function notifyNewRides(rides) {
  if (!rides?.length) {
    return;
  }

  const first = rides[0];
  const driverId = first.driver.toString();
  const blocked = await blockedUserIds(driverId);
  const notified = new Set([driverId]);
  const notifications = [];
  const external = [];

  const alerts = await RideAlert.find(rideAlertFilter(first))
    .populate("user", "name email phone phoneVerified privacy gender status")
    .limit(500);

  for (const alert of alerts) {
    const user = alert.user;
    const userId = user?._id.toString();

    if (
      !user ||
      user.status === "suspended" ||
      notified.has(userId) ||
      blocked.has(userId) ||
      (first.womenOnly && user.gender !== "female")
    ) {
      continue;
    }

    // التنبيه بيوم محدد يطابق أول رحلة في ذلك اليوم فقط.
    const ride = alert.dateStart
      ? rides.find(
          (item) => item.date >= alert.dateStart && item.date <= alert.dateEnd,
        )
      : first;

    if (!ride) {
      continue;
    }

    notified.add(userId);
    notifications.push({
      recipient: user._id,
      ride: ride._id,
      type: "ride-alert",
      message: `توفرت رحلة من ${ride.from} إلى ${ride.to} تطابق تنبيهك`,
    });
    external.push({
      email: user.email,
      phone: user.phoneVerified ? user.phone : "",
      subject: "توفرت رحلة على مسارك",
      message: `توفرت رحلة جديدة من ${ride.from} إلى ${ride.to} في وصلني. افتح التطبيق لحجز مقعدك قبل أن تمتلئ.`,
    });
    await RideAlert.updateOne(
      { _id: alert._id },
      { $set: { lastNotifiedAt: new Date() }, $inc: { matchesCount: 1 } },
    );
  }

  const followers = await Favorite.find({ kind: "driver", driver: driverId })
    .select("user")
    .lean();
  const followerIds = followers
    .map((favorite) => favorite.user.toString())
    .filter((id) => !notified.has(id) && !blocked.has(id));

  if (followerIds.length > 0) {
    const [driver, activeFollowers] = await Promise.all([
      User.findById(driverId).select("name").lean(),
      User.find({
        _id: { $in: followerIds },
        status: { $ne: "suspended" },
      })
        .select("_id")
        .lean(),
    ]);

    for (const follower of activeFollowers) {
      notifications.push({
        recipient: follower._id,
        ride: first._id,
        type: "favorite-driver",
        message: `${driver?.name || "سائق تتابعه"} نشر رحلة من ${first.from} إلى ${first.to}`,
      });
    }
  }

  for (const { recipient, ...payload } of notifications) {
    await notify(recipient, payload);
  }

  await Promise.all(external.map((item) => sendExternalNotification(item)));
}
