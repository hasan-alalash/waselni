import { getObject } from "@/app/lib/storage";

export const runtime = "nodejs";

// صور الملفات الشخصية: /uploads/[name] يُعاد توجيهه إلى هنا (next.config) حين
// لا يوجد الملف في public، فتُقرأ من R2. الاسم فريد فلا يتغير محتواه أبداً.
export async function GET(request, { params }) {
  try {
    const { name } = await params;

    if (
      !/^(?:profile-[a-f\d]{24}|banner)-[0-9a-f-]{36}\.(?:jpg|png|webp|gif)$/.test(
        name,
      )
    ) {
      return new Response("Not found", { status: 404 });
    }

    const file = await getObject(`uploads/${name}`);

    if (!file) {
      return new Response("Not found", { status: 404 });
    }

    return new Response(file.buffer, {
      headers: {
        "Content-Type": file.contentType,
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error(error);
    return new Response("Error", { status: 500 });
  }
}
