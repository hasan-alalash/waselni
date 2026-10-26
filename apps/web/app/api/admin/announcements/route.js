import mongoose from "mongoose";
import { after } from "next/server";
import connectDB from "@/app/lib/db";
import ActivityLog from "@/app/models/ActivityLog";
import Announcement from "@/app/models/Announcement";
import Notification from "@/app/models/Notification";
import User from "@/app/models/User";
import { getAdminUser } from "@/app/lib/admin";
import {
  enforceRateLimit,
  getRequestId,
  validateSameOrigin,
} from "@/app/lib/security";
import { validateAnnouncementInput } from "@waselni/shared/validation";

// إشعار الإعلان يُرسل لكل المستخدمين على دفعات حتى لا يُحمَّل كل شيء في الذاكرة.
const NOTIFY_BATCH_SIZE = 1000;

async function guard(request, { write = false } = {}) {
  if (write) {
    const originError = validateSameOrigin(request);
    if (originError) return { error: originError };

    const rateLimitError = await enforceRateLimit(request, "admin");
    if (rateLimitError) return { error: rateLimitError };
  }

  await connectDB();
  const admin = await getAdminUser();

  return admin
    ? { admin }
    : { error: Response.json({ message: "غير مصرح لك" }, { status: 403 }) };
}

function log(request, admin, action, announcement) {
  return ActivityLog.create({
    actor: admin._id,
    action,
    resourceType: "announcement",
    resourceId: announcement._id,
    metadata: {
      requestId: getRequestId(request),
      target: announcement.title,
    },
  });
}

async function notifyAllUsers(announcement) {
  let lastId = null;

  for (;;) {
    const users = await User.find({
      status: { $ne: "suspended" },
      ...(lastId ? { _id: { $gt: lastId } } : {}),
    })
      .select("_id")
      .sort({ _id: 1 })
      .limit(NOTIFY_BATCH_SIZE)
      .lean();

    if (users.length === 0) return;

    await Notification.insertMany(
      users.map((user) => ({
        recipient: user._id,
        type: "announcement",
        message: announcement.title,
      })),
    );
    lastId = users.at(-1)._id;
  }
}

export async function GET(request) {
  try {
    const { error } = await guard(request);
    if (error) return error;

    const announcements = await Announcement.find()
      .populate("createdBy", "name")
      .sort({ createdAt: -1 })
      .limit(30);

    return Response.json({ announcements });
  } catch (error) {
    console.error(error);
    return Response.json({ message: "تعذر جلب الإعلانات" }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const { error, admin } = await guard(request, { write: true });
    if (error) return error;

    const validation = validateAnnouncementInput(await request.json());

    if (validation.error) {
      return Response.json({ message: validation.error }, { status: 400 });
    }

    const { notify, ...fields } = validation.value;
    const announcement = await Announcement.create({
      ...fields,
      createdBy: admin._id,
    });

    await log(request, admin, "announce", announcement);

    if (notify) {
      after(() =>
        notifyAllUsers(announcement).catch((notifyError) =>
          console.error("[announcement]", notifyError),
        ),
      );
    }

    return Response.json(
      {
        message: notify
          ? "نُشر الإعلان ويُرسل إشعاره للمستخدمين"
          : "نُشر الإعلان",
        announcement,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error(error);
    return Response.json({ message: "تعذر نشر الإعلان" }, { status: 500 });
  }
}

// إيقاف إعلان. لا يُحذف حتى يبقى في سجل الإعلانات.
export async function PATCH(request) {
  try {
    const { error, admin } = await guard(request, { write: true });
    if (error) return error;

    const { id } = await request.json();

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return Response.json({ message: "المعرف غير صالح" }, { status: 400 });
    }

    const announcement = await Announcement.findOneAndUpdate(
      { _id: id, active: true },
      { $set: { active: false } },
      { new: true },
    );

    if (!announcement) {
      return Response.json(
        { message: "الإعلان غير موجود أو موقوف" },
        { status: 404 },
      );
    }

    await log(request, admin, "end-announcement", announcement);

    return Response.json({ message: "أُوقف الإعلان", announcement });
  } catch (error) {
    console.error(error);
    return Response.json({ message: "تعذر إيقاف الإعلان" }, { status: 500 });
  }
}
