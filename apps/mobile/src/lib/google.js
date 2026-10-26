// الدخول بـ Google عبر @react-native-google-signin (كود أصلي). لا يعمل في Expo Go،
// فيُحمَّل عند الحاجة ويختفي الزر إن لم يتوفر. idToken يصدر لمعرّف عميل الويب
// (EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID = AUTH_GOOGLE_ID على الخادم)، فيقبله
// /api/mobile/oauth/google. يشترط وجود عميل OAuth من نوع Android بنفس اسم الحزمة
// وبصمة SHA-1 في مشروع Google Cloud نفسه.

const WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || "";

let google = null; // null: لم يُحمَّل بعد، false: غير متوفر

function load() {
  if (google !== null) return google;
  try {
    google = require("@react-native-google-signin/google-signin");
    google.GoogleSignin.configure({ webClientId: WEB_CLIENT_ID });
  } catch {
    google = false;
  }
  return google;
}

export function isGoogleSignInAvailable() {
  return Boolean(WEB_CLIENT_ID) && Boolean(load());
}

/** يعيد idToken، أو null إن ألغى المستخدم. يرمي Error برسالة عربية عند الفشل. */
export async function getGoogleIdToken() {
  const module = load();
  if (!module) throw new Error("الدخول بـ Google غير متاح في هذه النسخة");

  const { GoogleSignin, isSuccessResponse, isErrorWithCode, statusCodes } = module;

  try {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const response = await GoogleSignin.signIn();
    if (!isSuccessResponse(response)) return null;
    if (!response.data?.idToken) throw new Error("no idToken");
    return response.data.idToken;
  } catch (error) {
    if (isErrorWithCode(error)) {
      if (error.code === statusCodes.IN_PROGRESS) return null;
      if (error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        throw new Error("خدمات Google Play غير متوفرة على هذا الجهاز");
      }
    }
    throw new Error("تعذر الدخول بـ Google. حاول مجدداً");
  }
}

// يُستدعى عند تسجيل الخروج حتى يُسأل المستخدم عن الحساب في المرة القادمة.
export async function signOutOfGoogle() {
  const module = load();
  if (!module) return;
  await module.GoogleSignin.signOut().catch(() => {});
}
