import { useEffect, useState } from "react";

// True once `active` has held for `afterMs`, so quick waits show no loader at all.
export function useSlow(active: boolean, afterMs: number): boolean {
  const [slow, setSlow] = useState(false);
  if (!active && slow) setSlow(false);

  useEffect(() => {
    if (!active) return undefined;
    const timer = setTimeout(() => setSlow(true), afterMs);
    return () => clearTimeout(timer);
  }, [active, afterMs]);

  return active && slow;
}
