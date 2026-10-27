import { useEffect, useState } from "react";

// الوقت الحالي يتحدث كل intervalMs، حتى لا يُستدعى Date.now() أثناء الرسم.
export function useNow(intervalMs = 30 * 1000) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);

  return now;
}
