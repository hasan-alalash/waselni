import { useEffect, useState } from "react";

// عدّاد تنازلي بالثواني (مهلة إعادة إرسال الرمز). start(seconds) يبدؤه.
export function useCountdown(initial = 0) {
  const [seconds, setSeconds] = useState(initial);

  useEffect(() => {
    if (seconds <= 0) return undefined;
    const timer = setTimeout(() => setSeconds((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);

  return [seconds, setSeconds];
}
