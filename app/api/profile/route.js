import connectDB from "@/app/lib/db";
import User from "@/app/models/User";
import { getAuthenticatedUserId } from "@/app/lib/auth";
import { validateSameOrigin } from "@/app/lib/security";

export async function GET() {
  try {
    await connectDB();

    const userId = await getAuthenticatedUserId();

    if (!userId) {
      return Response.json(
        {
          message: "غير مصرح لك",
        },
        {
          status: 401,
        },
      );
    }

    const user = await User.findById(userId).select(
      "-password -passwordResetTokenHash -passwordResetExpires -tokenVersion",
    );

    if (!user) {
      return Response.json(
        {
          message: "المستخدم غير موجود",
        },
        {
          status: 404,
        },
      );
    }

    return Response.json(
      {
        user,
      },
      {
        status: 200,
      },
    );
  } catch (error) {
    console.error(error);

    return Response.json(
      {
        message: "التوكن غير صالح أو منتهي الصلاحية",
      },
      {
        status: 401,
      },
    );
  }
}

export async function PATCH(request) {
  try {
    const originError = validateSameOrigin(request);
    if (originError) return originError;

    await connectDB();

    const userId = await getAuthenticatedUserId();

    if (!userId) {
      return Response.json(
        {
          message: "غير مصرح لك",
        },
        {
          status: 401,
        },
      );
    }

    const body = await request.json();

    const { name, phone, city, bio, profileImage, privacy } = body;

    if (!name || !name.trim()) {
      return Response.json(
        {
          message: "الاسم مطلوب",
        },
        {
          status: 400,
        },
      );
    }

    if (bio && bio.length > 500) {
      return Response.json(
        {
          message: "النبذة يجب ألا تتجاوز 500 حرف",
        },
        {
          status: 400,
        },
      );
    }

    const user = await User.findById(userId);

    if (!user) {
      return Response.json(
        {
          message: "المستخدم غير موجود",
        },
        {
          status: 404,
        },
      );
    }

    user.name = name.trim();
    user.phone = phone?.trim() || "";
    user.city = city?.trim() || "";
    user.bio = bio?.trim() || "";
    user.profileImage = profileImage?.trim() || "";

    if (privacy && typeof privacy === "object") {
      user.privacy = {
        showEmail: privacy.showEmail !== false,
        showPhone: privacy.showPhone === true,
      };
    }

    await user.save();

    const updatedUser = await User.findById(userId).select(
      "-password -passwordResetTokenHash -passwordResetExpires -tokenVersion",
    );

    return Response.json(
      {
        message: "تم تحديث الملف الشخصي بنجاح",
        user: updatedUser,
      },
      {
        status: 200,
      },
    );
  } catch (error) {
    console.error(error);

    return Response.json(
      {
        message: "حدث خطأ في الخادم",
      },
      {
        status: 500,
      },
    );
  }
}
