import { useEffect, useState } from "react";
import * as SecureStore from "expo-secure-store";

// الجولة التعريفية تظهر مرة واحدة على الجهاز. الحفظ في SecureStore كباقي إعدادات الجهاز.
const KEY = "waselni.introSeen";

export async function markIntroSeen() {
  try {
    await SecureStore.setItemAsync(KEY, "1");
  } catch {
    // فشل الحفظ لا يمنع الدخول؛ تُعرض الجولة مرة أخرى فقط.
  }
}

/** null أثناء القراءة، ثم true أو false. */
export function useIntroSeen() {
  const [seen, setSeen] = useState(null);

  useEffect(() => {
    let active = true;
    SecureStore.getItemAsync(KEY)
      .then((value) => active && setSeen(value === "1"))
      .catch(() => active && setSeen(true));
    return () => {
      active = false;
    };
  }, []);

  return seen;
}
