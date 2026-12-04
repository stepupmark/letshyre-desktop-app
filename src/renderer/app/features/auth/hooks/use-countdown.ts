import { useEffect, useState } from "react";

const secondsUntil = (deadline: number | null): number =>
  deadline ? Math.max(0, Math.ceil((deadline - Date.now()) / 1000)) : 0;

// Seconds left until the deadline (epoch ms). The tick only forces a re-render.
export function useCountdown(deadline: number | null): number {
  const [, setTick] = useState(0);

  useEffect(() => {
    if (!deadline) return undefined;
    const timer = setInterval(() => {
      setTick((tick) => tick + 1);
      if (secondsUntil(deadline) === 0) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [deadline]);

  return secondsUntil(deadline);
}
