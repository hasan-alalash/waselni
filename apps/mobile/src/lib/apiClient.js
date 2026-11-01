// عميل الـ API: يضيف توكن الوصول، ويجدده تلقائياً مرة واحدة عند انتهائه.
// JavaScript خالص بلا React Native حتى تختبره node --test (tests/apiClient.test.mjs).

// يُجدَّد التوكن قبل انتهائه بدقيقة، فلا يصل الخادم طلب بتوكن على وشك الانتهاء.
const REFRESH_MARGIN_MS = 60 * 1000;
// رموز تعني أن الجلسة انتهت فعلاً ويجب تسجيل الدخول من جديد.
const SESSION_ENDED_CODES = ["INVALID_REFRESH", "TOKEN_REUSED", "ACCOUNT_UNAVAILABLE"];

export class ApiError extends Error {
  constructor(status, code, message, data = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.data = data;
  }
}

export const NETWORK_ERROR_MESSAGE = "تعذر الاتصال بالخادم. تحقق من الإنترنت وحاول مجدداً";

async function readJson(response) {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

/**
 * tokenStore: { getRefreshToken(), setRefreshToken(token), clear() } (async)
 * onSessionEnded(code): تُستدعى حين يرفض الخادم توكن التجديد (يُعاد المستخدم للدخول).
 * formFetchImpl: بديل fetch لطلبات FormData (رفع الصور). Expo يستبدل fetch العام
 * بنسخة لا تقبل ملفات { uri, name, type }، فيمرَّر هنا إرسال بـ XMLHttpRequest.
 */
export function createApiClient({
  baseUrl,
  tokenStore,
  fetchImpl = (...args) => fetch(...args),
  formFetchImpl = null,
  onSessionEnded = () => {},
  now = () => Date.now(),
}) {
  let accessToken = null;
  let accessExpiresAt = 0;
  // تجديد واحد في الوقت نفسه: الطلبات المتزامنة تنتظر الوعد نفسه. تجديدان
  // بالتوكن نفسه بعد مهلة السماح يجعلان الخادم يلغي الجلسة (TOKEN_REUSED).
  let refreshing = null;

  async function send(path, { method = "GET", body, headers = {}, token, signal } = {}) {
    const isForm = typeof FormData !== "undefined" && body instanceof FormData;
    const init = {
      method,
      signal,
      headers: {
        Accept: "application/json",
        ...(body !== undefined && !isForm ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
      ...(body !== undefined ? { body: isForm ? body : JSON.stringify(body) } : {}),
    };

    try {
      const impl = isForm && formFetchImpl ? formFetchImpl : fetchImpl;
      return await impl(`${baseUrl}${path}`, init);
    } catch (error) {
      if (error?.name === "AbortError") throw error;
      throw new ApiError(0, "NETWORK_ERROR", NETWORK_ERROR_MESSAGE);
    }
  }

  function setTokens({ accessToken: access, expiresIn }) {
    accessToken = access;
    accessExpiresAt = now() + (Number(expiresIn) || 0) * 1000;
  }

  async function endSession(code) {
    accessToken = null;
    accessExpiresAt = 0;
    await tokenStore.clear();
    onSessionEnded(code);
  }

  async function doRefresh() {
    const refreshToken = await tokenStore.getRefreshToken();
    if (!refreshToken) {
      await endSession("INVALID_REFRESH");
      throw new ApiError(401, "INVALID_REFRESH", "انتهت الجلسة. سجّل الدخول من جديد");
    }

    const response = await send("/api/mobile/refresh", {
      method: "POST",
      body: { refreshToken },
    });
    const data = await readJson(response);

    if (response.ok && data?.accessToken) {
      await tokenStore.setRefreshToken(data.refreshToken);
      setTokens(data);
      return accessToken;
    }

    const code = data?.code || "SERVER_ERROR";
    if (response.status === 401 && SESSION_ENDED_CODES.includes(code)) {
      await endSession(code);
    }
    // غير ذلك (خادم معطل، حد الطلبات): الجلسة باقية ويُعاد المحاولة لاحقاً.
    throw new ApiError(response.status, code, data?.message || "انتهت الجلسة. سجّل الدخول من جديد");
  }

  function refresh() {
    refreshing ||= doRefresh().finally(() => {
      refreshing = null;
    });
    return refreshing;
  }

  async function validAccessToken() {
    if (accessToken && now() < accessExpiresAt - REFRESH_MARGIN_MS) {
      return accessToken;
    }
    return refresh();
  }

  /**
   * طلب إلى الـ API. يعيد JSON الرد أو يرمي ApiError({ status, code, message }).
   * auth: false للمسارات العامة (الدخول، البحث...).
   */
  async function request(path, { auth = true, ...options } = {}) {
    const token = auth ? await validAccessToken() : undefined;
    let response = await send(path, { ...options, token });

    // التوكن رُفض رغم صلاحيته الزمنية (أُلغيت الجلسة أو تغيّرت كلمة المرور):
    // تجديد واحد ثم إعادة الطلب مرة واحدة فقط.
    if (auth && response.status === 401) {
      const retryToken = await refresh();
      response = await send(path, { ...options, token: retryToken });
    }

    const data = await readJson(response);

    if (!response.ok) {
      throw new ApiError(
        response.status,
        data?.code || (response.status >= 500 ? "SERVER_ERROR" : "VALIDATION_FAILED"),
        data?.message || "حدث خطأ غير متوقع",
        data,
      );
    }

    return data;
  }

  return {
    request,
    get: (path, options) => request(path, { ...options, method: "GET" }),
    post: (path, body, options) => request(path, { ...options, method: "POST", body }),
    patch: (path, body, options) => request(path, { ...options, method: "PATCH", body }),
    put: (path, body, options) => request(path, { ...options, method: "PUT", body }),
    del: (path, body, options) => request(path, { ...options, method: "DELETE", body }),

    // بعد الدخول أو التسجيل أو Google أو تغيير كلمة المرور.
    async startSession(tokens) {
      await tokenStore.setRefreshToken(tokens.refreshToken);
      setTokens(tokens);
    },

    async hasSession() {
      return Boolean(await tokenStore.getRefreshToken());
    },

    // تسجيل خروج هذا الجهاز. الخادم قد لا يُبلَغ إن انقطعت الشبكة، والجلسة
    // تنتهي هناك وحدها؛ المهم مسحها من الجهاز.
    async signOut() {
      const refreshToken = await tokenStore.getRefreshToken();
      accessToken = null;
      accessExpiresAt = 0;
      await tokenStore.clear();
      if (refreshToken) {
        await send("/api/mobile/logout", {
          method: "POST",
          body: { refreshToken },
        }).catch(() => {});
      }
    },
  };
}
