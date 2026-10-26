import connectDB from "@/app/lib/db";
import { getAdminUser } from "@/app/lib/admin";
import { apiError } from "@/app/lib/apiError";
import { readOpenApiText } from "@/app/lib/openapiSpec";

// ملف OpenAPI الخام للمديرين (لأدوات مثل Postman). العرض المقروء في /admin/api-docs.
export async function GET() {
  try {
    await connectDB();

    if (!(await getAdminUser())) {
      return apiError("للمديرين فقط", "FORBIDDEN", 403);
    }

    return new Response(await readOpenApiText(), {
      headers: {
        "Content-Type": "application/yaml; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error(error);
    return apiError("تعذر قراءة التوثيق", "SERVER_ERROR", 500);
  }
}
