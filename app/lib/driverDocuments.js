import { deleteObject, getObject, putObject } from "@/app/lib/storage";

// صور الرخص في مجلد خاص غير منشور (محلياً أو في R2)؛ تُعرض للمدير وصاحبها
// فقط عبر /api/driver-verification/document.
const FOLDER = "driver-documents";

function keyFor(fileName) {
  // اسم الملف يأتي من قاعدة البيانات، ومع ذلك يُمنع أي مسار خارج المجلد.
  return /^[\w-]+\.(jpg|png|webp)$/.test(fileName || "")
    ? `${FOLDER}/${fileName}`
    : null;
}

export async function saveDriverDocument(fileName, buffer) {
  const key = keyFor(fileName);

  if (!key) {
    throw new Error("Invalid driver document name");
  }

  await putObject(key, buffer);
}

export async function readDriverDocument(fileName) {
  const key = keyFor(fileName);
  return key ? getObject(key) : null;
}

export async function deleteDriverDocument(fileName) {
  const key = keyFor(fileName);

  if (key) {
    await deleteObject(key);
  }
}
