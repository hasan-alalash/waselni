import fs from "node:fs/promises";
import path from "node:path";
import { AwsClient } from "aws4fetch";

// تخزين الملفات: Cloudflare R2 عند ضبط متغيراته، وإلا قرص الخادم (للتطوير
// أو لخادم بقرص دائم). الحاوية في R2 خاصة؛ صور الملفات الشخصية تُخدَّم عبر
// /uploads/[name] من التطبيق نفسه، ورخص القيادة عبر مسار يتحقق من الصلاحية.

const KEY_PATTERN = /^(uploads|driver-documents)\/([\w-]+\.(?:jpg|png|webp|gif))$/;

const contentTypes = {
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
};

let client;

function r2Config() {
  const {
    R2_ACCOUNT_ID,
    R2_ACCESS_KEY_ID,
    R2_SECRET_ACCESS_KEY,
    R2_BUCKET,
  } = process.env;

  if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || !R2_BUCKET) {
    return null;
  }

  client ||= new AwsClient({
    accessKeyId: R2_ACCESS_KEY_ID,
    secretAccessKey: R2_SECRET_ACCESS_KEY,
    service: "s3",
    region: "auto",
  });

  return {
    client,
    baseUrl: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${R2_BUCKET}`,
  };
}

export function isCloudStorageConfigured() {
  return Boolean(r2Config());
}

// كل مفتاح يبدأ بمجلد معروف؛ يمنع أي مسار يخرج من مجلدات التخزين المحلية.
// المساران مكتوبان صراحة حتى لا يضم البناء المشروع كله لملفات الخادم.
function localDirectory(folder) {
  return folder === "uploads"
    ? path.join(process.cwd(), "public", "uploads")
    : path.join(process.cwd(), "storage", "driver-documents");
}

function parseKey(key) {
  const match = KEY_PATTERN.exec(String(key));

  if (!match) {
    return null;
  }

  return {
    folder: match[1],
    name: match[2],
    contentType: contentTypes[path.extname(match[2])],
  };
}

export async function putObject(key, buffer) {
  const parsed = parseKey(key);

  if (!parsed) {
    throw new Error(`Invalid storage key: ${key}`);
  }

  const r2 = r2Config();

  if (r2) {
    const response = await r2.client.fetch(`${r2.baseUrl}/${key}`, {
      method: "PUT",
      body: buffer,
      headers: {
        "Content-Type": parsed.contentType,
        // R2 يرفض الرفع بلا حجم (411)؛ الطلب المُوقَّع لا يضيفه تلقائياً على Vercel.
        "Content-Length": String(buffer.length),
        // اسم الملف عشوائي فريد، فلا يُستبدل ملف موجود.
        "If-None-Match": "*",
      },
    });

    if (!response.ok) {
      throw new Error(`R2 PUT HTTP ${response.status}`);
    }

    return;
  }

  const directory = localDirectory(parsed.folder);
  await fs.mkdir(directory, { recursive: true });
  await fs.writeFile(path.join(directory, parsed.name), buffer, { flag: "wx" });
}

// يعيد { buffer, contentType } أو null إن لم يوجد الملف.
export async function getObject(key) {
  const parsed = parseKey(key);

  if (!parsed) {
    return null;
  }

  const r2 = r2Config();

  if (r2) {
    const response = await r2.client.fetch(`${r2.baseUrl}/${key}`);

    if (response.status === 404) {
      return null;
    }

    if (!response.ok) {
      throw new Error(`R2 GET HTTP ${response.status}`);
    }

    return {
      buffer: Buffer.from(await response.arrayBuffer()),
      contentType: parsed.contentType,
    };
  }

  try {
    return {
      buffer: await fs.readFile(
        path.join(localDirectory(parsed.folder), parsed.name),
      ),
      contentType: parsed.contentType,
    };
  } catch {
    return null;
  }
}

export async function deleteObject(key) {
  const parsed = parseKey(key);

  if (!parsed) {
    return;
  }

  const r2 = r2Config();

  if (r2) {
    const response = await r2.client.fetch(`${r2.baseUrl}/${key}`, {
      method: "DELETE",
    });

    if (!response.ok && response.status !== 404) {
      throw new Error(`R2 DELETE HTTP ${response.status}`);
    }

    return;
  }

  await fs.rm(path.join(localDirectory(parsed.folder), parsed.name), {
    force: true,
  });
}
