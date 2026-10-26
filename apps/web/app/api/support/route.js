import { after } from "next/server";
import connectDB from "@/app/lib/db";
import SupportTicket from "@/app/models/SupportTicket";
import User from "@/app/models/User";
import { getAuthenticatedUserId } from "@/app/lib/auth";
import { sendEmail } from "@/app/lib/mailer";
import { enforceRateLimit, validateSameOrigin } from "@/app/lib/security";
import { SUPPORT_CATEGORIES, validateSupportInput } from "@waselni/shared/validation";
import { apiError } from "@/app/lib/apiError";

// «تواصل مع الدعم» متاح للزائر أيضاً (مثلاً من لا يستطيع الدخول لحسابه).
export async function POST(request) {
  try {
    const originError = validateSameOrigin(request);
    if (originError) return originError;

    const rateLimitError = await enforceRateLimit(request, "support");
    if (rateLimitError) return rateLimitError;

    await connectDB();
    const userId = await getAuthenticatedUserId();
    const body = await request.json();
    const account = userId
      ? await User.findById(userId).select("name email").lean()
      : null;

    // المستخدم المسجّل لا يحتاج كتابة اسمه وبريده؛ يُؤخذان من حسابه.
    const validation = validateSupportInput({
      ...body,
      name: account?.name || body.name,
      email: account?.email || body.email,
    });

    if (validation.error) {
      return apiError(validation.error, "VALIDATION_FAILED", 400);
    }

    const ticket = await SupportTicket.create({
      ...validation.value,
      user: userId || null,
    });

    const supportEmail = process.env.SUPPORT_EMAIL;

    if (supportEmail) {
      after(() =>
        sendEmail({
          to: supportEmail,
          subject: `[دعم وصلني] ${SUPPORT_CATEGORIES[ticket.category]} #${ticket._id}`,
          text: `من: ${ticket.name} <${ticket.email}>\n\n${ticket.message}`,
        }),
      );
    }

    return Response.json(
      { message: "وصلتنا رسالتك، وسنرد على بريدك قريباً" },
      { status: 201 },
    );
  } catch (error) {
    console.error(error);
    return apiError("تعذر إرسال الرسالة", "SERVER_ERROR", 500);
  }
}
