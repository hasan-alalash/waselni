import Block from "@/app/models/Block";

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
  return Response.json(
    { message: "لا يمكنك التفاعل مع هذا المستخدم" },
    { status: 403 },
  );
}
