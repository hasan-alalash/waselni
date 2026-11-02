// تصغير صورة قبل رفعها من المتصفح. صور الهاتف الحديث 3–12MB، وVercel يرفض أي طلب
// يتجاوز 4.5MB قبل أن يصل إلى الخادم برد غير JSON، فيظهر خطأ عام. نصغّر إلى JPEG
// بأكبر بُعد maxSize، ونترك الصور الصغيرة وملفات GIF كما هي.
const SKIP_BELOW_BYTES = 400 * 1024;

export async function compressImageFile(file, { maxSize = 1600, quality = 0.82 } = {}) {
  if (!file?.type?.startsWith("image/") || file.type === "image/gif" || file.size <= SKIP_BELOW_BYTES) {
    return file;
  }

  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close?.();

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
    if (!blob || blob.size >= file.size) return file;

    const name = file.name.replace(/\.[^.]+$/, "") || "image";
    return new File([blob], `${name}.jpg`, { type: "image/jpeg" });
  } catch {
    // المتصفح لا يفك هذا النوع (مثل HEIC): تُرفع كما هي ويردّ الخادم بالسبب.
    return file;
  }
}
