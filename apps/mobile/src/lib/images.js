import * as ImagePicker from "expo-image-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";

// صور الهاتف الحديث 5–12MB، والخادم يقبل 5MB كحد أقصى. نصغّرها هنا قبل الرفع:
// وفرة في بيانات المستخدم (الإنترنت غالٍ في سوريا) ورفع أسرع على شبكة ضعيفة.
const PROFILE_SIZE = 800;
// الرخصة تحتاج وضوحاً أكبر ليقرأ المراجع أرقامها.
const LICENSE_SIZE = 1400;

// حجم الملف بعد الضغط. الرفع الذي يتجاوز حوالي 250KB كان يفشل من التطبيق (الطلب متعدد
// الأجزاء لا يصل كاملاً)، فنضغط حتى نبقى تحت هذا الحد. وهذا يوفر بيانات المستخدم أيضاً.
const MAX_BYTES = 200 * 1024;

// حجم ملف محلي بالبايت (0 إن تعذر القياس، فلا نعيد الضغط بلا داعٍ).
function fileSize(uri) {
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.responseType = "blob";
    xhr.onload = () => resolve(xhr.response?.size || 0);
    xhr.onerror = () => resolve(0);
    xhr.open("GET", uri);
    xhr.send();
  });
}

async function render({ uri, width, height }, maxSize, quality) {
  let context = ImageManipulator.manipulate(uri);
  if (Math.max(width, height) > maxSize) {
    context = context.resize(width >= height ? { width: maxSize } : { height: maxSize });
  }
  const rendered = await context.renderAsync();
  return rendered.saveAsync({ format: SaveFormat.JPEG, compress: quality });
}

/**
 * يضغط صورة إلى JPEG بأكبر بُعد maxSize، ويخفض الجودة ثم الأبعاد حتى يصبح الملف
 * أصغر من MAX_BYTES. يعيد { uri, width, height }. لا تكبير للصور الأصغر من الحد.
 */
export async function compressImage(image, maxSize, quality = 0.8) {
  let size = maxSize;
  let current = quality;
  let result;

  for (let attempt = 0; attempt < 7; attempt += 1) {
    result = await render(image, size, current);
    const bytes = await fileSize(result.uri);
    if (!bytes || bytes <= MAX_BYTES) return result;
    if (current > 0.5) current -= 0.15;
    else size = Math.round(size * 0.8);
  }
  return result;
}

/**
 * يفتح الكاميرا أو المعرض ويعيد صورة مضغوطة جاهزة للرفع، أو null إن ألغى
 * المستخدم. يرمي Error برسالة (messages.permission) إن رُفض الإذن.
 * source: "camera" | "library"، kind: "profile" | "license".
 */
export async function pickImage(source, kind, messages) {
  const options = {
    mediaTypes: ["images"],
    allowsEditing: kind === "profile",
    aspect: kind === "profile" ? [1, 1] : undefined,
    // الضغط الفعلي يتم بعد الاختيار؛ هذه جودة وسيطة.
    quality: 1,
    exif: false,
  };

  let result;
  if (source === "camera") {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) throw new Error(messages.cameraPermission);
    result = await ImagePicker.launchCameraAsync(options);
  } else {
    // منتقي الصور في أندرويد الحديث لا يحتاج إذناً.
    result = await ImagePicker.launchImageLibraryAsync(options);
  }

  if (result.canceled || !result.assets?.[0]) return null;
  return compressImage(result.assets[0], kind === "profile" ? PROFILE_SIZE : LICENSE_SIZE);
}

/** FormData لملف صورة مضغوط: الحقل fieldName يحمل الملف. */
export function imageForm(image, fieldName, extra = {}) {
  const form = new FormData();
  Object.entries(extra).forEach(([key, value]) => form.append(key, value));
  form.append(fieldName, { uri: image.uri, name: `${fieldName}.jpg`, type: "image/jpeg" });
  return form;
}
