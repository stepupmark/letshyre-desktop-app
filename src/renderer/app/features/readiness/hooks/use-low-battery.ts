import { useEffect, useState } from "react";
import { powerState } from "../lib/readiness";
import { openBattery } from "../services/readiness.service";

const CHANGES = ["levelchange", "chargingchange"] as const;

export function useLowBattery(): boolean {
  const [isLow, setIsLow] = useState(false);

  useEffect(() => {
    const listening = new AbortController();
    const watch = async () => {
      const battery = await openBattery();
      if (!battery || listening.signal.aborted) return;
      const read = () => setIsLow(powerState(battery) === "bad");
      for (const change of CHANGES) {
        battery.addEventListener(change, read, { signal: listening.signal });
      }
      read();
    };
    void watch();
    return () => listening.abort();
  }, []);

  return isLow;
}
