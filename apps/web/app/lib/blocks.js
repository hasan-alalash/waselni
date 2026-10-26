import Block from "@/app/models/Block";
import { apiError } from "@/app/lib/apiError";

// الحظر في الاتجاهين: لا يحجز المحظور ولا يراسل ولا يقيّم، ولا يفعل الحاظر
// ذلك معه أيضاً حتى لا يُستغل الحظر للتحرش من طرف واحد.
export async function isBlockedBetween(userA, userB) {
  return Boolean(
    await Block.exists({
      $or: [
        { blocker: userA, blocked: userB },
        { blocker: userB, blocked: userA },
      ],
    }),
  );
}

export function blockedResponse() {
  return apiError("لا يمكنك التفاعل مع هذا المستخدم", "BLOCKED", 403);
}
