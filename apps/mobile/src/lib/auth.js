import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api, clientInfo, onSessionEnded } from "./session";
import { unregisterPush } from "./push";
import { closeRealtime } from "./realtime";
import { stopTracking } from "./tracking";
import { outbox } from "./chat";

const AuthContext = createContext(null);

// رسائل انتهاء الجلسة حسب الرمز من الخادم.
const ENDED_MESSAGES = {
  TOKEN_REUSED: "سُجّل خروجك لحماية حسابك. سجّل الدخول من جديد.",
  ACCOUNT_UNAVAILABLE: "تغيّرت كلمة المرور أو أُوقف الحساب. سجّل الدخول من جديد.",
  INVALID_REFRESH: "انتهت الجلسة. سجّل الدخول من جديد.",
};

const SESSION_ENDED_CODES = ["INVALID_REFRESH", "TOKEN_REUSED", "ACCOUNT_UNAVAILABLE"];

async function userState() {
  const { user } = await api.get("/api/profile");
  if (!user) {
    await api.signOut();
    return { status: "signedOut", user: null, notice: "" };
  }
  return { status: "signedIn", user, notice: "" };
}

// حالة الجلسة عند فتح التطبيق. لا إنترنت أو خادم معطل لا يُخرج المستخدم:
// تظهر شاشة إعادة المحاولة بدل ذلك.
async function sessionState() {
  if (!(await api.hasSession())) {
    return { status: "signedOut", user: null, notice: "" };
  }
  try {
    return await userState();
  } catch (error) {
    if (SESSION_ENDED_CODES.includes(error.code)) return null;
    return { status: "offline", user: null, notice: error.message };
  }
}

/**
 * حالة الدخول: loading (عند الفتح)، offline (جلسة محفوظة والخادم لا يُبلغ)،
 * signedOut، signedIn. user هو رد GET /api/profile.
 */
export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const [state, setState] = useState({ status: "loading", user: null, notice: "" });

  const loadUser = useCallback(async () => {
    const next = await userState();
    setState(next);
    return next.user;
  }, []);

  // الحالة الأولى loading أصلاً؛ retry وحدها تعيدها إلى loading قبل المحاولة.
  const boot = useCallback(() => {
    let active = true;
    sessionState().then((next) => {
      // null: انتهت الجلسة فعلاً وغيّر onSessionEnded الحالة بنفسه.
      if (active && next) setState(next);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => boot(), [boot]);

  useEffect(
    () =>
      onSessionEnded((code) => {
        queryClient.clear();
        outbox.clear();
        closeRealtime();
        stopTracking({ silent: true });
        setState({
          status: "signedOut",
          user: null,
          notice: ENDED_MESSAGES[code] || ENDED_MESSAGES.INVALID_REFRESH,
        });
      }),
    [queryClient],
  );

  const startSession = useCallback(
    async (tokens) => {
      await api.startSession(tokens);
      queryClient.clear();
      return loadUser();
    },
    [loadUser, queryClient],
  );

  const value = useMemo(
    () => ({
      ...state,
      retry: () => {
        setState((current) => ({ ...current, status: "loading" }));
        boot();
      },
      refreshUser: loadUser,
      setUser: (user) => setState((current) => ({ ...current, user })),
      clearNotice: () => setState((current) => ({ ...current, notice: "" })),

      async signIn({ email, password }) {
        const data = await api.post(
          "/api/mobile/login",
          { email, password, client: clientInfo() },
          { auth: false },
        );
        return startSession(data);
      },

      // يعيد { verificationRequired: true } إن كان على المستخدم تأكيد بريده أولاً.
      async register(fields) {
        const data = await api.post(
          "/api/mobile/register",
          { ...fields, client: clientInfo() },
          { auth: false },
        );
        if (data.verificationRequired || !data.accessToken) {
          return { verificationRequired: true };
        }
        await startSession(data);
        return { verificationRequired: false };
      },

      async signInWithGoogle(idToken) {
        const data = await api.post(
          "/api/mobile/oauth/google",
          { idToken, client: clientInfo() },
          { auth: false },
        );
        return startSession(data);
      },

      // تغيير كلمة المرور من التطبيق يعيد توكنات جديدة لهذا الجهاز.
      startSession,

      // بعد حذف الحساب: الخادم حذف الجلسات، فيُمسح ما على الجهاز فقط.
      async accountDeleted() {
        await stopTracking({ silent: true });
        await api.signOut();
        queryClient.clear();
        outbox.clear();
        closeRealtime();
        setState({ status: "signedOut", user: null, notice: "" });
      },

      async signOut() {
        // قبل إنهاء الجلسة: الخادم يحتاج التوكن ليعرف أي جهاز يوقف إشعاراته
        // وأي رحلة يوقف مشاركة موقعها.
        await stopTracking();
        await unregisterPush();
        await api.signOut();
        queryClient.clear();
        outbox.clear();
        closeRealtime();
        setState({ status: "signedOut", user: null, notice: "" });
      },
    }),
    [state, boot, loadUser, startSession, queryClient],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth outside AuthProvider");
  return context;
}
