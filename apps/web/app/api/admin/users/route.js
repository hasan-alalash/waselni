import bcrypt from "bcryptjs";
import connectDB from "@/app/lib/db";
import ActivityLog from "@/app/models/ActivityLog";
import User from "@/app/models/User";
import { getAdminUser } from "@/app/lib/admin";
import {
  enforceRateLimit,
  getRequestId,
  validateSameOrigin,
} from "@/app/lib/security";
import { escapeRegex, normalizeEmail } from "@waselni/shared/validation";

const PAGE_SIZE = 20;

export async function GET(request) {
  try {
    await connectDB();

    if (!(await getAdminUser())) {
      return Response.json({ message: "غير مصرح لك" }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q")?.trim();
    const role = searchParams.get("role");
    const status = searchParams.get("status");
    const page = Math.max(
      1,
      Number.parseInt(searchParams.get("page"), 10) || 1,
    );
    const filter = {};

    if (q) {
      const pattern = { $regex: escapeRegex(q), $options: "i" };
      filter.$or = [{ name: pattern }, { email: pattern }, { phone: pattern }];
    }

    if (role === "admin" || role === "user") filter.role = role;
    if (status === "active" || status === "suspended") filter.status = status;
    if (status === "unverified") filter.emailVerified = { $ne: true };
    if (status === "drivers") filter.isVerifiedDriver = true;
    if (status === "email-requests") {
      filter.emailVerified = { $ne: true };
      filter.emailVerificationRequestedAt = { $ne: null };
    }

    const [total, users] = await Promise.all([
      User.countDocuments(filter),
      User.find(filter)
        .select(
          "name email phone city gender role status emailVerified emailVerificationRequestedAt isVerifiedDriver rating totalRides profileImage createdAt",
        )
        .sort({ createdAt: -1 })
        .skip((page - 1) * PAGE_SIZE)
        .limit(PAGE_SIZE),
    ]);

    return Response.json({
      users,
      total,
      page,
      totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    });
  } catch (error) {
    console.error(error);
    return Response.json({ message: "تعذر جلب المستخدمين" }, { status: 500 });
  }
}

// إنشاء حساب مدير جديد من لوحة الإدارة.
export async function POST(request) {
  try {
    const originError = validateSameOrigin(request);
    if (originError) return originError;

    const rateLimitError = await enforceRateLimit(request, "admin");
    if (rateLimitError) return rateLimitError;

    await connectDB();
    const admin = await getAdminUser();

    if (!admin) {
      return Response.json({ message: "غير مصرح لك" }, { status: 403 });
    }

    const body = await request.json();
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const email = normalizeEmail(body.email);
    const password = typeof body.password === "string" ? body.password : "";

    if (!name || !email.includes("@") || email.length > 254) {
      return Response.json(
        { message: "أدخل الاسم وبريداً إلكترونياً صالحاً" },
        { status: 400 },
      );
    }

    // حساب بصلاحيات كاملة، لذلك تُشترط كلمة مرور أطول من الحسابات العادية.
    if (password.length < 12) {
      return Response.json(
        { message: "كلمة مرور المدير يجب أن تكون 12 حرفاً على الأقل" },
        { status: 400 },
      );
    }

    if (await User.exists({ email })) {
      return Response.json(
        {
          message:
            "هذا البريد مسجّل مسبقاً. رقِّ الحساب الموجود إلى مدير من قائمة المستخدمين.",
        },
        { status: 409 },
      );
    }

    const user = await User.create({
      name,
      email,
      password: await bcrypt.hash(password, 10),
      role: "admin",
      emailVerified: true,
    });

    await ActivityLog.create({
      actor: admin._id,
      action: "create-admin",
      resourceType: "user",
      resourceId: user._id,
      metadata: {
        requestId: getRequestId(request),
        userAgent: request.headers.get("user-agent") || "",
        target: user.email,
      },
    });

    return Response.json(
      { message: `تم إنشاء حساب المدير ${user.name}` },
      { status: 201 },
    );
  } catch (error) {
    console.error(error);

    if (error?.code === 11000) {
      return Response.json(
        { message: "هذا البريد مسجّل مسبقاً" },
        { status: 409 },
      );
    }

    return Response.json(
      { message: "تعذر إنشاء حساب المدير" },
      { status: 500 },
    );
  }
}
