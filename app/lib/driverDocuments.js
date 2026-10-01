import fs from "node:fs/promises";
import path from "node:path";

// خارج public عمداً: صور الرخص لا تُخدَّم كملفات ثابتة.
const DOCUMENTS_DIRECTORY = path.join(
  process.cwd(),
  "storage",
  "driver-documents",
);

const contentTypes = {
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
};

function resolveDocumentPath(fileName) {
  // اسم الملف يأتي من قاعدة البيانات، ومع ذلك يُمنع أي مسار خارج المجلد.
  if (!/^[\w-]+\.(jpg|png|webp)$/.test(fileName)) {
    return null;
  }

  return path.join(DOCUMENTS_DIRECTORY, fileName);
}

export async function saveDriverDocument(fileName, buffer) {
  await fs.mkdir(DOCUMENTS_DIRECTORY, { recursive: true });
  await fs.writeFile(path.join(DOCUMENTS_DIRECTORY, fileName), buffer, {
    flag: "wx",
  });
}

export async function readDriverDocument(fileName) {
  const filePath = resolveDocumentPath(fileName);

  if (!filePath) {
    return null;
  }

  try {
    return {
      buffer: await fs.readFile(filePath),
      contentType: contentTypes[path.extname(fileName)],
    };
  } catch {
    return null;
  }
}

export async function deleteDriverDocument(fileName) {
  const filePath = fileName ? resolveDocumentPath(fileName) : null;

  if (filePath) {
    await fs.rm(filePath, { force: true });
  }
}
