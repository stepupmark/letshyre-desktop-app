import { useEffect } from "react";
import { subscribe } from "@/lib/ipc-client";
import { getGuard } from "../services/preflight.service";
import { useGuardStore } from "../stores/guard.store";

export function useGuardSync() {
  useEffect(() => {
    const { setGuard } = useGuardStore.getState();
    void getGuard().then(setGuard, () => undefined);
    return subscribe("guard.changed", setGuard);
  }, []);
}
